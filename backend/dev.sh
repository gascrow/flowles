export CORS_ALLOW_ORIGIN="http://localhost:3000;http://127.0.0.1:3000;http://localhost:5173;http://localhost:8080"
PORT="${PORT:-8080}"

if [ -f ".venv/bin/uvicorn" ]; then
  UVICORN_CMD=".venv/bin/uvicorn"
elif [ -f "../backend/.venv/bin/uvicorn" ]; then
  UVICORN_CMD="../backend/.venv/bin/uvicorn"
else
  UVICORN_CMD="uvicorn"
fi

# Loopback only: the browser talks to Next (:3000), which proxies here. Set HOST=0.0.0.0 to expose deliberately.
$UVICORN_CMD flowles.main:app --port $PORT --host "${HOST:-127.0.0.1}" --forwarded-allow-ips "${FORWARDED_ALLOW_IPS:-*}" --ws-per-message-deflate "${UVICORN_WS_PER_MESSAGE_DEFLATE:-true}" --reload
