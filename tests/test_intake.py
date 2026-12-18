import sqlite3
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from ledger.app import create_app
from ledger.db import connection
from ledger.handoff import render
from ledger.intake import NewCase, NewEvidence, accept

INBOX = "/api/cases"
CASE = {
    "title": "Delayed report",
    "summary": "A report missed its deadline.",
    "priority": "P2",
}
EVENT = {
    "title": "Worker started",
    "source": "Log",
    "detail": "  worker 42\n# status\n<tag>",
    "occurred_at": "2026-05-07T11:31:00Z",
}


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path / "intake.sqlite")) as api:
        yield api


def post(client, payload, url=INBOX, key=None):
    return client.post(
        url, json=payload, headers={"Idempotency-Key": str(key or uuid4())}
    )


def test_local_case_survives_restart_and_renders_literal_evidence(client, tmp_path):
    case = post(
        client,
        CASE | {"title": "# [summary](other)", "question": "Did a <delay> occur?"},
    ).json()
    assert case["origin"] == "local"
    assert case["events"] == []
    assert client.get(INBOX).json()[0]["id"] == case["id"]
    url = INBOX + "/" + case["id"]
    later = post(client, EVENT, url + "/events").json()["event_id"]
    earlier = post(
        client,
        EVENT | {"occurred_at": "2026-05-06T23:58:00Z", "trace": "job_01"},
        url + "/events",
    ).json()["event_id"]
    assert (
        client.post(
            url + "/findings",
            json={
                "kind": "Observation",
                "note": "Two starts",
                "event_ids": [later, earlier],
            },
        ).status_code
        == 201
    )
    with TestClient(create_app(tmp_path / "intake.sqlite")) as reopened:
        data = reopened.get(url).json()
        assert [event["id"] for event in data["events"]] == [earlier, later]
        assert data["events"][1]["detail"] == EVENT["detail"]
        document = reopened.get(url + "/handoff.md").text
        assert "Local investigation" in document and "Synthetic" not in document
        assert r"\# \[summary\]\(other\)" in document
        assert "&lt;delay&gt;" in document
        assert "      worker 42\n    # status\n    <tag>" in document
        assert f"[{later}](#{later.lower()})" in document
        assert data["events"][1]["recorded_at"] in document
        assert "job_01" in document
        assert "E101" not in document


@pytest.mark.parametrize(
    "change",
    [
        {"priority": "P9"},
        {"title": " "},
        {"title": "z" * 121},
        {"account": "a" * 61},
        {"summary": "q" * 1001},
        {"question": "?" * 201},
        {"origin": "demo"},
        {"title": "a\nline"},
    ],
)
def test_invalid_case_is_not_created(client, change):
    assert post(client, CASE | change).status_code == 422
    assert len(client.get(INBOX).json()) == 5


@pytest.mark.parametrize(
    "change",
    [
        {"detail": " "},
        {"detail": "z" * 2001},
        {"detail": "a\0b"},
        {"detail": "a\u202eb"},
        {"trace": "a b"},
        {"trace": "a" * 65},
        {"occurred_at": "2026-02-30T03:00:00Z"},
        {"occurred_at": "2026-01-01T10:30:00"},
        {"source": "Remote"},
        {"file": "test"},
    ],
)
def test_invalid_event_is_not_stored(client, change):
    url = INBOX + "/" + post(client, CASE).json()["id"]
    assert post(client, EVENT | change, url + "/events").status_code == 422
    assert not client.get(url).json()["events"]


def test_concurrent_create_and_retry(client):
    key = uuid4()
    with ThreadPoolExecutor(max_workers=3) as pool:
        responses = list(pool.map(lambda _: post(client, CASE, key=key), range(3)))
    assert sorted(r.status_code for r in responses) == [200, 200, 201]
    assert len(client.get(INBOX).json()) == 6
    assert post(client, CASE | {"priority": "P3"}, key=key).status_code == 409
    url = INBOX + "/" + responses[0].json()["id"] + "/events"
    key = uuid4()
    event = post(client, EVENT, url, key)
    assert event.status_code == 201
    assert post(client, EVENT, url, key).json() == event.json()
    assert post(client, EVENT, INBOX + "/CL-2048/events").status_code == 409
    assert post(client, EVENT, INBOX + "/CL-9999/events").status_code == 404


def test_upgrade_existing_local_citation_and_preserve_original_on_restart(tmp_path):
    path = tmp_path / "prior.sqlite"
    migrations = Path(__file__).parents[1] / "ledger" / "migrations"
    with sqlite3.connect(path) as db:
        for script in sorted(migrations.glob("*.sql"))[:5]:
            db.executescript(script.read_text())
        db.execute("PRAGMA user_version=5")
    db.close()
    with connection(path, write=True) as db:
        case_id, _, _ = accept(db, uuid4(), NewCase(**CASE))
        _, event_id, _ = accept(db, uuid4(), NewEvidence(**EVENT), case_id)
        finding_id = db.execute(
            """INSERT INTO findings(case_id,kind,note,next_step)
            VALUES (?,'Observation','Started at 11:31','')""",
            (case_id,),
        ).lastrowid
        db.execute(
            "INSERT INTO citations VALUES (?,?,?)", (case_id, finding_id, event_id)
        )
    url = INBOX + "/" + case_id
    payload = {
        "event_id": event_id,
        "note": "Worker clock was slow. Actual start 11:41 UTC.",
    }
    key = uuid4()
    with TestClient(create_app(path)) as api:
        prior = api.get(url).json()
        assert prior["events"][0]["corrections"] == []
        before = api.get(url + "/handoff.md").text
        assert "correction" not in before and "Started at 11:31" in before
        assert post(api, payload, url + "/corrections", key).status_code == 201
        later = "Rechecked log. Actual start 11:42 UTC.\n# <source>"
        assert (
            post(api, payload | {"note": later}, url + "/corrections").status_code
            == 201
        )
    with TestClient(create_app(path)) as api:
        retry = post(api, payload, url + "/corrections", key)
        assert retry.status_code == 200
        case = api.get(url).json()
        assert retry.json()["case"] == case
        assert case["findings"] == prior["findings"]
        assert case["findings"][0]["event_ids"] == [event_id]
        (event,) = case["events"]
        notes = event.pop("corrections")
        assert event | {"corrections": []} == prior["events"][0]
        assert [c["note"] for c in notes] == [later, payload["note"]]
        assert notes[0]["id"] > notes[1]["id"]
        md = api.get(url + "/handoff.md").text
        assert md.count(f"### {event_id}\n") == 1
        assert (
            f"[{event_id}](#{event_id.lower()}) **(latest correction recorded after this finding)**"
            in md
        )
        assert "Started at 11:31" in md and EVENT["occurred_at"] in md
        assert (
            md.index("Latest correction")
            < md.index("11:42 UTC")
            < md.index("Earlier correction")
            < md.index("11:41 UTC")
            < md.index("Original entry")
        )
        assert all(n["recorded_at"] in md for n in notes)
        assert "\n    # <source>" in md
        assert "\n    <tag>" in md


@pytest.mark.parametrize(
    ("millisecond", "label"),
    [
        ("281", "latest correction recorded after this finding"),
        ("472", "see correction"),
        ("626", "latest correction recorded before this finding"),
    ],
)
def test_citation_timing_uses_latest_correction_and_preserves_other_refs(
    client, millisecond, label
):
    url = INBOX + "/" + post(client, CASE).json()["id"]
    first, second = [
        post(client, EVENT, url + "/events").json()["event_id"] for _ in range(2)
    ]
    post(
        client,
        {
            "kind": "Hypothesis",
            "note": "The report may have missed cutoff.",
            "event_ids": [first, second],
        },
        url + "/findings",
    )
    for note in ("Clock offset", "Receipt shows a later time"):
        post(client, {"event_id": first, "note": note}, url + "/corrections")
    case = client.get(url).json()
    # Use a fixed instant for each record so even a timestamp tie is reproducible.
    stamp = "2026-12-18T11:48:02."
    case["findings"][0]["recorded_at"] = stamp + millisecond + "Z"
    notes = next(e for e in case["events"] if e["id"] == first)["corrections"]
    notes[0]["recorded_at"] = stamp + "472Z"
    notes[1]["recorded_at"] = stamp + "100Z"
    md = render(case)
    assert "**Hypothesis (unverified)**" in md
    assert (
        f"Evidence — [{first}](#{first.lower()}) **({label})**, "
        f"[{second}](#{second.lower()})\n"
    ) in md


def test_correction_retries_are_atomic_and_scoped_to_event(client):
    url = INBOX + "/" + post(client, CASE | {"question": "On time?"}).json()["id"]
    first, second = [
        post(client, EVENT, url + "/events").json()["event_id"] for _ in range(2)
    ]
    lead = client.get(url).json()["leads"][0]["id"]
    assert (
        post(
            client,
            {
                "kind": "Observation",
                "note": "Before cutoff",
                "event_ids": [first, second],
                "review": {"lead_id": lead, "stance": "Leans yes"},
            },
            url + "/findings",
        ).status_code
        == 201
    )
    target = url + "/corrections"
    key = uuid4()
    payload = {"event_id": first, "note": "Clock was slow."}
    with ThreadPoolExecutor(max_workers=3) as pool:
        responses = list(
            pool.map(lambda _: post(client, payload, target, key), range(3))
        )
    assert sorted(r.status_code for r in responses) == [200, 200, 201]
    assert post(client, payload | {"note": "Other"}, target, key).status_code == 409
    assert post(client, payload | {"event_id": second}, target, key).status_code == 409
    case = client.get(url).json()
    assert [len(e["corrections"]) for e in case["events"]] == [1, 0]
    assert case["leads"][0]["status"] == "Leans yes"
    assert case["leads"][0]["corrected_event_ids"] == [first]
    md = client.get(url + "/handoff.md").text
    assert (
        f"**Leans yes** · Review corrected evidence [{first}](#{first.lower()})" in md
    )
    assert md.count("**(latest correction recorded after this finding)**") == 1


def test_reject_foreign_event_and_fixed_demos(client, tmp_path):
    first, second = [post(client, CASE).json()["id"] for _ in range(2)]
    event = post(client, EVENT, f"{INBOX}/{first}/events").json()["event_id"]
    payload = {"event_id": event, "note": "Wrong minute"}
    key = uuid4()
    assert (
        post(client, payload, f"{INBOX}/{second}/corrections", key).status_code == 404
    )
    assert (
        post(
            client, payload | {"event_id": "E101"}, INBOX + "/CL-2048/corrections"
        ).status_code
        == 409
    )
    assert post(client, payload, INBOX + "/CL-9999/corrections").status_code == 404
    assert post(client, payload, f"{INBOX}/{first}/corrections", key).status_code == 201
    with (
        connection(tmp_path / "intake.sqlite", write=True) as db,
        pytest.raises(sqlite3.IntegrityError),
    ):
        db.execute(
            "INSERT INTO corrections(case_id,event_id,note) VALUES (?,?,?)",
            (second, event, "Test"),
        )


@pytest.mark.parametrize(
    "change",
    [
        {"note": " \t "},
        {"note": "x" * 601},
        {"note": "bad\u202econtrol"},
        {"event_id": "other"},
        {"recorded_at": "override"},
        {"detail": "replace"},
    ],
)
def test_invalid_correction_is_not_saved(client, change):
    url = INBOX + "/" + post(client, CASE).json()["id"]
    event = post(client, EVENT, url + "/events").json()["event_id"]
    payload = {"event_id": event, "note": "Typo"} | change
    assert post(client, payload, url + "/corrections").status_code == 422
    assert client.get(url).json()["events"][0]["corrections"] == []


def test_trace_lookup_counts_exact_matches_per_case_after_restart(client, tmp_path):
    first, second = [post(client, CASE).json()["id"] for _ in range(2)]
    trace = "dispatch_27.X-1"
    for case, token in [
        (first, trace),
        (second, trace),
        (first, trace),
        (second, "dispatchZ27.X-1"),
        (second, trace.lower()),
        (second, ""),
    ]:
        event = EVENT | {"trace": token, "detail": "Synthetic detail " + trace}
        assert post(client, event, f"{INBOX}/{case}/events").status_code == 201
    with TestClient(create_app(tmp_path / "intake.sqlite")) as reopened:

        def lookup(term):
            result = reopened.post("/api/trace-matches", json={"trace": term})
            assert result.status_code == 200
            assert result.headers["cache-control"] == "no-store"
            return result.json()

        assert lookup("  " + trace + " ") == {first: 2, second: 1}
        assert lookup(trace.lower()) == {second: 1}
        assert lookup("dispatch_27") == {}
        assert lookup("dispatch_27.X-") == {}
        assert lookup("req-71a") == {"CL-2048": 3}
        assert trace not in reopened.get(INBOX).text
        # With a production UI mounted, StaticFiles handles unknown GET routes.
        assert reopened.get("/api/trace-matches").status_code in {404, 405}


@pytest.mark.parametrize(
    "trace", ["", "  ", "A" * 65, "req-%", "a b", "a\nb", "job/344", "a\u202eb"]
)
def test_reject_invalid_trace_lookup(client, trace):
    assert client.post("/api/trace-matches", json={"trace": trace}).status_code == 422
