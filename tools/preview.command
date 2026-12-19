#!/bin/bash
# Double-click to check the content, start a local web server and open the site in the browser.
cd "$(dirname "$0")/.." || exit 1
python3 tools/build_bundle.py || { echo; read -r -p "Fix the problems above, then press Return to close."; exit 1; }
PORT=8765
echo "Serving the site at http://localhost:$PORT  (close this window to stop)"
( sleep 1; open "http://localhost:$PORT/index.html" ) &
python3 -m http.server "$PORT" --bind 127.0.0.1
