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
    const [filter, setFilter] = React.useState("all"); // all | behind | issues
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

    const getSiteBehindEnvs = (site) => {
      const qaTag = sitesMap[site]?.qa ? extractTag(sitesMap[site].qa) : "—";
      if (!qaTag || qaTag === "—") return [];
      const behind = [];
      for (const env of ["uat", "prod"]) {
        const a = sitesMap[site]?.[env];
        if (!a) continue;
        const t = extractTag(a);
        if (t && t !== "—" && t !== qaTag) behind.push(env);
      }
      return behind;
    };

    const behindSiteCount = allSiteNames.filter((s) => getSiteBehindEnvs(s).length > 0).length;

    const q = search.trim().toLowerCase();
    const visibleSites = allSiteNames.filter((site) => {
      if (q && !site.toLowerCase().includes(q)) return false;
      if (filter === "behind") return getSiteBehindEnvs(site).length > 0;
      if (filter === "issues") {
        return ENVS.some((env) => {
          const a = sitesMap[site][env];
          if (!a) return false;
          return a?.status?.health?.status !== "Healthy" || a?.status?.sync?.status !== "Synced";
        });
      }
      return true;
    });

    const CSS = `
      .dp-page {
        padding: 26px 32px 56px;
        font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
        background: ${THEME.bg};
        color: ${THEME.text};
        min-height: 100vh;
      }
      @keyframes dp-pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.35; }
      }
      .dp-header {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 16px;
        margin-bottom: 18px;
        padding-bottom: 16px;
        border-bottom: 1px solid ${THEME.border};
      }
      .dp-title {
        margin: 0;
        font-size: 24px;
        font-weight: 800;
        color: #ffffff;
        letter-spacing: -0.02em;
      }
      .dp-subtitle {
        margin-top: 4px;
        font-size: 13px;
        color: ${THEME.muted};
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }
      .dp-live {
        display: inline-block;
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: ${THEME.ok};
        animation: dp-pulse 2.2s ease-in-out infinite;
      }
      .dp-header-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .dp-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 12px;
        margin-bottom: 20px;
      }
      .dp-filters {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .dp-search {
        padding: 7px 12px;
        border-radius: 8px;
        background: ${THEME.surface};
        color: ${THEME.text};
        border: 1px solid ${THEME.border};
        font-size: 13px;
        width: 220px;
        outline: none;
        transition: border-color 0.15s ease;
      }
      .dp-search:focus { border-color: ${THEME.teal}; }
      .dp-seg {
        display: inline-flex;
        background: ${THEME.surface};
        border: 1px solid ${THEME.border};
        border-radius: 8px;
        padding: 2px;
        gap: 2px;
      }
      .dp-seg-btn {
        padding: 5px 12px;
        border-radius: 6px;
        border: none;
        background: transparent;
        color: ${THEME.muted};
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
      }
      .dp-seg-btn:hover { color: #ffffff; }
      .dp-seg-btn--active {
        background: ${THEME.elevated};
        color: #ffffff;
        box-shadow: inset 0 0 0 1px ${THEME.border};
      }
      .dp-metrics {
        display: flex;
        align-items: center;
        gap: 14px;
        font-size: 12px;
        color: ${THEME.muted};
        flex-wrap: wrap;
      }
      .dp-metric strong { color: #ffffff; font-weight: 700; }
      .dp-metric-dot {
        display: inline-block;
        width: 7px;
        height: 7px;
        border-radius: 999px;
        margin-right: 5px;
      }
      .dp-list {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .dp-plan {
        background: ${THEME.surface};
        border: 1px solid ${THEME.border};
        border-radius: 14px;
        padding: 18px 20px;
      }
      .dp-plan-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 12px;
        margin-bottom: 16px;
      }
      .dp-plan-title-wrap {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      .dp-plan-title {
        font-size: 17px;
        font-weight: 800;
        color: #ffffff;
        text-decoration: none;
        letter-spacing: -0.01em;
        border-bottom: 2px solid rgba(7, 125, 160, 0.55);
        padding-bottom: 1px;
        transition: color 0.15s ease, border-color 0.15s ease;
      }
      .dp-plan-title:hover {
        color: #7dd3fc;
        border-bottom-color: #38bdf8;
      }
      .dp-plan-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        font-weight: 700;
        padding: 2px 9px;
        border-radius: 999px;
      }
      .dp-plan-badge--behind {
        color: ${THEME.gold};
        background: rgba(227, 180, 64, 0.12);
        border: 1px solid rgba(227, 180, 64, 0.4);
      }
      .dp-plan-badge--synced {
        color: ${THEME.ok};
        background: rgba(16, 185, 129, 0.10);
        border: 1px solid rgba(16, 185, 129, 0.35);
      }
      .dp-kargo-link {
        font-size: 12px;
        font-weight: 700;
        color: ${THEME.gold};
        text-decoration: none;
        padding: 5px 11px;
        border-radius: 7px;
        border: 1px solid rgba(227, 180, 64, 0.38);
        background: rgba(227, 180, 64, 0.08);
        transition: background 0.15s ease, border-color 0.15s ease;
      }
      .dp-kargo-link:hover {
        background: rgba(227, 180, 64, 0.20);
        border-color: ${THEME.gold};
        color: #fef08a;
      }
      .dp-track {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 44px minmax(0, 1fr) 44px minmax(0, 1fr);
        align-items: stretch;
        gap: 0;
      }
      @media (max-width: 980px) {
        .dp-track {
          grid-template-columns: 1fr;
          gap: 10px;
        }
        .dp-conn { display: none !important; }
      }
      .dp-conn {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0 2px;
      }
      .dp-conn-line {
        position: relative;
        width: 100%;
        height: 0;
        border-top: 2px solid ${THEME.ok};
      }
      .dp-conn-line--pending {
        border-top: 2px dashed ${THEME.gold};
      }
      .dp-conn-arrow {
        position: absolute;
        right: -2px;
        top: -6px;
        width: 0;
        height: 0;
        border-top: 5px solid transparent;
        border-bottom: 5px solid transparent;
        border-left: 7px solid ${THEME.ok};
      }
      .dp-conn-line--pending .dp-conn-arrow {
        border-left-color: ${THEME.gold};
      }
      .dp-stage {
        background: #0d1620;
        border: 1px solid ${THEME.border};
        border-left: 4px solid ${THEME.ok};
        border-radius: 10px;
        padding: 13px 15px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 10px;
        min-height: 112px;
      }
      .dp-stage-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .dp-stage-name {
        display: flex;
        align-items: center;
        gap: 7px;
        font-size: 12px;
        font-weight: 800;
        color: #ffffff;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      .dp-step-num {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 19px;
        height: 19px;
        border-radius: 999px;
        background: ${THEME.elevated};
        border: 1px solid ${THEME.border};
        color: ${THEME.muted};
        font-size: 10px;
        font-weight: 800;
      }
      .dp-stage-status {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
      }
      .dp-version-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .dp-version {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 15px;
        font-weight: 700;
        color: #f3f4f6;
        letter-spacing: -0.01em;
      }
      .dp-drift {
        font-size: 10px;
        font-weight: 700;
        color: ${THEME.gold};
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .dp-stage-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-top: 9px;
        border-top: 1px solid rgba(38, 62, 84, 0.55);
      }
      .dp-stage-links {
        display: flex;
        align-items: center;
        gap: 14px;
      }
      .dp-link {
        font-size: 12px;
        font-weight: 600;
        color: #7dd3fc;
        text-decoration: underline;
        text-decoration-color: rgba(125, 211, 252, 0.4);
        text-underline-offset: 3px;
        transition: color 0.15s ease, text-decoration-color 0.15s ease;
      }
      .dp-link:hover {
        color: #ffffff;
        text-decoration-color: #ffffff;
      }
      .dp-link--muted {
        color: #cbd5e1;
        text-decoration-color: rgba(203, 213, 225, 0.35);
      }
      .dp-sync-btn {
        padding: 4px 10px;
        border-radius: 6px;
        background: ${THEME.elevated};
        color: ${THEME.text};
        border: 1px solid ${THEME.border};
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
      }
      .dp-sync-btn:hover {
        background: ${THEME.hover};
        border-color: ${THEME.teal};
        color: #ffffff;
      }
      .dp-sync-btn:disabled {
        opacity: 0.55;
        cursor: wait;
      }
      .dp-refresh-btn {
        padding: 6px 13px;
        border-radius: 7px;
        background: ${THEME.teal};
        color: #ffffff;
        border: none;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      .dp-refresh-btn:hover { filter: brightness(1.12); }
    `;

    const segBtn = (key, label) =>
      h(
        "button",
        {
          onClick: () => setFilter(key),
          className: "dp-seg-btn" + (filter === key ? " dp-seg-btn--active" : ""),
        },
        label
      );

    return h(
      "div",
      { className: "dp-page" },
      h("style", null, CSS),
      // Header
      h(
        "div",
        { className: "dp-header" },
        h(
          "div",
          null,
          h("h1", { className: "dp-title" }, "Deployment Plan"),
          h(
            "div",
            { className: "dp-subtitle" },
            h("span", { className: "dp-live" }),
            `${allSiteNames.length} release pipelines · QA → UAT → PROD` + (updatedAt ? ` · Updated ${updatedAt}` : "")
          )
        ),
        h(
          "div",
          { className: "dp-header-actions" },
          h(
            "a",
            { href: KARGO_UI_BASE, target: "_blank", rel: "noreferrer", className: "dp-kargo-link" },
            "Kargo UI ↗"
          ),
          h("button", { onClick: load, className: "dp-refresh-btn" }, "Refresh")
        )
      ),
      // Toolbar
      h(
        "div",
        { className: "dp-toolbar" },
        h(
          "div",
          { className: "dp-filters" },
          h("input", {
            type: "text",
            className: "dp-search",
            placeholder: "Search pipelines…",
            value: search,
            onChange: (e) => setSearch(e.target.value),
          }),
          h(
            "div",
            { className: "dp-seg" },
            segBtn("all", `All (${allSiteNames.length})`),
            segBtn("behind", `Behind QA (${behindSiteCount})`),
            segBtn("issues", `Issues (${issueCount})`)
          )
        ),
        h(
          "div",
          { className: "dp-metrics" },
          h("span", { className: "dp-metric" }, h("span", { className: "dp-metric-dot", style: { background: THEME.ok } }), h("strong", null, `${healthyCount}/${apps.length}`), " healthy"),
          h("span", { className: "dp-metric" }, h("span", { className: "dp-metric-dot", style: { background: THEME.teal } }), h("strong", null, `${syncedCount}/${apps.length}`), " synced"),
          behindSiteCount > 0 &&
            h("span", { className: "dp-metric" }, h("span", { className: "dp-metric-dot", style: { background: THEME.gold } }), h("strong", null, String(behindSiteCount)), " pending promotion")
        )
      ),
      error &&
        h(
          "div",
          { style: { padding: "12px 16px", background: "#450a0a", border: `1px solid ${THEME.err}`, borderRadius: "8px", color: "#fecaca", marginBottom: "16px" } },
          error
        ),
      loading
        ? h("div", { style: { color: THEME.muted, fontSize: "13px" } }, "Loading deployment pipelines…")
        : visibleSites.length === 0
          ? h("div", { style: { color: THEME.muted, fontSize: "13px", padding: "36px", textAlign: "center", background: THEME.surface, border: `1px solid ${THEME.border}`, borderRadius: "12px" } }, "No pipelines match your filter.")
          : h(
              "div",
              { className: "dp-list" },
              visibleSites.map((site) => {
                const behindEnvs = getSiteBehindEnvs(site);
                const allPromoted = behindEnvs.length === 0;

                const stageNodes = [];
                ENVS.forEach((env, idx) => {
                  const app = sitesMap[site][env];
                  const prevEnv = idx > 0 ? ENVS[idx - 1] : null;
                  const prevApp = prevEnv ? sitesMap[site][prevEnv] : null;
                  const tag = app ? extractTag(app) : "—";
                  const prevTag = prevApp ? extractTag(prevApp) : "—";

                  if (idx > 0) {
                    const promoted = prevTag !== "—" && tag !== "—" && prevTag === tag;
                    stageNodes.push(
                      h(
                        "div",
                        {
                          key: `${site}-conn-${env}`,
                          className: "dp-conn",
                          title: promoted ? `${prevEnv.toUpperCase()} and ${env.toUpperCase()} are on ${tag}` : `${env.toUpperCase()} (${tag}) differs from ${prevEnv.toUpperCase()} (${prevTag})`,
                        },
                        h(
                          "div",
                          { className: "dp-conn-line" + (promoted ? "" : " dp-conn-line--pending") },
                          h("span", { className: "dp-conn-arrow" })
                        )
                      )
                    );
                  }

                  if (!app) {
                    stageNodes.push(
                      h(
                        "div",
                        { key: `${site}-${env}`, className: "dp-stage", style: { borderLeftColor: THEME.border, justifyContent: "center", alignItems: "center", color: THEME.muted, fontSize: "12px" } },
                        `${ENV_META[env].label} not configured`
                      )
                    );
                    return;
                  }

                  const appName = app.metadata.name;
                  const health = app?.status?.health?.status || "Unknown";
                  const sync = app?.status?.sync?.status || "Unknown";
                  const openUrl = extractUrl(app);
                  const borderCol = health !== "Healthy" ? statusColor(health) : statusColor(sync);
                  const isBehind = behindEnvs.includes(env);

                  stageNodes.push(
                    h(
                      "div",
                      { key: `${site}-${env}`, className: "dp-stage", style: { borderLeftColor: borderCol } },
                      h(
                        "div",
                        null,
                        h(
                          "div",
                          { className: "dp-stage-top" },
                          h(
                            "div",
                            { className: "dp-stage-name" },
                            h("span", { className: "dp-step-num" }, String(idx + 1)),
                            ENV_META[env].label
                          ),
                          h(
                            "div",
                            { className: "dp-stage-status", style: { color: borderCol } },
                            h("span", { style: { width: "7px", height: "7px", borderRadius: "999px", background: borderCol, display: "inline-block" } }),
                            health === "Healthy" && sync === "Synced" ? "Healthy" : `${health} · ${sync}`
                          )
                        ),
                        h(
                          "div",
                          { className: "dp-version-row", style: { marginTop: "10px" } },
                          h("span", { className: "dp-version" }, tag),
                          isBehind && h("span", { className: "dp-drift" }, "behind QA")
                        )
                      ),
                      h(
                        "div",
                        { className: "dp-stage-foot" },
                        h(
                          "div",
                          { className: "dp-stage-links" },
                          h(
                            "a",
                            { href: `/applications/argocd/${appName}`, className: "dp-link dp-link--muted", title: `Inspect ${appName}` },
                            "Inspect"
                          ),
                          openUrl &&
                            h(
                              "a",
                              { href: openUrl, target: "_blank", rel: "noreferrer", className: "dp-link", title: `Open ${openUrl}` },
                              "Open ↗"
                            )
                        ),
                        h(
                          "button",
                          {
                            onClick: () => triggerSync(appName, env),
                            disabled: !!syncing[appName],
                            className: "dp-sync-btn",
                            title: env === "prod" ? "Manual sync (asks for confirmation)" : `Sync ${appName}`,
                          },
                          syncing[appName] ? "Syncing…" : "Sync"
                        )
                      )
                    )
                  );
                });

                return h(
                  "section",
                  { key: site, className: "dp-plan" },
                  h(
                    "div",
                    { className: "dp-plan-head" },
                    h(
                      "div",
                      { className: "dp-plan-title-wrap" },
                      h(
                        "a",
                        {
                          href: `/applications?search=${encodeURIComponent(site)}`,
                          className: "dp-plan-title",
                          title: `Filter Argo CD applications to ${site}`,
                        },
                        site
                      ),
                      allPromoted
                        ? h("span", { className: "dp-plan-badge dp-plan-badge--synced" }, "All stages synced")
                        : h("span", { className: "dp-plan-badge dp-plan-badge--behind" }, `Behind QA · ${behindEnvs.map((e) => e.toUpperCase()).join(", ")}`)
                    ),
                    h(
                      "a",
                      {
                        href: kargoProjectUrl(site),
                        target: "_blank",
                        rel: "noreferrer",
                        className: "dp-kargo-link",
                        title: `Open ${site} promotion pipeline in Kargo`,
                      },
                      "Open Kargo Pipeline ↗"
                    )
                  ),
                  h("div", { className: "dp-track" }, ...stageNodes)
                );
              })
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
