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
