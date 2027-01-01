// Argo CD UI Extension: Environments Matrix + Secrets Status + Release & Security Tabs
// Themed with the garpunkal.dev/colours palette.
// Zero build step — uses Argo CD's bundled window.React and authenticated /api/v1/applications.
((window) => {
  const React = window.React;
  const h = React.createElement;

  const THEME = {
    bg: "#0a1017",
    surface: "#131f2b",
    elevated: "#172736",
    hover: "#1f3245",
    border: "#263e54",
    teal: "#077da0",
    gold: "#e3b440",
    text: "#e5e7eb",
    muted: "#9ca3af",
    ok: "#10b981",
    err: "#ef4444",
  };

  const ENVS = ["qa", "uat", "prod"];
  const ENV_META = {
    qa: { label: "QA", color: THEME.text, bg: THEME.elevated },
    uat: { label: "UAT", color: THEME.text, bg: THEME.elevated },
    prod: { label: "PROD", color: THEME.text, bg: THEME.elevated },
  };

  const REPO_URL = "https://github.com/garpunkal/KubernetesSandbox";
  const GHCR_PKG_BASE = "https://github.com/users/garpunkal/packages/container/package";
  const KARGO_UI_BASE = "http://localhost:8088";

  function kargoProjectUrl(site) {
    return `${KARGO_UI_BASE}/project/${encodeURIComponent(site)}`;
  }

  function statusColor(status) {
    if (status === "Healthy" || status === "Synced") return THEME.ok;
    if (status === "Progressing") return THEME.teal;
    if (status === "OutOfSync" || status === "Suspended") return THEME.gold;
    if (status === "Degraded" || status === "Missing") return THEME.err;
    return THEME.muted;
  }

  function extractImage(app) {
    const imgs = app?.status?.summary?.images || [];
    return imgs.length > 0 ? imgs[0] : "";
  }

  function extractTag(app) {
    const first = extractImage(app);
    if (!first) return "—";
    const idx = first.lastIndexOf(":");
    return idx >= 0 ? first.slice(idx + 1) : first;
  }

  function extractPkgName(app) {
    const first = extractImage(app);
    const match = first.match(/\/([^/:]+)(?::|$)/);
    return match ? match[1] : "";
  }

  function extractUrl(app) {
    const urls = app?.status?.summary?.externalURLs || [];
    if (urls.length === 0) return null;
    try {
      const parsed = new URL(urls[0]);
      return `http://${parsed.hostname}:8000/`;
    } catch {
      return urls[0];
    }
  }

  function pill(text, color, extraStyle) {
    return h(
      "span",
      {
        style: Object.assign(
          {
            display: "inline-block",
            padding: "2px 8px",
            borderRadius: "999px",
            fontSize: "11px",
            fontWeight: 700,
            color: color,
            border: `1px solid ${color}`,
            background: "rgba(10, 16, 23, 0.65)",
            whiteSpace: "nowrap",
          },
          extraStyle || {}
        ),
      },
      text
    );
  }

  function linkBtn(label, href, color) {
    return h(
      "a",
      {
        href,
        target: "_blank",
        rel: "noreferrer",
        style: {
          padding: "7px 12px",
          borderRadius: "8px",
          background: THEME.elevated,
          color: color || THEME.teal,
          border: `1px solid ${THEME.border}`,
          textDecoration: "none",
          fontWeight: 600,
          fontSize: "12px",
          whiteSpace: "nowrap",
        },
      },
      label
    );
  }

  function EnvMatrixPage() {
    const [apps, setApps] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    const [updatedAt, setUpdatedAt] = React.useState(null);
    const [search, setSearch] = React.useState("");
    const [filter, setFilter] = React.useState("all"); // all | issues
    const [syncing, setSyncing] = React.useState({});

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

    // #1: One-click Sync directly from any cell (with confirmation on PROD)
    const triggerSync = React.useCallback(
      async (appName, env) => {
        if (env === "prod") {
          const ok = window.confirm(`Trigger manual Argo CD sync for PROD app "${appName}"?`);
          if (!ok) return;
        }
        setSyncing((prev) => Object.assign({}, prev, { [appName]: true }));
        try {
          const res = await fetch(`/api/v1/applications/${encodeURIComponent(appName)}/sync`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prune: false, dryRun: false }),
          });
          if (!res.ok) throw new Error(`Sync failed (HTTP ${res.status})`);
          setTimeout(load, 1500);
        } catch (err) {
          setError(`${appName}: ${err.message}`);
        } finally {
          setSyncing((prev) => Object.assign({}, prev, { [appName]: false }));
        }
      },
      [load]
    );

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

    const allSiteNames = Object.keys(sitesMap).sort();

    const q = search.trim().toLowerCase();
    const visibleSites = allSiteNames.filter((site) => {
      if (q && !site.toLowerCase().includes(q)) return false;
      if (filter === "issues") {
        return ENVS.some((env) => {
          const a = sitesMap[site][env];
          if (!a) return false;
          return a?.status?.health?.status !== "Healthy" || a?.status?.sync?.status !== "Synced";
        });
      }
      return true;
    });

    const MATRIX_CSS = `
      .em-root {
        padding: 28px 32px 48px;
        font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
        background: ${THEME.bg};
        color: ${THEME.text};
        min-height: 100vh;
      }
      @keyframes em-pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.35; }
      }
      .em-live-dot {
        display: inline-block;
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: ${THEME.ok};
        margin-right: 6px;
        animation: em-pulse 2.2s ease-in-out infinite;
        vertical-align: middle;
      }
      .em-stat-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
        gap: 12px;
        margin-bottom: 20px;
      }
      .em-stat {
        background: ${THEME.surface};
        border: 1px solid ${THEME.border};
        border-radius: 12px;
        padding: 14px 18px;
        transition: border-color 0.15s ease, transform 0.15s ease;
      }
      .em-stat--clickable { cursor: pointer; }
      .em-stat--clickable:hover { border-color: ${THEME.teal}; transform: translateY(-1px); }
      .em-search {
        padding: 8px 13px;
        border-radius: 8px;
        background: ${THEME.surface};
        color: ${THEME.text};
        border: 1px solid ${THEME.border};
        font-size: 13px;
        min-width: 240px;
        outline: none;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .em-search:focus {
        border-color: ${THEME.teal};
        box-shadow: 0 0 0 2px rgba(7, 125, 160, 0.25);
      }
      .em-row {
        border-top: 1px solid ${THEME.border};
        transition: background 0.15s ease;
      }
      .em-row:hover {
        background: rgba(31, 50, 69, 0.35);
      }
      .em-site-link {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 11px;
        border-radius: 8px;
        font-size: 14px;
        font-weight: 700;
        color: #7dd3fc;
        background: rgba(7, 125, 160, 0.14);
        border: 1px solid rgba(7, 125, 160, 0.55);
        text-decoration: none;
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.15s ease;
      }
      .em-site-link:hover {
        background: rgba(7, 125, 160, 0.30);
        border-color: #38bdf8;
        color: #ffffff;
        transform: translateX(1px);
      }
      .em-kargo-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 10px;
        border-radius: 6px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.02em;
        color: ${THEME.gold};
        background: rgba(227, 180, 64, 0.10);
        border: 1px solid rgba(227, 180, 64, 0.45);
        text-decoration: none;
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
      }
      .em-kargo-btn:hover {
        background: rgba(227, 180, 64, 0.24);
        border-color: ${THEME.gold};
        color: #fef08a;
      }
      .em-behind-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 8px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: ${THEME.gold};
        background: rgba(227, 180, 64, 0.12);
        border: 1px solid rgba(227, 180, 64, 0.38);
      }
      .em-tag-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        align-self: flex-start;
        padding: 3px 9px;
        border-radius: 6px;
        background: ${THEME.bg};
        border: 1px solid ${THEME.border};
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 12px;
        font-weight: 600;
        color: ${THEME.text};
      }
      .em-tag-chip--behind {
        border-color: rgba(227, 180, 64, 0.55);
        color: #fde68a;
      }
      .em-pill-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 10px;
        border-radius: 6px;
        font-size: 11px;
        font-weight: 700;
        text-decoration: none;
        cursor: pointer;
        background: ${THEME.elevated};
        color: ${THEME.text};
        border: 1px solid ${THEME.border};
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
      }
      .em-pill-btn:hover {
        background: ${THEME.hover};
        border-color: #7dd3fc;
        color: #ffffff;
      }
      .em-pill-btn--open {
        color: #7dd3fc;
        background: rgba(7, 125, 160, 0.15);
        border-color: rgba(7, 125, 160, 0.55);
      }
      .em-pill-btn--open:hover {
        background: ${THEME.teal};
        border-color: #38bdf8;
        color: #ffffff;
      }
      .em-pill-btn--prod-sync {
        border-color: rgba(227, 180, 64, 0.45);
        color: #fde68a;
      }
      .em-pill-btn--prod-sync:hover {
        border-color: ${THEME.gold};
        background: rgba(227, 180, 64, 0.18);
        color: #ffffff;
      }
      .em-pill-btn:disabled {
        opacity: 0.6;
        cursor: wait;
      }
    `;

    const statCard = (label, value, color, onClick) =>
      h(
        "div",
        {
          className: "em-stat" + (onClick ? " em-stat--clickable" : ""),
          onClick,
          style: { borderTop: `3px solid ${color}` },
        },
        h("div", { style: { fontSize: "11px", color: THEME.muted, textTransform: "uppercase", letterSpacing: "0.06em" } }, label),
        h("div", { style: { fontSize: "26px", fontWeight: 800, color: color, marginTop: "4px", lineHeight: 1.1 } }, String(value))
      );

    const filterBtn = (key, label) => {
      const active = filter === key;
      return h(
        "button",
        {
          onClick: () => setFilter(key),
          style: {
            padding: "8px 14px",
            borderRadius: "8px",
            background: active ? THEME.teal : THEME.elevated,
            color: active ? "#ffffff" : THEME.text,
            border: `1px solid ${active ? "#38bdf8" : THEME.border}`,
            cursor: "pointer",
            fontWeight: 700,
            fontSize: "12px",
          },
        },
        label
      );
    };

    return h(
      "div",
      { className: "em-root" },
      h("style", null, MATRIX_CSS),
      // Header
      h(
        "div",
        { style: { display: "flex", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: "14px", marginBottom: "22px" } },
        h(
          "div",
          null,
          h("h1", { style: { margin: 0, fontSize: "26px", fontWeight: 800, color: "#ffffff", letterSpacing: "-0.01em" } }, "Environments Matrix"),
          h(
            "div",
            { style: { fontSize: "13px", color: THEME.muted, marginTop: "5px", display: "flex", alignItems: "center", flexWrap: "wrap", gap: "4px" } },
            h("span", { className: "em-live-dot" }),
            `Live across ${allSiteNames.length} sites × QA / UAT / PROD` + (updatedAt ? ` · Updated ${updatedAt}` : "")
          )
        ),
        h(
          "div",
          { style: { display: "flex", gap: "10px", alignItems: "center" } },
          h(
            "a",
            {
              href: KARGO_UI_BASE,
              target: "_blank",
              rel: "noreferrer",
              className: "em-kargo-btn",
              style: { padding: "8px 14px", fontSize: "12px", borderRadius: "8px" },
            },
            "Open Kargo ↗"
          ),
          h(
            "button",
            {
              onClick: load,
              style: {
                padding: "8px 15px",
                borderRadius: "8px",
                background: THEME.teal,
                color: "#ffffff",
                border: "1px solid #38bdf8",
                cursor: "pointer",
                fontWeight: 700,
                fontSize: "12px",
              },
            },
            "Refresh"
          )
        )
      ),
      // Summary row
      h(
        "div",
        { className: "em-stat-grid" },
        statCard("Total Apps", apps.length, THEME.teal, () => setFilter("all")),
        statCard("Healthy", healthyCount, THEME.ok),
        statCard("Synced", syncedCount, THEME.gold),
        statCard("Issues", issueCount, issueCount > 0 ? THEME.err : THEME.border, () => setFilter(issueCount > 0 ? "issues" : "all"))
      ),
      // Search & Filter bar
      h(
        "div",
        { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap", marginBottom: "16px" } },
        h(
          "div",
          { style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } },
          h("input", {
            type: "text",
            className: "em-search",
            placeholder: "Filter sites…",
            value: search,
            onChange: (e) => setSearch(e.target.value),
          }),
          filterBtn("all", `All (${allSiteNames.length})`),
          filterBtn("issues", "Issues Only")
        ),
        h(
          "div",
          { style: { fontSize: "12px", color: THEME.muted } },
          `Showing ${visibleSites.length} of ${allSiteNames.length} sites`
        )
      ),
      error &&
        h(
          "div",
          { style: { padding: "12px 16px", background: "#450a0a", border: `1px solid ${THEME.err}`, borderRadius: "8px", color: "#fecaca", marginBottom: "16px" } },
          error
        ),
      loading
        ? h("div", { style: { color: THEME.muted } }, "Loading applications…")
        : h(
            "div",
            { style: { overflowX: "auto", borderRadius: "12px", border: `1px solid ${THEME.border}`, background: THEME.surface, boxShadow: "0 12px 30px rgba(0, 0, 0, 0.32)" } },
            h(
              "table",
              { style: { width: "100%", borderCollapse: "collapse", minWidth: "880px" } },
              h(
                "thead",
                null,
                h(
                  "tr",
                  { style: { borderBottom: `1px solid ${THEME.border}` } },
                  h(
                    "th",
                    {
                      style: {
                        textAlign: "left",
                        padding: "13px 18px",
                        fontSize: "11px",
                        fontWeight: 800,
                        color: THEME.muted,
                        background: THEME.elevated,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        width: "220px",
                      },
                    },
                    "Site & Pipeline"
                  ),
                  ...ENVS.map((env) =>
                    h(
                      "th",
                      {
                        key: env,
                        style: {
                          textAlign: "left",
                          padding: "13px 18px",
                          fontSize: "12px",
                          fontWeight: 800,
                          color: ENV_META[env].color,
                          background: ENV_META[env].bg,
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          borderLeft: `1px solid ${THEME.border}`,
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
                visibleSites.length === 0
                  ? h(
                      "tr",
                      null,
                      h("td", { colSpan: 4, style: { padding: "28px", textAlign: "center", color: THEME.muted } }, "No matching sites.")
                    )
                  : visibleSites.map((site) => {
                      const qaTag = sitesMap[site].qa ? extractTag(sitesMap[site].qa) : "—";
                      const isBehindQa = (env) => {
                        if (env === "qa" || !qaTag || qaTag === "—") return false;
                        const envApp = sitesMap[site][env];
                        if (!envApp) return false;
                        const envTag = extractTag(envApp);
                        return envTag && envTag !== "—" && envTag !== qaTag;
                      };
                      const anyBehind = isBehindQa("uat") || isBehindQa("prod");

                      return h(
                        "tr",
                        { key: site, className: "em-row" },
                        h(
                          "td",
                          { style: { padding: "18px", whiteSpace: "nowrap", verticalAlign: "top" } },
                          h(
                            "div",
                            { style: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "10px" } },
                            h(
                              "a",
                              {
                                href: `/applications?search=${encodeURIComponent(site)}`,
                                title: `View ${site} applications in Argo CD`,
                                className: "em-site-link",
                              },
                              site,
                              h("span", { style: { fontSize: "12px", opacity: 0.85 } }, "→")
                            ),
                            h(
                              "div",
                              { style: { display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" } },
                              h(
                                "a",
                                {
                                  href: kargoProjectUrl(site),
                                  target: "_blank",
                                  rel: "noreferrer",
                                  title: `Open ${site} pipeline in Kargo`,
                                  className: "em-kargo-btn",
                                },
                                "Kargo ↗"
                              ),
                              anyBehind &&
                                h(
                                  "span",
                                  {
                                    title: "UAT or PROD is running a different tag than QA",
                                    className: "em-behind-badge",
                                  },
                                  h("span", { style: { width: "6px", height: "6px", borderRadius: "999px", background: THEME.gold, display: "inline-block" } }),
                                  "Behind QA"
                                )
                            )
                          )
                        ),
                        ...ENVS.map((env) => {
                          const app = sitesMap[site][env];
                          if (!app) {
                            return h("td", { key: env, style: { padding: "18px", color: THEME.muted, borderLeft: `1px solid ${THEME.border}` } }, "—");
                          }
                          const appName = app.metadata.name;
                          const health = app?.status?.health?.status || "Unknown";
                          const sync = app?.status?.sync?.status || "Unknown";
                          const tag = extractTag(app);
                          const openUrl = extractUrl(app);
                          const behind = isBehindQa(env);

                          return h(
                            "td",
                            {
                              key: env,
                              style: {
                                padding: "16px 18px",
                                borderLeft: `1px solid ${THEME.border}`,
                                verticalAlign: "top",
                              },
                            },
                            h(
                              "div",
                              { style: { display: "flex", flexDirection: "column", gap: "10px" } },
                              h(
                                "div",
                                { style: { display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" } },
                                pill(health, statusColor(health)),
                                pill(sync, statusColor(sync))
                              ),
                              h(
                                "div",
                                {
                                  className: "em-tag-chip" + (behind ? " em-tag-chip--behind" : ""),
                                  title: behind ? `Differs from QA (${qaTag})` : `Image tag: ${tag}`,
                                },
                                behind &&
                                  h("span", {
                                    style: { width: "7px", height: "7px", borderRadius: "999px", background: THEME.gold, display: "inline-block", flexShrink: 0 },
                                  }),
                                tag
                              ),
                              h(
                                "div",
                                { style: { display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" } },
                                h(
                                  "a",
                                  {
                                    href: `/applications/argocd/${appName}`,
                                    className: "em-pill-btn",
                                    title: `Inspect ${appName} in Argo CD`,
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
                                      className: "em-pill-btn em-pill-btn--open",
                                      title: `Open ${openUrl}`,
                                    },
                                    "Open ↗"
                                  ),
                                h(
                                  "button",
                                  {
                                    onClick: () => triggerSync(appName, env),
                                    disabled: !!syncing[appName],
                                    className: "em-pill-btn" + (env === "prod" ? " em-pill-btn--prod-sync" : ""),
                                    title: env === "prod" ? "Manual sync (asks for confirmation)" : `Sync ${appName}`,
                                  },
                                  syncing[appName] ? "Syncing…" : "Sync"
                                )
                              )
                            )
                          );
                        })
                      );
                    })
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

  // Resource-level "Secrets Status" tab on every ExternalSecret (never shows secret values)
  function SecretsStatusTab(props) {
    const res = props.resource || {};
    const spec = res.spec || {};
    const status = res.status || {};
    const cond = (status.conditions || []).find((c) => c.type === "Ready") || {};
    const isSynced = cond.reason === "SecretSynced" && cond.status === "True";
    const color = isSynced ? THEME.ok : THEME.err;
    const data = spec.data || [];
    const lastSync = status.refreshTime ? new Date(status.refreshTime).toLocaleString() : "—";

    const row = (label, value, valColor) =>
      h(
        "div",
        { style: { display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: `1px solid ${THEME.border}`, gap: "16px" } },
        h("span", { style: { color: THEME.muted, fontSize: "13px" } }, label),
        h("span", { style: { color: valColor || THEME.text, fontWeight: 600, fontSize: "13px", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" } }, String(value))
      );

    return h(
      "div",
      { style: { padding: "24px", background: THEME.surface, borderRadius: "12px", border: `1px solid ${THEME.border}`, borderTop: `3px solid ${color}`, color: THEME.text, maxWidth: "720px" } },
      h(
        "div",
        { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" } },
        h("h2", { style: { margin: 0, fontSize: "18px", fontWeight: 800, color: "#ffffff" } }, "Infisical Cloud Secrets Status"),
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
        h("div", { style: { fontSize: "12px", color: THEME.muted, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "8px" } }, `Synced Keys (${data.length}) — values hidden`),
        h(
          "div",
          { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
          ...data.map((d) => pill(d.secretKey || "—", THEME.teal))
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

  // #5: Resource-level "Release & Security" tab on every Argo CD Application
  function ReleaseSecurityTab(props) {
    const app = props.application || props.resource || {};
    const name = app?.metadata?.name || "—";
    const site = app?.metadata?.labels?.app || name.replace(/-(qa|uat|prod)$/, "");
    const image = extractImage(app) || "—";
    const tag = extractTag(app);
    const pkg = extractPkgName(app);
    const openUrl = extractUrl(app);
    const ghcrUrl = pkg ? `${GHCR_PKG_BASE}/${pkg}` : null;
    const tagUrl = tag && tag !== "—" ? `${REPO_URL}/releases/tag/${tag}` : `${REPO_URL}/tags`;
    const actionsUrl = `${REPO_URL}/actions`;

    const row = (label, value, valColor) =>
      h(
        "div",
        { style: { display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: `1px solid ${THEME.border}`, gap: "16px" } },
        h("span", { style: { color: THEME.muted, fontSize: "13px" } }, label),
        h("span", { style: { color: valColor || THEME.text, fontWeight: 600, fontSize: "13px", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", wordBreak: "break-all" } }, String(value))
      );

    return h(
      "div",
      { style: { padding: "24px", background: THEME.surface, borderRadius: "12px", border: `1px solid ${THEME.border}`, borderTop: `3px solid ${THEME.teal}`, color: THEME.text, maxWidth: "760px" } },
      h(
        "div",
        { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" } },
        h("h2", { style: { margin: 0, fontSize: "18px", fontWeight: 800, color: "#ffffff" } }, "Release & Security"),
        pill(tag, THEME.gold)
      ),
      row("Application", name),
      row("Running Image", image, THEME.teal),
      row("Version Tag", tag, THEME.gold),
      row("Trivy Gate", "Blocking (CRITICAL / HIGH fixed CVEs)", THEME.ok),
      h(
        "div",
        { style: { display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "20px" } },
        openUrl && linkBtn("Open Live Site ↗", openUrl, THEME.ok),
        ghcrUrl && linkBtn("GHCR Package ↗", ghcrUrl, THEME.teal),
        linkBtn("Git Tag ↗", tagUrl, THEME.gold),
        linkBtn("CI / Trivy Scans ↗", actionsUrl, THEME.text),
        linkBtn("Kargo Pipeline ↗", kargoProjectUrl(site), THEME.gold)
      )
    );
  }

  window.extensionsAPI.registerResourceExtension(
    ReleaseSecurityTab,
    "argoproj.io",
    "Application",
    "Release & Security",
    { icon: "fa-shield-alt" }
  );

  // Move the "Environments" sidebar link right before "Applications"
  function pinEnvironmentsFirst() {
    const sidebar = document.querySelector(".sidebar") || document.querySelector("nav");
    if (!sidebar) return;
    const links = Array.from(sidebar.querySelectorAll("a, div.sidebar__nav-item"));
    const envEl = links.find((el) => {
      const href = el.getAttribute("href") || "";
      const text = (el.textContent || "").trim().toLowerCase();
      return href.includes("env-matrix") || text === "environments";
    });
    const appsEl = links.find((el) => {
      const href = el.getAttribute("href") || "";
      return href === "/applications" || href.endsWith("/applications");
    });
    if (!envEl || !appsEl || envEl === appsEl) return;
    const envItem = envEl.closest(".sidebar__nav-item") || envEl;
    const appsItem = appsEl.closest(".sidebar__nav-item") || appsEl;
    const parent = appsItem.parentElement;
    if (parent && envItem !== appsItem && appsItem.previousElementSibling !== envItem) {
      parent.insertBefore(envItem, appsItem);
    }
  }
  const navObserver = new MutationObserver(pinEnvironmentsFirst);
  if (document.body) {
    navObserver.observe(document.body, { childList: true, subtree: true });
  }
  setInterval(pinEnvironmentsFirst, 500);
  pinEnvironmentsFirst();
})(window);
