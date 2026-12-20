// Charts for experiment 0.4 (curiosity as surprise, and the slippery cell T). Plain JavaScript, no dependencies.
// Data comes from the files in /data, exported by the experiment runs and its analysis script.
import { showTip, hideTip, bindTip, sw } from "./charts.js";
import { tr, fx, dataUrl } from "./i18n.js";

const BETAS = ["0.1", "0.5", "1.0", "2.0", "5.0"];
const betaLabel = b => fx(Number(b), b.endsWith(".0") ? 0 : 1);
const KINDS = [
  { id: "visits", label: tr("visits", "visite"), color: "var(--c-trained)" },
  { id: "surprise", label: tr("surprise", "sorpresa"), color: "var(--c-tabular)" },
  { id: "scaled surprise", label: tr("scaled surprise", "sorpresa scalata"), color: "var(--c-bias)", dash: true },
];
const NONE = { label: tr("no curiosity", "nessuna curiosità"), color: "var(--c-newborn)" };

/* ---------- data ---------- */
async function csv(url) {
  const text = await (await fetch(url)).text();
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const keys = head.split(",");
  return lines.map(l => {
    const v = l.split(",");
    return Object.fromEntries(keys.map((k, i) => [k, /^-?[\d.]+$/.test(v[i]) ? Number(v[i]) : v[i]]));
  });
}
let summaryP, pairsP, captureP;
const summary = () => (summaryP ??= csv(dataUrl("0.4-surprise-summary.csv")));
const pairs = () => (pairsP ??= csv(dataUrl("0.4-surprise-paired.csv")));
const capture = () => (captureP ??= fetch(dataUrl("0.4-capture-by-map.json")).then(r => r.json()));
const cond = (kind, beta) => `${kind} beta=${beta}`;

const legend = () => `<div class="legend" aria-hidden="true">${KINDS.map(k =>
  `<span><i class="line${k.dash ? " dash" : ""}" style="${k.dash ? `border-top-color:${k.color}` : `background:${k.color}`}"></i>${k.label}</span>`).join("")}` +
  `<span><i class="line dash" style="border-top-color:${NONE.color}"></i>${NONE.label}</span></div>`;

const fmt = (v, d = 1) => (v < 0 && Number(Math.abs(v).toFixed(d)) !== 0 ? "−" : "") + fx(Math.abs(v), d);
const fmtSigned = (v, d = 1) => (v > 0 && Number(Math.abs(v).toFixed(d)) !== 0 ? "+" : "") + fmt(v, d);

/* ---------- the effect of T, β by β ---------- */
// Two panels on their own axes: share of actions made from T, and what T costs in episodes that reach F.
// Each point is the mean of 200 runs; the whisker is the 95% interval over the 20 maps (paired, from the analysis script).
export async function renderNoise(el) {
  const rows = await pairs();
  const get = (c, metric) => rows.find(r => r.question === "noise" && r.condition === c && r.metric === metric);
  const panels = [
    { metric: "t_percent", title: tr("Moves made from T", "Mosse partite da T"), sub: tr("share of all learning moves", "quota di tutte le mosse di apprendimento"),
      lo: 0, hi: 45, ticks: [0, 10, 20, 30, 40], unit: "%", value: r => r.mean_a,
      tip: r => tr(`Moves from T: <b>${fmt(r.mean_a)}%</b> (95%: ${fmt(r.ci_low)} to ${fmt(r.ci_high)})`, `Mosse da T: <b>${fmt(r.mean_a)}%</b> (95%: da ${fmt(r.ci_low)} a ${fmt(r.ci_high)})`) },
    { metric: "reach_f_percent", title: tr("What T costs", "Quanto costa T"), sub: tr("episodes reaching F, with T minus without", "episodi che arrivano a F, con T meno senza"),
      lo: -70, hi: 5, ticks: [0, -20, -40, -60], unit: "", value: r => r.mean_diff,
      tip: r => tr(`Episodes at F: ${fmt(r.mean_b)}% without T → <b>${fmt(r.mean_a)}%</b> with T<br>` +
        `Difference: <b>${fmtSigned(r.mean_diff)}</b> points (95%: ${fmt(r.ci_low)} to ${fmt(r.ci_high)})`,
        `Episodi a F: ${fmt(r.mean_b)}% senza T → <b>${fmt(r.mean_a)}%</b> con T<br>` +
        `Differenza: <b>${fmtSigned(r.mean_diff)}</b> punti (95%: da ${fmt(r.ci_low)} a ${fmt(r.ci_high)})`) },
  ];
  el.insertAdjacentHTML("beforeend", legend());
  const wrap = document.createElement("div");
  wrap.className = "panels";
  el.appendChild(wrap);
  const holders = panels.map(p => {
    const div = document.createElement("div");
    div.className = "line-chart";
    div.innerHTML = `<div class="panel-title">${p.title} <small>${p.sub}</small></div>`;
    const box = document.createElement("div");
    div.appendChild(box);
    wrap.appendChild(div);
    return { p, box };
  });

  function draw() {
    for (const { p, box } of holders) {
      const W = Math.max(260, box.clientWidth), H = 250;
      const pad = { l: 34, r: 104, t: 10, b: 34 };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const x = i => pad.l + 14 + (i / (BETAS.length - 1)) * (iw - 28);
      const y = v => pad.t + ih - ((Math.max(p.lo, Math.min(p.hi, v)) - p.lo) / (p.hi - p.lo)) * ih;
      const none = get("none", p.metric);
      const series = KINDS.map((k, ki) => ({ k, off: (ki - 1) * 5, pts: BETAS.map(b => get(cond(k.id, b), p.metric)) }));
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${p.title}, ${p.sub}, ${tr("by curiosity strength β", "per forza della curiosità β")}">`;
      for (const t of p.ticks) s += `<line class="gridline" x1="${pad.l}" x2="${pad.l + iw}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${t < 0 ? "−" + -t : t}${p.unit}</text>`;
      BETAS.forEach((b, i) => { s += `<text x="${x(i)}" y="${H - 16}" text-anchor="middle">${betaLabel(b)}</text>`; });
      s += `<text x="${pad.l + iw / 2}" y="${H - 1}" text-anchor="middle">${tr("curiosity strength β", "forza della curiosità β")}</text>`;
      const ny = y(p.value(none));
      s += `<line class="ref" x1="${pad.l}" x2="${x(BETAS.length - 1) + 6}" y1="${ny}" y2="${ny}" style="stroke:${NONE.color};stroke-dasharray:5 4;stroke-width:1.5"/>`;
      for (const a of series) {
        a.pts.forEach((r, i) => { s += `<line class="whisker" x1="${x(i) + a.off}" x2="${x(i) + a.off}" y1="${y(r.ci_low)}" y2="${y(r.ci_high)}" style="stroke:${a.k.color}"/>`; });
        s += `<polyline class="series${a.k.dash ? " dash" : ""}" points="${a.pts.map((r, i) => `${(x(i) + a.off).toFixed(1)},${y(p.value(r)).toFixed(1)}`).join(" ")}" style="stroke:${a.k.color}"/>`;
        a.pts.forEach((r, i) => { s += `<circle class="pt" cx="${x(i) + a.off}" cy="${y(p.value(r))}" r="4" style="fill:${a.k.color}"/>`; });
      }
      // direct labels at the right end, nudged apart so they never overlap
      const ends = series.map(a => ({ t: a.k.label, yy: y(p.value(a.pts.at(-1))) })).concat([{ t: NONE.label, yy: ny }])
        .sort((m, n) => m.yy - n.yy);
      for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 14) ends[i].yy = ends[i - 1].yy + 14;
      const over = ends.at(-1).yy - (pad.t + ih + 4);
      if (over > 0) ends.forEach(e => { e.yy -= over; });
      for (const e of ends) s += `<text class="end" x="${x(BETAS.length - 1) + 12}" y="${e.yy + 4}">${e.t}</text>`;
      s += `<g class="hover" style="display:none"><line class="cross" y1="${pad.t}" y2="${pad.t + ih}"/></g>`;
      s += `<rect class="hit" x="${pad.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
      box.innerHTML = s;
      const svg = box.querySelector("svg"), g = svg.querySelector(".hover"), hit = svg.querySelector(".hit");
      const move = e => {
        const r = svg.getBoundingClientRect();
        const px = (e.clientX - r.left) * (W / r.width);
        const i = Math.min(BETAS.length - 1, Math.max(0, Math.round(((px - pad.l - 14) / (iw - 28)) * (BETAS.length - 1))));
        g.style.display = "";
        const ln = g.querySelector("line");
        ln.setAttribute("x1", x(i)); ln.setAttribute("x2", x(i));
        showTip(`<b>${p.title}</b> · β ${betaLabel(BETAS[i])}<br>` +
          series.map(a => `${sw(a.k.color)}${a.k.label}: ${p.tip(a.pts[i])}`).join("<br>") +
          `<br>${sw(NONE.color)}${NONE.label}: ${p.tip(none)}`, e.clientX, e.clientY);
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

/* ---------- capture, map by map ---------- */
const GRID_ROWS = [
  { c: "visits beta=5.0", label: tr("visits, β 5", "visite, β 5") },
  { c: "surprise beta=0.5", label: tr("surprise, β 0.5", "sorpresa, β 0,5") },
  { c: "surprise beta=1.0", label: tr("surprise, β 1", "sorpresa, β 1") },
  { c: "surprise beta=2.0", label: tr("surprise, β 2", "sorpresa, β 2") },
  { c: "surprise beta=5.0", label: tr("surprise, β 5", "sorpresa, β 5") },
  { c: "scaled surprise beta=5.0", label: tr("scaled, β 5", "scalata, β 5") },
];
export async function renderCapture(el, { highlight = [] } = {}) {
  const data = (await capture()).conditions;
  const maps = Object.keys(data[GRID_ROWS[0].c]).map(Number).sort((a, b) => a - b);
  const grid = document.createElement("div");
  grid.className = "capture";
  grid.style.setProperty("--n", maps.length);
  grid.insertAdjacentHTML("beforeend", `<div class="cg-corner">${tr("map", "mappa")}</div>` + maps.map(m =>
    `<div class="cg-map${highlight.includes(m) ? " hl" : ""}">${m}</div>`).join(""));
  for (const row of GRID_ROWS) {
    grid.insertAdjacentHTML("beforeend", `<div class="cg-lab">${row.label}</div>`);
    for (const m of maps) {
      const d = data[row.c][String(m)];
      const cell = document.createElement("div");
      cell.className = "cg-cell" + (d.captured === 0 ? " zero" : "") + (d.captured >= 6 ? " dark" : "");
      cell.style.setProperty("--f", d.captured / d.runs);
      cell.textContent = d.captured || "";
      cell.setAttribute("aria-label", tr(`Map ${m}, ${row.label}: ${d.captured} of ${d.runs} runs captured`, `Mappa ${m}, ${row.label}: ${d.captured} ${d.captured === 1 ? "corsa catturata" : "corse catturate"} su ${d.runs}`));
      bindTip(cell, () => tr(`<b>Map ${m}</b> · ${row.label}<br>Runs captured: <b>${d.captured} of ${d.runs}</b><br>` +
        `Mean share of actions from T, last 50 episodes: <b>${fmt(d.t_last)}%</b>`,
        `<b>Mappa ${m}</b> · ${row.label}<br>Corse catturate: <b>${d.captured} su ${d.runs}</b><br>` +
        `Quota media di mosse partite da T, ultimi 50 episodi: <b>${fmt(d.t_last)}%</b>`));
      grid.appendChild(cell);
    }
  }
  const total = r => Object.values(data[r.c]).reduce((s, d) => s + d.captured, 0);
  const scroll = document.createElement("div");
  scroll.className = "capture-scroll";
  scroll.appendChild(grid);
  el.appendChild(scroll);
  el.insertAdjacentHTML("beforeend", `<p class="small cg-totals">${tr("Runs captured, of 200", "Corse catturate, su 200")}: ${GRID_ROWS.map(r => `${r.label} <b>${total(r)}</b>`).join(" · ")}.</p>`);
}

/* ---------- full table ---------- */
export async function renderTable04(el) {
  const rows = await summary();
  const name = c => c === "none" ? tr("none", "nessuna") : c.replace("scaled surprise", tr("scaled surprise", "sorpresa scalata")).replace(/^surprise/, tr("surprise", "sorpresa"))
    .replace("visits", tr("visits", "visite")).replace(/ beta=(.*)$/, (_, b) => ", β\u00a0" + betaLabel(b));
  const by = new Map(rows.map(r => [`${r.condition}|${r.noise}`, r]));
  const conds = [...new Set(rows.map(r => r.condition))];
  const n = (v, d = 1) => fx(Number(v), d);
  el.innerHTML = `<table class="wide wrap-head"><thead><tr><th>${tr("Curiosity", "Curiosità")}</th><th class="num">${tr("First G, median episode (without T)", "Primo G, episodio mediano (senza T)")}</th><th class="num">${tr("Coverage, first 10 episodes (without T)", "Copertura, primi 10 episodi (senza T)")}</th>
    <th class="num">${tr("Steps per episode, without → with T", "Passi per episodio, senza → con T")}</th><th class="num">${tr("Episodes at F, without → with T", "Episodi a F, senza → con T")}</th>
    <th class="num">${tr("Moves from T, all / last 50", "Mosse da T, tutte / ultimi 50")}</th><th class="num">${tr("Final episode at F, without → with T", "Episodio finale a F, senza → con T")}</th></tr></thead><tbody>${
    conds.map(c => { const a = by.get(`${c}|false`), b = by.get(`${c}|true`); return `<tr><td>${name(c)}</td>
      <td class="num">${Number.isInteger(a.median_first_g_episode) ? a.median_first_g_episode : n(a.median_first_g_episode)}</td><td class="num">${n(a.coverage_first)}%</td>
      <td class="num">${n(a.steps)} → ${n(b.steps)}</td><td class="num">${n(a.reach_f_percent)}% → ${n(b.reach_f_percent)}%</td>
      <td class="num">${n(b.t_percent)}% / ${n(b.t_percent_last)}%</td><td class="num">${n(a.final_reach_f_percent)}% → ${n(b.final_reach_f_percent)}%</td></tr>`; }).join("")
  }</tbody></table>`;
}

/* ---------- home: one panel ---------- */
export async function renderHome04(el) {
  const rows = await pairs();
  const get = (c, metric) => rows.find(r => r.question === "noise" && r.condition === c && r.metric === metric);
  el.insertAdjacentHTML("beforeend", legend());
  el.dataset.compact = "1";
  const box = document.createElement("div");
  box.className = "line-chart";
  el.appendChild(box);
  const sub = document.createElement("p");
  sub.className = "small";
  sub.style.margin = ".6rem 0 0";
  sub.textContent = tr("Share of learning moves made from the slippery cell T, mean of 200 runs on maps with T, by curiosity strength β.",
    "Quota delle mosse di apprendimento partite dalla cella scivolosa T, media di 200 corse su mappe con T, per forza della curiosità β.");
  el.appendChild(sub);
  const draw = () => {
    const W = Math.max(260, box.clientWidth), H = 210;
    const pad = { l: 34, r: 100, t: 8, b: 26 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const x = i => pad.l + 10 + (i / (BETAS.length - 1)) * (iw - 20);
    const y = v => pad.t + ih - (v / 40) * ih;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tr("Share of moves made from T by curiosity strength", "Quota di mosse partite da T per forza della curiosità")}">`;
    for (const t of [0, 10, 20, 30, 40]) s += `<line class="gridline" x1="${pad.l}" x2="${pad.l + iw}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${t}%</text>`;
    BETAS.forEach((b, i) => { s += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">β ${betaLabel(b)}</text>`; });
    const none = get("none", "t_percent").mean_a;
    s += `<line class="ref" x1="${pad.l}" x2="${x(BETAS.length - 1) + 6}" y1="${y(none)}" y2="${y(none)}" style="stroke:${NONE.color};stroke-dasharray:5 4;stroke-width:1.5"/>`;
    const ends = [];
    for (const k of KINDS) {
      const pts = BETAS.map(b => get(cond(k.id, b), "t_percent").mean_a);
      s += `<polyline class="series${k.dash ? " dash" : ""}" points="${pts.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}" style="stroke:${k.color}"/>`;
      pts.forEach((v, i) => { s += `<circle class="pt" cx="${x(i)}" cy="${y(v)}" r="3.5" style="fill:${k.color}"><title>${k.label}, β ${betaLabel(BETAS[i])}: ${fmt(v)}%</title></circle>`; });
      ends.push({ t: `${k.label} ${fmt(pts.at(-1))}%`, yy: y(pts.at(-1)) });
    }
    ends.push({ t: NONE.label, yy: y(none) });
    ends.sort((m, n) => m.yy - n.yy);
    for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 14) ends[i].yy = ends[i - 1].yy + 14;
    const over = ends.at(-1).yy - (pad.t + ih + 4);
    if (over > 0) ends.forEach(e => { e.yy -= over; });
    for (const e of ends) s += `<text class="end" x="${x(BETAS.length - 1) + 10}" y="${e.yy + 4}">${e.t}</text>`;
    box.innerHTML = s + "</svg>";
  };
  draw();
  let last = 0;
  new ResizeObserver(() => { const w = box.clientWidth; if (w !== last) { last = w; draw(); } }).observe(box);
}
