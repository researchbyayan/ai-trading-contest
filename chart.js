{
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const PALETTE = [
    "#3987e5", "#d95926", "#199e70", "#c98500",
    "#d55181", "#008300", "#9085e9", "#e66767"
  ];
  const COLOR_MAP = Object.create(null);
  let nextColorIdx = 0;

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    const keys = Object.keys(attrs || {});
    for (let i = 0; i < keys.length; i += 1) {
      node.setAttribute(keys[i], String(attrs[keys[i]]));
    }
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) { node.removeChild(node.firstChild); }
  }

  function colorForKey(key) {
    const k = String(key || "model").toLowerCase();
    if (!COLOR_MAP[k]) {
      COLOR_MAP[k] = PALETTE[nextColorIdx % PALETTE.length];
      nextColorIdx += 1;
    }
    return COLOR_MAP[k];
  }

  function fmtMoney(val) {
    if (typeof val !== "number" || !isFinite(val)) { return "N/A"; }
    return "$" + Math.round(val).toLocaleString("en-US");
  }

  function normalizeSeries(rows, equityField) {
    const out = [];
    for (const row of rows || []) {
      const pts = Array.isArray(row[equityField || "equity"]) ? row[equityField || "equity"]
        : (Array.isArray(row.equity) ? row.equity : []);
      const clean = [];
      for (const pt of pts) {
        const t = Array.isArray(pt) ? String(pt[0]).slice(0, 10) : String(pt.time || pt.date || "").slice(0, 10);
        const v = Number(Array.isArray(pt) ? pt[1] : (pt.value != null ? pt.value : pt.equity));
        if (t && isFinite(v)) { clean.push({ date: t, value: v }); }
      }
      if (clean.length >= 2) {
        const key = row.id || row.name || ("series_" + out.length);
        out.push({
          id: key,
          name: (window.ArenaApi ? window.ArenaApi.stripDashes(row.name || key) : String(row.name || key)),
          baseline: Boolean(row.baseline || row.is_baseline),
          color: colorForKey(key),
          points: clean
        });
      }
    }
    return out;
  }

  function collectDates(series) {
    const seen = new Set();
    for (const item of series) {
      for (const pt of item.points) { seen.add(pt.date); }
    }
    return Array.from(seen).sort();
  }

  function computeBounds(series) {
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const item of series) {
      for (const pt of item.points) {
        if (pt.value < minVal) { minVal = pt.value; }
        if (pt.value > maxVal) { maxVal = pt.value; }
      }
    }
    if (!isFinite(minVal) || !isFinite(maxVal)) { return { min: 8000, max: 12000 }; }
    if (maxVal === minVal) {
      maxVal = minVal + 2000;
      minVal = Math.max(0, minVal - 2000);
    }
    const pad = (maxVal - minVal) * 0.08;
    return { min: Math.max(0, minVal - pad), max: maxVal + pad };
  }

  function valueAtDate(points, date) {
    let best = null;
    for (const pt of points) {
      if (pt.date <= date) { best = pt.value; } else { break; }
    }
    return best;
  }

  function drawAxes(svg, dates, bounds, geom) {
    for (let i = 0; i <= 4; i += 1) {
      const frac = i / 4;
      const y = geom.top + geom.h * (1 - frac);
      const val = bounds.min + (bounds.max - bounds.min) * frac;
      svg.appendChild(svgEl("line", {
        x1: geom.left, y1: y, x2: geom.left + geom.w, y2: y,
        stroke: "var(--grid-line)", "stroke-width": 1
      }));
      const lbl = svgEl("text", {
        x: geom.left - 8, y: y + 4, "text-anchor": "end", fill: "var(--muted)", "font-size": 11
      });
      lbl.textContent = fmtMoney(val);
      svg.appendChild(lbl);
    }
    const xCount = Math.min(5, dates.length);
    for (let k = 0; k < xCount; k += 1) {
      const idx = xCount === 1 ? 0 : Math.round((k * (dates.length - 1)) / (xCount - 1));
      const x = geom.left + (dates.length > 1 ? (idx / (dates.length - 1)) * geom.w : 0);
      const xLbl = svgEl("text", {
        x: x, y: geom.top + geom.h + 20, "text-anchor": "middle", fill: "var(--muted)", "font-size": 11
      });
      xLbl.textContent = dates[idx].slice(0, 7);
      svg.appendChild(xLbl);
    }
  }

  function drawLinesAndEndLabels(svg, series, dateIndex, dateCount, bounds, geom) {
    const span = bounds.max - bounds.min;
    const endLabels = [];
    for (const item of series) {
      const coords = item.points.map(function (pt) {
        const idx = dateIndex[pt.date];
        const x = geom.left + (dateCount > 1 ? (idx / (dateCount - 1)) * geom.w : 0);
        const y = geom.top + geom.h * (1 - (pt.value - bounds.min) / span);
        return { x: x, y: y };
      });
      const attrs = {
        fill: "none", stroke: item.color,
        "stroke-width": item.baseline ? 1.7 : 2.3,
        points: coords.map(function (c) { return c.x.toFixed(1) + "," + c.y.toFixed(1); }).join(" ")
      };
      if (item.baseline) { attrs["stroke-dasharray"] = "5 4"; }
      svg.appendChild(svgEl("polyline", attrs));
      const last = coords[coords.length - 1];
      endLabels.push({ name: item.name, color: item.color, x: last.x + 6, y: last.y, baseline: item.baseline });
    }
    placeDirectLabels(svg, endLabels, geom);
  }

  function placeDirectLabels(svg, labels, geom) {
    const sorted = labels.slice().sort(function (a, b) { return a.y - b.y; });
    const placedY = [];
    for (const item of sorted) {
      const targetY = Math.max(geom.top + 8, Math.min(geom.top + geom.h - 4, item.y));
      let collides = false;
      for (const py of placedY) {
        if (Math.abs(targetY - py) < 15) { collides = true; break; }
      }
      if (collides) { continue; }
      placedY.push(targetY);
      const shortName = item.name.length > 18 ? (item.name.slice(0, 17) + ".") : item.name;
      const txt = svgEl("text", {
        x: Math.min(geom.left + geom.w + 6, item.x),
        y: targetY + 4, fill: item.color, "font-size": 11, "font-weight": item.baseline ? "400" : "600"
      });
      txt.textContent = shortName;
      svg.appendChild(txt);
    }
  }

  function updateReadout(readoutEl, series, date) {
    const parts = [date + ":"];
    for (const item of series) {
      parts.push(item.name + " " + fmtMoney(valueAtDate(item.points, date)));
    }
    readoutEl.textContent = parts.join(" | ");
  }

  function updateHoverDots(dots, series, dt, x, bounds, geom) {
    const span = bounds.max - bounds.min;
    series.forEach(function (item, sIdx) {
      const val = valueAtDate(item.points, dt);
      if (val != null && isFinite(val)) {
        const y = geom.top + geom.h * (1 - (val - bounds.min) / span);
        dots[sIdx].setAttribute("cx", x.toFixed(1));
        dots[sIdx].setAttribute("cy", y.toFixed(1));
        dots[sIdx].setAttribute("visibility", "visible");
      } else {
        dots[sIdx].setAttribute("visibility", "hidden");
      }
    });
  }

  function attachHover(svg, series, dates, bounds, geom, readoutEl) {
    const cursor = svgEl("line", {
      x1: geom.left, y1: geom.top, x2: geom.left, y2: geom.top + geom.h,
      stroke: "var(--gold)", "stroke-width": 1, "stroke-dasharray": "3 3", visibility: "hidden"
    });
    const dots = series.map(function (item) {
      const c = svgEl("circle", { r: 3.5, fill: item.color, stroke: "#0b0a0c", "stroke-width": 1.2, visibility: "hidden" });
      svg.appendChild(c);
      return c;
    });
    const overlay = svgEl("rect", {
      x: geom.left, y: geom.top, width: geom.w, height: geom.h,
      fill: "transparent", tabindex: "0", "aria-label": "Inspect chart values with pointer or Left and Right arrow keys"
    });
    let activeIdx = dates.length - 1;
    function showIndex(idx) {
      activeIdx = Math.max(0, Math.min(dates.length - 1, idx));
      const x = geom.left + (dates.length > 1 ? (activeIdx / (dates.length - 1)) * geom.w : 0);
      cursor.setAttribute("x1", x.toFixed(1));
      cursor.setAttribute("x2", x.toFixed(1));
      cursor.setAttribute("visibility", "visible");
      updateHoverDots(dots, series, dates[activeIdx], x, bounds, geom);
      updateReadout(readoutEl, series, dates[activeIdx]);
    }
    overlay.addEventListener("mousemove", function (evt) {
      const rect = svg.getBoundingClientRect();
      const svgX = ((evt.clientX - rect.left) / rect.width) * 820;
      const frac = Math.max(0, Math.min(1, (svgX - geom.left) / geom.w));
      showIndex(Math.round(frac * (dates.length - 1)));
    });
    overlay.addEventListener("keydown", function (evt) {
      if (evt.key === "ArrowLeft") { evt.preventDefault(); showIndex(activeIdx - 1); }
      else if (evt.key === "ArrowRight") { evt.preventDefault(); showIndex(activeIdx + 1); }
    });
    svg.appendChild(cursor);
    svg.appendChild(overlay);
    updateReadout(readoutEl, series, dates[dates.length - 1]);
  }

  function renderLegend(legendEl, series) {
    clearNode(legendEl);
    for (const item of series) {
      const row = document.createElement("span");
      row.className = "legend-item tabular-num";
      const swatch = svgEl("svg", { width: 18, height: 8, "aria-hidden": "true" });
      const attrs = { x1: 0, y1: 4, x2: 18, y2: 4, stroke: item.color, "stroke-width": 2.5 };
      if (item.baseline) { attrs["stroke-dasharray"] = "4 3"; }
      swatch.appendChild(svgEl("line", attrs));
      const text = document.createElement("span");
      const last = item.points[item.points.length - 1];
      text.textContent = item.name + " (" + fmtMoney(last.value) + ")";
      row.append(swatch, text);
      legendEl.appendChild(row);
    }
  }

  function renderFallbackTable(wrapEl, series, dates) {
    clearNode(wrapEl);
    const table = document.createElement("table");
    table.className = "data-table tabular-num";
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    for (const title of ["Date"].concat(series.map(function (s) { return s.name; }))) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = title;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    const step = Math.max(1, Math.floor(dates.length / 24));
    for (let d = 0; d < dates.length; d += step) {
      appendFallbackRow(tbody, series, dates[d]);
    }
    if ((dates.length - 1) % step !== 0) {
      appendFallbackRow(tbody, series, dates[dates.length - 1]);
    }
    table.appendChild(tbody);
    wrapEl.appendChild(table);
  }

  function appendFallbackRow(tbody, series, date) {
    const tr = document.createElement("tr");
    const tdDate = document.createElement("td");
    tdDate.textContent = date;
    tr.appendChild(tdDate);
    for (const item of series) {
      const td = document.createElement("td");
      td.textContent = fmtMoney(valueAtDate(item.points, date));
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }

  function renderChart(svgNode, legendEl, readoutEl, tableWrapEl, rows, opts) {
    clearNode(svgNode);
    clearNode(legendEl);
    clearNode(tableWrapEl);
    const options = opts || {};
    const series = normalizeSeries(rows, options.equityField);
    if (!series.length) {
      svgNode.setAttribute("viewBox", "0 0 820 120");
      const empty = svgEl("text", { x: 410, y: 64, "text-anchor": "middle", fill: "var(--muted)", "font-size": 14 });
      empty.textContent = options.emptyText || "Run a contest to see balance history.";
      svgNode.appendChild(empty);
      readoutEl.textContent = "No chart data yet.";
      return;
    }
    const dates = collectDates(series);
    const dateIndex = {};
    dates.forEach(function (d, i) { dateIndex[d] = i; });
    const bounds = computeBounds(series);
    const geom = { left: 74, top: 18, w: 604, h: 240 };
    svgNode.setAttribute("viewBox", "0 0 820 300");
    drawAxes(svgNode, dates, bounds, geom);
    drawLinesAndEndLabels(svgNode, series, dateIndex, dates.length, bounds, geom);
    attachHover(svgNode, series, dates, bounds, geom, readoutEl);
    renderLegend(legendEl, series);
    renderFallbackTable(tableWrapEl, series, dates);
  }

  window.ArenaChart = { PALETTE: PALETTE, colorForKey: colorForKey, renderChart: renderChart };
}
