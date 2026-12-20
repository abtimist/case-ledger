"""Serve the synthetic correction and trace exercise from a disposable database."""

from datetime import datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4

import uvicorn
from fastapi.testclient import TestClient

from ledger.app import create_app


def seed(client: TestClient):
    def post(path: str, **fields):
        response = client.post(
            "/api/cases" + path,
            json=fields,
            headers={"Idempotency-Key": str(uuid4())},
        )
        response.raise_for_status()
        return response.json()

    for number in range(1, 21):
        case = post(
            "",
            title="Shipment missed pickup",
            account=f"Depot {number:02d}",
            priority="P2",
            summary="Dispatch cutoff was 09:30 UTC.",
            question="Did the carrier receive the order before cutoff?",
        )
        if number == 12:
            target = "/" + case["id"]
            question = case["leads"][0]["id"]

    trace = {
        37: ("API", "Dispatch requested"),
        41: ("Worker", "Order sent to carrier"),
        46: ("Log", "Carrier accepted the order"),
    }
    for index in range(1, 49):
        stamp = datetime(2026, 5, 12, 8, 28) + timedelta(minutes=index)
        source, title = trace.get(index, ("Log", "Queue check"))
        event = post(
            target + "/events",
            source=source,
            title=title,
            trace="dispatch-27" if index in trace else f"queue-{index % 8}",
            occurred_at=stamp.strftime("%Y-%m-%dT%H:%M:%SZ"),
            detail="Order 27" if index in trace else f"Queue heartbeat {index}",
        )
        if index == 46:
            receipt = event["event_id"]
    post(
        target + "/findings",
        kind="Observation",
        note="The carrier received the order before cutoff.",
        event_ids=[receipt],
        review={"lead_id": question, "stance": "Leans yes"},
    )


if __name__ == "__main__":
    if not Path("web/dist/index.html").is_file():
        raise SystemExit("Build the UI with npm run build first")
    with TemporaryDirectory() as root:
        app = create_app(Path(root) / "review.sqlite")
        with TestClient(app, base_url="http://127.0.0.1:8131") as client:
            seed(client)
        uvicorn.run(
            app,
            host="127.0.0.1",
            port=8131,
            log_config="ledger/logging.json",
            log_level="warning",
        )
