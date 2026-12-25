// Charts for experiment 0.14 (remembering which kinds of law exist). Plain JavaScript, no dependencies.
// Data comes from data/0.14-law-kinds.json: means of the runs in data/0.14-law-kinds-runs.csv and
// the intervals of data/0.14-law-kinds-summary.txt.
import { bindTip, sw } from "./charts.js";
import { tr, fx as fixed, num, dataUrl } from "./i18n.js";

/** Rounds halves up: toFixed alone would write 8.85 as 8.8, because of how the computer stores it. */
const fx = (v, digits) => fixed(v + 1e-9, digits);

let cache;
const load = () => (cache ??= fetch(dataUrl("0.14-law-kinds.json")).then(r => r.json()));

const CURIOUS = "var(--c-trained)", RIVAL = "var(--c-tabular)", REFERENCE = "var(--c-newborn)";
const CONDITIONS = {
  "alone": { label: tr("each on its own", "ognuna da sola"), color: REFERENCE },
  "in-order": { label: tr("in order", "in ordine"), color: RIVAL },
  "likeness": { label: tr("no memory", "senza ricordo"), color: RIVAL },
  "aura": { label: "Aura", color: CURIOUS },
  "full-trust": { label: tr("full trust", "fiducia piena"), color: REFERENCE },
  "told": { label: tr("told", "avvisata"), color: REFERENCE },
};
const LEGEND = `<div class="legend" aria-hidden="true">${[
  [CURIOUS, tr("Aura, with the memory of the kinds (0.14)", "Aura, con il ricordo dei tipi (0.14)")],
  [RIVAL, tr("main comparisons", "confronti principali")],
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

const KINDS = { "met": tr("kind already met", "tipo già incontrato"), "never-met": tr("kind never met", "tipo mai incontrato") };
const lawsPanel = (kind, keys) => ({
  title: tr("Laws right, out of 4", "Leggi giuste, su 4"), note: KINDS[kind], keys, value: s => s.laws_right, max: 4.2, ticks: [0, 2, 4], digits: 2,
});
const stepsPanel = (kind, keys) => ({
  title: tr("Steps of the task", "Passi del compito"), note: tr(`${KINDS[kind]}; fewer is better`, `${KINDS[kind]}; meno è meglio`),
  keys, value: s => s.steps_today, max: 90, ticks: [0, 40, 80], digits: 1,
});

function panels(el, list) {
  const wrap = document.createElement("div");
  wrap.className = "cond-bars stacked";
  wrap.append(...list);
  el.appendChild(wrap);
}

/** Laws right and steps, with a kind already met and with one never met. Nobody can be told a kind that is not around. */
export async function renderMeans(el) {
  const { summary } = await load();
  el.insertAdjacentHTML("beforeend", LEGEND);
  panels(el, Object.keys(KINDS).flatMap(kind => {
    const keys = Object.keys(CONDITIONS).filter(k => summary[kind][k]);
    return [barPanel(summary[kind], lawsPanel(kind, keys)), barPanel(summary[kind], stepsPanel(kind, keys))];
  }));
}

const signed = (v, digits) => (v > 0 ? "+" : v < 0 ? "−" : "") + fx(Math.abs(v), digits);

/** Differences with their intervals on a scale of their own; a limit, if there is one, is a dashed line. */
function forest(rows, { title, unit, lo, hi, ticks, tickDigits = 0, digits, limit, isHarm }, level) {
  const x = v => ((v - lo) / (hi - lo)) * 100;
  const wrap = document.createElement("div");
  wrap.className = "forest one";
  wrap.insertAdjacentHTML("beforeend", `<div class="f-group">${title}</div>`);
  for (const [label, r] of rows) {
    const verdict = r.lo > 0 ? (isHarm ? "worse" : "better") : r.hi < 0 ? "worse" : "same";
    const row = document.createElement("div");
    row.className = "f-row";
    row.innerHTML = `<div class="f-lab">${label}</div><div class="f-cell"><div class="f-track"><span class="f-zero" style="left:${x(0)}%"></span>` +
      (limit === undefined ? "" : `<span class="f-zero f-limit" style="left:${x(limit)}%"></span>`) +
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

const LAWS = {
  title: tr("More laws right, out of 4", "Leggi giuste in più, su 4"), unit: tr("laws", "leggi"),
  lo: -0.2, hi: 2.6, ticks: [0, 1, 2], digits: 2,
};
const STEPS = {
  title: tr("Steps saved", "Passi risparmiati"), unit: tr("steps", "passi"),
  lo: -0.5, hi: 3, ticks: [0, 1, 2, 3], digits: 1,
};
const RIVALS = { "likeness": tr("against no memory", "contro chi non ha ricordo"), "in-order": tr("against trying in order", "contro chi prova in ordine") };

/** The four comparisons that decide the answer. */
export async function renderMain(el) {
  const { main, level } = await load();
  const rows = measure => Object.entries(RIVALS).map(([k, label]) => [label, main[k][measure]]);
  panels(el, [forest(rows("laws"), LAWS, level), forest(rows("steps"), STEPS, level)]);
}

/** The price, with a kind never met: laws lost, and the limit fixed before the data. */
export async function renderHarm(el) {
  const { harm, level } = await load();
  panels(el, [forest([[tr("against no memory", "contro chi non ha ricordo"), harm]], {
    title: tr("Laws lost, out of 4", "Leggi perse, su 4"), unit: tr("laws lost", "leggi perse"),
    lo: -0.05, hi: 0.3, ticks: [0, 0.1, 0.25], tickDigits: 2, digits: 3, limit: harm.limit, isHarm: true,
  }, level)]);
}

/** Home: laws right. */
export async function renderHome014(el) {
  const { summary } = await load(), keys = ["alone", "in-order", "likeness", "aura"];
  panels(el, Object.keys(KINDS).map(kind => barPanel(summary[kind], lawsPanel(kind, keys))));
}
