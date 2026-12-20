"""Exercise hostname policy in-process. TestClient opens no network sockets."""

import pytest
from fastapi.testclient import TestClient

from ledger.app import create_app


@pytest.mark.parametrize("host", ["127.0.0.1:8000", "localhost:5173", "[::1]:8110"])
def test_loopback_names_serve_the_inbox(tmp_path, host):
    app = create_app(tmp_path / "ledger.sqlite")
    with TestClient(app, base_url=f"http://{host}") as client:
        response = client.get("/api/cases")
        assert response.status_code == 200
        assert response.json()[0]["id"] == "CL-2048"


@pytest.mark.parametrize("path", ["/", "/api/cases"])
def test_default_test_hostname_is_outside_the_allowlist(tmp_path, path):
    # The default TestClient name is intentionally not a production exception.
    with TestClient(create_app(tmp_path / "ledger.sqlite")) as client:
        response = client.get(path, follow_redirects=False)
        assert response.status_code == 400
