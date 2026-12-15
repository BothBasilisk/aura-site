// Charts for the experiment pages. Plain JavaScript, no dependencies.
// Data comes from the CSV/JSON files in /data, exported by the experiment.

const AGENTS = [
  { id: "epsilon-greedy", label: "ε-greedy", color: "var(--base)" },
  { id: "curious beta=0.1", label: "β 0.1", color: "var(--b01)" },
  { id: "curious beta=0.5", label: "β 0.5", color: "var(--b05)" },
  { id: "curious beta=1.0", label: "β 1", color: "var(--b1)" },
  { id: "curious beta=2.0", label: "β 2", color: "var(--b2)" },
  { id: "curious beta=5.0", label: "β 5", color: "var(--b5)" },
];
const agentById = Object.fromEntries(AGENTS.map(a => [a.id, a]));

/* ---------- tooltip ---------- */
const tip = document.createElement("div");
tip.className = "tip";
tip.setAttribute("role", "status");
document.body.appendChild(tip);
function showTip(html, x, y) {
  tip.innerHTML = html;
  tip.classList.add("on");
  const r = tip.getBoundingClientRect();
  let left = x + 14, top = y + 14;
  if (left + r.width > innerWidth - 8) left = x - r.width - 14;
  if (left < 8) left = 8;
  if (top + r.height > innerHeight - 8) top = y - r.height - 14;
  tip.style.left = left + "px";
  tip.style.top = top + "px";
}
function hideTip() { tip.classList.remove("on"); }
addEventListener("scroll", hideTip, { passive: true });

function bindTip(el, htmlFn) {
  el.tabIndex = 0;
  const at = e => showTip(htmlFn(), e.clientX, e.clientY);
  el.addEventListener("pointerenter", at);
  el.addEventListener("pointermove", at);
  el.addEventListener("pointerleave", hideTip);
  el.addEventListener("focus", () => {
    const r = el.getBoundingClientRect();
    showTip(htmlFn(), r.left + r.width / 2, r.bottom);
  });
  el.addEventListener("blur", hideTip);
}
const sw = c => `<span class="sw" style="background:${c}"></span>`;

/* ---------- data ---------- */
async function loadSummary() {
  const text = await (await fetch("data/0.2-curiosity-summary.csv")).text();
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const keys = head.split(",");
  return lines.map(l => {
    const v = l.split(",");
    const o = Object.fromEntries(keys.map((k, i) => [k, v[i]]));
    for (const k of ["seeds", "g_found_percent", "median_first_g_episode", "final_policy_g_percent", "final_policy_f_percent", "mean_coverage"]) o[k] = Number(o[k]);
    return o;
  });
}
const find = (rows, cond, map, agent) => rows.find(r => r.condition === cond && r.map === map && r.agent === agent);

function legendHTML(agents, line = false) {
  return `<div class="legend" aria-hidden="true">${agents.map(a =>
    `<span><i class="${line ? "line" : ""}" style="background:${a.color}"></i>${a.label}</span>`).join("")}</div>`;
}

/* ---------- horizontal bar panels ---------- */
function barPanel({ title, sub, rows, value, scale, ticks, fmt, tipFn }) {
  const panel = document.createElement("div");
  panel.innerHTML = `<div class="panel-title">${title} ${sub ? `<small>${sub}</small>` : ""}</div>`;
  const bars = document.createElement("div");
  bars.className = "bars";
  for (const r of rows) {
    const a = agentById[r.agent];
    const v = value(r);
    const lab = document.createElement("div");
    lab.className = "lab"; lab.textContent = a.label;
    const track = document.createElement("div");
    track.className = "track";
    track.innerHTML = ticks.map(t => `<span class="tick" style="left:${scale(t)}%"></span>`).join("") +
      (v > 0 ? `<span class="bar" style="width:${scale(v)}%;background:${a.color}"></span>` : "");
    track.setAttribute("aria-label", `${a.label}: ${fmt(v, r)}`);
    const val = document.createElement("div");
    val.className = "val"; val.textContent = fmt(v, r);
    bars.append(lab, track, val);
    bindTip(track, () => tipFn(r, a));
  }
  const axis = document.createElement("div");
  axis.className = "axis";
  axis.innerHTML = ticks.map(t => `<span style="left:${scale(t)}%">${t >= 1000 ? t.toLocaleString("en") : t}${scale === pctScale ? "%" : ""}</span>`).join("");
  const spacerL = document.createElement("div"), spacerR = document.createElement("div");
  bars.append(spacerL, axis, spacerR);
  panel.appendChild(bars);
  return panel;
}
const LOG_MAX = 3000;
const logScale = v => Math.max(0, Math.log10(v) / Math.log10(LOG_MAX) * 100);
const pctScale = v => v;
const fmtEp = v => v >= 100 ? String(Math.round(v)) : String(v);

export async function renderFirstG(el) {
  const rows = await loadSummary();
  const panels = [
    { cond: "G=10", map: "trap-small", title: "trap-small", sub: "G 18 steps away" },
    { cond: "G=10", map: "trap-large", title: "trap-large", sub: "G 84 steps away, γ 0.9" },
    { cond: "G=200 gamma=0.99", map: "trap-large", title: "trap-large", sub: "γ 0.99" },
  ];
  el.insertAdjacentHTML("beforeend", legendHTML(AGENTS));
  const wrap = document.createElement("div");
  wrap.className = "panels";
  for (const p of panels) {
    const data = AGENTS.map(a => find(rows, p.cond, p.map, a.id));
    wrap.appendChild(barPanel({
      title: p.title, sub: p.sub, rows: data,
      value: r => r.median_first_g_episode,
      scale: logScale, ticks: [1, 10, 100, 1000],
      fmt: (v, r) => (r.g_found_percent < 50 ? "never*" : fmtEp(v)),
      tipFn: (r, a) => `${sw(a.color)}<b>${a.label}</b> · ${p.title} ${p.sub ? "(" + p.sub + ")" : ""}<br>` +
        `Median episode of first G: <b>${fmtEp(r.median_first_g_episode)}</b>${r.median_first_g_episode >= 3000 ? " (training cap)" : ""}<br>` +
        `Seeds that found G: <b>${Math.round(r.g_found_percent)}%</b> of ${r.seeds}`,
    }));
  }
  el.appendChild(wrap);
}

export async function renderFinalPolicy(el) {
  const rows = await loadSummary();
  const panels = [
    { cond: "G=10", map: "control", title: "control", sub: "G on the road, +10" },
    { cond: "G=50", map: "trap-small", title: "trap-small", sub: "G worth +50" },
    { cond: "G=200 gamma=0.99", map: "trap-large", title: "trap-large", sub: "G worth +200, γ 0.99" },
  ];
  el.insertAdjacentHTML("beforeend", legendHTML(AGENTS));
  const wrap = document.createElement("div");
  wrap.className = "panels";
  for (const p of panels) {
    const data = AGENTS.map(a => find(rows, p.cond, p.map, a.id));
    wrap.appendChild(barPanel({
      title: p.title, sub: p.sub, rows: data,
      value: r => r.final_policy_g_percent,
      scale: pctScale, ticks: [0, 50, 100],
      fmt: v => Math.round(v) + "%",
      tipFn: (r, a) => `${sw(a.color)}<b>${a.label}</b> · ${p.title} (${p.sub})<br>` +
        `Final policies that collect G: <b>${Math.round(r.final_policy_g_percent * r.seeds / 100)} of ${r.seeds}</b> seeds<br>` +
        `Final policies that reach F: ${Math.round(r.final_policy_f_percent)}%`,
    }));
  }
  el.appendChild(wrap);
}

/* ---------- coverage line charts ---------- */
export async function renderCoverage(el) {
  const data = await (await fetch("data/coverage-first-100.json")).json();
  const series = ["epsilon-greedy", "curious beta=1.0", "curious beta=5.0"].map(id => agentById[id]);
  const maps = [
    { id: "control", title: "control" },
    { id: "trap-small", title: "trap-small" },
    { id: "trap-large", title: "trap-large" },
  ];
  el.insertAdjacentHTML("beforeend", legendHTML(series, true));
  const wrap = document.createElement("div");
  wrap.className = "panels";
  el.appendChild(wrap);
  const YMAX = 60, N = 100;
  const holders = maps.map(m => {
    const p = document.createElement("div");
    p.className = "line-chart";
    p.innerHTML = `<div class="panel-title">${m.title}</div>`;
    const box = document.createElement("div");
    p.appendChild(box);
    wrap.appendChild(p);
    return { m, box };
  });

  function draw() {
    for (const { m, box } of holders) {
      const W = Math.max(220, box.clientWidth), H = 170;
      const pad = { l: 26, r: 6, t: 6, b: 22 };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const x = i => pad.l + (i / (N - 1)) * iw;
      const y = v => pad.t + ih - (v / YMAX) * ih;
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Mean distinct cells visited per episode on ${m.title}, first 100 episodes">`;
      for (const t of [0, 20, 40, 60]) s += `<line class="gridline" x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`;
      for (const t of [1, 25, 50, 75, 100]) s += `<text x="${x(t - 1)}" y="${H - 4}" text-anchor="middle">${t}</text>`;
      for (const a of series) {
        const pts = data[m.id][a.id].mean.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
        s += `<polyline class="series" points="${pts}" style="stroke:${a.color}"/>`;
      }
      s += `<g class="hover" style="display:none"><line class="cross" y1="${pad.t}" y2="${pad.t + ih}"/>${series.map(a => `<circle class="dot" r="4" style="fill:${a.color}"/>`).join("")}</g>`;
      s += `<rect class="hit" x="${pad.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
      box.innerHTML = s;
      const svg = box.querySelector("svg"), g = svg.querySelector(".hover"), hit = svg.querySelector(".hit");
      const move = e => {
        const r = svg.getBoundingClientRect();
        const px = (e.clientX - r.left) * (W / r.width);
        const i = Math.min(N - 1, Math.max(0, Math.round(((px - pad.l) / iw) * (N - 1))));
        g.style.display = "";
        g.querySelector("line").setAttribute("x1", x(i));
        g.querySelector("line").setAttribute("x2", x(i));
        g.querySelectorAll("circle").forEach((c, k) => {
          c.setAttribute("cx", x(i));
          c.setAttribute("cy", y(data[m.id][series[k].id].mean[i]));
        });
        showTip(`<b>${m.title}</b> · episode ${i + 1}<br>` + series.map(a =>
          `${sw(a.color)}${a.label}: <b>${data[m.id][a.id].mean[i].toFixed(1)}</b> cells`).join("<br>"), e.clientX, e.clientY);
      };
      hit.addEventListener("pointermove", move);
      hit.addEventListener("pointerdown", move);
      hit.addEventListener("pointerleave", () => { g.style.display = "none"; hideTip(); });
    }
  }
  draw();
  let last = 0;
  new ResizeObserver(() => { const w = wrap.clientWidth; if (w !== last) { last = w; draw(); } }).observe(wrap);
}

/* ---------- full table ---------- */
export async function renderTable(el) {
  const rows = await loadSummary();
  const condLabel = c => c.replace("gamma=", "γ ").replace("G=", "G = +");
  const agentLabel = id => agentById[id]?.label ?? (id === "ablation beta=0" ? "ablation β 0" : id);
  el.innerHTML = `<table class="wide"><thead><tr><th>Condition</th><th>Map</th><th>Agent</th>
    <th class="num">Found G</th><th class="num">Median first G</th><th class="num">Final policy takes G</th><th class="num">Mean coverage</th></tr></thead><tbody>${
    rows.map(r => `<tr><td>${condLabel(r.condition)}</td><td>${r.map}</td><td>${agentLabel(r.agent)}</td>
      <td class="num">${Math.round(r.g_found_percent)}%</td><td class="num">${fmtEp(r.median_first_g_episode)}</td>
      <td class="num">${Math.round(r.final_policy_g_percent)}%</td><td class="num">${r.mean_coverage.toFixed(2)}</td></tr>`).join("")
  }</tbody></table>`;
}

/* ---------- maps ---------- */
// Shortest path on the map (breadth-first search over non-wall cells), used to draw
// the road to F and the way to G. Computed from the map itself, not from agent runs.
function shortestPath(cells, from, to) {
  const H = cells.length, W = cells[0].length, key = (r, c) => r * W + c;
  const prev = new Map([[key(...from), null]]);
  const queue = [from];
  while (queue.length) {
    const [r, c] = queue.shift();
    if (r === to[0] && c === to[1]) break;
    for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= H || nc >= W || cells[nr][nc] === "#" || prev.has(key(nr, nc))) continue;
      prev.set(key(nr, nc), [r, c]);
      queue.push([nr, nc]);
    }
  }
  const path = [];
  for (let p = to; p; p = prev.get(key(...p))) path.unshift(p);
  return path;
}
const findCell = (cells, ch) => { for (let r = 0; r < cells.length; r++) { const c = cells[r].indexOf(ch); if (c >= 0) return [r, c]; } };

export function renderMaps(el) {
  for (const fig of el.querySelectorAll("[data-map]")) {
    const cells = fig.querySelector("script").textContent.trim().split("\n").map(l => l.trim().split(/\s+/));
    const H = cells.length, W = cells[0].length;
    const S = findCell(cells, "S"), F = findCell(cells, "F"), G = findCell(cells, "G");
    const line = path => path.map(([r, c]) => `${c + .5},${r + .5}`).join(" ");
    let svg = `<svg class="map-svg" viewBox="-0.05 -0.05 ${W + .1} ${H + .1}" role="img" aria-label="${fig.dataset.map}">`;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++)
      svg += `<rect class="${cells[r][c] === "#" ? "w" : "f"}" x="${c + .03}" y="${r + .03}" width=".94" height=".94" rx=".08"/>`;
    const all = ch => cells.flatMap((row, r) => row.map((v, c) => v === ch ? [r, c] : null)).filter(Boolean);
    for (const ch of ["g", "G", "F"])
      for (const p of all(ch)) svg += `<rect class="c-${ch}" x="${p[1] + .03}" y="${p[0] + .03}" width=".94" height=".94" rx=".08"/>`;
    if (G) svg += `<polyline class="route-g" points="${line(shortestPath(cells, S, G))}"/>`;
    svg += `<polyline class="route-f" points="${line(shortestPath(cells, S, F))}"/>`;
    svg += `<circle class="c-S" cx="${S[1] + .5}" cy="${S[0] + .5}" r=".42"/>`;
    for (const ch of ["S", "g", "G", "F"])
      for (const p of all(ch)) svg += `<text class="t-${ch}" x="${p[1] + .5}" y="${p[0] + .53}">${ch}</text>`;
    if (fig.dataset.view) {
      const [vr, vc] = fig.dataset.view.split(",").map(Number);
      svg += `<rect class="view-box" x="${vc - 1}" y="${vr - 1}" width="3" height="3" rx=".15"/>`;
    }
    fig.insertAdjacentHTML("afterbegin", svg + "</svg>");
  }
}

/* ---------- side navigation highlight ---------- */
export function initToc(toc) {
  const links = [...toc.querySelectorAll("a[href^='#']")];
  const byId = new Map(links.map(a => [a.getAttribute("href").slice(1), a]));
  const spy = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) {
      links.forEach(a => a.classList.remove("on"));
      byId.get(e.target.id)?.classList.add("on");
    }
  }, { rootMargin: "-30% 0px -60% 0px" });
  for (const id of byId.keys()) { const s = document.getElementById(id); if (s) spy.observe(s); }
}

/* ---------- home: one panel ---------- */
export async function renderHomeChart(el) {
  const rows = await loadSummary();
  const data = AGENTS.map(a => find(rows, "G=10", "trap-large", a.id));
  el.appendChild(barPanel({
    title: "Episodes until the big prize is first found", sub: "large maze, median of 30 runs, log scale",
    rows: data, value: r => r.median_first_g_episode,
    scale: logScale, ticks: [1, 10, 100],
    fmt: v => fmtEp(v),
    tipFn: (r, a) => `${sw(a.color)}<b>${a.label}</b><br>Median episode of first G: <b>${fmtEp(r.median_first_g_episode)}</b><br>Seeds that found G: <b>${Math.round(r.g_found_percent)}%</b>`,
  }));
  el.insertAdjacentHTML("beforeend", `<p class="small" style="margin:.8rem 0 0">ε-greedy explores only at random; β is how curious the agent is. Lower is faster.</p>`);
}

/* ---------- experiment 0.3 ---------- */
const CONDS = [
  { id: "linear trained", label: "Trained on 50 maps", short: "trained", color: "var(--c-trained)" },
  { id: "linear newborn", label: "Starts from zero", short: "from zero", color: "var(--base)" },
  { id: "linear bias-only", label: "Bias-only control", short: "bias-only", color: "var(--c-bias)" },
  { id: "tabular", label: "Table, from zero", short: "table", color: "var(--c-table)" },
];

async function loadSummary03() {
  const text = await (await fetch("data/0.3-generalization-summary.csv")).text();
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const keys = head.split(",");
  return lines.map(l => {
    const v = l.split(",");
    const o = Object.fromEntries(keys.map((k, i) => [k, i === 0 ? v[i] : Number(v[i])]));
    return o;
  });
}

const movingAverage = (xs, k) => xs.map((_, i) => {
  const a = xs.slice(Math.max(0, i - k + 1), i + 1);
  return a.reduce((s, v) => s + v, 0) / a.length;
});

export async function renderLearningCurves(el) {
  const data = await (await fetch("data/0.3-learning-curves.json")).json();
  const panels = [
    { beta: "0.0", title: "No curiosity (β 0)" },
    { beta: "1.0", title: "With curiosity (β 1)" },
  ];
  el.insertAdjacentHTML("beforeend", legendHTML(CONDS, true));
  const wrap = document.createElement("div");
  wrap.className = "panels two";
  el.appendChild(wrap);
  const N = 30, YMAX = 130;
  const holders = panels.map(m => {
    const p = document.createElement("div");
    p.className = "line-chart";
    p.innerHTML = `<div class="panel-title">${m.title}</div>`;
    const box = document.createElement("div");
    p.appendChild(box);
    wrap.appendChild(p);
    const series = CONDS.map(c => ({ ...c, raw: data[`${c.id} beta=${m.beta}`].mean, ma: movingAverage(data[`${c.id} beta=${m.beta}`].mean, 3) }));
    return { m, box, series };
  });

  function draw() {
    for (const { m, box, series } of holders) {
      const W = Math.max(260, box.clientWidth), H = 230;
      const pad = { l: 30, r: 70, t: 8, b: 24 };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const x = i => pad.l + (i / (N - 1)) * iw;
      const y = v => pad.t + ih - (Math.min(v, YMAX) / YMAX) * ih;
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Mean steps to reach F per episode on unseen maps, ${m.title}">`;
      for (const t of [0, 25, 50, 75, 100, 125]) s += `<line class="gridline" x1="${pad.l}" x2="${pad.l + iw}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`;
      for (const t of [1, 10, 20, 30]) s += `<text x="${x(t - 1)}" y="${H - 4}" text-anchor="middle">${t}</text>`;
      for (const a of series) {
        const pts = a.ma.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
        s += `<polyline class="series" points="${pts}" style="stroke:${a.color}"/>`;
      }
      // direct labels at the line ends, pushed apart when they would overlap
      const ends = series.map(a => ({ a, yy: y(a.ma[N - 1]) })).sort((p, q) => p.yy - q.yy);
      for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 13) ends[i].yy = ends[i - 1].yy + 13;
      for (const e of ends) s += `<text class="end-label" x="${x(N - 1) + 6}" y="${e.yy + 4}">${e.a.short}</text>`;
      s += `<g class="hover" style="display:none"><line class="cross" y1="${pad.t}" y2="${pad.t + ih}"/>${series.map(a => `<circle class="dot" r="4" style="fill:${a.color}"/>`).join("")}</g>`;
      s += `<rect class="hit" x="${pad.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
      box.innerHTML = s;
      const svg = box.querySelector("svg"), g = svg.querySelector(".hover"), hit = svg.querySelector(".hit");
      const move = e => {
        const r = svg.getBoundingClientRect();
        const px = (e.clientX - r.left) * (W / r.width);
        const i = Math.min(N - 1, Math.max(0, Math.round(((px - pad.l) / iw) * (N - 1))));
        g.style.display = "";
        g.querySelector("line").setAttribute("x1", x(i));
        g.querySelector("line").setAttribute("x2", x(i));
        g.querySelectorAll("circle").forEach((c, k) => { c.setAttribute("cx", x(i)); c.setAttribute("cy", y(series[k].ma[i])); });
        showTip(`<b>${m.title}</b> · episode ${i + 1}<br>` + series.map(a =>
          `${sw(a.color)}${a.label}: <b>${a.raw[i].toFixed(0)}</b> steps`).join("<br>"), e.clientX, e.clientY);
      };
      hit.addEventListener("pointermove", move);
      hit.addEventListener("pointerdown", move);
      hit.addEventListener("pointerleave", () => { g.style.display = "none"; hideTip(); });
    }
  }
  draw();
  let last = 0;
  new ResizeObserver(() => { const w = wrap.clientWidth; if (w !== last) { last = w; draw(); } }).observe(wrap);
}

function condBars({ title, sub, rows, value, max, ticks, fmt, tipFn }) {
  const panel = document.createElement("div");
  panel.innerHTML = `<div class="panel-title">${title} ${sub ? `<small>${sub}</small>` : ""}</div>`;
  const bars = document.createElement("div");
  bars.className = "bars";
  const scale = v => v / max * 100;
  for (const { c, r } of rows) {
    const v = value(r);
    const lab = document.createElement("div");
    lab.className = "lab"; lab.textContent = c.label;
    const track = document.createElement("div");
    track.className = "track";
    track.innerHTML = ticks.map(t => `<span class="tick" style="left:${scale(t)}%"></span>`).join("") +
      (v > 0 ? `<span class="bar" style="width:${scale(v)}%;background:${c.color}"></span>` : "");
    track.setAttribute("aria-label", `${c.label}: ${fmt(v)}`);
    const val = document.createElement("div");
    val.className = "val"; val.textContent = fmt(v);
    bars.append(lab, track, val);
    bindTip(track, () => tipFn(r, c));
  }
  const axis = document.createElement("div");
  axis.className = "axis";
  axis.innerHTML = ticks.map(t => `<span style="left:${scale(t)}%">${t}</span>`).join("");
  bars.append(document.createElement("div"), axis, document.createElement("div"));
  panel.appendChild(bars);
  return panel;
}

export async function renderGeneralizationBars(el) {
  const rows = await loadSummary03();
  const pick = beta => CONDS.map(c => ({ c, r: rows.find(r => r.condition === `${c.id} beta=${beta}`) }));
  const wrap = document.createElement("div");
  wrap.className = "panels two";
  el.appendChild(wrap);
  wrap.appendChild(condBars({
    title: "Learning on the new map", sub: "mean steps to reach F over 30 episodes, β 0, lower is better",
    rows: pick("0.0"), value: r => r.mean_steps, max: 125, ticks: [0, 25, 50, 75, 100, 125],
    fmt: v => v.toFixed(0),
    tipFn: (r, c) => `${sw(c.color)}<b>${c.label}</b><br>All 30 episodes: <b>${r.mean_steps.toFixed(1)}</b> steps<br>First 10: <b>${r.mean_steps_first_10.toFixed(1)}</b><br>First episode: <b>${r.first_episode_mean_steps.toFixed(1)}</b>`,
  }));
  wrap.appendChild(condBars({
    title: "Cold, before learning", sub: "share of greedy episodes that reach F, β 0, higher is better",
    rows: pick("0.0"), value: r => r.cold_reach_f_percent, max: 100, ticks: [0, 25, 50, 75, 100],
    fmt: v => `${v.toFixed(1).replace(".0", "")}%`,
    tipFn: (r, c) => `${sw(c.color)}<b>${c.label}</b><br>Reaches F cold: <b>${r.cold_reach_f_percent}%</b> of 200 runs`,
  }));
}

export async function renderTable03(el) {
  const rows = await loadSummary03();
  const name = id => { const c = CONDS.find(c => id.startsWith(c.id)); return `${c.label}, β ${id.endsWith("1.0") ? 1 : 0}`; };
  el.innerHTML = `<table class="wide"><thead><tr><th>Condition</th><th class="num">Cold reaches F</th><th class="num">1st episode</th>
    <th class="num">First 10</th><th class="num">All 30</th><th class="num">Last greedy reaches F</th><th class="num">Mean coverage</th></tr></thead><tbody>${
    rows.map(r => `<tr><td>${name(r.condition)}</td><td class="num">${r.cold_reach_f_percent}%</td><td class="num">${r.first_episode_mean_steps.toFixed(0)}</td>
      <td class="num">${r.mean_steps_first_10.toFixed(0)}</td><td class="num">${r.mean_steps.toFixed(0)}</td>
      <td class="num">${r.last_reach_f_percent}%</td><td class="num">${r.mean_coverage.toFixed(1)}</td></tr>`).join("")
  }</tbody></table>`;
}
