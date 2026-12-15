// Charts for experiment 0.3 (generalising to unseen maps). Plain JavaScript, no dependencies.
// Data comes from the files in /data, exported by the experiment runs.
import { showTip, hideTip, bindTip, sw, legendHTML, wallHatch } from "./charts.js";

const COND = {
  trained: { label: "trained", color: "var(--c-trained)" },
  newborn: { label: "newborn", color: "var(--c-newborn)" },
  bias: { label: "bias only", color: "var(--c-bias)", dash: true },
  tabular: { label: "table", color: "var(--c-tabular)" },
};
const id = (kind, beta) => ({
  trained: `linear trained beta=${beta}`,
  newborn: `linear newborn beta=${beta}`,
  bias: `linear bias-only beta=${beta}`,
  tabular: `tabular beta=${beta}`,
})[kind];
const SHORTEST = 8.05; // mean shortest path S → F over the 20 unseen maps (from runs.csv)

/* ---------- data ---------- */
let curvesP, summaryP, pairsP;
const curves = () => (curvesP ??= fetch("data/0.3-curves.json").then(r => r.json()));
async function csv(url) {
  const text = await (await fetch(url)).text();
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const keys = head.split(",");
  return lines.map(l => {
    const v = l.split(",");
    return Object.fromEntries(keys.map((k, i) => [k, i < 3 ? v[i] : Number(v[i])]));
  });
}
const summary = () => (summaryP ??= csv("data/0.3-generalization-summary.csv").then(rows =>
  rows.map(r => ({ ...r, runs: Number(r.runs), cold_reach_f_percent: Number(r.cold_reach_f_percent) }))));
const pairs = () => (pairsP ??= csv("data/0.3-paired-comparisons.csv"));

const condLegend = kinds => `<div class="legend" aria-hidden="true">${kinds.map(k =>
  `<span><i class="line${COND[k].dash ? " dash" : ""}" style="${COND[k].dash ? `border-top-color:${COND[k].color}` : `background:${COND[k].color}`}"></i>${COND[k].label}</span>`).join("")}</div>`;

/* ---------- learning curves on unseen maps ---------- */
export async function renderCurves(el, { kinds = ["trained", "newborn", "bias", "tabular"], betas = ["0.0", "1.0"], compact = false } = {}) {
  const data = await curves();
  el.insertAdjacentHTML("beforeend", condLegend(kinds));
  const wrap = document.createElement("div");
  wrap.className = "panels" + (betas.length === 1 ? " one" : "");
  el.appendChild(wrap);
  const N = 30, YMAX = 130;
  const holders = betas.map(beta => {
    const p = document.createElement("div");
    p.className = "line-chart";
    if (betas.length > 1) p.innerHTML = `<div class="panel-title">${beta === "0.0" ? "No curiosity" : "With curiosity"} <small>β ${beta === "0.0" ? "0" : "1"}</small></div>`;
    const box = document.createElement("div");
    p.appendChild(box);
    wrap.appendChild(p);
    return { beta, box };
  });

  function draw() {
    for (const { beta, box } of holders) {
      const series = kinds.map(k => ({ k, ...COND[k], y: data[id(k, beta)].steps, reach: data[id(k, beta)].reach }));
      const W = Math.max(260, box.clientWidth), H = compact ? 210 : 240;
      const pad = { l: 34, r: 74, t: 8, b: 26 };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const x = i => pad.l + (i / (N - 1)) * iw;
      const y = v => pad.t + ih - (v / YMAX) * ih;
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Mean steps to reach the exit on unseen maps, episodes 1 to 30, β ${beta}">`;
      for (const t of [0, 40, 80, 120]) s += `<line class="gridline" x1="${pad.l}" x2="${pad.l + iw}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`;
      for (const t of [1, 10, 20, 30]) s += `<text x="${x(t - 1)}" y="${H - 6}" text-anchor="middle">${t}</text>`;
      s += `<line class="ref" x1="${pad.l}" x2="${pad.l + iw}" y1="${y(SHORTEST)}" y2="${y(SHORTEST)}"/><text class="ref-t" x="${pad.l + 4}" y="${y(SHORTEST) - 5}">shortest path ≈ 8</text>`;
      for (const a of series) {
        const pts = a.y.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
        s += `<polyline class="series${a.dash ? " dash" : ""}" points="${pts}" style="stroke:${a.color}"/>`;
      }
      // direct labels at the line ends, nudged apart so they never overlap
      const ends = series.map(a => ({ a, yy: y(a.y[N - 1]) })).sort((p, q) => p.yy - q.yy);
      for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 13) ends[i].yy = ends[i - 1].yy + 13;
      for (const e of ends) s += `<text class="end" x="${x(N - 1) + 7}" y="${e.yy + 4}">${e.a.label} ${Math.round(e.a.y[N - 1])}</text>`;
      s += `<g class="hover" style="display:none"><line class="cross" y1="${pad.t}" y2="${pad.t + ih}"/>${series.map(a => `<circle class="dot" r="4" style="fill:${a.color}"/>`).join("")}</g>`;
      s += `<rect class="hit" x="${pad.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
      box.innerHTML = s;
      const svg = box.querySelector("svg"), g = svg.querySelector(".hover"), hit = svg.querySelector(".hit");
      const move = e => {
        const r = svg.getBoundingClientRect();
        const px = (e.clientX - r.left) * (W / r.width);
        const i = Math.min(N - 1, Math.max(0, Math.round(((px - pad.l) / iw) * (N - 1))));
        g.style.display = "";
        const ln = g.querySelector("line");
        ln.setAttribute("x1", x(i)); ln.setAttribute("x2", x(i));
        g.querySelectorAll("circle").forEach((c, k) => { c.setAttribute("cx", x(i)); c.setAttribute("cy", y(series[k].y[i])); });
        showTip(`<b>Episode ${i + 1}</b> on a new map · β ${beta === "0.0" ? "0" : "1"}<br>` + series.map(a =>
          `${sw(a.color)}${a.label}: <b>${Math.round(a.y[i])}</b> steps · reaches F ${Math.round(a.reach[i])}%`).join("<br>"), e.clientX, e.clientY);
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

/* ---------- first look: share of greedy episodes that reach F ---------- */
export async function renderColdLook(el) {
  const rows = await summary();
  const kinds = ["trained", "newborn", "bias", "tabular"];
  const bars = document.createElement("div");
  bars.className = "bars";
  for (const k of kinds) {
    const r = rows.find(r => r.condition === id(k, "0.0"));
    const v = r.cold_reach_f_percent;
    const a = COND[k];
    const lab = document.createElement("div"); lab.className = "lab"; lab.textContent = a.label;
    const track = document.createElement("div"); track.className = "track";
    track.innerHTML = [0, 25, 50].map(t => `<span class="tick" style="left:${t * 2}%"></span>`).join("") +
      (v > 0 ? `<span class="bar" style="width:${v * 2}%;background:${a.color}"></span>` : "");
    track.setAttribute("aria-label", `${a.label}: ${v}% of first looks reach F`);
    const val = document.createElement("div"); val.className = "val"; val.textContent = (v % 1 ? v.toFixed(1) : v.toFixed(0)) + "%";
    bars.append(lab, track, val);
    bindTip(track, () => `${sw(a.color)}<b>${a.label}</b> · first look, no learning<br>Reaches F within 200 moves: <b>${Math.round(v * r.runs / 100)} of ${r.runs}</b> runs<br>Mean moves used: ${Math.round(r.cold_mean_steps)}`);
  }
  const axis = document.createElement("div"); axis.className = "axis";
  axis.innerHTML = [0, 25, 50].map(t => `<span style="left:${t * 2}%">${t}%</span>`).join("");
  bars.append(document.createElement("div"), axis, document.createElement("div"));
  el.appendChild(bars);
}

/* ---------- paired differences with 95% intervals ---------- */
const PAIRS = [
  { a: id("trained", "0.0"), b: id("newborn", "0.0"), text: "trained vs newborn", group: "Does training on other maps help?" },
  { a: id("trained", "0.0"), b: id("bias", "0.0"), text: "trained vs bias only", group: "Does training on other maps help?" },
  { a: id("bias", "0.0"), b: id("newborn", "0.0"), text: "bias only vs newborn", group: "Does training on other maps help?" },
  { a: id("trained", "0.0"), b: id("tabular", "0.0"), text: "trained vs table", group: "Against the memorising agent" },
  { a: id("newborn", "1.0"), b: id("newborn", "0.0"), text: "newborn: β 1 vs β 0", group: "Does curiosity help?" },
  { a: id("trained", "1.0"), b: id("trained", "0.0"), text: "trained: β 1 vs β 0", group: "Does curiosity help?" },
  { a: "tabular beta=1.0", b: "tabular beta=0.0", text: "table: β 1 vs β 0", group: "Does curiosity help?" },
];
export async function renderPaired(el) {
  const rows = await pairs();
  const metrics = [
    { m: "mean_steps_first_10", title: "First 10 episodes" },
    { m: "mean_steps", title: "All 30 episodes" },
  ];
  const LO = -50, HI = 50;
  const sx = v => ((Math.max(LO, Math.min(HI, v)) - LO) / (HI - LO)) * 100;
  const wrap = document.createElement("div");
  wrap.className = "forest";
  let head = `<div class="f-row f-head"><div></div>${metrics.map(m => `<div class="f-title">${m.title}</div>`).join("")}</div>`;
  wrap.insertAdjacentHTML("beforeend", head);
  let group = "";
  for (const p of PAIRS) {
    if (p.group !== group) { group = p.group; wrap.insertAdjacentHTML("beforeend", `<div class="f-group">${group}</div>`); }
    const row = document.createElement("div");
    row.className = "f-row";
    row.insertAdjacentHTML("beforeend", `<div class="f-lab">${p.text}</div>`);
    for (const m of metrics) {
      const r = rows.find(r => r.a === p.a && r.b === p.b && r.metric === m.m);
      const cell = document.createElement("div");
      cell.className = "f-cell";
      const sig = r.ci_high < 0 ? "better" : r.ci_low > 0 ? "worse" : "same";
      cell.innerHTML = `<div class="f-track"><span class="f-zero" style="left:${sx(0)}%"></span>` +
        `<span class="f-ci ${sig}" style="left:${sx(r.ci_low)}%;width:${sx(r.ci_high) - sx(r.ci_low)}%"></span>` +
        `<span class="f-dot ${sig}" style="left:${sx(r.mean_diff)}%"></span></div>` +
        `<div class="f-val">${Math.round(r.mean_diff) === 0 ? "0" : (r.mean_diff > 0 ? "+" : "−") + Math.abs(r.mean_diff).toFixed(0)}</div>`;
      const tr = cell.querySelector(".f-track");
      tr.setAttribute("aria-label", `${p.text}, ${m.title}: ${r.mean_diff.toFixed(1)} steps, 95% interval ${r.ci_low.toFixed(1)} to ${r.ci_high.toFixed(1)}`);
      bindTip(tr, () => `<b>${p.text}</b> · ${m.title.toLowerCase()}<br>Mean steps: ${r.mean_a.toFixed(0)} vs ${r.mean_b.toFixed(0)}<br>Difference: <b>${r.mean_diff > 0 ? "+" : ""}${r.mean_diff.toFixed(1)}</b> steps (95%: ${r.ci_low.toFixed(1)} to ${r.ci_high.toFixed(1)})<br>First one better on <b>${r.maps_a_better} of ${r.maps}</b> maps`);
      row.appendChild(cell);
    }
    wrap.appendChild(row);
  }
  wrap.insertAdjacentHTML("beforeend", `<div class="f-row f-axis"><div></div>${metrics.map(() =>
    `<div class="f-cell"><div class="f-ticks">${[-40, -20, 0, 20, 40].map(t => `<span class="${Math.abs(t) === 20 ? "minor" : ""}" style="left:${sx(t)}%">${t > 0 ? "+" + t : t < 0 ? "−" + (-t) : 0}</span>`).join("")}</div><div></div></div>`).join("")}</div>`);
  el.appendChild(wrap);
}

/* ---------- full table ---------- */
export async function renderTable03(el) {
  const rows = await summary();
  const name = c => c.replace("linear ", "linear, ").replace("tabular", "table").replace(" beta=0.0", ", β 0").replace(" beta=1.0", ", β 1");
  const n = v => Number(v);
  el.innerHTML = `<table class="wide wrap-head"><thead><tr><th>Agent</th><th class="num">First look reaches F</th><th class="num">Steps, episode 1</th>
    <th class="num">Steps, first 10</th><th class="num">Steps, all 30</th><th class="num">Episodes reaching F</th><th class="num">Runs that find G</th><th class="num">Cells visited per episode</th></tr></thead><tbody>${
    rows.map(r => `<tr><td>${name(r.condition)}</td><td class="num">${n(r.cold_reach_f_percent).toFixed(1)}%</td>
      <td class="num">${n(r.first_episode_mean_steps).toFixed(0)}</td><td class="num">${n(r.mean_steps_first_10).toFixed(0)}</td>
      <td class="num">${n(r.mean_steps).toFixed(0)}</td><td class="num">${n(r.reach_f_percent_all_episodes).toFixed(0)}%</td>
      <td class="num">${n(r.g_found_percent).toFixed(0)}%</td><td class="num">${n(r.mean_coverage).toFixed(1)}</td></tr>`).join("")
  }</tbody></table>`;
}

/* ---------- what the agent sees ---------- */
// Draws a map with everything outside the agent's 3×3 window dimmed, plus the window enlarged.
const OFFS = [[-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1]];
export function renderLocalView(fig) {
  const cells = fig.querySelector("script").textContent.trim().split("\n").map(l => l.trim().split(/\s+/));
  const H = cells.length, W = cells[0].length;
  let A; for (let r = 0; r < H; r++) { const c = cells[r].indexOf("S"); if (c >= 0) A = [r, c]; }
  const near = (r, c) => Math.abs(r - A[0]) <= 1 && Math.abs(c - A[1]) <= 1;
  const h1 = wallHatch(), h2 = wallHatch();
  const cell = (h, ch, at) => ch === "#" ? `<rect class="w" ${at} ${h.fill}/>` : `<rect class="f" ${at}/>`;
  let big = `<svg class="map-svg" viewBox="-0.05 -0.05 ${W + .1} ${H + .1}" role="img" aria-label="A never-seen map; only the 3 by 3 square around the agent is visible to it">${h1.defs}`;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = cells[r][c];
    big += cell(h1, ch, `x="${c + .03}" y="${r + .03}" width=".94" height=".94" rx=".08"`);
    if ("gGF".includes(ch)) big += `<rect class="c-${ch}" x="${c + .03}" y="${r + .03}" width=".94" height=".94" rx=".08"/><text class="t-${ch}" x="${c + .5}" y="${r + .53}">${ch}</text>`;
  }
  big += `<circle class="c-S" cx="${A[1] + .5}" cy="${A[0] + .5}" r=".42"/><text class="t-S" x="${A[1] + .5}" y="${A[0] + .53}">S</text>`;
  big += `<path class="fog" fill-rule="evenodd" d="M0 0H${W}V${H}H0Z M${A[1] - 1} ${A[0] - 1}h3v3h-3Z"/>`;
  big += `<rect class="window" x="${A[1] - 1}" y="${A[0] - 1}" width="3" height="3" rx=".12"/></svg>`;

  const word = ch => ({ "#": "wall", ".": "empty", S: "empty", g: "small prize", G: "big prize", F: "exit" })[ch];
  let zoom = `<svg class="map-svg zoom" viewBox="-0.05 -0.05 3.1 3.1" role="img" aria-label="The agent's view: ${OFFS.map(([dr, dc]) => word(cells[A[0] + dr][A[1] + dc])).join(", ")}">${h2.defs}`;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const ch = cells[A[0] + r - 1][A[1] + c - 1];
    const self = r === 1 && c === 1;
    zoom += cell(h2, self ? "." : ch, `x="${c + .04}" y="${r + .04}" width=".92" height=".92" rx=".08"`);
    if (!self && "gGF".includes(ch)) zoom += `<rect class="c-${ch}" x="${c + .04}" y="${r + .04}" width=".92" height=".92" rx=".08"/>`;
    if (!self) {
      const words = word(ch).split(" ");
      const y0 = r + .52 - (words.length - 1) * .11;
      zoom += `<text class="lbl ${ch === "#" ? "on-wall" : ch === "g" ? "on-g" : ch === "G" ? "on-G" : ""}" x="${c + .5}" y="${y0}">${words.map((w, k) => `<tspan x="${c + .5}" dy="${k ? .22 : 0}">${w}</tspan>`).join("")}</text>`;
    }
  }
  zoom += `<circle class="c-S" cx="1.5" cy="1.5" r=".3"/><text class="t-S" x="1.5" y="1.53" style="font-size:.22px">Aura</text></svg>`;
  fig.insertAdjacentHTML("afterbegin", `<div class="view-pair"><div>${big}<div class="cap">The whole map, which the agent never sees</div></div><div>${zoom}<div class="cap">What it actually sees</div></div></div>`);
}

/* ---------- home: one compact chart ---------- */
export async function renderHome03(el) {
  await renderCurves(el, { kinds: ["trained", "newborn", "tabular"], betas: ["0.0"], compact: true });
  el.insertAdjacentHTML("beforeend", `<p class="small" style="margin:.6rem 0 0">Mean steps to the exit on 20 maps never seen before, 10 seeds each, episode by episode. Lower is better.</p>`);
}
