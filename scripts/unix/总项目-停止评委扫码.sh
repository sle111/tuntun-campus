#!/bin/sh
cd "$(dirname "$0")/../.." || exit 1
exec node app/scan-campus.cjs --stop
