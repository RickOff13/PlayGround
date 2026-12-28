#!/usr/bin/env bash
set -uo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

: "${CAPTURE_URL:?Set CAPTURE_URL}" "${CAPTURE_DIR:?Set CAPTURE_DIR}"
mkdir -p "$CAPTURE_DIR"

run_capture() {
  /usr/bin/time -p node "${RUNTIME_DIR:?}/scripts/default-capture.mjs"
}

if run_capture; then
  if [[ -s "$CAPTURE_DIR/final-desktop.png" && -s "$CAPTURE_DIR/final-mobile.png" ]]; then
    exit 0
  fi
  echo "Capture rendering defect: required screenshots missing or empty." >&2
  exit 1
fi
status=$?
# Navigation and browser launch failures from the runtime wrapper are transient.
if [[ $status -eq 75 ]]; then
  exit 75
fi
exit 1
