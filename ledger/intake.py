"""Bounded local input. Nothing in a field is treated as a request or file path."""

import hashlib
import re
import sqlite3
from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator


class PlainInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    @field_validator("*", mode="before")
    @classmethod
    def check_text(cls, value, info: ValidationInfo):
        if not isinstance(value, str):
            return value
        value = value.replace("\r\n", "\n")
        if re.search(r"[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]", value):
            raise ValueError("Remove hidden control characters")
        if info.field_name not in {"detail", "summary", "note"} and re.search(
            r"[\t\n]", value
        ):
            raise ValueError("Use one line")
        if info.field_name == "detail":
            if not value.strip():
                raise ValueError("Enter evidence text")
            return value
        return value.strip()


class NewCase(PlainInput):
    title: str = Field(min_length=1, max_length=120)
    summary: str = Field(min_length=1, max_length=1000)
    priority: Literal["P1", "P2", "P3"]
    account: str = Field(default="", max_length=60)
    question: str = Field(default="", max_length=200)


TRACE_PATTERN = r"^[A-Za-z0-9._-]*$"


class TraceLookup(PlainInput):
    trace: str = Field(min_length=1, max_length=64, pattern=TRACE_PATTERN)


class NewEvidence(PlainInput):
    source: Literal["Ticket", "Log", "API", "Gateway", "Payments", "Worker", "Note"]
    title: str = Field(min_length=1, max_length=120)
    detail: str = Field(min_length=1, max_length=2000)
    trace: str = Field(default="", max_length=64, pattern=TRACE_PATTERN)
    occurred_at: str = Field(
        pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$"
    )

    @field_validator("occurred_at")
    @classmethod
    def valid_timestamp(cls, value: str):
        datetime.fromisoformat(value)
        return value


class NewCorrection(PlainInput):
    event_id: str = Field(pattern=r"^E[0-9]+$", max_length=20)
    note: str = Field(min_length=1, max_length=600)


def create_case(db: sqlite3.Connection, data: NewCase) -> str:
    # The caller holds BEGIN IMMEDIATE. IDs are append-only across both origins.
    number = db.execute(
        "SELECT max(CAST(substr(id, 4) AS INTEGER)) + 1 FROM cases"
    ).fetchone()[0]
    case_id = f"CL-{number}"
    db.execute(
        "INSERT INTO cases(id,title,account,priority,summary,origin) VALUES (?,?,?,?,?,'local')",
        (case_id, data.title, data.account, data.priority, data.summary),
    )
    if data.question:
        db.execute(
            "INSERT INTO leads(case_id, question) VALUES (?,?)",
            (case_id, data.question),
        )
    return case_id


def require_local_case(db: sqlite3.Connection, case_id: str) -> None:
    case = db.execute("SELECT origin FROM cases WHERE id=?", (case_id,)).fetchone()
    if not case:
        raise HTTPException(404, "Case not found")
    if case["origin"] != "local":
        raise HTTPException(
            409, "Demo evidence is fixed. Create a local case to add evidence."
        )


def add_event(db: sqlite3.Connection, case_id: str, data: NewEvidence) -> str:
    number = db.execute(
        "SELECT max(CAST(substr(id, 2) AS INTEGER)) + 1 FROM events"
    ).fetchone()[0]
    event_id = f"E{number}"
    db.execute(
        """INSERT INTO events(id, case_id, occurred_at, source, trace, title, detail, recorded_at)
           VALUES (?,?,?,?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))""",
        (
            event_id,
            case_id,
            data.occurred_at,
            data.source,
            data.trace,
            data.title,
            data.detail,
        ),
    )
    return event_id


def add_correction(db: sqlite3.Connection, case_id: str, data: NewCorrection) -> str:
    if not db.execute(
        "SELECT 1 FROM events WHERE case_id=? AND id=?", (case_id, data.event_id)
    ).fetchone():
        raise HTTPException(404, "Evidence not found in this case")
    db.execute(
        "INSERT INTO corrections(case_id, event_id, note) VALUES (?,?,?)",
        (case_id, data.event_id, data.note),
    )
    return data.event_id


def accept(
    db: sqlite3.Connection,
    key: UUID,
    data: NewCase | NewEvidence | NewCorrection,
    case_id: str = "",
) -> tuple[str, str | None, bool]:
    """Return the original IDs on retry, even if other work has since arrived."""
    fingerprint = hashlib.sha256(
        (case_id + "\n" + data.model_dump_json()).encode()
    ).digest()
    prior = db.execute(
        "SELECT * FROM intake_requests WHERE request_key=?", (str(key),)
    ).fetchone()
    if prior:
        if prior["fingerprint"] != fingerprint:
            raise HTTPException(
                409, "An earlier version was saved. Reload the inbox to review it."
            )
        return prior["case_id"], prior["event_id"], False
    if isinstance(data, NewCase):
        case_id = create_case(db, data)
        event_id = None
    else:
        require_local_case(db, case_id)
        if isinstance(data, NewCorrection):
            event_id = add_correction(db, case_id, data)
        else:
            event_id = add_event(db, case_id, data)
    db.execute(
        "INSERT INTO intake_requests(request_key,fingerprint,case_id,event_id) VALUES (?,?,?,?)",
        (str(key), fingerprint, case_id, event_id),
    )
    return case_id, event_id, True
