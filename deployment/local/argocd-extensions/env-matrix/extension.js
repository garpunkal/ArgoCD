// Argo CD System-Level UI Extension: Environments Matrix
// Shows all sites x (QA / UAT / PROD) with live sync, health, image tag, and clickable :8000 links.
// Zero build step — uses Argo CD's bundled window.React and authenticated /api/v1/applications.
((window) => {
  const React = window.React;
  const h = React.createElement;

  const ENVS = ["qa", "uat", "prod"];
  const ENV_META = {
    qa: { label: "QA", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.12)" },
    uat: { label: "UAT", color: "#38bdf8", bg: "rgba(56, 189, 248, 0.12)" },
    prod: { label: "PROD", color: "#10b981", bg: "rgba(16, 185, 129, 0.12)" },
  };

  function statusColor(status) {
    if (status === "Healthy" || status === "Synced") return "#10b981";
    if (status === "Progressing") return "#38bdf8";
    if (status === "OutOfSync" || status === "Suspended") return "#f59e0b";
    if (status === "Degraded" || status === "Missing") return "#ef4444";
    return "#64748b";
  }

  function extractTag(app) {
    const imgs = app?.status?.summary?.images || [];
    if (imgs.length === 0) return "—";
    const first = imgs[0];
    const idx = first.lastIndexOf(":");
    return idx >= 0 ? first.slice(idx + 1) : first;
  }

  function extractUrl(app) {
    const urls = app?.status?.summary?.externalURLs || [];
    if (urls.length === 0) return null;
    const u = urls[0];
    try {
      const parsed = new URL(u);
      return `http://${parsed.hostname}:8000/`;
    } catch {
      return u;
    }
  }

  function pill(text, color) {
    return h(
      "span",
      {
        style: {
          display: "inline-block",
          padding: "2px 8px",
          borderRadius: "999px",
          fontSize: "11px",
          fontWeight: 700,
          color: color,
          border: `1px solid ${color}`,
          background: "rgba(15, 23, 42, 0.45)",
          whiteSpace: "nowrap",
        },
      },
      text
    );
  }

  function EnvMatrixPage() {
    const [apps, setApps] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    const [updatedAt, setUpdatedAt] = React.useState(null);

    const load = React.useCallback(async () => {
      try {
        const res = await fetch("/api/v1/applications", { credentials: "include" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setApps(data.items || []);
        setError(null);
        setUpdatedAt(new Date().toLocaleTimeString());
      } catch (err) {
        setError(String(err));
      } finally {
        setLoading(false);
      }
    }, []);

    React.useEffect(() => {
      load();
      const id = setInterval(load, 10000);
      return () => clearInterval(id);
    }, [load]);

    // Group apps by label `app` -> env (`qa`, `uat`, `prod`)
    const sitesMap = {};
    let healthyCount = 0;
    let syncedCount = 0;
    let issueCount = 0;

    for (const app of apps) {
      const site = app?.metadata?.labels?.app || app?.metadata?.name?.replace(/-(qa|uat|prod)$/, "");
      const env = app?.metadata?.labels?.env || (app?.metadata?.name?.match(/-(qa|uat|prod)$/) || [])[1];
      const health = app?.status?.health?.status || "Unknown";
      const sync = app?.status?.sync?.status || "Unknown";
      if (health === "Healthy") healthyCount++;
      else issueCount++;
      if (sync === "Synced") syncedCount++;
      if (!env) continue;
      if (!sitesMap[site]) sitesMap[site] = {};
      sitesMap[site][env] = app;
    }

    const siteNames = Object.keys(sitesMap).sort();

    const statCard = (label, value, color) =>
      h(
        "div",
        {
          style: {
            background: "#0f172a",
            border: `1px solid ${color}`,
            borderRadius: "10px",
            padding: "12px 18px",
            minWidth: "140px",
          },
        },
        h("div", { style: { fontSize: "11px", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.06em" } }, label),
        h("div", { style: { fontSize: "24px", fontWeight: 800, color: color, marginTop: "2px" } }, String(value))
      );

    return h(
      "div",
      {
        style: {
          padding: "28px 32px",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
          background: "#020617",
          color: "#f8fafc",
          minHeight: "100vh",
        },
      },
      // Header
      h(
        "div",
        { style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "24px" } },
        h(
          "div",
          null,
          h("h1", { style: { margin: 0, fontSize: "24px", fontWeight: 800, color: "#f8fafc" } }, "Environments Matrix"),
          h(
            "div",
            { style: { fontSize: "13px", color: "#94a3b8", marginTop: "4px" } },
            `Live view across ${siteNames.length} sites × QA / UAT / PROD` + (updatedAt ? ` · Updated ${updatedAt}` : "")
          )
        ),
        h(
          "div",
          { style: { display: "flex", gap: "10px" } },
          h(
            "a",
            {
              href: "http://localhost:8088",
              target: "_blank",
              rel: "noreferrer",
              style: {
                padding: "8px 14px",
                borderRadius: "8px",
                background: "#1e293b",
                color: "#38bdf8",
                border: "1px solid #334155",
                textDecoration: "none",
                fontWeight: 600,
                fontSize: "13px",
              },
            },
            "Open Kargo ↗"
          ),
          h(
            "button",
            {
              onClick: load,
              style: {
                padding: "8px 14px",
                borderRadius: "8px",
                background: "#0284c7",
                color: "#ffffff",
                border: "none",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "13px",
              },
            },
            "Refresh"
          )
        )
      ),
      // Summary row
      h(
        "div",
        { style: { display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "24px" } },
        statCard("Total Apps", apps.length, "#38bdf8"),
        statCard("Healthy", healthyCount, "#10b981"),
        statCard("Synced", syncedCount, "#a78bfa"),
        statCard("Issues / Roll", issueCount, issueCount > 0 ? "#f59e0b" : "#475569")
      ),
      error &&
        h(
          "div",
          { style: { padding: "12px 16px", background: "#450a0a", border: "1px solid #ef4444", borderRadius: "8px", color: "#fecaca", marginBottom: "16px" } },
          `Failed to load applications: ${error}`
        ),
      loading
        ? h("div", { style: { color: "#94a3b8" } }, "Loading applications…")
        : h(
            "div",
            { style: { overflowX: "auto", borderRadius: "12px", border: "1px solid #1e293b", background: "#0f172a" } },
            h(
              "table",
              { style: { width: "100%", borderCollapse: "collapse", minWidth: "780px" } },
              h(
                "thead",
                null,
                h(
                  "tr",
                  { style: { borderBottom: "1px solid #1e293b" } },
                  h("th", { style: { textAlign: "left", padding: "14px 18px", fontSize: "12px", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.06em" } }, "Site"),
                  ...ENVS.map((env) =>
                    h(
                      "th",
                      {
                        key: env,
                        style: {
                          textAlign: "left",
                          padding: "14px 18px",
                          fontSize: "12px",
                          fontWeight: 800,
                          color: ENV_META[env].color,
                          background: ENV_META[env].bg,
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          borderLeft: "1px solid #1e293b",
                        },
                      },
                      ENV_META[env].label
                    )
                  )
                )
              ),
              h(
                "tbody",
                null,
                ...siteNames.map((site) =>
                  h(
                    "tr",
                    { key: site, style: { borderTop: "1px solid #1e293b" } },
                    h(
                      "td",
                      { style: { padding: "16px 18px", fontWeight: 700, fontSize: "15px", color: "#f8fafc", whiteSpace: "nowrap" } },
                      site
                    ),
                    ...ENVS.map((env) => {
                      const app = sitesMap[site][env];
                      if (!app) {
                        return h("td", { key: env, style: { padding: "16px 18px", color: "#475569", borderLeft: "1px solid #1e293b" } }, "—");
                      }
                      const health = app?.status?.health?.status || "Unknown";
                      const sync = app?.status?.sync?.status || "Unknown";
                      const tag = extractTag(app);
                      const openUrl = extractUrl(app);
                      return h(
                        "td",
                        { key: env, style: { padding: "14px 18px", borderLeft: "1px solid #1e293b", verticalAlign: "top" } },
                        h(
                          "div",
                          { style: { display: "flex", flexDirection: "column", gap: "8px" } },
                          h(
                            "div",
                            { style: { display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" } },
                            pill(health, statusColor(health)),
                            pill(sync, statusColor(sync))
                          ),
                          h(
                            "div",
                            { style: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "12px", color: "#e2e8f0" } },
                            tag
                          ),
                          h(
                            "div",
                            { style: { display: "flex", gap: "12px", fontSize: "12px" } },
                            h(
                              "a",
                              {
                                href: `/applications/argocd/${app.metadata.name}`,
                                style: { color: "#94a3b8", textDecoration: "none", fontWeight: 600 },
                              },
                              "Inspect →"
                            ),
                            openUrl &&
                              h(
                                "a",
                                {
                                  href: openUrl,
                                  target: "_blank",
                                  rel: "noreferrer",
                                  style: { color: ENV_META[env].color, textDecoration: "none", fontWeight: 700 },
                                },
                                "Open ↗"
                              )
                          )
                        )
                      );
                    })
                  )
                )
              )
            )
          )
    );
  }

  window.extensionsAPI.registerSystemLevelExtension(
    EnvMatrixPage,
    "Environments",
    "/env-matrix",
    "fa-th-large"
  );

  // #4: Resource-level "Secrets Status" tab on every ExternalSecret (never shows secret values)
  function SecretsStatusTab(props) {
    const res = props.resource || {};
    const spec = res.spec || {};
    const status = res.status || {};
    const cond = (status.conditions || []).find((c) => c.type === "Ready") || {};
    const isSynced = cond.reason === "SecretSynced" && cond.status === "True";
    const color = isSynced ? "#10b981" : "#ef4444";
    const data = spec.data || [];
    const lastSync = status.refreshTime ? new Date(status.refreshTime).toLocaleString() : "—";

    const row = (label, value, valColor) =>
      h(
        "div",
        { style: { display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid #1e293b", gap: "16px" } },
        h("span", { style: { color: "#94a3b8", fontSize: "13px" } }, label),
        h("span", { style: { color: valColor || "#f8fafc", fontWeight: 600, fontSize: "13px", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" } }, String(value))
      );

    return h(
      "div",
      { style: { padding: "24px", background: "#0f172a", borderRadius: "12px", border: `1px solid ${color}`, color: "#f8fafc", maxWidth: "720px" } },
      h(
        "div",
        { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" } },
        h("h2", { style: { margin: 0, fontSize: "18px", fontWeight: 800 } }, "Infisical Cloud Secrets Status"),
        pill(cond.reason || "Unknown", color)
      ),
      row("SecretStore", `${spec.secretStoreRef?.name || "—"} (${spec.secretStoreRef?.kind || "SecretStore"})`),
      row("Target K8s Secret", spec.target?.name || "—"),
      row("Refresh Interval", spec.refreshInterval || "—"),
      row("Last Synced", lastSync),
      row("Status Message", cond.message || "—", color),
      h(
        "div",
        { style: { marginTop: "18px" } },
        h("div", { style: { fontSize: "12px", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "8px" } }, `Synced Keys (${data.length}) — values hidden`),
        h(
          "div",
          { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
          ...data.map((d) => pill(d.secretKey || "—", "#38bdf8"))
        )
      )
    );
  }

  window.extensionsAPI.registerResourceExtension(
    SecretsStatusTab,
    "external-secrets.io",
    "ExternalSecret",
    "Secrets Status",
    { icon: "fa-key" }
  );
})(window);
