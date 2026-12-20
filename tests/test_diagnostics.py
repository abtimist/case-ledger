"""The diagnostic stream is a separate output from the HTTP response."""

import io
import json
import logging
import sys

import pytest

from ledger.db import migrate
from ledger.diagnostics import DiagnosticHandler
from ledger.snapshot import main


@pytest.fixture
def diagnostics(monkeypatch, caplog):
    stream = io.StringIO()
    for name in ("uvicorn.access", "uvicorn.error"):
        logger = logging.getLogger(name)
        caplog.set_level(logging.INFO, logger=name)
        monkeypatch.setattr(logger, "propagate", False)
        monkeypatch.setattr(logger, "handlers", [DiagnosticHandler(stream)])
    return stream


def test_access_record_keeps_only_recognized_metadata(diagnostics):
    logger = logging.getLogger("uvicorn.access")
    logger.info(
        '%s - "%s %s HTTP/%s" %d',
        "127.0.0.1:8000",
        "POST",
        "/api/cases/CL-2048/findings",
        "1.1",
        422,
    )
    logger.info("Completed review for %s", "Shipment 27")
    assert [json.loads(line) for line in diagnostics.getvalue().splitlines()] == [
        {"level": "INFO", "event": "request", "method": "POST", "status": 422},
        {"level": "INFO", "event": "request"},
    ]


def test_server_records_omit_messages_exceptions_and_call_sites(diagnostics):
    logger = logging.getLogger("uvicorn.error")
    logger.info("Application startup complete.")
    try:
        raise RuntimeError("Synthetic receipt for parcel 27")
    except RuntimeError:
        logger.exception("Reviewing %s", "Parcel 27", stack_info=True)
    logger.info("Application shutdown complete.")
    assert [json.loads(line) for line in diagnostics.getvalue().splitlines()] == [
        {"level": "INFO", "event": "ready"},
        {"level": "ERROR", "event": "server"},
        {"level": "INFO", "event": "stopped"},
    ]


def test_snapshot_usage_omits_extra_filename_words(monkeypatch, capsys):
    monkeypatch.setattr(sys, "argv", ["snapshot", "source", "parcel", "report.sqlite"])
    with pytest.raises(SystemExit) as usage:
        main()
    assert usage.value.code == 2
    text = capsys.readouterr().err
    assert "Quote paths with spaces" in text
    assert "parcel" not in text and "report.sqlite" not in text


def test_snapshot_cli_reports_outcome_without_file_names(tmp_path, monkeypatch, capsys):
    source = tmp_path / "shipment.sqlite"
    destination = tmp_path / "review.sqlite"
    monkeypatch.setattr(sys, "argv", ["snapshot", str(source), str(destination)])
    with pytest.raises(SystemExit) as missing:
        main()
    assert missing.value.code == 1
    assert capsys.readouterr() == (
        "",
        "Snapshot failed. Check the database, version and permissions.\n",
    )
    migrate(source)
    main()
    assert capsys.readouterr() == ("Verified Case Ledger snapshot.\n", "")
    with pytest.raises(SystemExit) as exists:
        main()
    assert exists.value.code == 1
    assert capsys.readouterr() == ("", "Destination in use. Choose a new file.\n")
