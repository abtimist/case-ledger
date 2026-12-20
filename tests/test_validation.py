"""Recoverable validation failures should never return the submitted draft."""

from uuid import uuid4

import pytest

from tests.client import local_client

FINDING = {"kind": "Observation", "note": "Parcel 27 received", "event_ids": ["E101"]}


@pytest.fixture
def client(tmp_path):
    with local_client(tmp_path / "validation.sqlite") as api:
        yield api


def rejected(response, location):
    assert response.status_code == 422
    assert response.headers["cache-control"] == "no-store"
    (issue,) = response.json()["detail"]
    assert issue["loc"] == location
    assert set(issue) == {"loc", "msg", "type"}
    assert issue["msg"] and issue["type"]
    return issue


@pytest.mark.parametrize(
    ("change", "loc", "guidance"),
    [
        ({"next_step": "Check\treceipt"}, ["next_step"], "tabs"),
        (
            {"review": {"lead_id": 2, "stance": "Pending"}},
            ["review", "stance"],
            "assessment",
        ),
        ({"review": {"lead_id": 2}}, ["review", "stance"], "required"),
        ({"event_ids": [None]}, ["event_ids", 0], "evidence"),
        ({"note": "Parcel 27" * 120}, ["note"], "shorter"),
        ({"parcel_reference": "Shipment 27"}, [], "unrecognized"),
    ],
)
def test_finding_fields_are_safe_to_correct(client, change, loc, guidance):
    case = "/api/cases/CL-2048"
    headers = {"Idempotency-Key": str(uuid4())}
    result = client.post(case + "/findings", json=FINDING | change, headers=headers)
    issue = rejected(result, ["body", *loc])
    assert guidance in issue["msg"].lower()
    for value in ("Check", "Pending", "Parcel 27", "parcel_reference", "Shipment 27"):
        assert value not in result.text
    assert client.get(case).json()["findings"] == []
    saved = client.post(case + "/findings", json=FINDING, headers=headers)
    assert saved.status_code == 201
    assert len(saved.json()["findings"]) == 1


def test_missing_field_does_not_echo_other_evidence(client):
    response = client.post(
        "/api/cases/CL-2048/events",
        headers={"Idempotency-Key": str(uuid4())},
        json={
            "source": "Worker",
            "occurred_at": "2026-05-12T09:57:00Z",
            "detail": "Parcel 27 received",
            "trace": "parcel-27",
        },
    )
    rejected(response, ["body", "title"])
    assert "Parcel 27" not in response.text and "parcel-27" not in response.text


def test_trace_guidance_omits_value_and_internal_pattern(client):
    result = client.post("/api/trace-matches", json={"trace": "parcel 27"})
    issue = rejected(result, ["body", "trace"])
    assert "hyphens" in issue["msg"]
    assert "parcel 27" not in result.text


def test_request_header_guidance_keeps_location(client):
    result = client.post(
        "/api/cases",
        json={"title": "Delivery", "priority": "P2", "summary": "Check receipt"},
        headers={"Idempotency-Key": "receipt-copy"},
    )
    issue = rejected(result, ["header", "idempotency-key"])
    assert "UUID" in issue["msg"]
    assert "receipt-copy" not in result.text
