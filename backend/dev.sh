export CORS_ALLOW_ORIGIN="http://localhost:3000;http://127.0.0.1:3000;http://localhost:5173;http://localhost:8080"
PORT="${PORT:-8080}"
uvicorn flowles.main:app --port $PORT --host 0.0.0.0 --forwarded-allow-ips "${FORWARDED_ALLOW_IPS:-*}" --ws-per-message-deflate "${UVICORN_WS_PER_MESSAGE_DEFLATE:-true}" --reload
