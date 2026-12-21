// Charts for the experiment pages. Plain JavaScript, no dependencies.
// Data comes from the CSV/JSON files in /data, exported by the experiment.
import { tr, fx, num, dataUrl } from "./i18n.js";

const AGENTS = [
  { id: "epsilon-greedy", label: "ε-greedy", color: "var(--base)" },
  { id: "curious beta=0.1", label: tr("β 0.1", "β 0,1"), color: "var(--b01)" },
  { id: "curious beta=0.5", label: tr("β 0.5", "β 0,5"), color: "var(--b05)" },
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
export function showTip(html, x, y) {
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
export function hideTip() { tip.classList.remove("on"); }
addEventListener("scroll", hideTip, { passive: true });

export function bindTip(el, htmlFn) {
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
export const sw = c => `<span class="sw" style="background:${c}"></span>`;

/* ---------- data ---------- */
async function loadSummary() {
  const text = await (await fetch(dataUrl("0.2-curiosity-summary.csv"))).text();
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

export function legendHTML(agents, line = false) {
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
  axis.innerHTML = ticks.map(t => `<span style="left:${scale(t)}%">${t >= 1000 ? num(t) : t}${scale === pctScale ? "%" : ""}</span>`).join("");
  const spacerL = document.createElement("div"), spacerR = document.createElement("div");
  bars.append(spacerL, axis, spacerR);
  panel.appendChild(bars);
  return panel;
}
const LOG_MAX = 3000;
const logScale = v => Math.max(0, Math.log10(v) / Math.log10(LOG_MAX) * 100);
const pctScale = v => v;
const fmtEp = v => v >= 100 ? String(Math.round(v)) : num(v);

export async function renderFirstG(el) {
  const rows = await loadSummary();
  const panels = [
    { cond: "G=10", map: "trap-small", title: "trap-small", sub: tr("G 18 steps away", "G a 18 passi") },
    { cond: "G=10", map: "trap-large", title: "trap-large", sub: tr("G 84 steps away, γ 0.9", "G a 84 passi, γ 0,9") },
    { cond: "G=200 gamma=0.99", map: "trap-large", title: "trap-large", sub: tr("γ 0.99", "γ 0,99") },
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
      fmt: (v, r) => (r.g_found_percent < 50 ? `${Math.round(r.g_found_percent * r.seeds / 100)}/${r.seeds}*` : fmtEp(v)),
      tipFn: (r, a) => `${sw(a.color)}<b>${a.label}</b> · ${p.title} ${p.sub ? "(" + p.sub + ")" : ""}<br>` +
        `${tr("Median episode of first G", "Episodio mediano del primo G")}: <b>${fmtEp(r.median_first_g_episode)}</b>${r.median_first_g_episode >= 3000 ? tr(" (training cap)", " (limite dell'addestramento)") : ""}<br>` +
        tr(`Seeds that found G: <b>${Math.round(r.g_found_percent)}%</b> of ${r.seeds}`, `Seed che hanno trovato G: <b>${Math.round(r.g_found_percent)}%</b> su ${r.seeds}`),
    }));
  }
  el.appendChild(wrap);
}

export async function renderFinalPolicy(el) {
  const rows = await loadSummary();
  const panels = [
    { cond: "G=10", map: "control", title: "control", sub: tr("G on the road, +10", "G sulla strada, +10") },
    { cond: "G=50", map: "trap-small", title: "trap-small", sub: tr("G worth +50", "G vale +50") },
    { cond: "G=200 gamma=0.99", map: "trap-large", title: "trap-large", sub: tr("G worth +200, γ 0.99", "G vale +200, γ 0,99") },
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
        tr(`Final policies that collect G: <b>${Math.round(r.final_policy_g_percent * r.seeds / 100)} of ${r.seeds}</b> seeds<br>`, `Politiche finali che raccolgono G: <b>${Math.round(r.final_policy_g_percent * r.seeds / 100)} seed su ${r.seeds}</b><br>`) +
        `${tr("Final policies that reach F", "Politiche finali che arrivano a F")}: ${Math.round(r.final_policy_f_percent)}%`,
    }));
  }
  el.appendChild(wrap);
}

/* ---------- coverage line charts ---------- */
export async function renderCoverage(el) {
  const data = await (await fetch(dataUrl("coverage-first-100.json"))).json();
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
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tr(`Mean distinct cells visited per episode on ${m.title}, first 100 episodes`, `Celle diverse visitate in media per episodio su ${m.title}, primi 100 episodi`)}">`;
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
        showTip(`<b>${m.title}</b> · ${tr("episode", "episodio")} ${i + 1}<br>` + series.map(a =>
          `${sw(a.color)}${a.label}: <b>${fx(data[m.id][a.id].mean[i], 1)}</b> ${tr("cells", "celle")}`).join("<br>"), e.clientX, e.clientY);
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
  const condLabel = c => c.replace("gamma=0.99", tr("γ 0.99", "γ 0,99")).replace("G=", "G = +");
  const agentLabel = id => agentById[id]?.label ?? (id === "ablation beta=0" ? tr("ablation β 0", "ablazione β 0") : id);
  el.innerHTML = `<table class="wide"><thead><tr><th>${tr("Condition", "Condizione")}</th><th>${tr("Map", "Mappa")}</th><th>${tr("Agent", "Agente")}</th>
    <th class="num">${tr("Found G", "Trova G")}</th><th class="num">${tr("Median first G", "Primo G, mediana")}</th><th class="num">${tr("Final policy takes G", "La politica finale raccoglie G")}</th><th class="num">${tr("Mean coverage", "Copertura media")}</th></tr></thead><tbody>${
    rows.map(r => `<tr><td>${condLabel(r.condition)}</td><td>${r.map}</td><td>${agentLabel(r.agent)}</td>
      <td class="num">${Math.round(r.g_found_percent)}%</td><td class="num">${fmtEp(r.median_first_g_episode)}</td>
      <td class="num">${Math.round(r.final_policy_g_percent)}%</td><td class="num">${fx(r.mean_coverage, 2)}</td></tr>`).join("")
  }</tbody></table>`;
}

/* ---------- maps ---------- */
const findCell = (cells, ch) => { for (let r = 0; r < cells.length; r++) { const c = cells[r].indexOf(ch); if (c >= 0) return [r, c]; } };

// Walls are drawn hatched, so they stay recognisable next to coloured path cells in light and dark themes.
let hatchCount = 0;
export function wallHatch() {
  const id = `wall-hatch-${++hatchCount}`;
  return {
    defs: `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width=".22" height=".22" patternTransform="rotate(45)">` +
      `<rect class="hatch-bg" width=".22" height=".22"/><line class="hatch-line" x1=".11" y1="0" x2=".11" y2=".22"/></pattern></defs>`,
    fill: `style="fill:url(#${id})"`,
  };
}

// Breadth-first distance in steps from a cell to every reachable cell (-1 for walls and unreachable cells).
function distances(cells, from) {
  const H = cells.length, W = cells[0].length;
  const d = cells.map(row => row.map(() => -1));
  d[from[0]][from[1]] = 0;
  const q = [from];
  while (q.length) {
    const [r, c] = q.shift();
    if (cells[r][c] === "F" || cells[r][c] === "L") continue; // reaching the exit or lava ends the episode: nothing lies beyond it
    for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= H || nc >= W || cells[nr][nc] === "#" || d[nr][nc] >= 0) continue;
      d[nr][nc] = d[r][c] + 1;
      q.push([nr, nc]);
    }
  }
  return d;
}

// Walks back from a target cell to S along decreasing distance: one shortest path, as a set of "r,c" keys.
function pathTo(cells, d, to) {
  const path = new Set();
  if (!to || d[to[0]][to[1]] < 0) return path;
  let [r, c] = to;
  while (d[r][c] > 0) {
    path.add(`${r},${c}`);
    // never step back through the exit or lava: reaching F or L ends the episode
    const next = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].find(([nr, nc]) => d[nr]?.[nc] === d[r][c] - 1 && cells[nr][nc] !== "F" && cells[nr][nc] !== "L");
    [r, c] = next;
  }
  return path;
}

// Conveyors (0.7): drawn as a grey cell with the arrow of the direction it pushes.
const CONVEYOR = { "^": "↑", "v": "↓", "<": "←", ">": "→" };

// Draws each map with the shortest road from S to the exit F and the shortest way from S to the big prize G
// coloured cell by cell. A slippery cell T and a conveyor are walked like empty ones, so roads may cross them. Lava L
// ends the episode like F (0.8), so roads never cross it. Both are computed from the map itself, not from agent runs.
export function renderMaps(el) {
  for (const fig of el.querySelectorAll("[data-map]")) {
    const cells = fig.querySelector("script").textContent.trim().split("\n").map(l => l.trim().split(/\s+/));
    const H = cells.length, W = cells[0].length;
    const S = findCell(cells, "S");
    const d = distances(cells, S);
    // With conveyors a shortest road on the grid may not be walkable (a conveyor pushes back), so none is drawn.
    const hasConveyors = cells.some(row => row.some(ch => CONVEYOR[ch]));
    // When several shortest roads exist, data-road names the one the generator used (0.9), as "row,column" cells.
    const roadF = fig.dataset.road ? new Set(fig.dataset.road.split(" ")) : hasConveyors ? new Set() : pathTo(cells, d, findCell(cells, "F"));
    const wayG = hasConveyors ? new Set() : pathTo(cells, d, findCell(cells, "G"));
    const hatch = wallHatch();
    let svg = `<svg class="map-svg" viewBox="-0.05 -0.05 ${W + .1} ${H + .1}" role="img" aria-label="${fig.dataset.map}">${hatch.defs}`;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const ch = cells[r][c], k = `${r},${c}`;
      const at = `x="${c + .03}" y="${r + .03}" width=".94" height=".94" rx=".08"`;
      const title = d[r][c] >= 0 ? `<title>${tr(`${d[r][c]} step${d[r][c] === 1 ? "" : "s"} from S`, `${d[r][c]} pass${d[r][c] === 1 ? "o" : "i"} da S`)}</title>` : "";
      if (ch === "#") { svg += `<rect class="w" ${at} ${hatch.fill}/>`; continue; }
      const cls = "gGFTL".includes(ch) ? `c-${ch}` : CONVEYOR[ch] ? "c-C" : ch === "S" ? "f" : roadF.has(k) ? "f road-f" : wayG.has(k) ? "f road-g" : "f";
      svg += `<rect class="${cls}" ${at}>${title}</rect>`;
    }
    svg += `<circle class="c-S" cx="${S[1] + .5}" cy="${S[0] + .5}" r=".42"/>`;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++)
      if ("SgGFTL".includes(cells[r][c])) svg += `<text class="t-${cells[r][c]}" x="${c + .5}" y="${r + .53}">${cells[r][c]}</text>`;
      else if (CONVEYOR[cells[r][c]]) svg += `<text class="t-C" x="${c + .5}" y="${r + .53}">${CONVEYOR[cells[r][c]]}</text>`;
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
    title: tr("Episodes until the big prize is first found", "Episodi prima di trovare il premio grande"), sub: tr("large maze, median of 30 runs, log scale", "labirinto grande, mediana di 30 corse, scala logaritmica"),
    rows: data, value: r => r.median_first_g_episode,
    scale: logScale, ticks: [1, 10, 100],
    fmt: v => fmtEp(v),
    tipFn: (r, a) => `${sw(a.color)}<b>${a.label}</b><br>${tr("Median episode of first G", "Episodio mediano del primo G")}: <b>${fmtEp(r.median_first_g_episode)}</b><br>${tr("Seeds that found G", "Seed che hanno trovato G")}: <b>${Math.round(r.g_found_percent)}%</b>`,
  }));
  el.insertAdjacentHTML("beforeend", `<p class="small" style="margin:.8rem 0 0">${tr("ε-greedy explores only at random; β is how curious the agent is. Lower is faster.", "ε-greedy esplora solo a caso; β è quanto è curioso l'agente. Più basso è più veloce.")}</p>`);
}
