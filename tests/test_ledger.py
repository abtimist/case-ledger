import sqlite3

import pytest
from fastapi.testclient import TestClient

from ledger.app import create_app
from ledger.db import connection

CASE = "/api/cases/CL-2048"
NOTE = {
    "kind": "Hypothesis",
    "note": "A retry may explain the second alert.",
    "next_step": "Check the settlement record.",
    "event_ids": ["E101", "E104"],
}


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path / "test.sqlite")) as api:
        yield api


def test_inbox_and_timeline(client):
    cases = client.get("/api/cases").json()
    assert len(cases) == 5
    assert cases[0]["id"] == "CL-2048"
    for case in cases:
        detail = client.get("/api/cases/" + case["id"]).json()
        events = detail["events"]
        assert len(events) >= 4
        assert events == sorted(events, key=lambda e: e["occurred_at"])
        assert all(e["case_id"] == case["id"] for e in events)
        assert len({e["source"] for e in events}) > 1
    assert client.get(CASE + "/handoff.md").status_code == 409
    assert client.get("/api/cases/unknown").status_code == 404


def test_persistent_citations_and_handoff(tmp_path):
    path = tmp_path / "demo.sqlite"
    with TestClient(create_app(path)) as api:
        response = api.post(CASE + "/findings", json=NOTE)
        assert response.status_code == 201
        assert response.json()["findings"][0]["event_ids"] == NOTE["event_ids"]
    with TestClient(create_app(path)) as api:
        case = api.get(CASE).json()
        assert len(case["findings"]) == 1
        assert case["findings"][0]["note"] == NOTE["note"]
        handoff = api.get(CASE + "/handoff.md")
        assert handoff.headers["content-disposition"].endswith('"CL-2048-handoff.md"')
        for value in (
            "Hypothesis (unverified)",
            NOTE["note"],
            NOTE["next_step"],
            "pay_302",
            "[E104](#e104)",
            "### E104",
        ):
            assert value in handoff.text
        assert "E201" not in handoff.text
        assert not api.get("/api/cases/CL-2047").json()["findings"]


@pytest.mark.parametrize(
    "change",
    [
        {"event_ids": []},
        {"event_ids": ["E101", "E101"]},
        {"event_ids": ["E101", "E201"]},
        {"event_ids": ["E999"]},
        {"kind": "Confirmed"},
        {"note": "  "},
        {"note": "x" * 1001},
        {"next_step": "x" * 401},
        {"verified": True},
    ],
)
def test_invalid_finding_never_leaves_partial_rows(client, change):
    assert client.post(CASE + "/findings", json=NOTE | change).status_code == 422
    assert client.get(CASE).json()["findings"] == []


def test_markdown_preserves_plain_notes(client):
    note = NOTE | {"kind": "Observation", "note": "<tag>\n# title [test](target)"}
    assert client.post(CASE + "/findings", json=note).status_code == 201
    text = client.get(CASE + "/handoff.md").text
    assert r"&lt;tag&gt; \# title \[test\]\(target\)" in text
    assert "**Observation**" in text


def test_database_rejects_cross_case_citation(client, tmp_path):
    finding = client.post(CASE + "/findings", json=NOTE).json()["findings"][0]
    with (
        connection(tmp_path / "test.sqlite", write=True) as db,
        pytest.raises(sqlite3.IntegrityError),
    ):
        db.execute(
            "INSERT INTO citations VALUES ('CL-2048', ?, 'E201')", (finding["id"],)
        )


def test_conflicting_reviews_preserve_both_claims_and_uncertainty(client):
    def record(stance, note, event):
        response = client.post(
            CASE + "/findings",
            json=NOTE
            | {
                "note": note,
                "event_ids": [event],
                "review": {"lead_id": 2, "stance": stance},
            },
        )
        assert response.status_code == 201
        return response.json()["leads"][1]["status"]

    assert record("Leans yes", "The buyer saw two alerts.", "E106") == "Leans yes"
    assert record("Unclear", "There is no capture record.", "E105") == "Unclear"
    assert record("Leans no", "Settlement is pending.", "E102") == "Mixed evidence"
    assert record("Leans yes", "Both amounts match.", "E106") == "Mixed evidence"
    text = client.get(CASE + "/handoff.md").text
    assert "Did both authorizations settle? **Mixed evidence**" in text
    assert "**Leans yes**" in text and "**Leans no**" in text
    assert "Settlement is pending." in text and "The buyer saw two alerts." in text
    assert "**Open**" in text and "confirmed" not in text.lower()


@pytest.mark.parametrize(
    "review",
    [
        {"lead_id": 3, "stance": "Leans yes"},
        {"lead_id": 2, "stance": "Confirmed"},
        {"lead_id": 2},
        {"stance": "Leans no"},
    ],
)
def test_invalid_review_rolls_back_finding(client, review):
    response = client.post(CASE + "/findings", json=NOTE | {"review": review})
    assert response.status_code == 422
    assert not client.get(CASE).json()["findings"]


def test_upgrade_keeps_existing_citations(tmp_path):
    from pathlib import Path

    path = tmp_path / "old.sqlite"
    root = Path(__file__).parents[1] / "ledger" / "migrations"
    with sqlite3.connect(path) as db:
        for migration in ["001_ledger.sql", "002_demo.sql"]:
            db.executescript((root / migration).read_text())
        db.execute("PRAGMA user_version = 2")
        db.execute(
            "INSERT INTO findings(case_id,kind,note,next_step) VALUES ('CL-2048','Observation','Prior note','')"
        )
        db.execute("INSERT INTO citations VALUES ('CL-2048',1,'E101')")
    db.close()
    with TestClient(create_app(path)) as client:
        detail = client.get(CASE).json()
        assert detail["findings"][0]["review"] is None
        assert detail["leads"][0]["status"] == "Open"
        assert "Prior note" in client.get(CASE + "/handoff.md").text
        assert detail["findings"][0]["event_ids"] == ["E101"]


def test_retries_survive_restart_and_reject_changed_payload(tmp_path):
    path = tmp_path / "retry.sqlite"
    headers = {"Idempotency-Key": "ef054aab-ef10-42fe-810e-e2fdf8054ca3"}
    url = CASE + "/findings"
    body = NOTE | {"review": {"lead_id": 1, "stance": "Leans no"}}
    with TestClient(create_app(path)) as api:
        invalid = api.post(url, json=body | {"event_ids": ["E201"]}, headers=headers)
        assert invalid.status_code == 422
        assert api.post(url, json=body, headers=headers).status_code == 201
    with TestClient(create_app(path)) as api:
        replay = api.post(
            url, json=body | {"event_ids": ["E104", "E101"]}, headers=headers
        )
        assert replay.status_code == 200
        assert len(replay.json()["findings"]) == 1
        conflict = api.post(url, json=body | {"note": "Changed"}, headers=headers)
        assert conflict.status_code == 409
        assert len(api.get(CASE).json()["findings"]) == 1
        assert api.get(CASE + "/handoff.md").text.count(body["note"]) == 1


def test_concurrent_double_submit_commits_once(client):
    from concurrent.futures import ThreadPoolExecutor

    def post(_):
        return client.post(
            CASE + "/findings",
            json=NOTE,
            headers={"Idempotency-Key": "ac1c5771-3c87-4175-aa1b-00193ef240df"},
        ).status_code

    with ThreadPoolExecutor(max_workers=4) as pool:
        assert sorted(pool.map(post, range(4))) == [200, 200, 200, 201]
    assert len(client.get(CASE).json()["findings"]) == 1
