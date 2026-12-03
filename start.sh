#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/backend"
echo "=== LEARNOVA: setting up backend (first run takes ~1 min) ==="
[ -d .venv ] || python3 -m venv .venv
source .venv/bin/activate
pip install -q -r requirements.txt
echo "=== Open http://localhost:8000 ==="
(sleep 3; (xdg-open http://localhost:8000 || open http://localhost:8000) >/dev/null 2>&1) &
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
