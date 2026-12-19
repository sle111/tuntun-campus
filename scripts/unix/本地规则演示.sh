#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
export SAIG_LOCAL_RULES=1
exec node start.cjs "$@"
