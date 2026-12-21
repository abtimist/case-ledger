import hashlib
import os
import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID

from fastapi import FastAPI, Header, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator

from .db import connection, migrate
from .handoff import render
from .intake import NewCase, NewCorrection, NewEvidence, PlainInput, TraceLookup, accept


class Review(BaseModel):
    model_config = ConfigDict(extra="forbid")

    lead_id: int = Field(gt=0, strict=True)
    stance: Literal["Leans yes", "Leans no", "Unclear"]


class Finding(PlainInput):
    kind: Literal["Observation", "Hypothesis"]
    note: str = Field(min_length=1, max_length=1000)
    next_step: str = Field(default="", max_length=400)
    event_ids: list[str] = Field(min_length=1, max_length=50)
    review: Review | None = None

    @field_validator("event_ids")
    @classmethod
    def unique_refs(cls, ids: list[str]):
        if len(set(ids)) != len(ids):
            raise ValueError("Each event can only be cited once")
        return sorted(ids)


def summarize(stances: set[str]) -> str:
    """Show disagreement without voting or inferring a resolution."""
    if not stances:
        return "Open"
    if {"Leans yes", "Leans no"} <= stances:
        return "Mixed evidence"
    if "Unclear" in stances:
        return "Unclear"
    return next(iter(stances))


def snapshot(db: sqlite3.Connection, case_id: str) -> dict:
    row = db.execute("SELECT * FROM cases WHERE id = ?", (case_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "Case not found")

    def collect(query: str):
        return [dict(row) for row in db.execute(query, (case_id,))]

    events = collect("SELECT * FROM events WHERE case_id = ? ORDER BY occurred_at, id")
    # Sequence IDs retain append order even when timestamps coincide.
    corrections = {event["id"]: [] for event in events}
    for note in collect(
        "SELECT id, event_id, note, recorded_at FROM corrections WHERE case_id=? ORDER BY id DESC"
    ):
        corrections[note["event_id"]].append(note)
    for event in events:
        event["corrections"] = corrections[event["id"]]
    leads = collect("SELECT * FROM leads WHERE case_id = ? ORDER BY id")
    findings = collect("SELECT * FROM findings WHERE case_id = ? ORDER BY id DESC")
    refs = {f["id"]: [] for f in findings}
    for citation in collect(
        "SELECT * FROM citations WHERE case_id = ? ORDER BY event_id"
    ):
        refs[citation["finding_id"]].append(citation["event_id"])
    reviews = {}
    stances = {lead["id"]: set() for lead in leads}
    corrected = {lead["id"]: set() for lead in leads}
    for review in collect(
        "SELECT finding_id, lead_id, stance FROM reviews WHERE case_id = ?"
    ):
        reviews[review["finding_id"]] = review
        stances[review["lead_id"]].add(review["stance"])
        corrected[review["lead_id"]].update(
            ref for ref in refs[review["finding_id"]] if corrections[ref]
        )
    for lead in leads:
        lead["status"] = summarize(stances[lead["id"]])
        lead["corrected_event_ids"] = sorted(corrected[lead["id"]])
    for f in findings:
        f["review"] = reviews.get(f["id"])
        f["event_ids"] = refs[f["id"]]
    return dict(row) | {"events": events, "leads": leads, "findings": findings}


def create_app(path: Path) -> FastAPI:
    @asynccontextmanager
    async def lifespan(_: FastAPI):
        migrate(path)
        yield

    app = FastAPI(title="Case Ledger", lifespan=lifespan, docs_url=None, redoc_url=None)

    app.add_middleware(
        TrustedHostMiddleware,
        allowed_hosts=["127.0.0.1", "localhost", "[::1]"],
        www_redirect=False,
    )

    @app.get("/api/cases")
    def inbox():
        with connection(path) as db:
            return [
                dict(row)
                for row in db.execute(
                    """SELECT id,title,account,priority,origin FROM cases
                       ORDER BY origin DESC, CASE WHEN origin='demo' THEN priority END,
                       CAST(substr(id,4) AS INTEGER) DESC"""
                )
            ]

    @app.post("/api/trace-matches")
    def trace_matches(data: TraceLookup) -> dict[str, int]:
        # Keep the lookup out of URLs and return only the minimum for the inbox.
        with connection(path) as db:
            return dict(
                db.execute(
                    "SELECT case_id, count(*) FROM events WHERE trace=? GROUP BY case_id",
                    (data.trace,),
                )
            )

    @app.post("/api/cases", status_code=201)
    def create(
        data: NewCase, response: Response, idempotency_key: Annotated[UUID, Header()]
    ):
        with connection(path, write=True) as db:
            case_id, _, created = accept(db, idempotency_key, data)
            if not created:
                response.status_code = 200
            return snapshot(db, case_id)

    @app.post("/api/cases/{case_id}/events", status_code=201)
    def append_event(
        case_id: str,
        data: NewEvidence,
        response: Response,
        idempotency_key: Annotated[UUID, Header()],
    ):
        with connection(path, write=True) as db:
            _, event_id, created = accept(db, idempotency_key, data, case_id)
            if not created:
                response.status_code = 200
            return {"case": snapshot(db, case_id), "event_id": event_id}

    @app.post("/api/cases/{case_id}/corrections", status_code=201)
    def append_correction(
        case_id: str,
        data: NewCorrection,
        response: Response,
        idempotency_key: Annotated[UUID, Header()],
    ):
        with connection(path, write=True) as db:
            _, event_id, created = accept(db, idempotency_key, data, case_id)
            if not created:
                response.status_code = 200
            return {"case": snapshot(db, case_id), "event_id": event_id}

    @app.get("/api/cases/{case_id}")
    def details(case_id: str):
        with connection(path) as db:
            return snapshot(db, case_id)

    @app.post("/api/cases/{case_id}/findings", status_code=201)
    def record(
        case_id: str,
        data: Finding,
        response: Response,
        idempotency_key: Annotated[UUID | None, Header()] = None,
    ):
        with connection(path, write=True) as db:
            case = snapshot(db, case_id)
            # BEGIN IMMEDIATE serializes the lookup and insert, even across workers.
            if idempotency_key:
                request = (case_id, str(idempotency_key))
                fingerprint = hashlib.sha256(data.model_dump_json().encode()).digest()
                previous = db.execute(
                    "SELECT fingerprint FROM finding_requests WHERE case_id = ? AND request_key = ?",
                    request,
                ).fetchone()
                if previous:
                    if previous["fingerprint"] != fingerprint:
                        raise HTTPException(
                            409, "A different finding was saved with this key"
                        )
                    response.status_code = 200
                    return case
            if not set(data.event_ids) <= {e["id"] for e in case["events"]}:
                raise HTTPException(422, "Use evidence from this case")
            if data.review and data.review.lead_id not in {
                lead["id"] for lead in case["leads"]
            }:
                raise HTTPException(422, "Review a question from this case")
            new_id = db.execute(
                "INSERT INTO findings(case_id, kind, note, next_step) VALUES (?, ?, ?, ?)",
                (case_id, data.kind, data.note, data.next_step),
            ).lastrowid
            db.executemany(
                "INSERT INTO citations(case_id, finding_id, event_id) VALUES (?, ?, ?)",
                [(case_id, new_id, event_id) for event_id in data.event_ids],
            )
            if data.review:
                db.execute(
                    "INSERT INTO reviews(finding_id, case_id, lead_id, stance) VALUES (?, ?, ?, ?)",
                    (new_id, case_id, data.review.lead_id, data.review.stance),
                )
            if idempotency_key:
                db.execute(
                    "INSERT INTO finding_requests(case_id, request_key, fingerprint, finding_id) VALUES (?, ?, ?, ?)",
                    (*request, fingerprint, new_id),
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
            },
        )

    dist = Path(__file__).resolve().parents[1] / "web" / "dist"
    if dist.is_dir():
        app.mount("/", StaticFiles(directory=dist, html=True))

    def response_policy(request: Request, response: Response) -> Response:
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; object-src 'none'; base-uri 'none'; "
            "frame-ancestors 'none'; form-action 'self'"
        )
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        if request.scope["path"].startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.middleware("http")
    async def protect_response(request: Request, call_next):
        return response_policy(request, await call_next(request))

    # Starlette builds unhandled error responses outside user middleware.
    @app.exception_handler(500)
    async def server_error(request: Request, _exc: Exception):
        return response_policy(
            request, PlainTextResponse("Internal Server Error", status_code=500)
        )

    @app.exception_handler(RequestValidationError)
    async def invalid_request(_request: Request, exc: RequestValidationError):
        return JSONResponse(
            {"detail": [validation_issue(error) for error in exc.errors()]},
            status_code=422,
        )

    return app


FIELD_GUIDANCE = {
    "trace": "Use letters, digits, periods, underscores or hyphens for the trace ID.",
    "occurred_at": "Enter a valid UTC date and time including seconds.",
    "stance": "Choose an assessment of Leans yes, Leans no or Unclear.",
    "lead_id": "Choose a question from this case.",
    "event_id": "Choose an evidence entry from this case.",
}


def validation_issue(error: dict) -> dict:
    # A missing field can put the entire submitted object in "input". Construct
    # the public fields explicitly, without passing through diagnostic text.
    kind, loc = error["type"], error["loc"]
    if kind in {"extra_forbidden", "json_invalid"}:
        # Unknown property names are user input. JSON offsets are not fields.
        loc = loc[:-1]
        message = (
            "Remove unrecognized fields."
            if kind == "extra_forbidden"
            else "Send a valid JSON request."
        )
    elif loc and loc[-1] == "idempotency-key":
        message = "Provide a UUID in the Idempotency-Key header."
    elif kind == "missing":
        message = "This field is required."
    elif "event_ids" in loc:
        message = "Choose between 1 and 50 distinct evidence entries from this case."
    elif kind == "string_too_long":
        message = "Enter a shorter value within the field limit."
    elif kind == "string_too_short":
        message = "Enter a value with at least one visible character."
    elif loc and loc[-1] in FIELD_GUIDANCE:
        message = FIELD_GUIDANCE[loc[-1]]
    elif kind == "literal_error":
        message = "Choose one of the available options."
    elif kind == "value_error":
        message = (
            "Remove hidden characters from the text."
            if loc and loc[-1] in {"summary", "detail", "note"}
            else "Use one line without tabs or hidden characters."
        )
    else:
        message = "Enter a valid value for this field."
    return {"loc": loc, "msg": message, "type": kind}


app = create_app(Path(os.environ.get("LEDGER_DB", "data/ledger.sqlite")))
