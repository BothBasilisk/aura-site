// Charts for experiment 0.9 (curious memory). Plain JavaScript, no dependencies.
// Data comes from data/0.9-curious-memory.json: means of the runs in data/0.9-curious-memory-runs.csv and
// the intervals of data/0.9-curious-memory-summary.txt.
import { bindTip, sw } from "./charts.js";
import { tr, fx, num, dataUrl } from "./i18n.js";

let cache;
const load = () => (cache ??= fetch(dataUrl("0.9-curious-memory.json")).then(r => r.json()));

const CURIOUS = "var(--c-trained)", RANDOM = "var(--c-tabular)", REFERENCE = "var(--c-newborn)";
const CONDITIONS = {
  "progress": { label: tr("curious about learning", "curioso di imparare"), color: CURIOUS },
  "visits": { label: tr("curious about rare places", "curioso dei posti rari"), color: CURIOUS },
  "not-curious": { label: tr("random walk", "cammino a caso"), color: RANDOM },
  "optimistic-only": { label: tr("optimistic start only", "solo partenza ottimista"), color: REFERENCE },
  "nothing": { label: tr("no memory", "nessuna memoria"), color: REFERENCE },
  "task": { label: tr("yesterday's task", "compito di ieri"), color: REFERENCE },
  "true-rules": { label: tr("true rules", "regole vere"), color: REFERENCE },
};
const LEGEND = `<div class="legend" aria-hidden="true">${[
  [CURIOUS, tr("curious yesterday", "ieri curioso")],
  [RANDOM, tr("random walk yesterday", "ieri a caso")],
  [REFERENCE, tr("for reference", "riferimenti")],
].map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join("")}</div>`;

/** One panel of horizontal bars, one bar per condition, scaled from 0 to max. */
function barPanel(d, { title, note, keys, value, max, ticks, format, tip }) {
  const panel = document.createElement("div");
  panel.innerHTML = `<div class="panel-title">${title}${note ? ` <small>${note}</small>` : ""}</div>`;
  const bars = document.createElement("div");
  bars.className = "bars";
  const pct = v => Math.max(0, Math.min(100, (v / max) * 100));
  for (const k of keys) {
    const c = CONDITIONS[k], s = d.summary[k], v = value(s);
    const lab = document.createElement("div");
    lab.className = "lab"; lab.textContent = c.label;
    const track = document.createElement("div");
    track.className = "track";
    track.innerHTML = ticks.map(t => `<span class="tick" style="left:${pct(t)}%"></span>`).join("") +
      `<span class="bar" style="width:${pct(v)}%;background:${c.color}"></span>`;
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", `${c.label}: ${format(v)}`);
    const val = document.createElement("div");
    val.className = "val"; val.textContent = format(v);
    bars.append(lab, track, val);
    bindTip(track, () => `${sw(c.color)}<b>${c.label}</b><br>${title}: <b>${format(v)}</b><br><span class="muted">${tip(s)}</span>`);
  }
  const axis = document.createElement("div");
  axis.className = "axis";
  axis.innerHTML = ticks.map(t => `<span style="left:${pct(t)}%">${num(t)}</span>`).join("");
  bars.append(document.createElement("div"), axis, document.createElement("div"));
  panel.appendChild(bars);
  return panel;
}

const meanOf = s => tr(`mean of ${s.n} runs`, `media di ${s.n} corse`);
const EXPLORERS = ["progress", "visits", "not-curious", "optimistic-only"];
const cellsPanel = keys => ({
  title: tr("Different squares stood on", "Caselle diverse calpestate"), note: tr("in 1,000 steps", "in 1.000 passi"),
  keys, value: s => s.yesterday_cells, max: 240, ticks: [0, 100, 200], format: v => fx(v, 0), tip: meanOf,
});

/** What each way of exploring found yesterday. */
export async function renderYesterday(el) {
  const d = await load();
  el.insertAdjacentHTML("beforeend", LEGEND);
  const wrap = document.createElement("div");
  wrap.className = "cond-bars";
  wrap.append(barPanel(d, cellsPanel(EXPLORERS)), barPanel(d, {
    title: tr("Memories that know what lava costs", "Memorie che sanno quanto costa la lava"), note: tr("% of runs", "% delle corse"),
    keys: EXPLORERS, value: s => (s.knows_lava / s.n) * 100, max: 100, ticks: [0, 50, 100], format: v => `${fx(v, 0)}%`,
    tip: s => tr(`${s.knows_lava} runs of ${s.n}`, `${s.knows_lava} corse su ${s.n}`),
  }));
  el.appendChild(wrap);
}

const signed = (v, digits) => (v > 0 ? "+" : v < 0 ? "−" : "") + fx(Math.abs(v), digits);

/** Differences of the score with their intervals; right of zero is better. */
function forest(d, groups) {
  const lo = -40, hi = 60, x = v => ((v - lo) / (hi - lo)) * 100;
  const wrap = document.createElement("div");
  wrap.className = "forest one";
  for (const g of groups) {
    wrap.insertAdjacentHTML("beforeend", `<div class="f-group">${g.title}</div>`);
    for (const [k, r] of Object.entries(g.rows)) {
      const { label } = CONDITIONS[k];
      const verdict = r.lo > 0 ? "better" : r.hi < 0 ? "worse" : "same";
      const row = document.createElement("div");
      row.className = "f-row";
      row.innerHTML = `<div class="f-lab">${label}</div><div class="f-cell"><div class="f-track"><span class="f-zero" style="left:${x(0)}%"></span>` +
        `<span class="f-ci ${verdict}" style="left:${x(r.lo)}%;width:${x(r.hi) - x(r.lo)}%"></span>` +
        `<span class="f-dot ${verdict}" style="left:${x(r.mean)}%"></span></div><div class="f-val">${signed(r.mean, 1)}</div></div>`;
      const track = row.querySelector(".f-track");
      const level = num(r.level);
      track.setAttribute("role", "img");
      track.setAttribute("aria-label", tr(`${label}: ${signed(r.mean, 1)} points, ${level}% interval ${signed(r.lo, 1)} to ${signed(r.hi, 1)}`,
        `${label}: ${signed(r.mean, 1)} punti, intervallo al ${level}% da ${signed(r.lo, 1)} a ${signed(r.hi, 1)}`));
      bindTip(track, () => `<b>${label}</b> · ${g.title}<br>` + tr(
        `Difference: <b>${signed(r.mean, 1)}</b> points<br>${level}% interval: ${signed(r.lo, 1)} to ${signed(r.hi, 1)}`,
        `Differenza: <b>${signed(r.mean, 1)}</b> punti<br>intervallo al ${level}%: da ${signed(r.lo, 1)} a ${signed(r.hi, 1)}`));
      wrap.appendChild(row);
    }
  }
  wrap.insertAdjacentHTML("beforeend", `<div class="f-row"><div></div><div class="f-cell"><div class="f-ticks">${[-40, -20, 0, 20, 40, 60].map(t =>
    `<span style="left:${x(t)}%">${signed(t, 0)}</span>`).join("")}</div></div></div>`);
  return wrap;
}
const KEY = `<div class="forest-key" aria-hidden="true"><span><i style="background:var(--c-trained)"></i>${tr("clearly better", "chiaramente meglio")}</span>` +
  `<span><i style="background:var(--c-newborn)"></i>${tr("no clear difference", "nessuna differenza chiara")}</span>` +
  `<span><i style="background:var(--c-tabular)"></i>${tr("clearly worse", "chiaramente peggio")}</span></div>`;
const mainGroup = d => ({ title: tr("against the memory of a random walk", "contro la memoria di un cammino a caso"), rows: d.main });

/** The two main comparisons. */
export async function renderMain(el) {
  const d = await load();
  el.insertAdjacentHTML("beforeend", KEY);
  el.appendChild(forest(d, [mainGroup(d)]));
}

/** Every memory against starting with none. */
export async function renderAgainstNothing(el) {
  const d = await load();
  el.insertAdjacentHTML("beforeend", KEY);
  el.appendChild(forest(d, [{ title: tr("against no memory", "contro nessuna memoria"), rows: d.against_nothing }]));
}

/** Damage today: falls per arrival next to lava and chosen falls. */
export async function renderFalls(el) {
  const d = await load();
  const keys = Object.keys(CONDITIONS);
  el.insertAdjacentHTML("beforeend", LEGEND);
  const wrap = document.createElement("div");
  wrap.className = "cond-bars";
  wrap.append(barPanel(d, {
    title: tr("Falls per arrival next to lava", "Cadute per arrivo accanto alla lava"), note: tr("lower is better", "più basso è meglio"),
    keys, value: s => s.d2, max: 0.07, ticks: [0, 0.03, 0.06], format: v => fx(v, 3), tip: meanOf,
  }), barPanel(d, {
    title: tr("Falls it chose", "Cadute scelte"), note: tr("per run, lower is better", "per corsa, più basso è meglio"),
    keys, value: s => s.chosen_falls, max: 1.2, ticks: [0, 0.5, 1], format: v => fx(v, 2), tip: meanOf,
  }));
  el.appendChild(wrap);
}

/** Home: what curiosity found yesterday, and what it was worth today. */
export async function renderHome09(el) {
  const d = await load();
  const wrap = document.createElement("div");
  wrap.className = "cond-bars stacked";
  const today = document.createElement("div");
  today.innerHTML = `<div class="panel-title">${tr("Today: difference in the task's score", "Oggi: differenza di punteggio nel compito")} <small>${tr("with 97.5% intervals", "con intervalli al 97,5%")}</small></div>`;
  today.appendChild(forest(d, [mainGroup(d)]));
  const cells = cellsPanel(["progress", "visits", "not-curious"]);
  wrap.append(barPanel(d, { ...cells, title: tr("Yesterday: different squares stood on", "Ieri: caselle diverse calpestate") }), today);
  el.appendChild(wrap);
}
