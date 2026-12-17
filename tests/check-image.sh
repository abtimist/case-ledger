#!/bin/sh
# Run from the repository root after building case-ledger:local.
set -eu
engine=${CONTAINER_ENGINE:-docker}
base=http://127.0.0.1:8110
volume=$("$engine" volume create)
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
    "$engine" volume rm "$volume" >/dev/null
}
trap clean_up EXIT

start_container() {
    container=$("$engine" run --detach --read-only \
        --publish 127.0.0.1:8110:8000 --volume "$volume:/data" case-ledger:local)
    for attempt in 1 2 3 4 5 6 7 8 9 10; do
        if curl --silent --fail --max-time 2 "$base/api/cases" >/dev/null; then
            return
        fi
        sleep 1
    done
    "$engine" logs "$container"
    exit 1
}

start_container
"$engine" exec "$container" python -c 'import os; assert os.getuid() == 10001 and not os.path.exists("/run/secrets/build_ca")'
(cd web && LEDGER_IMAGE_TEST=1 npm test)
stop_container
start_container
curl -fsS "$base/api/cases/CL-2048/handoff.md" | grep -F '[E104](#e104)'
echo "The cited handoff survived container replacement."
