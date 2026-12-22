#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -d frontend/node_modules ]]; then npm --prefix frontend ci; fi
mvn -q -f backend/pom.xml test-compile exec:java -Dexec.mainClass=com.subsave.support.LocalDevelopment -Dexec.classpathScope=test &
subsave_backend_pid=$!
trap 'kill "$subsave_backend_pid" 2>/dev/null || true' EXIT INT TERM
API_PROXY=http://localhost:18080 npm --prefix frontend run dev
