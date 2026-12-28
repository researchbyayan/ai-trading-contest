{
  "use strict";

  let activePeriod = "hidden";
  let selectedYear = null;

  function clearNode(node) {
    while (node.firstChild) { node.removeChild(node.firstChild); }
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (text !== undefined && text !== null) { node.textContent = String(text); }
    return node;
  }

  function cellTintClass(val) {
    if (typeof val !== "number" || !isFinite(val)) { return "cell-flat"; }
    if (val >= 25) { return "cell-pos-strong"; }
    if (val > 0.05) { return "cell-pos-mild"; }
    if (val <= -25) { return "cell-neg-strong"; }
    if (val < -0.05) { return "cell-neg-mild"; }
    return "cell-flat";
  }

  function yearsForRow(row, period) {
    if (period === "train") {
      return row.train_years || (row.train && (row.train.calendar_years || row.train.by_year)) || [];
    }
    return row.hidden_years || (row.hidden && (row.hidden.calendar_years || row.hidden.by_year)) || [];
  }

  function buildRankingRow(row, period, onViewCode) {
    const api = window.ArenaApi;
    const isBase = Boolean(row.baseline || row.is_baseline);
    const invalid = row.valid === false || row.status === "No Valid Entry";
    const tr = el("tr", isBase ? "baseline-row" : "");
    const metrics = invalid ? null : api.pickMetrics(period === "train" ? row.train : row.hidden);
    const f = api.fmtMetric;
    const placeTxt = row.place != null ? String(row.place) : (isBase ? "Baseline" : "N/A");
    tr.appendChild(el("td", "", placeTxt));
    const tdModel = el("td");
    tdModel.appendChild(api.makeEntityHead(row.logo || row.id, row.name || row.id, row.exact_model || row.model));
    tr.appendChild(tdModel);
    const vals = [
      invalid ? "No Valid Entry" : f("money", metrics && metrics.final_equity),
      invalid ? "N/A" : f("pct", metrics && metrics.cagr_pct),
      invalid ? "N/A" : f("dd", metrics && metrics.max_dd_pct),
      invalid ? "N/A" : f("num", metrics && metrics.calmar),
      invalid ? "0" : (metrics && metrics.trades != null ? String(metrics.trades) : "N/A")
    ];
    for (const v of vals) { tr.appendChild(el("td", "", v)); }
    const tdAct = el("td");
    if (!isBase && !invalid) {
      const btn = el("button", "btn btn-secondary btn-small", "View Strategy");
      btn.type = "button";
      btn.addEventListener("click", function () { onViewCode(row.id, row.name || row.id); });
      tdAct.appendChild(btn);
    } else {
      tdAct.textContent = isBase ? "Baseline" : "None";
    }
    tr.appendChild(tdAct);
    return tr;
  }

  function renderYearDetail(detailEl, rows, period, yearNum) {
    clearNode(detailEl);
    if (!yearNum) { detailEl.classList.add("hidden"); return; }
    detailEl.classList.remove("hidden");
    const api = window.ArenaApi;
    const label = (period === "hidden" && yearNum === 2026) ? "2026 (To Nov 30)" : String(yearNum);
    detailEl.appendChild(el("h3", "", "Year Details: " + label));
    const wrap = el("div", "table-wrap");
    const table = el("table", "data-table tabular-num");
    const thead = el("thead");
    const hr = el("tr");
    for (const h of ["Model", "Return", "Worst Drop", "Trades", "End Balance"]) {
      const th = el("th", "", h);
      th.scope = "col";
      hr.appendChild(th);
    }
    thead.appendChild(hr);
    table.appendChild(thead);
    const tbody = el("tbody");
    for (const row of rows) {
      const match = yearsForRow(row, period).find(function (y) { return Number(y.year) === Number(yearNum); });
      const tr = el("tr");
      tr.appendChild(el("td", "", api.stripDashes(row.name || row.id)));
      tr.appendChild(el("td", "", match ? api.fmtMetric("pct", match.return_pct) : "N/A"));
      tr.appendChild(el("td", "", match ? api.fmtMetric("dd", match.max_dd_pct) : "N/A"));
      tr.appendChild(el("td", "", match && match.trades != null ? String(match.trades) : "N/A"));
      tr.appendChild(el("td", "", match ? api.fmtMetric("money", match.end_balance) : "N/A"));
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    detailEl.appendChild(wrap);
  }

  function buildYearMatrixHead(years, period, rows) {
    const thead = el("thead");
    const hr = el("tr");
    const thModel = el("th", "", "AI / Model");
    thModel.scope = "col";
    hr.appendChild(thModel);
    for (const yr of years) {
      const th = el("th");
      th.scope = "col";
      const btn = el("button", "year-col-btn", (period === "hidden" && yr === 2026) ? "2026 (To Nov 30)" : String(yr));
      btn.type = "button";
      btn.setAttribute("aria-pressed", selectedYear === yr ? "true" : "false");
      btn.addEventListener("click", function () { selectedYear = yr; renderYearMatrix(rows, period); });
      th.appendChild(btn);
      hr.appendChild(th);
    }
    thead.appendChild(hr);
    return thead;
  }

  function renderYearMatrix(rows, period) {
    const wrap = document.getElementById("yby-matrix-wrap");
    const detailEl = document.getElementById("yby-year-detail");
    clearNode(wrap);
    if (!rows.length) {
      wrap.appendChild(el("p", "help-text", "No year-by-year data yet. Finish a contest to inspect every year."));
      detailEl.classList.add("hidden");
      return;
    }
    const years = period === "train" ? [2017, 2018, 2019, 2020, 2021] : [2022, 2023, 2024, 2025, 2026];
    if (years.indexOf(selectedYear) < 0) { selectedYear = years[years.length - 1]; }
    const table = el("table", "data-table tabular-num");
    table.appendChild(buildYearMatrixHead(years, period, rows));
    const tbody = el("tbody");
    const api = window.ArenaApi;
    for (const row of rows) {
      const tr = el("tr", (row.baseline || row.is_baseline) ? "baseline-row" : "");
      const tdName = el("td");
      tdName.appendChild(api.makeEntityHead(row.logo || row.id, row.name || row.id, ""));
      tr.appendChild(tdName);
      const yMap = {};
      for (const y of yearsForRow(row, period)) { yMap[Number(y.year)] = y; }
      for (const yr of years) {
        const entry = yMap[yr];
        const ret = entry && entry.return_pct != null ? Number(entry.return_pct) : NaN;
        tr.appendChild(el("td", cellTintClass(ret), isFinite(ret) ? api.fmtMetric("pct", ret) : "N/A"));
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    renderYearDetail(detailEl, rows, period, selectedYear);
  }

  function renderYearByYear(results, onViewCode, demo) {
    const pill = document.getElementById("yby-sample-pill");
    if (pill && demo !== undefined) { pill.classList.toggle("hidden", !demo); }
    const rows = (results && (results.rankings || results.entries)) || [];
    const tbody = document.getElementById("results-body");
    clearNode(tbody);
    if (!rows.length) {
      const tr = el("tr");
      const td = el("td", "", "No contest results yet. Start a contest on the Contest tab.");
      td.colSpan = 8;
      tr.appendChild(td);
      tbody.appendChild(tr);
    } else {
      for (const row of rows) { tbody.appendChild(buildRankingRow(row, activePeriod, onViewCode)); }
    }
    renderYearMatrix(rows, activePeriod);
    const field = activePeriod === "train" ? "train_equity" : "equity";
    window.ArenaChart.renderChart(
      document.getElementById("balance-chart"),
      document.getElementById("chart-legend"),
      document.getElementById("chart-readout"),
      document.getElementById("chart-table-wrap"),
      rows,
      { equityField: field, emptyText: "Finish a contest to view balance history." }
    );
  }

  function buildStrategyCard(row, onViewCode) {
    const api = window.ArenaApi;
    const card = el("article", "strategy-card");
    card.appendChild(api.makeEntityHead(row.logo || row.id, row.name || row.id, row.exact_model || row.model));
    const stratName = api.stripDashes(row.strategy_name || row.name || "Strategy");
    const desc = api.stripDashes(row.strategy_description || "No strategy description recorded yet.");
    card.append(el("h3", "strategy-title", stratName), el("p", "strategy-desc", desc));
    const facts = el("div", "facts-row tabular-num");
    const tf = row.timeframe || "D1";
    const ethShare = (row.avg_eth_share_pct != null && isFinite(Number(row.avg_eth_share_pct)))
      ? (Number(row.avg_eth_share_pct).toFixed(1) + "%") : "N/A";
    const h = api.pickMetrics(row.hidden) || api.pickMetrics(row.train);
    const tpyVal = row.trades_per_year != null ? Number(row.trades_per_year) : (h ? h.trades_per_year : NaN);
    const tpy = isFinite(tpyVal) ? (tpyVal.toFixed(1) + "/yr") : "N/A";
    for (const pair of [["Timeframe", tf], ["Avg In ETH", ethShare], ["Trades A Year", tpy]]) {
      const cell = el("div", "fact-cell");
      cell.append(el("span", "fact-label", pair[0]), el("span", "fact-val", pair[1]));
      facts.appendChild(cell);
    }
    card.appendChild(facts);
    if (row.valid !== false && row.status !== "No Valid Entry") {
      const btn = el("button", "btn btn-secondary btn-small", "View Code");
      btn.type = "button";
      btn.addEventListener("click", function () { onViewCode(row.id, row.name || row.id); });
      card.appendChild(btn);
    }
    return card;
  }

  function renderStrategiesTab(results, onViewCode, demo) {
    document.getElementById("strategies-sample-pill").classList.toggle("hidden", !demo);
    const grid = document.getElementById("strategies-grid");
    clearNode(grid);
    const rows = (results && (results.rankings || results.entries)) || [];
    if (!rows.length) {
      grid.appendChild(el("p", "help-text", "No strategies yet. Complete a contest to read each AI strategy and inspect its code."));
      return;
    }
    for (const row of rows) { grid.appendChild(buildStrategyCard(row, onViewCode)); }
  }

  function setPeriod(period, results, onViewCode) {
    activePeriod = period === "train" ? "train" : "hidden";
    const tBtn = document.getElementById("period-train-btn");
    const hBtn = document.getElementById("period-hidden-btn");
    tBtn.setAttribute("aria-pressed", activePeriod === "train" ? "true" : "false");
    hBtn.setAttribute("aria-pressed", activePeriod === "hidden" ? "true" : "false");
    tBtn.className = "btn btn-small " + (activePeriod === "train" ? "btn-gold" : "btn-secondary");
    hBtn.className = "btn btn-small " + (activePeriod === "hidden" ? "btn-gold" : "btn-secondary");
    selectedYear = null;
    renderYearByYear(results, onViewCode);
  }

  window.ArenaResultsTab = {
    renderYearByYear: renderYearByYear,
    renderStrategiesTab: renderStrategiesTab,
    setPeriod: setPeriod
  };
}
