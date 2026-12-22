// Charts for experiment 0.13 (a memory that corrects itself). Plain JavaScript, no dependencies.
// Data comes from data/0.13-changed-laws.json: means of the runs in data/0.13-changed-laws-runs.csv and
// the intervals of data/0.13-changed-laws-summary.txt.
import { bindTip, sw } from "./charts.js";
import { tr, fx as fixed, num, dataUrl } from "./i18n.js";

/** Rounds halves up: toFixed alone would write 8.85 as 8.8, because of how the computer stores it. */
const fx = (v, digits) => fixed(v + 1e-9, digits);

let cache;
const load = () => (cache ??= fetch(dataUrl("0.13-changed-laws.json")).then(r => r.json()));

const CURIOUS = "var(--c-trained)", RIVAL = "var(--c-tabular)", REFERENCE = "var(--c-newborn)";
const CONDITIONS = {
  "memory-as-is": { label: tr("memory as it is", "memoria com'è"), color: REFERENCE },
  "from-scratch": { label: tr("from scratch", "da zero"), color: REFERENCE },
  "in-order": { label: tr("in order", "in ordine"), color: RIVAL },
  "simple-rule-1": { label: tr("simple rule", "regola semplice"), color: RIVAL },
  "aura": { label: "Aura", color: CURIOUS },
  "told": { label: tr("told", "avvisata"), color: REFERENCE },
};
const LEGEND = `<div class="legend" aria-hidden="true">${[
  [CURIOUS, tr("Aura, with the doubt (0.13)", "Aura, con il dubbio (0.13)")],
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

const CHANGES = { 1: tr("one law changed", "una legge cambiata"), 2: tr("two laws changed", "due leggi cambiate") };
const lawsPanel = (n, keys) => ({
  title: tr("Laws right, out of 4", "Leggi giuste, su 4"), note: CHANGES[n], keys, value: s => s.laws_right, max: 4.2, ticks: [0, 2, 4], digits: 2,
});
const stepsPanel = (n, keys) => ({
  title: tr("Steps of today's task", "Passi del compito di oggi"), note: tr(`${CHANGES[n]}; fewer is better`, `${CHANGES[n]}; meno è meglio`),
  keys, value: s => s.steps_today, max: 115, ticks: [0, 50, 100], digits: 1,
});

function panels(el, list) {
  const wrap = document.createElement("div");
  wrap.className = "cond-bars stacked";
  wrap.append(...list);
  el.appendChild(wrap);
}

/** Laws right and steps, with one law changed and with two. */
export async function renderMeans(el) {
  const { summary } = await load(), keys = Object.keys(CONDITIONS);
  el.insertAdjacentHTML("beforeend", LEGEND);
  panels(el, Object.keys(CHANGES).flatMap(n => [barPanel(summary[n], lawsPanel(n, keys)), barPanel(summary[n], stepsPanel(n, keys))]));
}

const signed = (v, digits) => (v > 0 ? "+" : v < 0 ? "−" : "") + fx(Math.abs(v), digits);

/** Differences with their intervals on a scale of their own; right of zero, Aura is better. */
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

const LAWS = {
  title: tr("More laws right, out of 4", "Leggi giuste in più, su 4"), unit: tr("laws", "leggi"),
  lo: -0.2, hi: 1.3, ticks: [0, 0.5, 1], tickDigits: 1, digits: 3,
};
const STEPS = {
  title: tr("Steps saved", "Passi risparmiati"), unit: tr("steps", "passi"),
  lo: -2, hi: 10, ticks: [0, 4, 8], digits: 1,
};
const RIVALS = { "in-order": tr("against checking in order", "contro chi va in ordine"), "simple-rule-1": tr("against the simple rule", "contro la regola semplice") };

/** The four comparisons that decide the answer. */
export async function renderMain(el) {
  const { main, level } = await load();
  const rows = measure => Object.entries(RIVALS).map(([k, label]) => [label, main[k][measure]]);
  panels(el, [forest(rows("laws"), LAWS, level), forest(rows("steps"), STEPS, level)]);
}

/** Home: laws right. */
export async function renderHome013(el) {
  const { summary } = await load(), keys = ["memory-as-is", "in-order", "simple-rule-1", "aura"];
  panels(el, Object.keys(CHANGES).map(n => barPanel(summary[n], lawsPanel(n, keys))));
}
