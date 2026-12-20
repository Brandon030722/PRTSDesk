#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"/..
export DESK_CHECKS="$PWD/Review"
exec 'Build/值班室验收.app/Contents/MacOS/PRTSDesk' "$@"
