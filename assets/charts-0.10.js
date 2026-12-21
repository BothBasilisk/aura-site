// Charts for experiment 0.10 (the experimenter). Plain JavaScript, no dependencies.
// Data comes from data/0.10-experimenter.json: means of the runs in data/0.10-experimenter-runs.csv and
// the intervals of data/0.10-experimenter-summary.txt.
import { bindTip, sw } from "./charts.js";
import { tr, fx, num, dataUrl } from "./i18n.js";

let cache;
const load = () => (cache ??= fetch(dataUrl("0.10-experimenter.json")).then(r => r.json()));

const CURIOUS = "var(--c-trained)", RIVAL = "var(--c-tabular)", REFERENCE = "var(--c-newborn)";
const CONDITIONS = {
  "nothing": { label: tr("no memory", "nessuna memoria"), color: REFERENCE },
  "random": { label: tr("trials at random", "prove a caso"), color: RIVAL },
  "curious-outcomes-only": { label: tr("curious, outcomes only", "curiosa, solo gli esiti"), color: REFERENCE },
  "systematic": { label: tr("systematic trials", "prove sistematiche"), color: RIVAL },
  "systematic-skipping": { label: tr("systematic, skips the known", "sistematica che salta il noto"), color: REFERENCE },
  "curious": { label: tr("curious", "curiosa"), color: CURIOUS },
  "true-laws": { label: tr("true laws", "leggi vere"), color: REFERENCE },
};
const LEGEND = `<div class="legend" aria-hidden="true">${[
  [CURIOUS, tr("curious", "curiosa")],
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
    bindTip(track, () => `${sw(color)}<b>${label}</b><br>${title}: <b>${shown}</b><br><span class="muted">${tr(`mean of ${s.n} worlds`, `media di ${s.n} mondi`)}</span>`);
  }
  const axis = document.createElement("div");
  axis.className = "axis";
  axis.innerHTML = ticks.map(t => `<span style="left:${pct(t)}%">${num(t)}</span>`).join("");
  bars.append(document.createElement("div"), axis, document.createElement("div"));
  panel.appendChild(bars);
  return panel;
}

const LAWS = { value: s => s.discovered, max: 4.2, ticks: [0, 1, 2, 3, 4], digits: 2 };
const lawsPanel = keys => ({
  ...LAWS, title: tr("Laws discovered yesterday", "Leggi scoperte ieri"), note: tr("out of 4", "su 4"), keys,
});
const stepsPanel = keys => ({
  title: tr("Steps of today's task", "Passi del compito di oggi"), note: tr("fewer is better", "meno è meglio"),
  keys, value: s => s.steps_today, max: 140, ticks: [0, 50, 100], digits: 1,
});

function panels(el, list, className = "cond-bars") {
  const wrap = document.createElement("div");
  wrap.className = className;
  wrap.append(...list);
  el.appendChild(wrap);
}

/** Laws discovered yesterday and steps of today, for every way of choosing the trials. */
export async function renderMeans(el) {
  const s = (await load()).summary["300"];
  el.insertAdjacentHTML("beforeend", LEGEND);
  panels(el, [
    barPanel(s, lawsPanel(["random", "systematic", "systematic-skipping", "curious"])),
    barPanel(s, stepsPanel(Object.keys(CONDITIONS))),
  ]);
}

/** Laws discovered with a shorter and a longer yesterday. */
export async function renderLengths(el) {
  const { summary } = await load();
  el.insertAdjacentHTML("beforeend", LEGEND);
  panels(el, Object.keys(summary).map(b => barPanel(summary[b], {
    ...LAWS, title: tr(`${b} steps yesterday`, `${b} passi ieri`), keys: ["random", "systematic", "systematic-skipping", "curious"],
  })), "cond-bars stacked");
}

const signed = (v, digits) => (v > 0 ? "+" : v < 0 ? "−" : "") + fx(Math.abs(v), digits);

/** Differences with their intervals on a scale of their own; right of zero, curiosity is better. */
function forest(rows, { title, unit, lo, hi, ticks, digits }, level) {
  const x = v => ((v - lo) / (hi - lo)) * 100;
  const wrap = document.createElement("div");
  wrap.className = "forest one";
  wrap.insertAdjacentHTML("beforeend", `<div class="f-group">${title}</div>`);
  for (const [k, r] of rows) {
    const label = tr(`against ${CONDITIONS[k].label}`, `contro ${CONDITIONS[k].label}`);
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
    `<span style="left:${x(t)}%">${signed(t, 0)}</span>`).join("")}</div></div></div>`);
  return wrap;
}

const differences = (d, keys) => [
  forest(keys.map(k => [k, d.differences["300"].laws[k]]), {
    title: tr("More laws discovered yesterday, out of 4", "Leggi scoperte in più ieri, su 4"), unit: tr("laws", "leggi"),
    lo: -0.5, hi: 3, ticks: [0, 1, 2, 3], digits: 2,
  }, d.level),
  forest(keys.map(k => [k, d.differences["300"].steps[k]]), {
    title: tr("Steps saved in today's task", "Passi risparmiati nel compito di oggi"), unit: tr("steps", "passi"),
    lo: -8, hi: 50, ticks: [0, 20, 40], digits: 1,
  }, d.level),
];

/** The four main tests. */
export async function renderMain(el) {
  panels(el, differences(await load(), ["random", "systematic"]), "cond-bars stacked");
}

/** Home: laws discovered yesterday and steps of today. */
export async function renderHome010(el) {
  const s = (await load()).summary["300"];
  panels(el, [barPanel(s, lawsPanel(["random", "systematic", "curious"])), barPanel(s, stepsPanel(["nothing", "random", "systematic", "curious"]))], "cond-bars stacked");
}
