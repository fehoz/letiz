#!/bin/sh
# runs the example and compares it with the stored report
cd "$(dirname "$0")/.." || exit 2
( node fakerows.mjs users.schema.json -n 3 -f csv --seed 7
) 2>&1 | diff - tests/expected.txt && echo ok
