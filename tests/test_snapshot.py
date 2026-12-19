import os
import sqlite3
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from ledger.app import create_app
from ledger.db import migrate
from ledger.snapshot import copy_database


def test_restore_to_independent_file_preserves_investigation(tmp_path):
    original = tmp_path / "source #1.sqlite"
    backup = tmp_path / "backup.sqlite"
    restored = tmp_path / "restored.sqlite"

    def append(url, **data):
        response = client.post(
            url, json=data, headers={"Idempotency-Key": str(uuid4())}
        )
        assert response.status_code == 201
        return response.json()

    with TestClient(create_app(original)) as client:
        case = append(
            "/api/cases",
            title="Parcel 18",
            summary="No delivery receipt",
            priority="P2",
            question="Did it leave the depot?",
        )
        url = "/api/cases/" + case["id"]
        event = append(
            url + "/events",
            title="Scanned",
            detail="Scanned at 11:40",
            source="Worker",
            trace="parcel-18",
            occurred_at="2026-06-11T11:40:00Z",
        )["event_id"]
        append(
            url + "/findings",
            note="Arrival scan only",
            kind="Observation",
            event_ids=[event],
            review={"lead_id": case["leads"][0]["id"], "stance": "Unclear"},
        )
        append(url + "/corrections", event_id=event, note="Receipt reads 11:04.")
        expected = client.get(url).json()
        handoff = client.get(url + "/handoff.md").content

    before = original.read_bytes()
    copy_database(original, backup)
    snapshot = backup.read_bytes()
    copy_database(backup, restored)
    assert not original.samefile(backup)
    assert not backup.samefile(restored)
    assert restored.stat().st_mode & 0o777 == 0o600
    with TestClient(create_app(restored)) as client:
        assert client.get(url).json() == expected
        assert client.get(url + "/handoff.md").content == handoff
        assert client.post(
            "/api/trace-matches", json={"trace": "parcel-18"}
        ).json() == {case["id"]: 1}
        append(url + "/corrections", event_id=event, note="Scan time verified.")
    assert original.read_bytes() == before
    assert backup.read_bytes() == snapshot


@pytest.mark.parametrize("suffix", ["", "-wal", "-shm", "-journal"])
def test_refuse_existing_destination_or_sidecars(tmp_path, suffix):
    source = tmp_path / "source"
    migrate(source)
    existing = tmp_path / ("destination" + suffix)
    existing.write_bytes(b"preserve me")
    with pytest.raises(FileExistsError):
        copy_database(source, tmp_path / "destination")
    assert existing.read_bytes() == b"preserve me"
    assert set(tmp_path.iterdir()) == {source, existing}


@pytest.mark.parametrize(
    "kind", ["missing", "empty", "damaged", "unrelated", "version", "orphan"]
)
def test_bad_input_leaves_no_database(tmp_path, kind):
    source = tmp_path / "backup"
    if kind == "damaged":
        source.write_bytes(b"interrupted snapshot")
    elif kind == "empty":
        source.touch()
    elif kind != "missing":
        migrate(source)
        with sqlite3.connect(source) as db:
            if kind == "unrelated":
                db.execute("DROP TABLE reviews")
            elif kind == "version":
                db.execute("PRAGMA user_version=99")
            elif kind == "orphan":
                db.execute("PRAGMA foreign_keys=OFF")
                db.execute(
                    "INSERT INTO leads(case_id, question) VALUES ('missing', 'Where?')"
                )
        db.close()
    before = set(tmp_path.iterdir())
    with pytest.raises((ValueError, sqlite3.DatabaseError, FileNotFoundError)):
        copy_database(source, tmp_path / "destination")
    assert set(tmp_path.iterdir()) == before


def test_locked_source_stops_without_publishing(tmp_path):
    source = tmp_path / "source"
    migrate(source)
    writer = sqlite3.connect(source)
    try:
        writer.execute("BEGIN EXCLUSIVE")
        with pytest.raises(TimeoutError, match="Stop the writer"):
            copy_database(source, tmp_path / "backup")
    finally:
        writer.close()
    assert set(tmp_path.iterdir()) == {source}


def test_destination_created_during_copy_survives(tmp_path, monkeypatch):
    source = tmp_path / "source"
    target = tmp_path / "backup"
    migrate(source)
    publish = os.link

    def publish_late(staged, destination):
        destination.write_bytes(b"other writer")
        publish(staged, destination)

    monkeypatch.setattr(os, "link", publish_late)
    with pytest.raises(FileExistsError):
        copy_database(source, target)
    assert target.read_bytes() == b"other writer"
    assert set(tmp_path.iterdir()) == {source, target}
