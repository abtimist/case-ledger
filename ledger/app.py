import os
import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator

from .db import connection, migrate
from .handoff import render


class Finding(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    kind: Literal["Observation", "Hypothesis"]
    note: str = Field(min_length=1, max_length=1000)
    next_step: str = Field(default="", max_length=400)
    event_ids: list[str] = Field(min_length=1, max_length=50)

    @field_validator("event_ids")
    @classmethod
    def unique_refs(cls, ids: list[str]):
        if len(set(ids)) != len(ids):
            raise ValueError("Each event can only be cited once")
        return ids


def snapshot(db: sqlite3.Connection, case_id: str) -> dict:
    row = db.execute("SELECT * FROM cases WHERE id = ?", (case_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "Case not found")

    def collect(query: str):
        return [dict(row) for row in db.execute(query, (case_id,))]

    events = collect("SELECT * FROM events WHERE case_id = ? ORDER BY occurred_at, id")
    leads = collect("SELECT * FROM leads WHERE case_id = ? ORDER BY id")
    findings = collect("SELECT * FROM findings WHERE case_id = ? ORDER BY id DESC")
    refs = {f["id"]: [] for f in findings}
    for citation in collect(
        "SELECT * FROM citations WHERE case_id = ? ORDER BY event_id"
    ):
        refs[citation["finding_id"]].append(citation["event_id"])
    for f in findings:
        f["event_ids"] = refs[f["id"]]
    return dict(row) | {"events": events, "leads": leads, "findings": findings}


def create_app(path: Path) -> FastAPI:
    @asynccontextmanager
    async def lifespan(_: FastAPI):
        migrate(path)
        yield

    app = FastAPI(title="Case Ledger", lifespan=lifespan, docs_url=None, redoc_url=None)

    @app.get("/api/cases")
    def inbox():
        with connection(path) as db:
            return [
                dict(row)
                for row in db.execute(
                    "SELECT id, title, account, priority FROM cases ORDER BY priority, id DESC"
                )
            ]

    @app.get("/api/cases/{case_id}")
    def details(case_id: str):
        with connection(path) as db:
            return snapshot(db, case_id)

    @app.post("/api/cases/{case_id}/findings", status_code=201)
    def record(case_id: str, data: Finding):
        with connection(path, write=True) as db:
            case = snapshot(db, case_id)
            if not set(data.event_ids) <= {e["id"] for e in case["events"]}:
                raise HTTPException(422, "Use evidence from this case")
            new_id = db.execute(
                "INSERT INTO findings(case_id, kind, note, next_step) VALUES (?, ?, ?, ?)",
                (case_id, data.kind, data.note, data.next_step),
            ).lastrowid
            db.executemany(
                "INSERT INTO citations(case_id, finding_id, event_id) VALUES (?, ?, ?)",
                [(case_id, new_id, event_id) for event_id in data.event_ids],
            )
            return snapshot(db, case_id)

    @app.get("/api/cases/{case_id}/handoff.md")
    def download(case_id: str):
        with connection(path) as db:
            case = snapshot(db, case_id)
        if not case["findings"]:
            raise HTTPException(409, "Record a finding before exporting")
        return Response(
            render(case),
            media_type="text/markdown",
            headers={
                "Content-Disposition": f'attachment; filename="{case_id}-handoff.md"',
                "Cache-Control": "no-store",
            },
        )

    dist = Path(__file__).resolve().parents[1] / "web" / "dist"
    if dist.is_dir():
        app.mount("/", StaticFiles(directory=dist, html=True))
    return app


app = create_app(Path(os.environ.get("LEDGER_DB", "data/ledger.sqlite")))
