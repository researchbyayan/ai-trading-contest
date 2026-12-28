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

  function renderCliModels(models) {
    const box = document.getElementById("cli-models-list");
    clearNode(box);
    const list = Array.isArray(models) ? models : [];
    if (!list.length) {
      box.appendChild(el("p", "help-text", "Connect to the local helper to inspect command line logins."));
      return;
    }
    const api = window.ArenaApi;
    for (const m of list) {
      const tile = el("div", "model-tile");
      const ok = Boolean(m.signed_in);
      tile.append(
        api.makeEntityHead(m.logo || m.id, m.name || m.id, m.model || ""),
        makePill(ok ? "Signed In" : "Not Signed In", ok ? "ok" : "off", ok ? "[OK]" : "[X]")
      );
      box.appendChild(tile);
    }
  }

  function renderKeysEnv(keysEnv) {
    const box = document.getElementById("keys-env-list");
    clearNode(box);
    const list = Array.isArray(keysEnv) ? keysEnv : ((keysEnv && keysEnv.providers) || []);
    if (!list.length) {
      box.appendChild(el("p", "help-text", "Connect to the local helper to check your keys.env file."));
      return;
    }
    const api = window.ArenaApi;
    for (const item of list) {
      const tile = el("div", "model-tile");
      const found = Boolean(item.found) || String(item.status || "") === "Found In Your Keys File";
      const label = item.name || item.label || item.provider || "Provider";
      const sub = item.dpapi_override ? "Page key overrides file" : "";
      tile.append(
        api.makeEntityHead(item.logo || item.provider, label, sub),
        makePill(found ? "Found In Your Keys File" : "Not Added", found ? "ok" : "warn", found ? "[OK]" : "[--]")
      );
      box.appendChild(tile);
    }
  }

  function renderNvidiaDecider(nvidiaEnv) {
    const box = document.getElementById("nvidia-decider-box");
    clearNode(box);
    const api = window.ArenaApi;
    const decider = nvidiaEnv && nvidiaEnv.decider;
    const ready = Boolean(decider && (decider.enabled || decider.has_key || decider.available));
    if (!ready) {
      box.appendChild(el("p", "help-text", "Decider: Picks From Choices (Off until an NVIDIA key is found)."));
      return;
    }
    const head = el("div", "section-head");
    head.append(
      api.makeEntityHead(decider.logo || "perplexity", decider.status || "Decider: Picks From Choices", decider.exact_model || decider.model || "perplexity-ai/pplx-decider-v1.3"),
      makePill("Decider Ready", "live", "[OK]")
    );
    box.appendChild(head);
    const assigns = (nvidiaEnv && nvidiaEnv.decider_assignments) || {};
    const names = Object.keys(assigns);
    if (names.length) {
      const grid = el("div", "model-grid");
      for (const agent of names) {
        const slot = assigns[agent] || {};
        const tile = el("div", "model-tile");
        tile.append(
          el("span", "entity-name", api.stripDashes(agent)),
          makePill(api.stripDashes(slot.label || "Decider Key"), "warn", "[KEY]")
        );
        grid.appendChild(tile);
      }
      box.appendChild(grid);
    }
  }

  function renderNvidiaWarnings(warnBox, nvidiaEnv) {
    const errs = (nvidiaEnv && nvidiaEnv.errors) || [];
    const notes = (nvidiaEnv && nvidiaEnv.notes) || [];
    if (!errs.length && !notes.length) { return; }
    warnBox.classList.remove("hidden");
    if (errs.length) {
      const nums = errs.map(function (e) { return "line " + Number(typeof e === "object" ? e.line : e); }).join(", ");
      warnBox.appendChild(el("div", "", "Malformed lines in nvidia.env (ignored): " + nums + "."));
    }
    for (const note of notes) {
      warnBox.appendChild(el("div", "", window.ArenaApi.stripDashes(note)));
    }
  }

  function renderNvidiaEnv(nvidiaEnv) {
    const listBox = document.getElementById("nvidia-env-list");
    const warnBox = document.getElementById("nvidia-warnings-box");
    clearNode(listBox);
    clearNode(warnBox);
    warnBox.classList.add("hidden");
    renderNvidiaDecider(nvidiaEnv);
    const models = (nvidiaEnv && nvidiaEnv.models) || [];
    if (!models.length) {
      listBox.appendChild(el("p", "help-text", "No models loaded from nvidia.env yet."));
    } else {
      const api = window.ArenaApi;
      for (const m of models) {
        const row = el("div", "api-model-row");
        const notes = [];
        if (m.extra_note) { notes.push((m.extra_keys ? (m.extra_keys + " extra ") : "Extra keys: ") + api.stripDashes(m.extra_note)); }
        if (m.decider_label) { notes.push(api.stripDashes(m.decider_label)); }
        const left = el("div", "model-meta");
        left.appendChild(api.makeEntityHead(m.logo || "nvidia", m.name || m.model, m.exact_model || m.model || ""));
        if (notes.length) { left.appendChild(el("span", "model-sub", notes.join(" | "))); }
        const isReady = Boolean(m.enabled != null ? m.enabled : m.has_key);
        const pill = m.is_decider
          ? makePill("Decider: Picks From Choices", "live", "[DEC]")
          : makePill(isReady ? "Ready" : "Off (No Key)", isReady ? "ok" : "off", isReady ? "[OK]" : "[X]");
        row.append(left, pill);
        listBox.appendChild(row);
      }
    }
    renderNvidiaWarnings(warnBox, nvidiaEnv);
  }

  function renderApiModels(models, actions, demo) {
    const box = document.getElementById("api-models-list");
    clearNode(box);
    const list = Array.isArray(models) ? models : [];
    if (!list.length) {
      box.appendChild(el("p", "help-text", "No API models saved on this PC yet."));
      return;
    }
    const api = window.ArenaApi;
    for (const item of list) {
      const row = el("div", "api-model-row");
      const meta = el("div", "model-meta");
      const keyTxt = item.has_key ? (item.last4 ? ("Key ending in " + item.last4) : "Key saved") : "No key saved";
      const decNote = item.is_decider ? " | Decider: Picks From Choices" : "";
      meta.append(
        api.makeEntityHead(item.logo || item.provider, item.name + " (" + item.provider + ")", item.exact_model || item.model),
        el("span", "model-sub tabular-num", "Max calls: " + item.max_calls + " | " + keyTxt + decNote)
      );
      const btns = el("div", "button-row");
      const mkBtn = function (label, cls, fn) {
        const b = el("button", cls, label);
        b.type = "button";
        b.disabled = Boolean(demo);
        b.addEventListener("click", fn);
        return b;
      };
      btns.append(
        mkBtn("Test", "btn btn-secondary btn-small", function () { actions.onTest(item.name); }),
        mkBtn("Replace Key", "btn btn-secondary btn-small", function () { actions.onReplace(item.name); }),
        mkBtn("Remove", "btn btn-danger btn-small", function () { actions.onDelete(item.name); })
      );
      row.append(meta, btns);
      box.appendChild(row);
    }
  }

  function renderProviders(providers) {
    const select = document.getElementById("provider-select");
    clearNode(select);
    for (const p of providers || []) {
      const opt = el("option", "", p.name || p.id || "Provider");
      opt.value = p.name || p.id || "";
      select.appendChild(opt);
    }
  }

  function syncProviderDefaults(providers) {
    const selected = document.getElementById("provider-select").value;
    document.getElementById("provider-note").textContent = "";
    for (const p of providers || []) {
      if ((p.name || p.id) === selected) {
        document.getElementById("model-base-url").value = p.base_url || "";
        document.getElementById("provider-note").textContent = window.ArenaApi.stripDashes(p.note || "");
        return;
      }
    }
  }

  function renderModelsTab(modelsData, actions, demo) {
    document.getElementById("models-sample-pill").classList.toggle("hidden", !demo);
    renderProviders((modelsData && modelsData.providers) || []);
    syncProviderDefaults((modelsData && modelsData.providers) || []);
    renderCliModels((modelsData && modelsData.cli_models) || []);
    renderKeysEnv((modelsData && modelsData.keys_env) || []);
    renderNvidiaEnv((modelsData && modelsData.nvidia_env) || null);
    renderApiModels((modelsData && modelsData.api_models) || [], actions, demo);
  }

  window.ArenaModelsTab = {
    renderModelsTab: renderModelsTab,
    syncProviderDefaults: syncProviderDefaults
  };
}
