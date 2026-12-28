{
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const RING_R = 72;
  const RING_CIRC = 2 * Math.PI * RING_R;

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const key of Object.keys(attrs || {})) {
      node.setAttribute(key, String(attrs[key]));
    }
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) { node.removeChild(node.firstChild); }
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (text !== undefined && text !== null) { node.textContent = String(text); }
    return node;
  }

  function fmtCountdown(sec) {
    if (typeof sec !== "number" || !isFinite(sec) || sec < 0) { return "Standby"; }
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return "Next " + m + "m " + (rem < 10 ? "0" : "") + rem + "s";
  }

  function renderStatusRing(svgNode, opts) {
    clearNode(svgNode);
    const stateLabel = opts.stateLabel || "Offline";
    const subLabel = opts.subLabel || "Standby";
    const fraction = Math.max(0, Math.min(1, Number(opts.fraction || 0)));
    const strokeColor = opts.active ? "#7fe3ff" : (opts.demo ? "#d9a441" : "#8f1420");
    svgNode.appendChild(svgEl("circle", {
      cx: 90, cy: 90, r: 82, fill: "none", stroke: "#d9a441",
      "stroke-width": 1.2, "stroke-dasharray": "8 6", opacity: "0.45"
    }));
    svgNode.appendChild(svgEl("circle", {
      cx: 90, cy: 90, r: RING_R, fill: "#110f15", stroke: "#2b2530", "stroke-width": 8
    }));
    const offset = RING_CIRC * (1 - fraction);
    svgNode.appendChild(svgEl("circle", {
      cx: 90, cy: 90, r: RING_R, fill: "none", stroke: strokeColor, "stroke-width": 7,
      "stroke-linecap": "butt", "stroke-dasharray": RING_CIRC.toFixed(1),
      "stroke-dashoffset": offset.toFixed(1), transform: "rotate(-90 90 90)",
      "class": "ring-arc-active"
    }));
    svgNode.appendChild(svgEl("circle", {
      cx: 90, cy: 90, r: 58, fill: "none", stroke: "#8f1420", "stroke-width": 1.5, opacity: "0.8"
    }));
    const mainTxt = svgEl("text", {
      x: 90, y: 84, "text-anchor": "middle", fill: "#f1ece6", "font-size": 15, "font-weight": "700"
    });
    mainTxt.textContent = stateLabel;
    const subTxt = svgEl("text", {
      x: 90, y: 105, "text-anchor": "middle", fill: "#bfb7ad", "font-size": 11
    });
    subTxt.textContent = subLabel;
    svgNode.append(mainTxt, subTxt);
  }

  function formatLastAction(act) {
    if (!act || !act.action) { return "Last action: None yet since live start"; }
    const api = window.ArenaApi;
    const parts = [api.stripDashes(act.action)];
    if (act.price != null && isFinite(Number(act.price))) {
      parts.push("at " + api.fmtMetric("money2", act.price));
    }
    if (act.time) { parts.push("(" + api.stripDashes(act.time) + ")"); }
    return "Last action: " + parts.join(" ");
  }

  function buildLiveCard(card) {
    const api = window.ArenaApi;
    const box = el("article", "live-ai-card");
    box.appendChild(api.makeEntityHead(card.logo, card.name || card.id, card.exact_model || card.model));
    const balRow = el("div", "live-card-balance tabular-num");
    balRow.appendChild(el("span", "balance-main", api.fmtMetric("money", card.balance)));
    const delta = Number(card.change_usd || 0);
    const dCls = delta > 0 ? "delta-pos" : (delta < 0 ? "delta-neg" : "delta-flat");
    const pctTxt = isFinite(Number(card.change_pct)) ? (" (" + api.fmtMetric("pct", card.change_pct) + ")") : "";
    balRow.appendChild(el("span", dCls, api.fmtMetric("signed_money", delta) + pctTxt));
    box.appendChild(balRow);
    const holding = Boolean(card.holding_eth);
    const posText = card.status_label || (holding ? "Holding ETH" : "In Cash");
    const pill = el("span", "status-pill " + (holding ? "status-live" : "status-warn"));
    const icon = el("span", "status-icon", "");
    icon.setAttribute("aria-hidden", "true");
    pill.append(icon, el("span", "", posText));
    box.appendChild(pill);
    box.appendChild(el("div", "live-action-line", formatLastAction(card.last_action)));
    return box;
  }

  function updateFreshnessLabel(freshnessEl, lastUpdatedMs, demo) {
    if (demo) {
      freshnessEl.className = "status-pill status-warn";
      freshnessEl.textContent = "Updated 3 seconds ago";
      return;
    }
    if (!lastUpdatedMs) {
      freshnessEl.className = "status-pill status-off";
      freshnessEl.textContent = "Not Updating";
      return;
    }
    const ageSec = Math.max(0, Math.floor((Date.now() - lastUpdatedMs) / 1000));
    if (ageSec > 60) {
      freshnessEl.className = "status-pill status-off";
      freshnessEl.textContent = "Not Updating";
    } else {
      freshnessEl.className = "status-pill status-live";
      freshnessEl.textContent = "Updated " + ageSec + (ageSec === 1 ? " second ago" : " seconds ago");
    }
  }

  function renderLiveEmpty(connected, demo) {
    const byId = function (id) { return document.getElementById(id); };
    byId("live-eth-price").textContent = "N/A";
    byId("live-caught-up").classList.add("hidden");
    renderStatusRing(byId("live-status-ring"), {
      stateLabel: connected ? "Waiting" : "Offline",
      subLabel: "No live data", fraction: 0, active: false, demo: demo
    });
    byId("live-helper-summary").textContent = connected
      ? "Finish a contest in the Contest tab to begin live fake-money tracking on new prices."
      : "Open the AI Arena shortcut on your PC to connect the local helper.";
    byId("live-ai-cards").appendChild(el("p", "help-text", "No active live portfolios yet."));
    window.ArenaChart.renderChart(
      byId("live-balance-chart"), byId("live-chart-legend"),
      byId("live-chart-readout"), byId("live-chart-table-wrap"),
      [], { emptyText: "Finish a contest to track live balances." }
    );
  }

  function renderLiveTab(data, opts) {
    const api = window.ArenaApi;
    const byId = function (id) { return document.getElementById(id); };
    const demo = Boolean(opts && opts.demo);
    const connected = Boolean(opts && opts.connected);
    byId("live-sample-pill").classList.toggle("hidden", !demo);
    const cardsBox = byId("live-ai-cards");
    clearNode(cardsBox);
    if (!data) { renderLiveEmpty(connected, demo); return; }
    byId("live-eth-price").textContent = data.eth_price != null ? api.fmtMetric("money2", data.eth_price) : "N/A";
    const interval = Number(data.check_interval_seconds || 900);
    const nextIn = data.next_check_in_seconds != null ? Number(data.next_check_in_seconds) : interval;
    const frac = interval > 0 ? Math.max(0.04, Math.min(1, 1 - (nextIn / interval))) : 0;
    const helperState = api.stripDashes(data.helper_state || (demo ? "Sample Data" : (connected ? "Live" : "Offline")));
    renderStatusRing(byId("live-status-ring"), {
      stateLabel: helperState, subLabel: fmtCountdown(nextIn), fraction: frac,
      active: connected && !demo && helperState !== "Not Updating" && helperState !== "Offline", demo: demo
    });
    const caughtEl = byId("live-caught-up");
    caughtEl.textContent = api.stripDashes(data.caught_up_label || "Caught up after being offline");
    caughtEl.classList.toggle("hidden", !data.caught_up);
    const startTxt = data.live_start ? ("Live start: " + String(data.live_start).slice(0, 16).replace("T", " ") + " UTC.") : "Waiting for a completed contest.";
    byId("live-helper-summary").textContent = startTxt + (data.last_error ? (" Note: " + api.stripDashes(data.last_error)) : "");
    const cards = Array.isArray(data.cards) ? data.cards : [];
    if (!cards.length) {
      cardsBox.appendChild(el("p", "help-text", "No frozen entries are trading live yet. Finish a contest on the Contest tab first."));
    } else {
      for (const c of cards) { cardsBox.appendChild(buildLiveCard(c)); }
    }
    window.ArenaChart.renderChart(
      byId("live-balance-chart"), byId("live-chart-legend"),
      byId("live-chart-readout"), byId("live-chart-table-wrap"),
      cards, { emptyText: "Live balance chart appears once at least two candle checks exist." }
    );
  }

  window.ArenaLiveTab = {
    renderStatusRing: renderStatusRing,
    updateFreshnessLabel: updateFreshnessLabel,
    renderLiveTab: renderLiveTab
  };
}
