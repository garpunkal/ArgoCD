#!/bin/sh
set -e

ENV_NAME="${ENV_NAME:-local}"
ENV_COLOR="${ENV_COLOR:-#38bdf8}"
APP_VERSION="${APP_VERSION:-v2}"
APP_SECRET="${APP_SECRET:-not-set}"
POD_NAME="$(hostname)"
STARTED_AT="$(date -u '+%Y-%m-%d %H:%M:%S UTC')"

# Write runtime env/secret badge as JS (works on any HTML file size, including minified Astro output)
cat <<EOF > /usr/share/nginx/html/env-badge.js
(function () {
  var badge = document.createElement("div");
  badge.id = "argocd-env-badge";
  badge.style.cssText = "position:fixed;bottom:16px;right:16px;z-index:99999;background:#0f172a;color:#f8fafc;border:2px solid ${ENV_COLOR};border-radius:10px;padding:12px 16px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.5;box-shadow:0 10px 30px rgba(0,0,0,.55);max-width:360px;";
  badge.innerHTML =
    '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">' +
      '<span style="background:${ENV_COLOR};color:#0f172a;font-weight:700;padding:2px 8px;border-radius:999px;text-transform:uppercase;">${ENV_NAME}</span>' +
      '<span style="color:#e2e8f0;font-weight:700;">${APP_VERSION}</span>' +
      '<span style="color:#94a3b8;">Argo CD + Helm</span>' +
    '</div>' +
    '<div><span style="color:#94a3b8;">Pod:</span> <span style="color:#e2e8f0;">${POD_NAME}</span></div>' +
    '<div><span style="color:#94a3b8;">Started:</span> <span style="color:#e2e8f0;">${STARTED_AT}</span></div>' +
    '<div><span style="color:#94a3b8;">Secret:</span> <span style="color:${ENV_COLOR};font-weight:700;">${APP_SECRET}</span></div>';
  document.body.appendChild(badge);
})();
EOF

INDEX="/usr/share/nginx/html/index.html"
if [ -f "$INDEX" ]; then
  # Only append once if container restarts
  if ! grep -q "env-badge.js" "$INDEX"; then
    printf '\n<script src="/env-badge.js?t=%s"></script>\n' "$(date +%s)" >> "$INDEX"
  fi
fi

exec nginx -g "daemon off;"
