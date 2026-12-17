import sqlite3
from contextlib import contextmanager
from pathlib import Path


@contextmanager
def connection(path: Path, *, write: bool = False):
    db = sqlite3.connect(path, timeout=5)
    db.row_factory = sqlite3.Row
    try:
        db.execute("PRAGMA foreign_keys = ON")
        # A case and all of its citations should come from one snapshot.
        db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
        with db:
            yield db
    finally:
        db.close()


def migrate(path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    scripts = sorted(Path(__file__).with_name("migrations").glob("*.sql"))
    with connection(path, write=True) as db:
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if version > len(scripts):
            raise RuntimeError("Database is newer than this application")
        for index, script in enumerate(scripts, 1):
            if not script.name.startswith(f"{index:03}_"):
                raise RuntimeError(f"Unexpected migration {script.name}")
            if index <= version:
                continue
            # executescript would implicitly commit before the migration.
            pending = ""
            for line in script.read_text(encoding="utf-8").splitlines(True):
                pending += line
                if sqlite3.complete_statement(pending):
                    db.execute(pending)
                    pending = ""
            if pending.strip():
                raise RuntimeError(f"Incomplete SQL in {script.name}")
            db.execute(f"PRAGMA user_version = {index}")
