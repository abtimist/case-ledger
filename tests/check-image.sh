#!/bin/sh
# Run from the repository root after building case-ledger:local.
set -eu
engine=${CONTAINER_ENGINE:-docker}
base=http://127.0.0.1:8110
volume=$("$engine" volume create)
backup=
restored=
container=

stop_container() {
    if [ -n "$container" ]; then
        "$engine" stop "$container" >/dev/null
        "$engine" container rm "$container" >/dev/null
        container=
    fi
}

clean_up() {
    stop_container
    for name in "$volume" "$backup" "$restored"; do
        if [ -n "$name" ]; then "$engine" volume rm "$name" >/dev/null; fi
    done
}
trap clean_up EXIT

prepare_volume() {
    # With copy-up disabled, only this one-shot setup owns the empty mount as root.
    "$engine" run --rm --read-only --network none --user 0:0 \
        --mount "type=volume,src=$1,dst=/data,volume-nocopy" case-ledger:local \
        python -c 'import os
if os.listdir("/data"): raise SystemExit("Expected an empty volume")
os.chown("/data", 10001, 10001)
os.chmod("/data", 0o700)'
}

start_container() {
    container=$("$engine" run --detach --read-only \
        --publish 127.0.0.1:8110:8000 \
        --mount "type=volume,src=$1,dst=/data,volume-nocopy" case-ledger:local)
    for attempt in 1 2 3 4 5 6 7 8 9 10; do
        if curl --silent --fail --max-time 2 "$base/api/cases" >/dev/null; then
            return
        fi
        sleep 1
    done
    "$engine" logs "$container"
    exit 1
}

snapshot() {
    prepare_volume "$2"
    "$engine" run --rm --read-only --network none \
        --mount "type=volume,src=$1,dst=/source,readonly,volume-nocopy" \
        --mount "type=volume,src=$2,dst=/data,volume-nocopy" case-ledger:local \
        python -m ledger.snapshot /source/ledger.sqlite /data/ledger.sqlite
}

handoff_hashes() {
    "$engine" exec -i "$container" python - <<'PY'
import hashlib
import json
from urllib.request import urlopen

def read(path=""):
    with urlopen("http://127.0.0.1:8000/api/cases" + path, timeout=3) as response:
        return response.read()

local = {c["id"]: c["title"] for c in json.loads(read()) if c["origin"] == "local"}
assert local, "No manual investigations from the browser suite"
assert "Shipment missed pickup" in local.values(), "Missing correction cases"
for case_id in ["CL-2048", *sorted(local)]:
    content = read(f"/{case_id}/handoff.md")
    if case_id in local:
        assert b"Entered manually" in content
        if local[case_id] == "Shipment missed pickup":
            assert b"09:14 UTC" in content and b"09:41 UTC" in content
            assert b"**Latest correction**" in content
            assert content.count(b"**Earlier correction**") == 1
            assert content.count(b"**(latest correction recorded after this finding)**") == 1
            assert content.count(b"**(latest correction recorded before this finding)**") == 1
        elif local[case_id] == "Outbound queue":
            assert b"req-71a" in content and b"Queue clock corrected" in content
            assert b"Northwind Supply" not in content
        else:
            assert b"Request entered the queue." in content
            if local[case_id].startswith("Report late "):
                assert content.count(b"**Request acknowledged**") == 1
    else:
        assert b"[E104](#e104)" in content
    print(case_id, hashlib.sha256(content).hexdigest())
PY
}

prepare_volume "$volume"
start_container "$volume"
"$engine" exec "$container" python -c 'import os; assert os.getuid() == 10001 and not os.path.exists("/run/secrets/build_ca")'
(cd web && LEDGER_IMAGE_TEST=1 npm test)
before=$(handoff_hashes)
stop_container

# Neither the snapshot nor the original is mounted by the app below.
backup=$("$engine" volume create)
restored=$("$engine" volume create)
snapshot "$volume" "$backup"
snapshot "$backup" "$restored"
start_container "$restored"
after=$(handoff_hashes)
if [ "$before" != "$after" ]; then
    echo "Handoff contents changed after restore." >&2
    exit 1
fi
stop_container
start_container "$restored"
reopened=$(handoff_hashes)
if [ "$before" != "$reopened" ]; then
    echo "Handoff contents changed after container replacement." >&2
    exit 1
fi
echo "Demo and local handoff SHA-256 hashes matched after independent restore and restart."
