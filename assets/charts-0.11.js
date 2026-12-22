// Charts for experiment 0.11 (knowing that it does not know). Plain JavaScript, no dependencies.
// Data comes from data/0.11-unknown-law.json: means of the runs in data/0.11-unknown-law-runs.csv and
// the intervals of data/0.11-unknown-law-summary.txt.
import { bindTip, sw } from "./charts.js";
import { tr, fx, num, dataUrl } from "./i18n.js";

let cache;
const load = () => (cache ??= fetch(dataUrl("0.11-unknown-law.json")).then(r => r.json()));

const CURIOUS = "var(--c-trained)", RIVAL = "var(--c-tabular)", REFERENCE = "var(--c-newborn)";
const CONDITIONS = {
  "nothing": { label: tr("no memory", "nessuna memoria"), color: REFERENCE },
  "random-doubt": { label: tr("at random, with the doubt", "a caso, con il dubbio"), color: REFERENCE },
  "no-doubt": { label: tr("Aura 0.10, no doubt", "Aura 0.10, senza dubbio"), color: REFERENCE },
  "doubt-after": { label: tr("Aura 0.10, doubt at the end", "Aura 0.10, dubbio alla fine"), color: RIVAL },
  "systematic-doubt": { label: tr("in order, with the doubt", "in ordine, con il dubbio"), color: REFERENCE },
  "doubt": { label: tr("curious with the doubt", "curiosa con il dubbio"), color: CURIOUS },
  "true-laws": { label: tr("true laws", "leggi vere"), color: REFERENCE },
};
const LEGEND = `<div class="legend" aria-hidden="true">${[
  [CURIOUS, tr("curious with the doubt (0.11)", "curiosa con il dubbio (0.11)")],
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

const OF_TWO = { max: 2.1, ticks: [0, 1, 2], digits: 2, note: tr("out of 2", "su 2") };
const noticedPanel = keys => ({ ...OF_TWO, title: tr("Says “none of mine”, and it is true", "Dice “non è fra le mie”, ed è vero"), value: s => s.noticed, keys });
const wrongPanel = keys => ({ ...OF_TWO, title: tr("Sure of a wrong law", "Sicura di una legge sbagliata"), note: tr("out of 2, fewer is better", "su 2, meno è meglio"), value: s => s.sure_wrong, keys });
const stepsPanel = keys => ({
  title: tr("Steps of today's task", "Passi del compito di oggi"), note: tr("fewer is better", "meno è meglio"),
  keys, value: s => s.steps_today, max: 125, ticks: [0, 50, 100], digits: 1,
});

function panels(el, list) {
  const wrap = document.createElement("div");
  wrap.className = "cond-bars stacked";
  wrap.append(...list);
  el.appendChild(wrap);
}

/** What every way of spending yesterday gives: noticing, wrong certainties, steps of today. */
export async function renderMeans(el) {
  const s = (await load()).summary["900"].all;
  const learners = ["random-doubt", "no-doubt", "doubt-after", "systematic-doubt", "doubt"];
  el.insertAdjacentHTML("beforeend", LEGEND);
  panels(el, [barPanel(s, noticedPanel(learners)), barPanel(s, wrongPanel(learners)), barPanel(s, stepsPanel(Object.keys(CONDITIONS)))]);
}

const signed = (v, digits) => (v > 0 ? "+" : v < 0 ? "−" : "") + fx(Math.abs(v), digits);

/** Differences with their intervals on a scale of their own; right of zero, the curious with the doubt is better. */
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

const NOTICED = {
  title: tr("Unknown laws noticed more, out of 2", "Leggi sconosciute riconosciute in più, su 2"), unit: tr("machines", "macchine"),
  lo: -0.4, hi: 0.9, ticks: [0, 0.4, 0.8], tickDigits: 1, digits: 2,
};
const STEPS = {
  title: tr("Steps saved in today's task", "Passi risparmiati nel compito di oggi"), unit: tr("steps", "passi"),
  lo: -2, hi: 4.5, ticks: [0, 2, 4], digits: 1,
};

/** The main comparison, for all the worlds and for each kind of law outside the list. */
export async function renderMain(el) {
  const { differences, level } = await load(), d = differences["900"];
  const rows = measure => [
    [tr("all the worlds", "tutti i mondi"), "all"],
    [tr("three conditions", "tre condizioni"), "three-conditions"],
    [tr("one or the other, not both", "l'una o l'altra, non entrambe"), "exactly-one"],
  ].map(([label, kind]) => [label, d[kind][measure]["doubt-after"]]);
  panels(el, [forest(rows("noticed"), NOTICED, level), forest(rows("steps"), STEPS, level)]);
}

/** The main comparison with a shorter yesterday. */
export async function renderLengths(el) {
  const { differences, level } = await load();
  const rows = measure => Object.keys(differences).map(b => [tr(`${b} steps yesterday`, `${b} passi ieri`), differences[b].all[measure]["doubt-after"]]);
  panels(el, [forest(rows("noticed"), NOTICED, level), forest(rows("steps"), STEPS, level)]);
}

/** Home: unknown laws noticed and wrong certainties. */
export async function renderHome011(el) {
  const s = (await load()).summary["900"].all, keys = ["no-doubt", "doubt-after", "doubt"];
  panels(el, [barPanel(s, noticedPanel(keys)), barPanel(s, wrongPanel(keys)), barPanel(s, stepsPanel(keys))]);
}
