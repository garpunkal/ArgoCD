// Runtime proxy wrapper that adds the KubernetesSandbox env badge (/env-badge.js)
// and /shared-key.json to wall-astro SSR responses WITHOUT modifying the wall-astro repo.
import http from "node:http";
import os from "node:os";
import fs from "node:fs";
import { spawn } from "node:child_process";

const PUBLIC_PORT = Number(process.env.PORT || 4321);
const INTERNAL_PORT = 4322;
const INTERNAL_HOST = "127.0.0.1";

const ENV_NAME = process.env.ENV_NAME || "local";
const ENV_COLOR = process.env.ENV_COLOR || "#38bdf8";
const APP_VERSION = process.env.APP_VERSION || "unknown";
const APP_IMAGE = process.env.APP_IMAGE || "unknown";
const NODE_NAME = process.env.NODE_NAME || "unknown";
const POD_IP = process.env.POD_IP || "unknown";
const POD_NAMESPACE = process.env.POD_NAMESPACE || "unknown";
const SHARED_KEY = process.env.SHARED_KEY || "not-set";
const POD_NAME = os.hostname();
const STARTED_AT = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";
const WALLHAVEN_STATUS = process.env.WALLHAVEN_API_KEY ? "configured" : "public (no key)";
const PIXABAY_STATUS = process.env.PIXABAY_API_KEY ? "configured" : "disabled (no key)";
let DEMO_MSG = "";
try {
  DEMO_MSG = fs.readFileSync("./message.txt", "utf8").trim();
} catch {}

function escapeJs(str) {
  return String(str)
    .replaceAll("\\", "\\\\")
    .replaceAll('"', '\\"')
    .replaceAll("'", "\\'")
    .replaceAll("<", "\\x3c")
    .replaceAll("\n", " ");
}

function buildBadgeJs() {
  const peers = [
    { id: "shared-garpunkal-val", label: "garpunkal", url: `http://garpunkal-${ENV_NAME}.localhost:8000/shared-key.json` },
    { id: "shared-vp-val", label: "videoposter", url: `http://videoposter-${ENV_NAME}.localhost:8000/shared-key.json` },
    { id: "shared-tr-val", label: "textreveal", url: `http://textreveal-${ENV_NAME}.localhost:8000/shared-key.json` },
    { id: "shared-ma-val", label: "mask-animation", url: `http://mask-animation-${ENV_NAME}.localhost:8000/shared-key.json` },
  ];
  const msgHtml = DEMO_MSG
    ? `'<div style="margin-bottom:6px;color:#fde047;font-weight:700;">${escapeJs(DEMO_MSG)}</div>' +`
    : "";
  const peerRows = peers
    .map((p) => `'<div><span style="color:#94a3b8;">Shared Key (${p.label}):</span> <span id="${p.id}" style="color:#94a3b8;">loading...</span></div>' +`)
    .join("\n      ");
  const refreshCalls = peers
    .map((p) => `update("${p.id}", "${escapeJs(p.url)}");`)
    .join("\n    ");
  return `(function () {
  if (document.getElementById("argocd-env-badge")) return;
  var myKey = "${escapeJs(SHARED_KEY)}";
  var badge = document.createElement("div");
  badge.id = "argocd-env-badge";
  badge.style.cssText = "position:fixed;bottom:16px;right:16px;z-index:99999;background:#0f172a;color:#f8fafc;border:2px solid ${escapeJs(ENV_COLOR)};border-radius:10px;padding:12px 16px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.5;box-shadow:0 10px 30px rgba(0,0,0,.55);min-width:340px;max-width:440px;";
  badge.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
        '<span style="background:${escapeJs(ENV_COLOR)};color:#0f172a;font-weight:700;padding:2px 8px;border-radius:999px;text-transform:uppercase;">${escapeJs(ENV_NAME)}</span>' +
        '<span style="color:#e2e8f0;font-weight:700;">${escapeJs(APP_VERSION)}</span>' +
        '<span style="color:#94a3b8;font-size:11px;">${escapeJs(POD_NAMESPACE)}</span>' +
      '</div>' +
      '<button id="env-badge-close" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:14px;padding:0 2px;" title="Hide badge">×</button>' +
    '</div>' +
    ${msgHtml}
    '<div style="word-break:break-all;"><span style="color:#94a3b8;">Image:</span> <span style="color:#38bdf8;">${escapeJs(APP_IMAGE)}</span></div>' +
    '<div><span style="color:#94a3b8;">Node:</span> <span style="color:#e2e8f0;">${escapeJs(NODE_NAME)}</span></div>' +
    '<div><span style="color:#94a3b8;">Pod:</span> <span style="color:#e2e8f0;">${escapeJs(POD_NAME)}</span> <span style="color:#64748b;">(${escapeJs(POD_IP)})</span></div>' +
    '<div><span style="color:#94a3b8;">Started:</span> <span style="color:#e2e8f0;">${escapeJs(STARTED_AT)}</span></div>' +
    '<div><span style="color:#94a3b8;">Wallhaven key:</span> <span style="color:#22d3ee;">${escapeJs(WALLHAVEN_STATUS)}</span></div>' +
    '<div><span style="color:#94a3b8;">Pixabay key:</span> <span style="color:#34d399;">${escapeJs(PIXABAY_STATUS)}</span></div>' +
    '<div style="margin-top:6px;padding-top:6px;border-top:1px solid #334155;">' +
      '<div><span style="color:#94a3b8;">Shared Key (wall-astro):</span> <span style="color:#e879f9;font-weight:700;">' + myKey + '</span></div>' +
      ${peerRows}
    '</div>';
  document.body.appendChild(badge);
  var btn = document.getElementById("env-badge-close");
  if (btn) btn.onclick = function () { badge.remove(); };

  function update(id, url) {
    fetch(url, { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) {
          var el = document.getElementById(id);
          if (el) { el.textContent = "not in ${escapeJs(ENV_NAME)}"; el.style.color = "#64748b"; }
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
        if (el) { el.textContent = "not in ${escapeJs(ENV_NAME)}"; el.style.color = "#64748b"; }
      });
  }
  function refresh() {
    ${refreshCalls}
  }
  refresh();
  setInterval(refresh, 3000);
})();
`;
}

// Start the unmodified wall-astro standalone server on localhost:4322
const child = spawn("node", ["./dist/server/entry.mjs"], {
  env: { ...process.env, HOST: INTERNAL_HOST, PORT: String(INTERNAL_PORT) },
  stdio: "inherit",
});
child.on("exit", (code) => process.exit(code ?? 1));
process.on("SIGTERM", () => child.kill("SIGTERM"));
process.on("SIGINT", () => child.kill("SIGINT"));

const server = http.createServer((req, res) => {
  if (req.url && req.url.startsWith("/shared-key.json")) {
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
    });
    res.end(JSON.stringify({ sharedKey: SHARED_KEY, pod: POD_NAME, env: ENV_NAME, startedAt: STARTED_AT }));
    return;
  }

  if (req.url && req.url.startsWith("/env-badge.js")) {
    res.writeHead(200, {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(buildBadgeJs());
    return;
  }

  const headers = { ...req.headers };
  delete headers["accept-encoding"];

  const proxyReq = http.request(
    {
      hostname: INTERNAL_HOST,
      port: INTERNAL_PORT,
      path: req.url,
      method: req.method,
      headers,
    },
    (proxyRes) => {
      const contentType = String(proxyRes.headers["content-type"] || "");
      const isHtml = contentType.includes("text/html") && req.method === "GET";

      if (!isHtml) {
        res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
        proxyRes.pipe(res);
        return;
      }

      const chunks = [];
      proxyRes.on("data", (c) => chunks.push(c));
      proxyRes.on("end", () => {
        let html = Buffer.concat(chunks).toString("utf8");
        const tag = `<script src="/env-badge.js" defer></script>`;
        if (html.includes("</body>")) {
          html = html.replace("</body>", `${tag}</body>`);
        } else {
          html += tag;
        }
        const outHeaders = { ...proxyRes.headers };
        delete outHeaders["content-length"];
        delete outHeaders["content-encoding"];
        res.writeHead(proxyRes.statusCode || 200, outHeaders);
        res.end(html, "utf8");
      });
    }
  );

  proxyReq.on("error", (err) => {
    res.writeHead(502, { "Content-Type": "text/plain" });
    res.end(`Upstream wall-astro starting: ${err.message}`);
  });

  req.pipe(proxyReq);
});

server.listen(PUBLIC_PORT, "0.0.0.0", () => {
  console.log(`[badge-proxy] listening on 0.0.0.0:${PUBLIC_PORT} -> ${INTERNAL_HOST}:${INTERNAL_PORT}`);
});
