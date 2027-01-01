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

  const ENVS = ["qa", "test", "uat", "prod"];
  const ENV_META = {
    qa: { label: "qa", color: "#10b981", bg: THEME.elevated },
    test: { label: "test", color: "#3b82f6", bg: THEME.elevated },
    uat: { label: "uat", color: "#9333ea", bg: THEME.elevated },
    prod: { label: "prod", color: "#f43f5e", bg: THEME.elevated },
  };

  const REPO_URL = "https://github.com/garpunkal/KubernetesSandbox";
  const GHCR_PKG_BASE = "https://github.com/users/garpunkal/packages/container/package";
  const KARGO_UI_BASE = "http://localhost:8088";

  const THEME_STORAGE_KEY = "dp-theme";

  function getSavedTheme() {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "blue") return saved;
      return "blue";
    } catch {
      return "blue";
    }
  }

  function syncArgoNativeTheme(nativeTheme) {
    // 1. Update Argo CD's built-in view_preferences.theme in localStorage
    try {
      const raw = window.localStorage.getItem("view_preferences");
      const prefs = raw ? JSON.parse(raw) : {};
      if (prefs.theme !== nativeTheme) {
        prefs.theme = nativeTheme;
        window.localStorage.setItem("view_preferences", JSON.stringify(prefs));
      }
    } catch {}

    // 2. Immediately flip Argo CD's .theme-light / .theme-dark wrapper classes without needing a reload
    const fromCls = nativeTheme === "light" ? "theme-dark" : "theme-light";
    const toCls = nativeTheme === "light" ? "theme-light" : "theme-dark";
    [document.documentElement, document.body].forEach((el) => {
      if (!el) return;
      if (el.classList.contains(fromCls)) {
        el.classList.remove(fromCls);
        el.classList.add(toCls);
      }
    });
    document.querySelectorAll(`.${fromCls}`).forEach((el) => {
      el.classList.remove(fromCls);
      el.classList.add(toCls);
    });
  }

  function applyGlobalTheme(next) {
    const mode = next === "light" || next === "dark" || next === "blue" ? next : "blue";
    document.documentElement.setAttribute("data-dp-theme", mode);
    try { window.localStorage.setItem(THEME_STORAGE_KEY, mode); } catch {}
    syncArgoNativeTheme(mode === "light" ? "light" : "dark");
    window.dispatchEvent(new CustomEvent("dp-theme-change", { detail: mode }));
    updateSidebarSwitcherActive(mode);
  }

  function ensureGlobalThemeStyle() {
    let style = document.getElementById("dp-global-theme");
    if (!style) {
      style = document.createElement("style");
      style.id = "dp-global-theme";
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = `
      /* Only apply custom Argo CD-wide overrides for the custom "Blue" theme.
         "Light" and "Dark" use Argo CD's 100% native built-in themes! */
      html[data-dp-theme="blue"] {
        --gp-bg: #0a1017;
        --gp-surface: #131f2b;
        --gp-surface-2: #0d1620;
        --gp-elevated: #172736;
        --gp-hover: #1f3245;
        --gp-border: #263e54;
        --gp-text: #e5e7eb;
        --gp-heading: #ffffff;
        --gp-muted: #9ca3af;
        --gp-accent: #077da0;
        --gp-accent-hover: #0990b8;
        --gp-gold: #e3b440;
        --gp-card-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
        color-scheme: dark;
      }

      html[data-dp-theme="blue"] body,
      html[data-dp-theme="blue"] .page,
      html[data-dp-theme="blue"] .page__content-wrapper,
      html[data-dp-theme="blue"] .applications-list,
      html[data-dp-theme="blue"] .settings-overview,
      html[data-dp-theme="blue"] .application-resource-tree,
      html[data-dp-theme="blue"] .application-details__tree,
      html[data-dp-theme="blue"] .application-details__wrapper {
        background: var(--gp-bg) !important;
        color: var(--gp-text) !important;
      }
      html[data-dp-theme="blue"] .sidebar {
        background: var(--gp-surface) !important;
        border-right: 1px solid var(--gp-border) !important;
        scrollbar-color: var(--gp-border) transparent;
        scrollbar-width: thin;
      }
      html[data-dp-theme="blue"] .sidebar__nav-item {
        color: var(--gp-muted) !important;
        border-radius: 8px !important;
      }
      html[data-dp-theme="blue"] .sidebar__nav-item--active,
      html[data-dp-theme="blue"] .sidebar__nav-item:hover {
        background: var(--gp-elevated) !important;
        color: var(--gp-gold) !important;
      }
      html[data-dp-theme="blue"] .top-bar,
      html[data-dp-theme="blue"] .page__top-bar,
      html[data-dp-theme="blue"] .application-details__top-bar,
      html[data-dp-theme="blue"] .applications-list__top-bar,
      html[data-dp-theme="blue"] .argo-header {
        background: var(--gp-surface) !important;
        border-bottom: 1px solid var(--gp-border) !important;
        color: var(--gp-text) !important;
        box-shadow: none !important;
      }
      html[data-dp-theme="blue"] .applications-list__entry {
        background: var(--gp-surface) !important;
        border-top: 1px solid var(--gp-border) !important;
        border-right: 1px solid var(--gp-border) !important;
        border-bottom: 1px solid var(--gp-border) !important;
        color: var(--gp-text) !important;
      }
      html[data-dp-theme="blue"] .applications-list__entry:hover {
        background: var(--gp-elevated) !important;
        border-top-color: var(--gp-accent) !important;
        border-right-color: var(--gp-accent) !important;
        border-bottom-color: var(--gp-accent) !important;
      }
      html[data-dp-theme="blue"] .white-box,
      html[data-dp-theme="blue"] .settings-overview__redirect-panel,
      html[data-dp-theme="blue"] .argo-table-list__row,
      html[data-dp-theme="blue"] .application-status-panel,
      html[data-dp-theme="blue"] .application-status-panel__item,
      html[data-dp-theme="blue"] .sliding-panel__body,
      html[data-dp-theme="blue"] .sliding-panel__header,
      html[data-dp-theme="blue"] .application-resource-tree__node,
      html[data-dp-theme="blue"] .application-details__node,
      html[data-dp-theme="blue"] .filter__item,
      html[data-dp-theme="blue"] .applications-list__filters-container,
      html[data-dp-theme="blue"] .popup-container,
      html[data-dp-theme="blue"] .argo-popup {
        background: var(--gp-surface) !important;
        border-color: var(--gp-border) !important;
        color: var(--gp-text) !important;
      }
      html[data-dp-theme="blue"] .tabs__nav-wrapper {
        background: var(--gp-surface) !important;
        border-bottom: 1px solid var(--gp-border) !important;
      }
      html[data-dp-theme="blue"] .tabs__indicator {
        background: var(--gp-accent) !important;
      }
      html[data-dp-theme="blue"] .argo-button--base {
        background: var(--gp-accent) !important;
        border-color: var(--gp-accent) !important;
        color: #ffffff !important;
      }
      html[data-dp-theme="blue"] .argo-button--base:hover {
        background: var(--gp-accent-hover) !important;
      }

      /* Compact horizontal sidebar theme switcher (always crisp in all 3 modes) */
      #dp-sidebar-theme {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: center;
        gap: 4px;
        margin: 14px 14px 18px;
        padding: 4px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 8px;
        order: -2 !important;
      }
      .dp-sb-theme-btn {
        flex: 1;
        background: transparent;
        border: 1px solid transparent;
        border-radius: 6px;
        color: rgba(255, 255, 255, 0.68);
        font-size: 13px;
        font-weight: 700;
        padding: 5px 0;
        cursor: pointer;
        text-align: center;
        line-height: 1;
        transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
      }
      .dp-sb-theme-btn:hover {
        background: rgba(255, 255, 255, 0.14);
        color: #ffffff;
      }
      .dp-sb-theme-btn--active {
        background: rgba(255, 255, 255, 0.22);
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.30);
      }
      html[data-dp-theme="blue"] #dp-sidebar-theme {
        background: #172736;
        border-color: #263e54;
      }
      html[data-dp-theme="blue"] .dp-sb-theme-btn--active {
        background: #131f2b;
        color: #e3b440;
        border-color: #263e54;
      }
    `;
  }

  function updateSidebarSwitcherActive(mode) {
    const wrap = document.getElementById("dp-sidebar-theme");
    if (!wrap) return;
    wrap.querySelectorAll("button[data-mode]").forEach((btn) => {
      btn.classList.toggle("dp-sb-theme-btn--active", btn.getAttribute("data-mode") === mode);
    });
  }

  function ensureSidebarThemeSwitcher() {
    const sidebar = document.querySelector(".sidebar");
    if (!sidebar || document.getElementById("dp-sidebar-theme")) return;
    const wrap = document.createElement("div");
    wrap.id = "dp-sidebar-theme";
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-label", "Argo CD theme mode");
    const modes = [
      { key: "light", label: "☀", title: "Light (built-in Argo CD)" },
      { key: "dark", label: "◐", title: "Dark (built-in Argo CD)" },
      { key: "blue", label: "◆", title: "Blue (garpunkal.dev theme)" },
    ];
    for (const m of modes) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dp-sb-theme-btn";
      btn.setAttribute("data-mode", m.key);
      btn.title = m.title;
      btn.textContent = m.label;
      btn.addEventListener("click", () => applyGlobalTheme(m.key));
      wrap.appendChild(btn);
    }
    const firstNav = sidebar.querySelector(".sidebar__nav-item");
    if (firstNav && firstNav.parentElement) {
      firstNav.parentElement.insertBefore(wrap, firstNav);
    } else {
      sidebar.appendChild(wrap);
    }
    updateSidebarSwitcherActive(getSavedTheme());
  }

  function kargoProjectUrl(site) {
    return `${KARGO_UI_BASE}/project/${encodeURIComponent(site)}`;
  }

  function kargoStageUrl(site, env, freight) {
    if (freight) {
      return `${KARGO_UI_BASE}/project/${encodeURIComponent(site)}/promote/freight/${encodeURIComponent(freight)}/stage/${encodeURIComponent(env)}`;
    }
    return `${KARGO_UI_BASE}/project/${encodeURIComponent(site)}/stage/${encodeURIComponent(env)}`;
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

  function parseBuildNum(tag) {
    if (!tag || tag === "—") return null;
    const m = tag.match(/(\d+)$/);
    return m ? parseInt(m[1], 10) : null;
  }

  function formatRelativeTime(iso) {
    if (!iso) return "—";
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return "—";
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d ago`;
  }

  function extractDeployedAt(app) {
    const opFinished = app?.status?.operationState?.finishedAt;
    if (opFinished) return opFinished;
    const hist = app?.status?.history || [];
    if (hist.length > 0) return hist[hist.length - 1]?.deployedAt || null;
    return null;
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
    const [freightMap, setFreightMap] = React.useState({});
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    const [updatedAt, setUpdatedAt] = React.useState(null);
    const [search, setSearch] = React.useState("");
    const [filter, setFilter] = React.useState("all"); // all | issues
    const [mode, setMode] = React.useState(getSavedTheme);

    React.useEffect(() => {
      const onThemeChange = (e) => {
        if (e?.detail) setMode(e.detail);
      };
      window.addEventListener("dp-theme-change", onThemeChange);
      return () => window.removeEventListener("dp-theme-change", onThemeChange);
    }, []);

    const chooseMode = React.useCallback((next) => {
      applyGlobalTheme(next);
    }, []);

    const load = React.useCallback(async () => {
      try {
        const res = await fetch("/api/v1/applications", { credentials: "include" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const items = data.items || [];
        setApps(items);
        setError(null);
        setUpdatedAt(new Date().toLocaleTimeString());

        // Fetch kargo.akuity.io/freight annotation from each app's Deployment (best-effort)
        Promise.all(
          items.map(async (app) => {
            const name = app?.metadata?.name;
            const ns = app?.spec?.destination?.namespace || name;
            if (!name || !ns) return null;
            try {
              const r = await fetch(
                `/api/v1/applications/${encodeURIComponent(name)}/resource?group=apps&version=v1&kind=Deployment&resourceName=${encodeURIComponent(name)}&namespace=${encodeURIComponent(ns)}`,
                { credentials: "include" }
              );
              if (!r.ok) return null;
              const j = await r.json();
              const manifest = j?.manifest ? JSON.parse(j.manifest) : null;
              const freight = manifest?.metadata?.annotations?.["kargo.akuity.io/freight"] || "";
              return freight ? [name, freight] : null;
            } catch {
              return null;
            }
          })
        ).then((pairs) => {
          const next = {};
          for (const pair of pairs) {
            if (pair) next[pair[0]] = pair[1];
          }
          setFreightMap(next);
        });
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

    const sitesMap = {};
    let healthyCount = 0;
    let syncedCount = 0;
    let issueCount = 0;

    for (const app of apps) {
      const site = app?.metadata?.labels?.app || app?.metadata?.name?.replace(/-(qa|test|uat|prod)$/, "");
      const env = app?.metadata?.labels?.env || (app?.metadata?.name?.match(/-(qa|test|uat|prod)$/) || [])[1];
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

    const CSS = `
      .dp-page {
        --dp-bg: #0a1017;
        --dp-surface: #131f2b;
        --dp-stage: #0d1620;
        --dp-elevated: #172736;
        --dp-hover: #1f3245;
        --dp-border: #263e54;
        --dp-divider: rgba(38, 62, 84, 0.55);
        --dp-heading: #ffffff;
        --dp-text: #e5e7eb;
        --dp-muted: #9ca3af;
        --dp-accent: #077da0;
        --dp-accent-soft: rgba(7, 125, 160, 0.55);
        --dp-link: #7dd3fc;
        --dp-link-hover: #ffffff;
        --dp-link-line: rgba(125, 211, 252, 0.4);
        --dp-link-muted: #cbd5e1;
        --dp-link-muted-line: rgba(203, 213, 225, 0.35);
        --dp-kargo: #e3b440;
        --dp-kargo-bg: rgba(227, 180, 64, 0.08);
        --dp-kargo-bg-hover: rgba(227, 180, 64, 0.20);
        --dp-kargo-border: rgba(227, 180, 64, 0.38);
        --dp-kargo-hover-text: #fef08a;
        --dp-ok: #10b981;
        --dp-gold: #e3b440;
        --dp-err: #ef4444;
        --dp-err-bg: #450a0a;
        --dp-err-text: #fecaca;
        --dp-shadow: none;

        padding: 16px 24px 48px;
        font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
        background: var(--dp-bg);
        color: var(--dp-text);
        min-height: 100vh;
        transition: background 0.2s ease, color 0.2s ease;
      }
      .dp-page[data-theme="light"] {
        --dp-bg: #f3f6f9;
        --dp-surface: #ffffff;
        --dp-stage: #f8fafc;
        --dp-elevated: #eef2f6;
        --dp-hover: #e2e8f0;
        --dp-border: #cbd5e1;
        --dp-divider: #e2e8f0;
        --dp-heading: #111827;
        --dp-text: #1f2937;
        --dp-muted: #4b5563;
        --dp-accent: #077da0;
        --dp-accent-soft: #077da0;
        --dp-link: #077da0;
        --dp-link-hover: #111827;
        --dp-link-line: rgba(7, 125, 160, 0.45);
        --dp-link-muted: #475569;
        --dp-link-muted-line: rgba(71, 85, 105, 0.35);
        --dp-kargo: #92400e;
        --dp-kargo-bg: rgba(227, 180, 64, 0.16);
        --dp-kargo-bg-hover: rgba(227, 180, 64, 0.30);
        --dp-kargo-border: #e3b440;
        --dp-kargo-hover-text: #111827;
        --dp-ok: #059669;
        --dp-gold: #d97706;
        --dp-err: #dc2626;
        --dp-err-bg: #fef2f2;
        --dp-err-text: #991b1b;
        --dp-shadow: 0 1px 3px rgba(17, 24, 39, 0.06);
      }
      .dp-page[data-theme="dark"] {
        --dp-bg: #171a1f;
        --dp-surface: #22262c;
        --dp-stage: #1a1e23;
        --dp-elevated: #2c313a;
        --dp-hover: #353b46;
        --dp-border: #3a404a;
        --dp-divider: #2e333b;
        --dp-heading: #f3f4f6;
        --dp-text: #d1d5db;
        --dp-muted: #9ca3af;
        --dp-accent: #077da0;
        --dp-accent-soft: rgba(7, 125, 160, 0.55);
        --dp-link: #7dd3fc;
        --dp-link-hover: #ffffff;
        --dp-link-line: rgba(125, 211, 252, 0.4);
        --dp-link-muted: #cbd5e1;
        --dp-link-muted-line: rgba(203, 213, 225, 0.35);
        --dp-kargo: #e3b440;
        --dp-kargo-bg: rgba(227, 180, 64, 0.08);
        --dp-kargo-bg-hover: rgba(227, 180, 64, 0.20);
        --dp-kargo-border: rgba(227, 180, 64, 0.38);
        --dp-kargo-hover-text: #fef08a;
        --dp-ok: #10b981;
        --dp-gold: #e3b440;
        --dp-err: #ef4444;
        --dp-err-bg: #3b1212;
        --dp-err-text: #fecaca;
        --dp-shadow: none;
      }
      @keyframes dp-pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.35; }
      }
      @keyframes dp-spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      .dp-spin {
        animation: dp-spin 1s linear infinite;
      }
      .dp-head-icon--error {
        background: rgba(239, 68, 68, 0.90) !important;
        color: #ffffff !important;
      }
      .dp-head-icon--progress {
        background: rgba(255, 255, 255, 0.25) !important;
        color: #ffffff !important;
      }
      .dp-header {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 16px;
        margin-bottom: 18px;
        padding-bottom: 16px;
        border-bottom: 1px solid var(--dp-border);
      }
      .dp-title {
        margin: 0;
        font-size: 24px;
        font-weight: 800;
        color: var(--dp-heading);
        letter-spacing: -0.02em;
      }
      .dp-subtitle {
        margin-top: 4px;
        font-size: 13px;
        color: var(--dp-muted);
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
        background: var(--dp-ok);
        animation: dp-pulse 2.2s ease-in-out infinite;
      }
      .dp-header-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .dp-theme-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 11px;
        border-radius: 7px;
        background: var(--dp-surface);
        color: var(--dp-text);
        border: 1px solid var(--dp-border);
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease;
      }
      .dp-theme-btn:hover {
        background: var(--dp-hover);
        border-color: var(--dp-accent);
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
        background: var(--dp-surface);
        color: var(--dp-text);
        border: 1px solid var(--dp-border);
        font-size: 13px;
        width: 220px;
        outline: none;
        transition: border-color 0.15s ease;
      }
      .dp-search:focus { border-color: var(--dp-accent); }
      .dp-seg {
        display: inline-flex;
        background: var(--dp-surface);
        border: 1px solid var(--dp-border);
        border-radius: 8px;
        padding: 2px;
        gap: 2px;
      }
      .dp-seg-btn {
        padding: 5px 12px;
        border-radius: 6px;
        border: none;
        background: transparent;
        color: var(--dp-muted);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
      }
      .dp-seg-btn:hover { color: var(--dp-heading); }
      .dp-seg-btn--active {
        background: var(--dp-elevated);
        color: var(--dp-heading);
        box-shadow: inset 0 0 0 1px var(--dp-border);
      }
      .dp-metrics {
        display: flex;
        align-items: center;
        gap: 14px;
        font-size: 12px;
        color: var(--dp-muted);
        flex-wrap: wrap;
      }
      .dp-metric strong { color: var(--dp-heading); font-weight: 700; }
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
        background: var(--dp-surface);
        border: 1px solid var(--dp-border);
        border-radius: 14px;
        padding: 18px 20px;
        box-shadow: var(--dp-shadow);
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
        flex-direction: column;
        align-items: flex-start;
        gap: 5px;
      }
      .dp-plan-drift {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-weight: 700;
      }
      .dp-diff-plus {
        color: #10b981;
        background: rgba(16, 185, 129, 0.14);
        border: 1px solid rgba(16, 185, 129, 0.35);
        border-radius: 5px;
        padding: 1px 6px;
      }
      .dp-diff-minus {
        color: #ef4444;
        background: rgba(239, 68, 68, 0.13);
        border: 1px solid rgba(239, 68, 68, 0.35);
        border-radius: 5px;
        padding: 1px 6px;
      }
      .dp-diff-text {
        font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
        color: var(--dp-muted);
        font-weight: 600;
      }
      .dp-plan-title {
        font-size: 17px;
        font-weight: 800;
        color: var(--dp-heading);
        text-decoration: none;
        letter-spacing: -0.01em;
        border-bottom: 2px solid var(--dp-accent-soft);
        padding-bottom: 1px;
        transition: color 0.15s ease, border-color 0.15s ease;
      }
      .dp-plan-title:hover {
        color: var(--dp-link);
        border-bottom-color: var(--dp-accent);
      }
      .dp-kargo-link {
        font-size: 12px;
        font-weight: 700;
        color: var(--dp-kargo);
        text-decoration: none;
        padding: 5px 11px;
        border-radius: 7px;
        border: 1px solid var(--dp-kargo-border);
        background: var(--dp-kargo-bg);
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
      }
      .dp-kargo-link:hover {
        background: var(--dp-kargo-bg-hover);
        border-color: var(--dp-gold);
        color: var(--dp-kargo-hover-text);
      }
      .dp-inner {
        max-width: none;
        margin: 0;
      }
      .dp-track {
        display: flex;
        align-items: stretch;
        flex-wrap: nowrap;
        overflow-x: auto;
        padding-bottom: 2px;
      }
      @media (max-width: 980px) {
        .dp-track {
          flex-direction: column;
          gap: 10px;
        }
        .dp-stage {
          flex: 1 1 auto !important;
          width: 100% !important;
        }
        .dp-conn { display: none !important; }
      }
      .dp-conn {
        flex: 0 0 48px;
        width: 48px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0 2px;
      }
      .dp-conn-line {
        position: relative;
        width: 100%;
        height: 0;
        border-top: 2px solid var(--dp-ok);
      }
      .dp-conn-line--pending {
        border-top: 2px dashed var(--dp-gold);
      }
      .dp-conn-arrow {
        position: absolute;
        right: -2px;
        top: -6px;
        width: 0;
        height: 0;
        border-top: 5px solid transparent;
        border-bottom: 5px solid transparent;
        border-left: 7px solid var(--dp-ok);
      }
      .dp-conn-line--pending .dp-conn-arrow {
        border-left-color: var(--dp-gold);
      }
      .dp-stage {
        flex: 0 0 290px;
        width: 290px;
        background: var(--dp-stage);
        border: 1px solid var(--dp-border);
        border-radius: 10px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        min-height: 148px;
        box-shadow: var(--dp-shadow);
      }
      .dp-stage-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 12px;
        color: #ffffff;
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.02em;
      }
      .dp-stage-head-left {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .dp-stage-head-actions {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .dp-head-icon,
      .dp-head-icon:visited,
      .dp-head-icon:hover {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 3px 7px;
        border-radius: 5px;
        background: rgba(0, 0, 0, 0.28);
        color: #ffffff !important;
        font-size: 11px;
        font-weight: 700;
        text-decoration: none;
        transition: background 0.15s ease;
      }
      .dp-head-icon svg {
        color: #ffffff !important;
        stroke: #ffffff !important;
      }
      .dp-head-icon:hover {
        background: rgba(0, 0, 0, 0.50);
      }
      .dp-stage-body {
        padding: 13px 14px 10px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        flex: 1;
        justify-content: center;
      }
      .dp-stage-status-row {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 14px;
        font-size: 12px;
        font-weight: 600;
        color: var(--dp-heading);
      }
      .dp-stage-metric {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .dp-version-row {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      .dp-ver-pill {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 4px 11px;
        border-radius: 6px;
        background: var(--dp-elevated);
        border: 1px solid var(--dp-border);
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 12px;
        font-weight: 700;
        color: var(--dp-link);
      }
      .dp-stage-foot {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 8px 12px;
        border-top: 1px solid var(--dp-divider);
        font-size: 11px;
        font-weight: 600;
        color: var(--dp-muted);
      }
      .dp-stage-links {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .dp-link {
        font-size: 12px;
        font-weight: 600;
        color: var(--dp-link);
        text-decoration: underline;
        text-decoration-color: var(--dp-link-line);
        text-underline-offset: 3px;
        transition: color 0.15s ease, text-decoration-color 0.15s ease;
      }
      .dp-link:hover {
        color: var(--dp-link-hover);
        text-decoration-color: var(--dp-link-hover);
      }
      .dp-link--muted {
        color: var(--dp-link-muted);
        text-decoration-color: var(--dp-link-muted-line);
      }
      .dp-sync-btn {
        padding: 4px 10px;
        border-radius: 6px;
        background: var(--dp-elevated);
        color: var(--dp-text);
        border: 1px solid var(--dp-border);
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
      }
      .dp-sync-btn:hover {
        background: var(--dp-hover);
        border-color: var(--dp-accent);
        color: var(--dp-heading);
      }
      .dp-sync-btn:disabled {
        opacity: 0.55;
        cursor: wait;
      }
      .dp-refresh-btn {
        padding: 6px 13px;
        border-radius: 7px;
        background: var(--dp-accent);
        color: #ffffff;
        border: none;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      .dp-refresh-btn:hover { filter: brightness(1.12); }
      .dp-error {
        padding: 12px 16px;
        background: var(--dp-err-bg);
        border: 1px solid var(--dp-err);
        border-radius: 8px;
        color: var(--dp-err-text);
        margin-bottom: 16px;
      }
      .dp-empty {
        color: var(--dp-muted);
        font-size: 13px;
        padding: 36px;
        text-align: center;
        background: var(--dp-surface);
        border: 1px solid var(--dp-border);
        border-radius: 12px;
      }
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
      { className: "dp-page", "data-theme": mode },
      h("style", null, CSS),
      h(
        "div",
        { className: "dp-inner" },
      // Header
      h(
        "div",
        { className: "dp-header" },
        h(
          "div",
          null,
          h("h1", { className: "dp-title" }, "Pipelines"),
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
            segBtn("issues", `Issues (${issueCount})`)
          )
        ),
        h(
          "div",
          { className: "dp-metrics" },
          h("span", { className: "dp-metric" }, h("span", { className: "dp-metric-dot", style: { background: THEME.ok } }), h("strong", null, `${healthyCount}/${apps.length}`), " healthy"),
          h("span", { className: "dp-metric" }, h("span", { className: "dp-metric-dot", style: { background: THEME.teal } }), h("strong", null, `${syncedCount}/${apps.length}`), " synced")
        )
      ),
      error &&
        h(
          "div",
          { className: "dp-error" },
          error
        ),
      loading
        ? h("div", { style: { color: THEME.muted, fontSize: "13px" } }, "Loading deployment pipelines…")
        : visibleSites.length === 0
          ? h("div", { className: "dp-empty" }, "No pipelines match your filter.")
          : h(
              "div",
              { className: "dp-list" },
              visibleSites.map((site) => {
                const presentEnvs = ENVS.filter((e) => !!sitesMap[site][e]);
                const firstAppName = presentEnvs.length > 0 ? sitesMap[site][presentEnvs[0]]?.metadata?.name || site : site;
                const searchPrefix = firstAppName.replace(/-(qa|test|uat|prod)$/, "");
                const stageTags = presentEnvs.map((e) => extractTag(sitesMap[site][e]));
                const uniqueTags = Array.from(new Set(stageTags.filter((t) => t && t !== "—")));
                const headEnv = presentEnvs[0];
                const headTag = headEnv ? extractTag(sitesMap[site][headEnv]) : "—";
                const headNum = parseBuildNum(headTag);
                let maxDelta = 0;
                if (headNum !== null) {
                  for (const t of stageTags) {
                    const n = parseBuildNum(t);
                    if (n !== null && headNum > n && headNum - n > maxDelta) maxDelta = headNum - n;
                  }
                }
                const stageNodes = [];
                presentEnvs.forEach((env, idx) => {
                  const app = sitesMap[site][env];
                  const prevEnv = idx > 0 ? presentEnvs[idx - 1] : null;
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

                  const appName = app.metadata.name;
                  const health = app?.status?.health?.status || "Unknown";
                  const sync = app?.status?.sync?.status || "Unknown";
                  const opPhase = app?.status?.operationState?.phase || "";
                  const opMsg = app?.status?.operationState?.message || "";
                  const isError = health === "Degraded" || health === "Missing" || opPhase === "Error" || opPhase === "Failed";
                  const isProgressing = !isError && (health === "Progressing" || sync === "OutOfSync" || opPhase === "Running");
                  const openUrl = extractUrl(app);
                  const borderCol = health !== "Healthy" ? statusColor(health) : statusColor(sync);

                  stageNodes.push(
                    h(
                      "div",
                      { key: `${site}-${env}`, className: "dp-stage" },
                      h(
                        "div",
                        { className: "dp-stage-head", style: { background: ENV_META[env].color } },
                        h(
                          "div",
                          { className: "dp-stage-head-left" },
                          idx === 0 &&
                            h(
                              "svg",
                              {
                                width: 12,
                                height: 12,
                                viewBox: "0 0 24 24",
                                fill: "currentColor",
                                title: "Auto-promoted stage",
                                style: { flexShrink: 0, display: "block" },
                              },
                              h("path", { d: "M13 2L4 14h6l-1 8 9-12h-6l1-8z" })
                            ),
                          ENV_META[env].label
                        ),
                        h(
                          "div",
                          { className: "dp-stage-head-actions" },
                          isError &&
                            h(
                              "a",
                              {
                                href: `/applications/argocd/${appName}`,
                                className: "dp-head-icon dp-head-icon--error",
                                title: opMsg || `${health}${opPhase ? ` (${opPhase})` : ""} — click to inspect`,
                              },
                              `! ${opPhase === "Error" || opPhase === "Failed" ? "Error" : health}`
                            ),
                          isProgressing &&
                            h(
                              "span",
                              {
                                className: "dp-head-icon dp-head-icon--progress",
                                title: opMsg || `${health} · ${sync}`,
                              },
                              h(
                                "svg",
                                {
                                  width: 13,
                                  height: 13,
                                  viewBox: "0 0 24 24",
                                  fill: "none",
                                  stroke: "currentColor",
                                  strokeWidth: 2.4,
                                  strokeLinecap: "round",
                                  className: "dp-spin",
                                  style: { display: "block" },
                                },
                                h("path", { d: "M21 12a9 9 0 1 1-6.219-8.56" })
                              )
                            ),
                          !isProgressing && idx > 0 && prevTag !== "—" && tag !== "—" && tag !== prevTag &&
                            h(
                              "a",
                              {
                                href: kargoStageUrl(site, env, prevApp ? freightMap[prevApp.metadata.name] : ""),
                                target: "_blank",
                                rel: "noreferrer",
                                className: "dp-head-icon",
                                title: `Promote ${prevTag} → ${ENV_META[env].label} in Kargo`,
                              },
                              h(
                                "svg",
                                {
                                  width: 13,
                                  height: 13,
                                  viewBox: "0 0 24 24",
                                  fill: "none",
                                  stroke: "currentColor",
                                  strokeWidth: 2,
                                  strokeLinecap: "round",
                                  strokeLinejoin: "round",
                                  style: { display: "block" },
                                },
                                h("path", { d: "M1 3h15v13H1z" }),
                                h("path", { d: "M16 8h4l3 3v5h-7V8z" }),
                                h("circle", { cx: 5.5, cy: 18.5, r: 2.5 }),
                                h("circle", { cx: 18.5, cy: 18.5, r: 2.5 })
                              )
                            ),
                          openUrl &&
                            h(
                              "a",
                              {
                                href: openUrl,
                                target: "_blank",
                                rel: "noreferrer",
                                className: "dp-head-icon",
                                title: `Open ${openUrl}`,
                              },
                              h(
                                "svg",
                                {
                                  width: 13,
                                  height: 13,
                                  viewBox: "0 0 24 24",
                                  fill: "none",
                                  stroke: "currentColor",
                                  strokeWidth: 2,
                                  strokeLinecap: "round",
                                  strokeLinejoin: "round",
                                  style: { display: "block" },
                                },
                                h("circle", { cx: 12, cy: 12, r: 10 }),
                                h("path", { d: "M2 12h20" }),
                                h("path", { d: "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" })
                              )
                            ),
                          h(
                            "a",
                            {
                              href: `/applications/argocd/${appName}`,
                              className: "dp-head-icon",
                              title: `Inspect ${appName} resource tree`,
                            },
                            h(
                              "svg",
                              {
                                width: 13,
                                height: 13,
                                viewBox: "0 0 24 24",
                                fill: "none",
                                stroke: "currentColor",
                                strokeWidth: 2.2,
                                strokeLinecap: "round",
                                strokeLinejoin: "round",
                                style: { display: "block" },
                              },
                              h("rect", { x: 9, y: 2, width: 6, height: 5, rx: 1 }),
                              h("rect", { x: 2, y: 17, width: 6, height: 5, rx: 1 }),
                              h("rect", { x: 16, y: 17, width: 6, height: 5, rx: 1 }),
                              h("path", { d: "M12 7v5M5 17v-3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" })
                            )
                          )
                        )
                      ),
                      h(
                        "div",
                        { className: "dp-stage-body" },
                        h(
                          "div",
                          { className: "dp-stage-status-row" },
                          h(
                            "span",
                            { className: "dp-stage-metric" },
                            "Sync",
                            h("span", { style: { width: "8px", height: "8px", borderRadius: "999px", background: statusColor(sync), display: "inline-block" } })
                          ),
                          h(
                            "span",
                            { className: "dp-stage-metric" },
                            health,
                            h("span", { style: { color: statusColor(health), fontSize: "12px" } }, health === "Healthy" ? "♥" : "●")
                          )
                        ),
                        h(
                          "div",
                          { className: "dp-version-row" },
                          h("span", { className: "dp-ver-pill" }, tag),
                          idx > 0 && tag !== headTag && headNum !== null && parseBuildNum(tag) !== null && headNum > parseBuildNum(tag) &&
                            h(
                              "span",
                              {
                                className: "dp-diff-minus",
                                style: { fontSize: "11px", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontWeight: 700 },
                                title: `${ENV_META[env].label} (${tag}) is ${headNum - parseBuildNum(tag)} behind ${ENV_META[headEnv].label} (${headTag})`,
                              },
                              `-${headNum - parseBuildNum(tag)}`
                            )
                        )
                      ),
                      h(
                        "div",
                        { className: "dp-stage-foot", title: extractDeployedAt(app) ? new Date(extractDeployedAt(app)).toLocaleString() : "No deployment timestamp" },
                        `Deployed ${formatRelativeTime(extractDeployedAt(app))}`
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
                          href: `/applications?search=${encodeURIComponent(searchPrefix)}`,
                          className: "dp-plan-title",
                          title: `Filter Argo CD applications to ${searchPrefix}`,
                        },
                        site
                      ),
                      uniqueTags.length > 1 &&
                        h(
                          "div",
                          {
                            className: "dp-plan-drift",
                            title: maxDelta > 0 ? `${ENV_META[headEnv].label} (${headTag}) is up to ${maxDelta} build(s) ahead` : "Stages are on different versions",
                          },
                          maxDelta > 0
                            ? [
                                h("span", { key: "p", className: "dp-diff-plus" }, `+${maxDelta}`),
                                h("span", { key: "m", className: "dp-diff-minus" }, `-${maxDelta}`),
                              ]
                            : h("span", { className: "dp-diff-minus" }, `≠ ${uniqueTags.length}`)
                        )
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
                      "Kargo ↗"
                    )
                  ),
                  h("div", { className: "dp-track" }, ...stageNodes)
                );
              })
            )
      )
    );
  }

  window.extensionsAPI.registerSystemLevelExtension(
    EnvMatrixPage,
    "Pipelines",
    "/env-matrix",
    "fa-project-diagram"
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
    const site = app?.metadata?.labels?.app || name.replace(/-(qa|test|uat|prod)$/, "");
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
      return href.includes("env-matrix") || text === "pipelines" || text === "environments";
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
  function enhanceShell() {
    ensureGlobalThemeStyle();
    const cur = getSavedTheme();
    syncArgoNativeTheme(cur === "light" ? "light" : "dark");
    pinEnvironmentsFirst();
    ensureSidebarThemeSwitcher();
  }
  ensureGlobalThemeStyle();
  applyGlobalTheme(getSavedTheme());
  const navObserver = new MutationObserver(enhanceShell);
  if (document.body) {
    navObserver.observe(document.body, { childList: true, subtree: true });
  }
  setInterval(enhanceShell, 500);
  enhanceShell();
})(window);
