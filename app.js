{
  "use strict";

  const state = {
    connected: false, demo: false, activeTab: "live",
    modelsData: null, resultsData: null, liveData: null,
    liveUpdatedMs: 0, pollContestTimer: null, pollLiveTimer: null, freshnessTimer: null,
    pendingStart: null, replaceTarget: "", demoSampleCode: "",
    eventLog: [], lastStates: Object.create(null)
  };
  const byId = function (id) { return document.getElementById(id); };
  const api = function () { return window.ArenaApi; };

  function setTabStateBox(tab, kind, text) {
    const map = {
      live: "live-state-box", contest: "contest-state-box",
      "year-by-year": "yby-state-box", strategies: "strategies-state-box", models: "models-state-box"
    };
    const box = byId(map[tab]);
    if (!box) { return; }
    if (!text) { box.className = "state-box hidden"; box.textContent = ""; return; }
    box.className = "state-box" + (kind === "error" ? " state-box-error" : (kind === "loading" ? " state-box-loading" : ""));
    box.textContent = api().stripDashes(text);
  }

  function setAllTabStates(kind, text) {
    for (const tab of api().VALID_TABS) { setTabStateBox(tab, kind, text); }
  }

  function setConnectionState(connected, message) {
    state.connected = connected;
    const badge = byId("connection-badge");
    badge.className = "status-pill " + (connected ? "status-live" : "status-off");
    const icon = badge.querySelector(".status-icon");
    if (icon) { icon.textContent = ""; }
    byId("connection-label").textContent = connected ? "Connected" : "Not Connected";
    byId("connection-help").textContent = message || (connected
      ? "Local helper is ready on this PC." : "Open the AI Arena shortcut on your PC.");
  }

  function activateTab(tabId, updateHash, focusBtn) {
    const target = api().VALID_TABS.indexOf(tabId) >= 0 ? tabId : "live";
    state.activeTab = target;
    const btns = document.querySelectorAll('[role="tab"]');
    for (const btn of btns) {
      const active = btn.dataset.tab === target;
      btn.setAttribute("aria-selected", active ? "true" : "false");
      btn.tabIndex = active ? 0 : -1;
      const panel = byId(btn.getAttribute("aria-controls"));
      if (panel) { panel.hidden = !active; }
      if (active && focusBtn) { btn.focus(); }
    }
    if (updateHash) {
      const next = "#" + target;
      if (window.location.hash !== next) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search + next);
      }
    }
  }

  function bindTabs() {
    const btns = Array.from(document.querySelectorAll('[role="tab"]'));
    btns.forEach(function (btn, idx) {
      btn.addEventListener("click", function () { activateTab(btn.dataset.tab, true, false); });
      btn.addEventListener("keydown", function (evt) {
        let nextIdx = -1;
        if (evt.key === "ArrowRight") { nextIdx = (idx + 1) % btns.length; }
        else if (evt.key === "ArrowLeft") { nextIdx = (idx - 1 + btns.length) % btns.length; }
        else if (evt.key === "Home") { nextIdx = 0; }
        else if (evt.key === "End") { nextIdx = btns.length - 1; }
        if (nextIdx >= 0) { evt.preventDefault(); activateTab(btns[nextIdx].dataset.tab, true, true); }
      });
    });
    window.addEventListener("hashchange", function () { activateTab(api().getTabFromHash(), false, false); });
  }

  function recordEvents(items) {
    const now = new Date().toTimeString().slice(0, 8);
    for (const it of items || []) {
      const key = it.id || it.name || "ai";
      const sig = String(it.round || 0) + ":" + String(it.state || it.status || "");
      if (state.lastStates[key] !== sig) {
        state.lastStates[key] = sig;
        state.eventLog.push(now + " " + (it.name || key) + " Round " + (it.round || 0) + ": " + api().formatStateLabel(it.state || it.status));
      }
    }
  }

  function deciderAvailableFromModels(data) {
    if (!data) { return false; }
    if (data.decider_available) { return true; }
    const dec = data.nvidia_env && data.nvidia_env.decider;
    if (dec && (dec.enabled || dec.has_key || dec.available)) { return true; }
    const kenv = (data.keys_env && data.keys_env.providers) || (Array.isArray(data.keys_env) ? data.keys_env : []);
    return kenv.some(function (k) { return k.provider === "nvidia" && (k.found || k.status === "Found In Your Keys File"); });
  }

  function handleViewCode(cid, name) {
    byId("code-dialog-title").textContent = "Strategy: " + api().stripDashes(name);
    byId("code-dialog-meta").textContent = "Read-only strategy code.";
    if (state.demo) { byId("strategy-code-block").textContent = (state.publicCode && state.publicCode[cid]) || "The code appears here after the contest."; byId("code-dialog").showModal(); return; }
    api().contestCode(cid).then(function (data) {
      byId("strategy-code-block").textContent = ((data.entry || data).code) || "No code available.";
      byId("code-dialog").showModal();
    }).catch(function (err) { setTabStateBox("strategies", "error", err.message); });
  }

  function modelActions() {
    return {
      onTest: function (name) {
        byId("models-feedback").textContent = "Testing " + name + "...";
        api().testModel({ name: name }).then(function (res) {
          byId("models-feedback").textContent = res.ok ? (name + ": Connection succeeded.") : (name + ": " + (res.error || "Test failed."));
        }).catch(function (err) { byId("models-feedback").textContent = err.message; });
      },
      onReplace: function (name) {
        state.replaceTarget = name;
        byId("replace-key-model-label").textContent = "Model: " + name;
        byId("replace-key-input").value = "";
        byId("replace-key-error").textContent = "";
        byId("replace-key-dialog").showModal();
      },
      onDelete: function (name) {
        api().deleteModel(name).then(function () {
          byId("models-feedback").textContent = "Removed " + name + ".";
          return refreshModels();
        }).catch(function (err) { byId("models-feedback").textContent = err.message; });
      }
    };
  }

  function refreshModels() {
    setTabStateBox("models", "loading", "Loading models from local helper...");
    return api().getModels().then(function (data) {
      state.modelsData = data;
      setTabStateBox("models", "", "");
      window.ArenaModelsTab.renderModelsTab(data, modelActions(), false);
      window.ArenaContestTab.renderContestantPicker(data, false);
      updateDeciderUi();
    }).catch(function (err) { setTabStateBox("models", "error", err.message); });
  }

  function updateDeciderUi() {
    const hasRun = Boolean(state.resultsData && state.resultsData.run_id && (state.resultsData.rankings || []).length);
    window.ArenaContestTab.updateDeciderReplayBox(hasRun, deciderAvailableFromModels(state.modelsData), state.demo);
  }

  function refreshLive() {
    if (state.demo || !state.connected || document.hidden) { return Promise.resolve(); }
    return api().getLive().then(function (data) {
      state.liveData = data;
      state.liveUpdatedMs = Date.now();
      setTabStateBox("live", "", "");
      window.ArenaLiveTab.renderLiveTab(data, { connected: true, demo: false });
      window.ArenaLiveTab.updateFreshnessLabel(byId("live-freshness"), state.liveUpdatedMs, false);
    }).catch(function (err) {
      setTabStateBox("live", "error", "Live update error: " + err.message + " Check that the local helper is running.");
    });
  }

  function startLivePolling() {
    if (state.pollLiveTimer) { window.clearInterval(state.pollLiveTimer); }
    if (state.freshnessTimer) { window.clearInterval(state.freshnessTimer); }
    state.pollLiveTimer = window.setInterval(function () { if (!document.hidden) { refreshLive(); } }, 5000);
    state.freshnessTimer = window.setInterval(function () {
      window.ArenaLiveTab.updateFreshnessLabel(byId("live-freshness"), state.liveUpdatedMs, state.demo);
    }, 1000);
  }

  function refreshContestState() {
    return api().contestStatus().then(function (data) {
      const running = Boolean(data.running);
      byId("stop-contest-btn").disabled = !running;
      const src = (data.status && data.status.contestants) || data.live || [];
      const list = Array.isArray(src) ? src : Object.keys(src).map(function (k) { return src[k]; });
      recordEvents(list);
      window.ArenaContestTab.renderContestProgress(list, state.eventLog, { demo: false });
      if (!running && state.pollContestTimer) { window.clearInterval(state.pollContestTimer); state.pollContestTimer = null; }
      return api().contestResults();
    }).then(function (res) {
      state.resultsData = (res && res.results) || null;
      window.ArenaResultsTab.renderYearByYear(state.resultsData, handleViewCode);
      window.ArenaResultsTab.renderStrategiesTab(state.resultsData, handleViewCode, false);
      updateDeciderUi();
      const emptyMsg = (!state.resultsData || !(state.resultsData.rankings || []).length)
        ? "No contest results yet. Go to the Contest tab and run a contest first." : "";
      setTabStateBox("year-by-year", "", emptyMsg);
      setTabStateBox("strategies", "", emptyMsg);
    }).catch(function (err) {
      setTabStateBox("contest", "error", err.message);
    });
  }

  function handleAddModel(evt) {
    evt.preventDefault();
    if (state.demo) { return; }
    const payload = {
      provider: byId("provider-select").value, name: byId("model-display-name").value.trim(),
      base_url: byId("model-base-url").value.trim(), model: byId("model-id-input").value.trim(),
      api_key: byId("model-api-key").value.trim(), max_calls: Number(byId("model-max-calls").value)
    };
    byId("model-api-key").value = "";
    byId("models-feedback").textContent = "Saving model...";
    api().saveModel(payload).then(function () {
      byId("add-model-form").reset();
      window.ArenaModelsTab.syncProviderDefaults((state.modelsData && state.modelsData.providers) || []);
      byId("models-feedback").textContent = "Model saved securely on this PC.";
      return refreshModels();
    }).catch(function (err) { byId("models-feedback").textContent = err.message; });
  }

  function handleContestSubmit(evt) {
    evt.preventDefault();
    if (state.demo) { return; }
    const checked = byId("contestants-picker").querySelectorAll("input[type=checkbox]:checked");
    const rounds = Number(byId("contest-rounds").value);
    const chatgptModel = byId("contest-chatgpt-model").value.trim() || "gpt-6-luna";
    const selected = [];
    const apiItems = [];
    for (const cb of checked) {
      if (cb.value === "chatgpt_cli") { selected.push({ id: "chatgpt_cli", kind: "chatgpt_cli", model: chatgptModel }); }
      else { selected.push(cb.value); }
      if (cb.dataset.kind === "api") { apiItems.push({ name: cb.dataset.name, calls: Math.min(rounds, Number(cb.dataset.maxCalls) || 8) }); }
    }
    if (!selected.length) { byId("contest-feedback").textContent = "Tick at least one contestant first."; return; }
    if (apiItems.length) { openConfirmDialog(selected, rounds, apiItems); return; }
    launchContest({ contestants: selected, rounds: rounds, chatgpt_model: chatgptModel, confirm_api_calls: false });
  }

  function openConfirmDialog(selected, rounds, apiItems) {
    const chatgptModel = byId("contest-chatgpt-model").value.trim() || "gpt-6-luna";
    state.pendingStart = { contestants: selected, rounds: rounds, chatgpt_model: chatgptModel, confirm_api_calls: true };
    const list = byId("confirm-breakdown");
    while (list.firstChild) { list.removeChild(list.firstChild); }
    let total = 0;
    for (const item of apiItems) {
      total += item.calls;
      const li = document.createElement("li");
      li.textContent = item.name + ": up to " + item.calls + " calls";
      list.appendChild(li);
    }
    byId("confirm-summary").textContent = "This contest can make at most " + total + " billable API calls. Click Confirm And Start to continue.";
    byId("confirm-dialog").showModal();
  }

  function launchContest(payload) {
    byId("contest-feedback").textContent = "Starting contest...";
    api().startContest(payload).then(function (data) {
      byId("contest-feedback").textContent = "Contest started (" + data.run_id + ").";
      byId("stop-contest-btn").disabled = false;
      if (state.pollContestTimer) { window.clearInterval(state.pollContestTimer); }
      refreshContestState();
      state.pollContestTimer = window.setInterval(refreshContestState, 2000);
    }).catch(function (err) { byId("contest-feedback").textContent = err.message; });
  }

  function connectHelper() {
    setAllTabStates("loading", "Connecting to the local AI Arena helper on this PC...");
    return api().hello().then(function () {
      setConnectionState(true, "Local helper is connected.");
      setAllTabStates("", "");
      startLivePolling();
      return Promise.all([refreshModels(), refreshContestState(), refreshLive()]);
    }).catch(function (err) {
      const msg = (err && err.status === 401)
        ? "Helper is running, but this tab needs a pairing token. Open the AI Arena shortcut on your PC."
        : "Offline: local helper is not running. Open the AI Arena shortcut on your PC, or click Sample Data to preview.";
      setConnectionState(false, "Open the AI Arena shortcut on your PC.");
      setAllTabStates("", msg);
      window.ArenaLiveTab.renderLiveTab(null, { connected: false, demo: false });
      window.ArenaContestTab.renderContestProgress([], [], { demo: false });
      window.ArenaResultsTab.renderYearByYear(null, handleViewCode);
      window.ArenaResultsTab.renderStrategiesTab(null, handleViewCode, false);
    });
  }

  // Results are published to the live-data branch from the PC that runs the contest.
  const PUBLIC_DATA_URL = "https://raw.githubusercontent.com/researchbyayan/ai-trading-contest/live-data/data.json";
  const PUBLIC_POLL_MS = 60000;
  const STATUS_TEXT = { running: "Training Now", completed: "Contest Finished", stopped: "Paused" };

  function agoText(iso) {
    const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
    return min < 1 ? "Updated just now." : "Updated " + min + (min === 1 ? " minute ago." : " minutes ago.");
  }

  function renderPublicPrice(data) {
    const known = typeof data.eth_price === "number";
    byId("live-eth-price").textContent = known ? api().fmtMetric("money2", data.eth_price) : "Loading";
    byId("live-freshness").className = "status-pill " + (known ? "status-live" : "status-warn");
    byId("live-freshness").textContent = known ? agoText(data.updated_at).replace(".", "") : "Waiting For Price";
    byId("live-helper-summary").textContent = "This is the real Ethereum price. Each AI starts trading it with a fake $10,000 after the contest.";
  }

  function renderPublic(data) {
    const st = data.status || {};
    const banner = byId("demo-banner");
    byId("connection-label").textContent = STATUS_TEXT[st.status] || "Waiting To Start";
    byId("connection-badge").className = "status-pill " + (st.status === "stopped" ? "status-off" : "status-live");
    renderPublicPrice(data);
    banner.classList.remove("hidden");
    banner.textContent = data.headline + " " + agoText(data.updated_at);
    window.ArenaContestTab.renderContestProgress(st.contestants || [], st.events || [], { demo: false });
    state.publicCode = data.code || {};
    if (data.results && (data.results.rankings || []).length) {
      window.ArenaResultsTab.renderYearByYear(data.results, handleViewCode, false);
      window.ArenaResultsTab.renderStrategiesTab(data.results, handleViewCode, false);
      setTabStateBox("year-by-year", "", "");
      setTabStateBox("strategies", "", "");
    }
  }

  function refreshPublic() {
    // The minute in the address skips old copies kept by the network.
    return fetch(PUBLIC_DATA_URL + "?t=" + Math.floor(Date.now() / PUBLIC_POLL_MS), { cache: "no-store" })
      .then(function (r) { if (!r.ok) { throw new Error("not published yet"); } return r.json(); })
      .then(function (data) { state.publicData = data; renderPublic(data); })
      .catch(function () { if (state.publicData) { renderPublic(state.publicData); } });
  }

  function initDemoMode() {
    // Public waiting page: real contest line-up, no results yet, no made-up numbers.
    state.demo = true;
    byId("demo-banner").classList.remove("hidden");
    setConnectionState(false, "Four AIs. Same prices. No internet access for any of them.");
    byId("connection-label").textContent = "Waiting To Start";
    const line = [
      ["claude_agy", "Claude Opus 5.5", "claude", "claude-opus-5-5-high"],
      ["gemini_cli", "Gemini", "gemini", "gemini-4-neon-xhigh"],
      ["nvidia_qwen", "Qwen4 35B", "qwen", "qwen/qwen4-35b-a3b"],
      ["nvidia_glm", "GLM 5.3 Flash", "zhipu", "z-ai/glm-5.3-flash"]
    ].map(function (r) { return { id: r[0], name: r[1], logo: r[2], exact_model: r[3], round: 0, total_rounds: 6, state: "Waiting" }; });
    window.ArenaLiveTab.renderLiveTab(null, { connected: true, demo: false });
    window.ArenaContestTab.renderContestProgress(line, ["Training starts December 28, 2026 at 11:30 AM Central."], { demo: false });
    window.ArenaResultsTab.renderYearByYear({ rankings: [] }, handleViewCode, false);
    window.ArenaResultsTab.renderStrategiesTab({ rankings: [] }, handleViewCode, false);
    setTabStateBox("live", "", "Live fake-money trading begins after the contest finishes.");
    setTabStateBox("year-by-year", "", "No results yet. The AIs train on 2017 to 2021, then get tested on 2022 to 2026.");
    setTabStateBox("strategies", "", "No strategies yet. Each AI writes its own once training starts.");
    refreshPublic();
    setInterval(refreshPublic, PUBLIC_POLL_MS);
  }

  function bindFormEvents() {
    byId("provider-select").addEventListener("change", function () {
      window.ArenaModelsTab.syncProviderDefaults((state.modelsData && state.modelsData.providers) || []);
    });
    byId("add-model-form").addEventListener("submit", handleAddModel);
    byId("load-remote-models-btn").addEventListener("click", function () {
      if (state.demo) { return; }
      byId("models-feedback").textContent = "Loading model list...";
      api().remoteModels({
        provider: byId("provider-select").value, base_url: byId("model-base-url").value.trim(), api_key: byId("model-api-key").value.trim()
      }).then(function (data) {
        const list = byId("remote-model-options");
        while (list.firstChild) { list.removeChild(list.firstChild); }
        for (const m of (data.models || [])) { const o = document.createElement("option"); o.value = m; list.appendChild(o); }
        byId("models-feedback").textContent = "Loaded " + (data.models || []).length + " models.";
      }).catch(function (err) { byId("models-feedback").textContent = err.message; });
    });
    byId("contest-form").addEventListener("submit", handleContestSubmit);
    byId("stop-contest-btn").addEventListener("click", function () {
      api().stopContest().then(function () { byId("contest-feedback").textContent = "Stop requested."; })
        .catch(function (err) { byId("contest-feedback").textContent = err.message; });
    });
    byId("run-decider-btn").addEventListener("click", function () {
      if (state.demo) { return; }
      byId("decider-feedback").textContent = "Starting Decider replay...";
      api().runDecider({ run_id: state.resultsData && state.resultsData.run_id }).then(function () {
        byId("decider-feedback").textContent = "Decider replay running. Results will update when finished.";
        if (!state.pollContestTimer) { state.pollContestTimer = window.setInterval(refreshContestState, 2000); }
      }).catch(function (err) { byId("decider-feedback").textContent = err.message; });
    });
  }

  function bindDialogEvents() {
    byId("models-chatgpt-input").addEventListener("input", function (evt) { byId("contest-chatgpt-model").value = evt.target.value; });
    byId("contest-chatgpt-model").addEventListener("input", function (evt) { byId("models-chatgpt-input").value = evt.target.value; });
    byId("period-train-btn").addEventListener("click", function () { window.ArenaResultsTab.setPeriod("train", state.resultsData, handleViewCode); });
    byId("period-hidden-btn").addEventListener("click", function () { window.ArenaResultsTab.setPeriod("hidden", state.resultsData, handleViewCode); });
    byId("reconnect-btn").addEventListener("click", connectHelper);
    byId("confirm-cancel-btn").addEventListener("click", function () { byId("confirm-dialog").close(); });
    byId("confirm-start-btn").addEventListener("click", function () {
      byId("confirm-dialog").close();
      if (state.pendingStart) { launchContest(state.pendingStart); state.pendingStart = null; }
    });
    byId("code-close-btn").addEventListener("click", function () { byId("code-dialog").close(); });
    byId("replace-key-cancel").addEventListener("click", function () { byId("replace-key-dialog").close(); });
    byId("replace-key-form").addEventListener("submit", function (evt) {
      evt.preventDefault();
      const newKey = byId("replace-key-input").value.trim();
      byId("replace-key-input").value = "";
      api().replaceKey({ name: state.replaceTarget, api_key: newKey }).then(function () {
        byId("replace-key-dialog").close();
        byId("models-feedback").textContent = "Updated key for " + state.replaceTarget + ".";
        return refreshModels();
      }).catch(function (err) { byId("replace-key-error").textContent = err.message; });
    });
    document.addEventListener("visibilitychange", function () { if (!document.hidden && state.connected && !state.demo) { refreshLive(); } });
  }

  document.addEventListener("DOMContentLoaded", function () {
    api().extractPairTokenFromHash();
    bindTabs();
    bindFormEvents();
    bindDialogEvents();
    activateTab(api().getTabFromHash(), false, false);
    if (api().isDemoMode()) { initDemoMode(); } else { connectHelper(); }
  });
}
