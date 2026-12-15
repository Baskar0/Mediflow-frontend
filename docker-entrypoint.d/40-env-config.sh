#!/bin/sh
set -eu

if [ -n "${VITE_API_BASE_URL:-}" ]; then
  escaped_url=$(printf '%s' "$VITE_API_BASE_URL" | sed 's/\\/\\\\/g; s/"/\\"/g')
  cat <<EOF > /usr/share/nginx/html/env-config.js
window.__MEDIFLOW_CONFIG__ = {
  API_BASE_URL: "${escaped_url}"
};
EOF
fi
