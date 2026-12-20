"""Emit only fixed diagnostic fields from the local server."""

import json
import logging


class DiagnosticHandler(logging.StreamHandler):
    def emit(self, record: logging.LogRecord) -> None:
        level = record.levelname
        fields: dict[str, str | int] = {
            "level": level
            if level in ("INFO", "WARNING", "ERROR", "CRITICAL")
            else "OTHER",
            "event": "server",
        }
        if record.name == "uvicorn.access":
            fields["event"] = "request"
            # Uvicorn supplies peer, method, path with query, version and status.
            # An unfamiliar record shape gets no additional fields.
            if isinstance(record.args, tuple) and len(record.args) == 5:
                _, method, _, _, status = record.args
                if method in ("GET", "HEAD", "POST"):
                    fields["method"] = method
                if type(status) is int and 100 <= status <= 599:
                    fields["status"] = status
        elif record.name == "uvicorn.error":
            if record.msg == "Application startup complete.":
                fields["event"] = "ready"
            elif record.msg == "Application shutdown complete.":
                fields["event"] = "stopped"

        # A fresh record also keeps exception text, stack info and the original
        # arguments out of the stream handler's own formatting and error path.
        safe = logging.LogRecord(
            "ledger", record.levelno, "", 0, json.dumps(fields), (), None
        )
        super().emit(safe)
