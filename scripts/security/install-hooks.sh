#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
git config core.hooksPath .githooks
chmod +x .githooks/pre-commit .githooks/pre-push
printf '%s
' 'Installed local pre-commit and pre-push publication checks.'
