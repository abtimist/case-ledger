"""Give Playwright an isolated database and the real production build."""

from pathlib import Path
from tempfile import TemporaryDirectory

import uvicorn

from ledger.app import create_app

if __name__ == "__main__":
    if not Path("web/dist/index.html").is_file():
        raise SystemExit("Build the UI with npm run build first")
    with TemporaryDirectory() as root:
        uvicorn.run(
            create_app(Path(root) / "browser.sqlite"),
            port=8110,
            log_config="ledger/logging.json",
            log_level="warning",
        )
