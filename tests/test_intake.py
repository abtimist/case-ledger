from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from ledger.app import create_app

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
