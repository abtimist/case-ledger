"""Copy a stopped Case Ledger database to a new file, for backup or restore."""

import argparse
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from .db import migrate


def schema(db: sqlite3.Connection):
    version = db.execute("PRAGMA user_version").fetchone()
    objects = db.execute(
        "SELECT type, name, sql FROM sqlite_schema "
        "WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' ORDER BY type, name"
    ).fetchall()
    return version, objects


def copy_database(source: Path, destination: Path) -> None:
    # A leftover journal could change the restored database on its first open.
    for suffix in ("", "-journal", "-wal", "-shm"):
        path = destination.with_name(destination.name + suffix)
        if path.exists() or path.is_symlink():
            raise FileExistsError("Destination already exists")

    with TemporaryDirectory(dir=destination.parent) as directory:
        staged = Path(directory) / "snapshot.sqlite"
        staged.touch(mode=0o600)
        uri = source.resolve(strict=True).as_uri() + "?mode=ro"
        with (
            closing(sqlite3.connect(uri, uri=True, timeout=0)) as original,
            closing(sqlite3.connect(staged)) as copy,
        ):
            # Connection.backup retries busy/locked steps independently of timeout.
            retries = 0

            def limit_retries(status, remaining, total):
                nonlocal retries
                if status in (sqlite3.SQLITE_BUSY, sqlite3.SQLITE_LOCKED):
                    if retries >= 10:
                        raise TimeoutError("Database busy. Stop the writer and retry.")
                    retries += 1

            original.backup(copy, progress=limit_retries, sleep=0.1)
            # Compare against this image's migrations without migrating the input.
            reference = Path(directory) / "reference.sqlite"
            migrate(reference)
            with closing(sqlite3.connect(reference)) as expected:
                if schema(copy) != schema(expected):
                    raise ValueError("Expected a matching Case Ledger database schema")
            if copy.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise ValueError("SQLite integrity check failed")
            if copy.execute("PRAGMA foreign_key_check").fetchone():
                raise ValueError("SQLite foreign key check failed")

        # Publish the complete, checked file only if the destination is still free.
        os.link(staged, destination)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    # argparse normally echoes surplus arguments, including unquoted filenames.
    args, extra = parser.parse_known_args()
    if extra:
        parser.error("Provide one source and one destination. Quote paths with spaces.")
    try:
        copy_database(args.source, args.destination)
    except FileExistsError:
        parser.exit(1, "Destination in use. Choose a new file.\n")
    except TimeoutError:
        parser.exit(1, "Database busy. Stop the writer and retry.\n")
    except (OSError, sqlite3.Error, ValueError):
        parser.exit(
            1, "Snapshot failed. Check the database, version and permissions.\n"
        )
    print("Verified Case Ledger snapshot.")


if __name__ == "__main__":
    main()
