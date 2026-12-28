{
  "use strict";

  function clearNode(node) {
    while (node.firstChild) { node.removeChild(node.firstChild); }
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (text !== undefined && text !== null) { node.textContent = String(text); }
    return node;
  }

  function makePill(text, tone, icon) {
    const pill = el("span", "status-pill status-" + tone);
    const ic = el("span", "status-icon", icon);
    ic.setAttribute("aria-hidden", "true");
    pill.append(ic, el("span", "", text));
    return pill;
  }

  function collectContestantChoices(modelsData) {
    const out = [];
    const cli = (modelsData && modelsData.cli_models) || [];
    for (const c of cli) {
      out.push({
        id: c.id, name: c.name || c.id, kind: c.kind || c.id, logo: c.logo || c.id,
        exact_model: c.exact_model || c.model || "", max_calls: 0, ready: Boolean(c.signed_in),
        default_checked: Boolean(c.default || c.default_selected || c.id === "claude_agy")
      });
    }
    if (!out.some(function (c) { return c.kind === "mailbox"; })) {
      out.push({ id: "mailbox", name: "Mailbox", kind: "mailbox", logo: "", exact_model: "manual-file-exchange", max_calls: 0, ready: true, default_checked: false });
    }
    const nv = (modelsData && modelsData.nvidia_env && modelsData.nvidia_env.models) || [];
    for (const n of nv) {
      if (n.is_decider) { continue; }
      const ok = Boolean(n.enabled != null ? n.enabled : (n.ready != null ? n.ready : n.has_key));
      out.push({
        id: n.id || ("nvidia:" + n.model), name: n.name || n.model, kind: "api",
        logo: n.logo || "nvidia", exact_model: n.exact_model || n.model || "",
        max_calls: Number(n.max_calls) || 8, ready: ok, default_checked: false
      });
    }
    const apiList = (modelsData && modelsData.api_models) || [];
    for (const a of apiList) {
      if (a.is_decider) { continue; }
      out.push({
        id: "api:" + a.name, name: a.name, kind: "api", logo: a.logo || a.provider,
        exact_model: a.exact_model || a.model || "", max_calls: Number(a.max_calls) || 8,
        ready: Boolean(a.has_key), default_checked: false
      });
    }
    return out;
  }

  function renderContestantPicker(modelsData, demo) {
    const box = document.getElementById("contestants-picker");
    clearNode(box);
    const choices = collectContestantChoices(modelsData);
    if (!choices.length) {
      box.appendChild(el("p", "help-text", "Connect to your PC helper or add models in the Models tab to choose contestants."));
      return;
    }
    const api = window.ArenaApi;
    choices.forEach(function (item, idx) {
      const label = el("label", "picker-item");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.id = "pick-contestant-" + idx;
      cb.value = item.id;
      cb.disabled = !item.ready || Boolean(demo);
      cb.checked = Boolean(item.ready && (item.default_checked || demo));
      cb.dataset.kind = item.kind;
      cb.dataset.name = item.name;
      cb.dataset.maxCalls = String(item.max_calls);
      const head = api.makeEntityHead(item.logo, item.ready ? item.name : (item.name + " (Not Ready)"), item.exact_model);
      label.append(cb, head);
      box.appendChild(label);
    });
  }

  function buildRoundTrack(currentRound, totalRounds, stateRaw, roundStates) {
    const wrap = el("div", "round-track tabular-num");
    const total = Math.max(1, Number(totalRounds) || 6);
    const cur = Math.max(0, Number(currentRound) || 0);
    const low = String(stateRaw || "").toLowerCase();
    wrap.setAttribute("aria-label", "Round " + cur + " of " + total);
    for (let r = 1; r <= total; r += 1) {
      let cls = "round-pip";
      if (roundStates && roundStates[r - 1] === "failed") { cls += " round-pip-fail"; }
      else if (low === "done" || r < cur) { cls += " round-pip-done"; }
      else if (r === cur) {
        cls += (low === "failed" || low === "no valid entry") ? " round-pip-fail" : " round-pip-active";
      }
      wrap.appendChild(el("span", cls, String(r)));
    }
    return wrap;
  }

  function stateToneAndIcon(raw) {
    const low = String(raw || "").toLowerCase();
    if (low === "done") { return ["ok", "[OK]"]; }
    if (low === "failed" || low === "no valid entry" || low.indexOf("not available") >= 0) { return ["off", "[X]"]; }
    if (low === "thinking" || low === "testing" || low.indexOf("nvidia") >= 0) { return ["live", "[..]"]; }
    return ["warn", "[--]"];
  }

  function buildProgressRow(item) {
    const api = window.ArenaApi;
    const row = el("div", "contest-row-card");
    row.appendChild(api.makeEntityHead(item.logo || item.id, item.name || item.id, item.exact_model || item.model));
    row.appendChild(buildRoundTrack(item.round, item.total_rounds || item.rounds || 6, item.state || item.status, item.round_states));
    const rawState = item.state || item.status || "Waiting";
    const pair = stateToneAndIcon(rawState);
    row.appendChild(makePill(api.formatStateLabel(rawState), pair[0], pair[1]));
    const meta = el("div", "contest-row-meta tabular-num");
    const scoreTxt = (item.best_train_calmar != null && isFinite(Number(item.best_train_calmar)))
      ? ("Best Training Score: " + api.fmtMetric("num", item.best_train_calmar)) : "No Score Yet";
    const elapsedTxt = (item.elapsed_seconds != null && isFinite(Number(item.elapsed_seconds)))
      ? (" | " + api.fmtMetric("elapsed", item.elapsed_seconds)) : "";
    meta.textContent = scoreTxt + elapsedTxt;
    row.appendChild(meta);
    if (item.note) { row.appendChild(el("div", "contest-row-note", api.stripDashes(item.note))); }
    if (item.error) {
      row.appendChild(el("div", "contest-row-err", api.stripDashes(item.error)));
    }
    return row;
  }

  function renderContestProgress(items, events, opts) {
    const rowsBox = document.getElementById("contest-rows");
    const bar = document.getElementById("contest-overall-bar");
    const lbl = document.getElementById("contest-overall-label");
    const logEl = document.getElementById("contest-event-log");
    const demo = Boolean(opts && opts.demo);
    document.getElementById("contest-sample-pill").classList.toggle("hidden", !demo);
    clearNode(rowsBox);
    clearNode(logEl);
    const list = Array.isArray(items) ? items : [];
    if (!list.length) {
      bar.value = 0;
      lbl.textContent = "0% complete";
      rowsBox.appendChild(el("p", "help-text", "No contest in progress. Tick contestants above and click Start Contest."));
    } else {
      let doneRounds = 0;
      let totalRounds = 0;
      for (const item of list) {
        const tot = Math.max(1, Number(item.total_rounds || item.rounds || 6));
        const low = String(item.state || item.status || "").toLowerCase();
        const cur = (low === "done" || low === "failed" || low === "no valid entry") ? tot : Math.max(0, Math.min(tot, Number(item.round || 0)) - 1);
        doneRounds += cur;
        totalRounds += tot;
        rowsBox.appendChild(buildProgressRow(item));
      }
      const pct = totalRounds > 0 ? Math.round((doneRounds / totalRounds) * 100) : 0;
      bar.value = pct;
      lbl.textContent = pct + "% complete (" + doneRounds + " of " + totalRounds + " rounds)";
    }
    const evList = Array.isArray(events) && events.length ? events : ["No contest events yet."];
    for (const line of evList.slice(-12).reverse()) {
      logEl.appendChild(el("li", "", window.ArenaApi.stripDashes(line)));
    }
  }

  function updateDeciderReplayBox(hasCompletedRun, deciderAvailable, demo) {
    const box = document.getElementById("decider-replay-box");
    const btn = document.getElementById("run-decider-btn");
    const show = Boolean(hasCompletedRun && deciderAvailable);
    box.classList.toggle("hidden", !show);
    btn.disabled = Boolean(demo);
  }

  window.ArenaContestTab = {
    renderContestantPicker: renderContestantPicker,
    renderContestProgress: renderContestProgress,
    updateDeciderReplayBox: updateDeciderReplayBox
  };
}
