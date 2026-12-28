{
  "use strict";

  const TOKEN_KEY = "arena_pair_token";
  const DEFAULT_HELPER_URL = "http://127.0.0.1:8797";
  const VALID_TABS = ["live", "contest", "year-by-year", "strategies", "models"];
  const LOGO_MAP = {
    claude: { src: "logos/claude-color.svg", light: false },
    anthropic: { src: "logos/claude-color.svg", light: false },
    zhipu: { src: "logos/zhipu-color.svg", light: true },
    deepseek: { src: "logos/deepseek-color.svg", light: false },
    gemini: { src: "logos/gemini-color.svg", light: false },
    google: { src: "logos/gemini-color.svg", light: false },
    grok: { src: "logos/grok.svg", light: true },
    xai: { src: "logos/grok.svg", light: true },
    groq: { src: "logos/groq.svg", light: true },
    kimi: { src: "logos/kimi-color.svg", light: true },
    moonshot: { src: "logos/kimi-color.svg", light: true },
    mistral: { src: "logos/mistral-color.svg", light: false },
    nvidia: { src: "logos/nvidia-color.svg", light: false },
    openai: { src: "logos/openai.svg", light: true },
    chatgpt: { src: "logos/openai.svg", light: true },
    gpt: { src: "logos/openai.svg", light: true },
    openrouter: { src: "logos/openrouter.svg", light: true },
    perplexity: { src: "logos/perplexity-color.svg", light: false },
    pplx: { src: "logos/perplexity-color.svg", light: false },
    decider: { src: "logos/perplexity-color.svg", light: false },
    qwen: { src: "logos/qwen-color.svg", light: true }
  };

  function isDemoMode() {
    return true; // First public version: sample data only, never contacts a helper.
  }

  function stripDashes(text) {
    return String(text == null ? "" : text).replace(/\u2014|\u2013/g, "-");
  }

  function getTabFromHash() {
    const raw = (window.location.hash || "").replace(/^#/, "").toLowerCase();
    if (VALID_TABS.indexOf(raw) >= 0) { return raw; }
    const params = new URLSearchParams(raw);
    const t = (params.get("tab") || "").toLowerCase();
    return VALID_TABS.indexOf(t) >= 0 ? t : "live";
  }

  function extractPairTokenFromHash() {
    if (isDemoMode()) { return null; }
    const hash = window.location.hash || "";
    if (hash.length < 2) { return null; }
    const params = new URLSearchParams(hash.slice(1));
    const token = params.get("pair");
    if (!token) { return null; }
    try { window.sessionStorage.setItem(TOKEN_KEY, token); } catch (_err) { return token; }
    const tab = (params.get("tab") || "").toLowerCase();
    const nextHash = VALID_TABS.indexOf(tab) >= 0 ? ("#" + tab) : "#live";
    window.history.replaceState(null, "", window.location.pathname + window.location.search + nextHash);
    return token;
  }

  function getStoredToken() {
    try { return window.sessionStorage.getItem(TOKEN_KEY) || ""; } catch (_err) { return ""; }
  }

  function helperBaseUrl() {
    const host = window.location.hostname;
    if (host === "127.0.0.1" || host === "localhost") { return window.location.origin; }
    return DEFAULT_HELPER_URL;
  }

  function buildHeaders(method, path) {
    const headers = {};
    if (path !== "/api/hello") {
      const token = getStoredToken();
      if (token) { headers["X-Arena-Token"] = token; }
    }
    if (method === "POST") { headers["Content-Type"] = "application/json"; }
    return headers;
  }

  function request(method, path, body) {
    if (isDemoMode()) {
      return Promise.reject(new Error("Helper requests are disabled in demo mode."));
    }
    const opts = { method: method, headers: buildHeaders(method, path), cache: "no-store" };
    if (method === "POST") { opts.body = JSON.stringify(body || {}); }
    return window.fetch(helperBaseUrl() + path, opts).then(function (resp) {
      return resp.json().catch(function () {
        return { ok: false, error: "Helper returned invalid data." };
      }).then(function (data) {
        if (!resp.ok || data.ok === false) {
          const msg = (data && data.error) ? stripDashes(data.error) : ("Request failed with status " + resp.status + ".");
          const err = new Error(msg);
          err.status = resp.status;
          err.payload = data;
          throw err;
        }
        return data;
      });
    });
  }

  function resolveLogo(slug, name, modelId) {
    const hay = [slug || "", name || "", modelId || ""].join(" ").toLowerCase();
    const keys = Object.keys(LOGO_MAP);
    for (let i = 0; i < keys.length; i += 1) {
      if (hay.indexOf(keys[i]) >= 0) { return LOGO_MAP[keys[i]]; }
    }
    const clean = stripDashes(name || slug || "AI").trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    const letters = parts.length >= 2 ? (parts[0][0] + parts[1][0]) : clean.slice(0, 2);
    return { src: null, light: false, initial: (letters || "AI").toUpperCase() };
  }

  function makeLogoChip(slug, name, modelId) {
    const info = resolveLogo(slug, name, modelId);
    const chip = document.createElement("span");
    chip.className = "logo-chip" + (info.light ? " logo-chip-light" : "");
    if (info.src) {
      const img = document.createElement("img");
      img.src = info.src;
      img.alt = "";
      img.width = 18;
      img.height = 18;
      chip.appendChild(img);
    } else {
      const span = document.createElement("span");
      span.className = "logo-initial";
      span.setAttribute("aria-hidden", "true");
      span.textContent = info.initial || "AI";
      chip.appendChild(span);
    }
    return chip;
  }

  function makeEntityHead(slug, name, exactModel) {
    const wrap = document.createElement("span");
    wrap.className = "entity-head";
    wrap.appendChild(makeLogoChip(slug, name, exactModel));
    const titles = document.createElement("span");
    titles.className = "entity-titles";
    const nm = document.createElement("span");
    nm.className = "entity-name";
    nm.textContent = stripDashes(name || "Model");
    titles.appendChild(nm);
    if (exactModel) {
      const md = document.createElement("span");
      md.className = "entity-model";
      md.textContent = stripDashes(exactModel);
      titles.appendChild(md);
    }
    wrap.appendChild(titles);
    return wrap;
  }

  function toNum(v) {
    return (v === null || v === undefined || v === "") ? NaN : Number(v);
  }

  function fmtMetric(kind, val) {
    const n = toNum(val);
    if (!isFinite(n)) { return "N/A"; }
    if (kind === "money") { return "$" + Math.round(n).toLocaleString("en-US"); }
    if (kind === "money2") { return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    if (kind === "signed_money") { return (n >= 0 ? "+$" : "-$") + Math.round(Math.abs(n)).toLocaleString("en-US"); }
    if (kind === "pct") { return (n >= 0 ? "+" : "") + n.toFixed(1) + "%"; }
    if (kind === "dd") { return Math.abs(n).toFixed(1) + "%"; }
    if (kind === "elapsed") {
      const s = Math.max(0, Math.floor(n));
      const m = Math.floor(s / 60);
      return m > 0 ? (m + "m " + (s % 60) + "s") : (s + "s");
    }
    return n.toFixed(2);
  }

  function pickMetrics(block) {
    if (!block || typeof block !== "object") { return null; }
    const s = block.overall || block;
    const eq = s.final_equity != null ? s.final_equity : (s.end_value != null ? s.end_value : s.ending_equity);
    const ret = s.cagr_pct != null ? s.cagr_pct : (s.cagr != null ? Number(s.cagr) * 100 : s.annual_return_pct);
    const dd = s.max_dd_pct != null ? s.max_dd_pct : (s.max_drawdown != null ? Number(s.max_drawdown) * 100 : s.max_drawdown_pct);
    const cal = s.calmar != null ? s.calmar : s.score;
    const tr = s.trades != null ? s.trades : s.trade_count;
    return {
      final_equity: toNum(eq), cagr_pct: toNum(ret), max_dd_pct: toNum(dd),
      calmar: toNum(cal), trades: tr, trades_per_year: toNum(s.trades_per_year)
    };
  }

  function formatStateLabel(raw) {
    const key = String(raw || "").trim().toLowerCase();
    const map = {
      queued: "Waiting", waiting: "Waiting", starting: "Waiting",
      thinking: "Thinking", testing: "Testing",
      "waiting for nvidia": "Waiting For NVIDIA", waiting_for_nvidia: "Waiting For NVIDIA",
      "waiting for reply": "Waiting For Reply", waiting_for_reply: "Waiting For Reply",
      "not available on your nvidia account": "Not Available On Your NVIDIA Account",
      "no valid entry": "No Valid Entry", done: "Done", failed: "Failed", stopped: "Stopped"
    };
    return map[key] || (raw ? stripDashes(raw) : "Waiting");
  }

  window.ArenaApi = {
    VALID_TABS: VALID_TABS,
    isDemoMode: isDemoMode,
    stripDashes: stripDashes,
    getTabFromHash: getTabFromHash,
    extractPairTokenFromHash: extractPairTokenFromHash,
    getStoredToken: getStoredToken,
    helperBaseUrl: helperBaseUrl,
    resolveLogo: resolveLogo,
    makeLogoChip: makeLogoChip,
    makeEntityHead: makeEntityHead,
    toNum: toNum,
    fmtMetric: fmtMetric,
    pickMetrics: pickMetrics,
    formatStateLabel: formatStateLabel,
    hello: function () { return request("GET", "/api/hello"); },
    getLive: function () { return request("GET", "/api/live"); },
    getModels: function () { return request("GET", "/api/models"); },
    saveModel: function (p) { return request("POST", "/api/models/save", p); },
    replaceKey: function (p) { return request("POST", "/api/models/replace-key", p); },
    deleteModel: function (name) { return request("POST", "/api/models/delete", { name: name }); },
    testModel: function (p) { return request("POST", "/api/models/test", p); },
    remoteModels: function (p) { return request("POST", "/api/models/remote-models", p); },
    startContest: function (p) { return request("POST", "/api/contest/start", p); },
    stopContest: function () { return request("POST", "/api/contest/stop", {}); },
    runDecider: function (p) { return request("POST", "/api/contest/decider", p || {}); },
    contestStatus: function () { return request("GET", "/api/contest/status"); },
    contestResults: function () { return request("GET", "/api/contest/results"); },
    contestCode: function (cid) { return request("GET", "/api/contest/code?contestant=" + encodeURIComponent(cid)); }
  };
}
