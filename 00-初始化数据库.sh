#!/bin/sh
set -eu
cd "$(dirname "$0")/"
exec node db-init.cjs "$@"
