// Charts for experiment 0.12 (writing new laws). Plain JavaScript, no dependencies.
// Data comes from data/0.12-law-building.json: means of the runs in data/0.12-law-building-runs.csv and
// the intervals of data/0.12-law-building-summary.txt.
import { bindTip, sw } from "./charts.js";
import { tr, fx as fixed, num, dataUrl } from "./i18n.js";

/** Rounds halves up: toFixed alone would write 8.85 as 8.8, because of how the computer stores it. */
const fx = (v, digits) => fixed(v + 1e-9, digits);

let cache;
const load = () => (cache ??= fetch(dataUrl("0.12-law-building.json")).then(r => r.json()));

const CURIOUS = "var(--c-trained)", RIVAL = "var(--c-tabular)", REFERENCE = "var(--c-newborn)";
const CONDITIONS = {
  "aura-0-11": { label: "Aura 0.11", color: REFERENCE },
  "random-laws-5": { label: tr("from laws at random", "da leggi a caso"), color: REFERENCE },
  "in-order-twice-5": { label: tr("in order, twice", "in ordine, due volte"), color: REFERENCE },
  "at-the-end-5": { label: tr("builds at the end", "costruisce alla fine"), color: RIVAL },
  "builds-5": { label: tr("builds while exploring", "costruisce mentre esplora"), color: CURIOUS },
  "long-list": { label: tr("long list", "elenco lungo"), color: REFERENCE },
};
const LEGEND = `<div class="legend" aria-hidden="true">${[
  [CURIOUS, tr("builds while exploring (0.12)", "costruisce mentre esplora (0.12)")],
  [RIVAL, tr("main comparison", "confronto principale")],
  [REFERENCE, tr("for reference", "riferimenti")],
].map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join("")}</div>`;

/** One panel of horizontal bars, one bar per condition, scaled from 0 to max. */
function barPanel(summary, { title, note, keys, value, max, ticks, digits }) {
  const panel = document.createElement("div");
  panel.innerHTML = `<div class="panel-title">${title}${note ? ` <small>${note}</small>` : ""}</div>`;
  const bars = document.createElement("div");
  bars.className = "bars";
  const pct = v => Math.max(0, Math.min(100, (v / max) * 100));
  for (const k of keys) {
    const { label, color } = CONDITIONS[k], s = summary[k], v = value(s), shown = fx(v, digits);
    const lab = document.createElement("div");
    lab.className = "lab"; lab.textContent = label;
    const track = document.createElement("div");
    track.className = "track";
    track.innerHTML = ticks.map(t => `<span class="tick" style="left:${pct(t)}%"></span>`).join("") +
      `<span class="bar" style="width:${pct(v)}%;background:${color}"></span>`;
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", `${label}: ${shown}`);
    const val = document.createElement("div");
    val.className = "val"; val.textContent = shown;
    bars.append(lab, track, val);
    bindTip(track, () => `${sw(color)}<b>${label}</b><br>${title}: <b>${shown}</b><br><span class="muted">${tr(`mean of ${num(s.n)} worlds`, `media di ${num(s.n)} mondi`)}</span>`);
  }
  const axis = document.createElement("div");
  axis.className = "axis";
  axis.innerHTML = ticks.map(t => `<span style="left:${pct(t)}%">${num(t)}</span>`).join("");
  bars.append(document.createElement("div"), axis, document.createElement("div"));
  panel.appendChild(bars);
  return panel;
}

const PERCENT = { max: 105, ticks: [0, 50, 100], digits: 0 };
const KINDS = {
  "three-conditions": tr("three conditions", "tre condizioni"),
  "exactly-one": tr("one or the other, not both", "l'una o l'altra, non entrambe"),
};
const rightPanel = (kind, keys) => ({ ...PERCENT, title: tr("Laws written right, %", "Leggi scritte giuste, %"), note: KINDS[kind], keys, value: s => s.right * 50 });
const mistakesPanel = (kind, keys) => ({
  title: tr("Wrong predictions, %", "Previsioni sbagliate, %"), note: tr(`${KINDS[kind]}; fewer is better`, `${KINDS[kind]}; meno è meglio`),
  keys, value: s => s.mistakes_percent, max: 25, ticks: [0, 10, 20], digits: 1,
});

function panels(el, list) {
  const wrap = document.createElement("div");
  wrap.className = "cond-bars stacked";
  wrap.append(...list);
  el.appendChild(wrap);
}

/** Laws written right and wrong predictions, for each kind of law that can be built. */
export async function renderMeans(el) {
  const { summary } = await load(), keys = Object.keys(CONDITIONS);
  el.insertAdjacentHTML("beforeend", LEGEND);
  panels(el, Object.keys(KINDS).flatMap(k => [barPanel(summary[k], rightPanel(k, keys)), barPanel(summary[k], mistakesPanel(k, keys))]));
}

const signed = (v, digits) => (v > 0 ? "+" : v < 0 ? "−" : "") + fx(Math.abs(v), digits);

/** Differences with their intervals on a scale of their own; right of zero, building while exploring is better. */
function forest(rows, { title, unit, lo, hi, ticks, tickDigits = 0, digits }, level) {
  const x = v => ((v - lo) / (hi - lo)) * 100;
  const wrap = document.createElement("div");
  wrap.className = "forest one";
  wrap.insertAdjacentHTML("beforeend", `<div class="f-group">${title}</div>`);
  for (const [label, r] of rows) {
    const verdict = r.lo > 0 ? "better" : r.hi < 0 ? "worse" : "same";
    const row = document.createElement("div");
    row.className = "f-row";
    row.innerHTML = `<div class="f-lab">${label}</div><div class="f-cell"><div class="f-track"><span class="f-zero" style="left:${x(0)}%"></span>` +
      `<span class="f-ci ${verdict}" style="left:${x(r.lo)}%;width:${x(r.hi) - x(r.lo)}%"></span>` +
      `<span class="f-dot ${verdict}" style="left:${x(r.mean)}%"></span></div><div class="f-val">${signed(r.mean, digits)}</div></div>`;
    const track = row.querySelector(".f-track");
    const [m, a, b] = [r.mean, r.lo, r.hi].map(v => signed(v, digits));
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", tr(`${label}: ${m} ${unit}, ${num(level)}% interval ${a} to ${b}`, `${label}: ${m} ${unit}, intervallo al ${num(level)}% da ${a} a ${b}`));
    bindTip(track, () => `<b>${label}</b><br>` + tr(`Difference: <b>${m}</b> ${unit}<br>${num(level)}% interval: ${a} to ${b}`,
      `Differenza: <b>${m}</b> ${unit}<br>intervallo al ${num(level)}%: da ${a} a ${b}`));
    wrap.appendChild(row);
  }
  wrap.insertAdjacentHTML("beforeend", `<div class="f-row"><div></div><div class="f-cell"><div class="f-ticks">${ticks.map(t =>
    `<span style="left:${x(t)}%">${signed(t, tickDigits)}</span>`).join("")}</div></div></div>`);
  return wrap;
}

const RIGHT = {
  title: tr("More laws written right, out of 2", "Leggi scritte giuste in più, su 2"), unit: tr("laws", "leggi"),
  lo: -0.2, hi: 0.6, ticks: [0, 0.2, 0.4], tickDigits: 1, digits: 2,
};
const MISTAKES = {
  title: tr("Fewer wrong predictions, out of 100", "Previsioni sbagliate in meno, su 100"), unit: tr("points", "punti"),
  lo: -1.7, hi: 5.1, ticks: [0, 2, 4], digits: 1,
};

/** The main comparison, building while exploring against building at the end, for each kind of law. */
export async function renderMain(el) {
  const { main, level } = await load();
  const rows = measure => Object.entries(KINDS).map(([k, label]) => [label, main[k][measure]]);
  panels(el, [forest(rows("right"), RIGHT, level), forest(rows("predictions"), MISTAKES, level)]);
}

/** Home: laws written right. */
export async function renderHome012(el) {
  const { summary } = await load(), keys = ["in-order-twice-5", "at-the-end-5", "builds-5"];
  panels(el, Object.keys(KINDS).map(k => barPanel(summary[k], rightPanel(k, keys))));
}
