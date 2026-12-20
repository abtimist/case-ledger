from pathlib import Path

from fastapi.testclient import TestClient

from ledger.app import create_app


def local_client(path: Path) -> TestClient:
    return TestClient(create_app(path), base_url="http://127.0.0.1:8000")
