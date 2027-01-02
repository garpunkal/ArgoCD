#!/bin/sh
set -e

ENV_NAME="${ENV_NAME:-local}"
ENV_COLOR="${ENV_COLOR:-#38bdf8}"
APP_VERSION="${APP_VERSION:-unknown}"
APP_IMAGE="${APP_IMAGE:-unknown}"
NODE_NAME="${NODE_NAME:-unknown}"
POD_IP="${POD_IP:-unknown}"
POD_NAMESPACE="${POD_NAMESPACE:-unknown}"
SHARED_KEY="${SHARED_KEY:-not-set}"
POD_NAME="$(hostname)"
STARTED_AT="$(date -u '+%Y-%m-%d %H:%M:%S UTC')"
DEMO_MSG="$(tr -d '\r\n' < /message.txt 2>/dev/null | sed "s/'/\\\\'/g" || echo '')"

cat <<EOF > /usr/local/apache2/htdocs/shared-key.json
{"sharedKey":"${SHARED_KEY}","pod":"${POD_NAME}","env":"${ENV_NAME}","startedAt":"${STARTED_AT}"}
EOF

sed -i 's/^#LoadModule headers_module/LoadModule headers_module/' /usr/local/apache2/conf/httpd.conf
cat <<'EOF' > /usr/local/apache2/conf/extra/sandbox-headers.conf
<Location "/shared-key.json">
    Header always set Access-Control-Allow-Origin "*"
    Header always set Cache-Control "no-store"
</Location>
EOF
if ! grep -q "sandbox-headers.conf" /usr/local/apache2/conf/httpd.conf; then
  printf '\nInclude conf/extra/sandbox-headers.conf\n' >> /usr/local/apache2/conf/httpd.conf
fi

cat <<EOF > /usr/local/apache2/htdocs/env-badge.js
(function () {
  if (document.getElementById("argocd-env-badge")) return;
  var myKey = "${SHARED_KEY}";
  var badge = document.createElement("div");
  badge.id = "argocd-env-badge";
  badge.style.cssText = "position:fixed;bottom:16px;right:16px;z-index:99999;background:#0f172a;color:#f8fafc;border:2px solid ${ENV_COLOR};border-radius:10px;padding:12px 16px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.5;box-shadow:0 10px 30px rgba(0,0,0,.55);min-width:340px;max-width:440px;";
  badge.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
        '<span style="background:${ENV_COLOR};color:#0f172a;font-weight:700;padding:2px 8px;border-radius:999px;text-transform:uppercase;">${ENV_NAME}</span>' +
        '<span style="color:#e2e8f0;font-weight:700;">${APP_VERSION}</span>' +
        '<span style="color:#94a3b8;font-size:11px;">${POD_NAMESPACE}</span>' +
      '</div>' +
      '<button id="env-badge-close" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:14px;padding:0 2px;" title="Hide badge">×</button>' +
    '</div>' +
    ('${DEMO_MSG}' ? '<div style="margin-bottom:6px;color:#fde047;font-weight:700;">${DEMO_MSG}</div>' : '') +
    '<div style="word-break:break-all;"><span style="color:#94a3b8;">Image:</span> <span style="color:#38bdf8;">${APP_IMAGE}</span></div>' +
    '<div><span style="color:#94a3b8;">Node:</span> <span style="color:#e2e8f0;">${NODE_NAME}</span></div>' +
    '<div><span style="color:#94a3b8;">Pod:</span> <span style="color:#e2e8f0;">${POD_NAME}</span> <span style="color:#64748b;">(${POD_IP})</span></div>' +
    '<div><span style="color:#94a3b8;">Started:</span> <span style="color:#e2e8f0;">${STARTED_AT}</span></div>' +
    '<div style="margin-top:6px;padding-top:6px;border-top:1px solid #334155;">' +
      '<div><span style="color:#94a3b8;">Shared Key (garpunkal):</span> <span style="color:#e879f9;font-weight:700;">' + myKey + '</span></div>' +
      '<div><span style="color:#94a3b8;">Shared Key (wall-astro):</span> <span id="shared-wall-astro-val" style="color:#94a3b8;">loading...</span></div>' +
      '<div><span style="color:#94a3b8;">Shared Key (videoposter):</span> <span id="shared-videoposter-val" style="color:#94a3b8;">loading...</span></div>' +
      '<div><span style="color:#94a3b8;">Shared Key (textreveal):</span> <span id="shared-textreveal-val" style="color:#94a3b8;">loading...</span></div>' +
      '<div><span style="color:#94a3b8;">Shared Key (mask-animation):</span> <span id="shared-mask-animation-val" style="color:#94a3b8;">loading...</span></div>' +
    '</div>';
  document.body.appendChild(badge);
  var btn = document.getElementById("env-badge-close");
  if (btn) btn.onclick = function () { badge.remove(); };

  function update(id, url) {
    fetch(url, { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) {
          var el = document.getElementById(id);
          if (el) { el.textContent = "not in ${ENV_NAME}"; el.style.color = "#64748b"; }
          return null;
        }
        return r.json();
      })
      .then(function (data) {
        if (!data) return;
        var el = document.getElementById(id);
        if (!el) return;
        var match = data.sharedKey === myKey;
        el.textContent = data.sharedKey + (match ? " (MATCH)" : " (SYNCING)");
        el.style.color = match ? "#4ade80" : "#fbbf24";
        el.style.fontWeight = "700";
      })
      .catch(function () {
        var el = document.getElementById(id);
        if (el) { el.textContent = "not in ${ENV_NAME}"; el.style.color = "#64748b"; }
      });
  }
  function refresh() {
    update("shared-wall-astro-val", "http://wall-${ENV_NAME}.localhost:8000/shared-key.json");
    update("shared-videoposter-val", "http://videoposter-${ENV_NAME}.localhost:8000/shared-key.json");
    update("shared-textreveal-val", "http://textreveal-${ENV_NAME}.localhost:8000/shared-key.json");
    update("shared-mask-animation-val", "http://mask-animation-${ENV_NAME}.localhost:8000/shared-key.json");
  }
  refresh();
  setInterval(refresh, 3000);
})();
EOF

INDEX="/usr/local/apache2/htdocs/index.html"
if [ -f "$INDEX" ]; then
  if ! grep -q "env-badge.js" "$INDEX"; then
    printf '\n<script src="/env-badge.js?t=%s"></script>\n' "$(date +%s)" >> "$INDEX"
  fi
fi

exec httpd-foreground
