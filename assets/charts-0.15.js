// Charts for experiment 0.15 (every ability together). Plain JavaScript, no dependencies.
// Data comes from data/0.15-dress-rehearsal.json, built from the runs in data/0.15-dress-rehearsal-runs.csv.
import { bindTip, sw } from "./charts.js";
import { tr, fx as fixed, num, dataUrl } from "./i18n.js";

/** Rounds as the summary of the experiment does, so that 3.945 is 3.94 in both. */
const fx = (v, digits) => fixed(v, digits);

let cache;
const load = () => (cache ??= fetch(dataUrl("0.15-dress-rehearsal.json")).then(r => r.json()));

const CURIOUS = "var(--c-trained)", RIVAL = "var(--c-tabular)", REFERENCE = "var(--c-newborn)";
const CONDITIONS = {
  "random": { label: tr("at random", "a caso"), color: RIVAL },
  "no-memory": { label: tr("no memory", "senza ricordo"), color: RIVAL },
  "in-order": { label: tr("in order", "in ordine"), color: RIVAL },
  "aura": { label: "Aura", color: CURIOUS },
  "perfect": { label: tr("perfect Aura", "Aura perfetta"), color: REFERENCE },
  "true-laws": { label: tr("true laws", "leggi vere"), color: REFERENCE },
};
const LEGEND = `<div class="legend" aria-hidden="true">${[
  [CURIOUS, tr("Aura, with every ability (0.15)", "Aura, con tutte le capacità (0.15)")],
  [RIVAL, tr("rivals", "rivali")],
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
    bindTip(track, () => `${sw(color)}<b>${label}</b><br>${title}: <b>${shown}</b><br><span class="muted">${tr(`mean of ${num(s.n)} lives`, `media di ${num(s.n)} vite`)}</span>`);
  }
  const axis = document.createElement("div");
  axis.className = "axis";
  axis.innerHTML = ticks.map(t => `<span style="left:${pct(t)}%">${num(t)}</span>`).join("");
  bars.append(document.createElement("div"), axis, document.createElement("div"));
  panel.appendChild(bars);
  return panel;
}

const CASES = {
  "mixed-same": tr("mixed worlds, same machines", "mondi misti, stesse macchine"),
  "mixed-new": tr("mixed worlds, new machines", "mondi misti, macchine nuove"),
  "alike-same": tr("alike worlds, same machines", "mondi simili, stesse macchine"),
  "alike-new": tr("alike worlds, new machines", "mondi simili, macchine nuove"),
};
const lawsPanel = name => ({
  title: tr("Laws right, out of 4", "Leggi giuste, su 4"), note: CASES[name], keys: ["random", "no-memory", "in-order", "aura"],
  value: s => s.right, max: 4.2, ticks: [0, 2, 4], digits: 2,
});
const stepsPanel = name => ({
  title: tr("Steps of the task", "Passi del compito"), note: tr(`${CASES[name]}; fewer is better`, `${CASES[name]}; meno è meglio`),
  keys: Object.keys(CONDITIONS), value: s => s.steps, max: 135, ticks: [0, 60, 120], digits: 1,
});

function panels(el, list) {
  const wrap = document.createElement("div");
  wrap.className = "cond-bars stacked";
  wrap.append(...list);
  el.appendChild(wrap);
}

/** Laws right and steps in the four cases. The two references are only about the steps. */
export async function renderMeans(el) {
  const { cases } = await load();
  el.insertAdjacentHTML("beforeend", LEGEND);
  panels(el, Object.keys(CASES).flatMap(name => [barPanel(cases[name].summary, lawsPanel(name)), barPanel(cases[name].summary, stepsPanel(name))]));
}

const percent = v => (v < 0 ? "−" : "") + num(Math.round(Math.abs(v) * 100)) + "%";
const signed = (v, digits) => (v > 0 ? "+" : v < 0 ? "−" : "") + fx(Math.abs(v), digits);

/** Differences with their intervals on a scale of their own; a limit, if there is one, is a dashed line. */
function forest(rows, { title, unit, lo, hi, ticks, tickDigits = 0, digits, limit = 0, show = v => signed(v, digits), showTick = t => signed(t, tickDigits) }, level) {
  const x = v => ((v - lo) / (hi - lo)) * 100;
  const wrap = document.createElement("div");
  wrap.className = "forest one";
  wrap.insertAdjacentHTML("beforeend", `<div class="f-group">${title}</div>`);
  for (const [label, r] of rows) {
    const verdict = r.lo > limit ? "better" : r.hi < limit ? "worse" : "same";
    const row = document.createElement("div");
    row.className = "f-row";
    row.innerHTML = `<div class="f-lab">${label}</div><div class="f-cell"><div class="f-track"><span class="f-zero" style="left:${x(0)}%"></span>` +
      (limit === 0 ? "" : `<span class="f-zero f-limit" style="left:${x(limit)}%"></span>`) +
      `<span class="f-ci ${verdict}" style="left:${x(r.lo)}%;width:${x(r.hi) - x(r.lo)}%"></span>` +
      `<span class="f-dot ${verdict}" style="left:${x(r.mean)}%"></span></div><div class="f-val">${show(r.mean)}</div></div>`;
    const track = row.querySelector(".f-track");
    const [m, a, b] = [r.mean, r.lo, r.hi].map(show);
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", tr(`${label}: ${m} ${unit}, ${num(level)}% interval ${a} to ${b}`, `${label}: ${m} ${unit}, intervallo al ${num(level)}% da ${a} a ${b}`));
    bindTip(track, () => `<b>${label}</b><br>` + tr(`<b>${m}</b> ${unit}<br>${num(level)}% interval: ${a} to ${b}`,
      `<b>${m}</b> ${unit}<br>intervallo al ${num(level)}%: da ${a} a ${b}`));
    wrap.appendChild(row);
  }
  wrap.insertAdjacentHTML("beforeend", `<div class="f-row"><div></div><div class="f-cell"><div class="f-ticks">${ticks.map(t =>
    `<span style="left:${x(t)}%">${showTick(t)}</span>`).join("")}</div></div></div>`);
  return wrap;
}

const RIVALS = {
  "random": tr("against random", "contro il caso"),
  "in-order": tr("against in order", "contro in ordine"),
  "no-memory": tr("against no memory", "contro senza ricordo"),
};

/** The twelve comparisons on the steps, as a share of what a perfect Aura saves, and the bar fixed before the data. */
export async function renderShare(el) {
  const { cases, level, limit } = await load();
  panels(el, Object.entries(CASES).map(([name, title]) => forest(Object.entries(RIVALS).map(([k, label]) => [label, cases[name].compared[k].share]), {
    title: title[0].toUpperCase() + title.slice(1), unit: tr("of what a perfect Aura saves", "di ciò che risparmia un'Aura perfetta"),
    lo: -0.08, hi: 1.04, ticks: [0, 0.25, 0.5, 1], limit, show: percent, showTick: percent,
  }, level)));
}

/** Home: laws right in the two kinds of world, on the machines already known. */
export async function renderHome015(el) {
  const { cases } = await load();
  panels(el, ["alike-same", "mixed-same"].map(name => barPanel(cases[name].summary, lawsPanel(name))));
}
