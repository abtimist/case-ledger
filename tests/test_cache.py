"""Case responses must opt out of storage without changing the static UI."""

from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from ledger.app import create_app
from tests.client import local_client


@pytest.fixture
def client(tmp_path):
    with local_client(tmp_path / "cases.sqlite") as api:
        yield api


def check_browser_headers(response):
    assert response.headers["Content-Security-Policy"] == (
        "default-src 'self'; object-src 'none'; base-uri 'none'; "
        "frame-ancestors 'none'; form-action 'self'"
    )
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["Referrer-Policy"] == "no-referrer"


def check(response, status):
    check_browser_headers(response)
    assert response.status_code == status
    assert response.headers.get("cache-control") == "no-store"


def test_case_workflow_and_export(client):
    def save(path, **fields):
        response = client.post(
            path, json=fields, headers={"Idempotency-Key": str(uuid4())}
        )
        check(response, 201)
        return response.json()

    check(client.get("/api/cases"), 200)
    case = save("/api/cases", title="Late receipt", priority="P2", summary="Check time")
    path = "/api/cases/" + case["id"]
    check(client.get(path), 200)
    event = save(
        path + "/events",
        source="Payments",
        title="Receipt",
        occurred_at="2026-05-12T09:14:00Z",
        trace="receipt-27",
        detail="Payment request recorded.",
    )["event_id"]
    check(client.post("/api/trace-matches", json={"trace": "receipt-27"}), 200)
    save(
        path + "/findings",
        kind="Observation",
        note="Recorded before cutoff.",
        event_ids=[event],
    )
    save(path + "/corrections", event_id=event, note="Receipt time was 09:41 UTC.")
    handoff = client.get(path + "/handoff.md")
    check(handoff, 200)
    assert f"[{event}](#{event.lower()})" in handoff.text
    assert "09:41 UTC" in handoff.text
    assert handoff.headers["content-disposition"].startswith("attachment;")


def test_case_errors(client):
    check(client.get("/api/cases/CL-9000"), 404)
    check(client.get("/api/cases/CL-2048/handoff.md"), 409)
    check(client.post("/api/trace-matches", json={"trace": ""}), 422)
    check(client.post("/api/cases/CL-2048/findings", json={"event_ids": []}), 422)


def test_unexpected_api_error(tmp_path, monkeypatch):
    def unavailable(*args):
        raise RuntimeError("Synthetic interruption")

    monkeypatch.setattr("ledger.app.snapshot", unavailable)
    with TestClient(
        create_app(tmp_path / "cases.sqlite"),
        base_url="http://127.0.0.1:8000",
        raise_server_exceptions=False,
    ) as client:
        response = client.get("/api/cases/CL-2048")
        check(response, 500)
        assert response.text == "Internal Server Error"


def test_non_api_responses_keep_their_cache_policy(client):
    for path in ("/", "/openapi.json"):
        response = client.get(path)
        check_browser_headers(response)
        assert response.headers.get("cache-control") != "no-store"
