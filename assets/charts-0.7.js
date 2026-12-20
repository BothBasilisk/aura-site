// Charts for experiment 0.7 (curiosity as learning progress). Plain JavaScript, no dependencies.
// Data comes from data/0.7-phase1.json and data/0.7-phase2.json, derived from the experiment's own files.
import { showTip, hideTip, sw } from "./charts.js";
import { tr, fx, num, dataUrl } from "./i18n.js";

const cache = {};
const load = file => (cache[file] ??= fetch(dataUrl(file)).then(r => r.json()));

const legend = series => `<div class="legend" aria-hidden="true">${series.map(s =>
  `<span><i class="line${s.dash ? " dash" : ""}" style="${s.dash ? `border-top-color:${s.color}` : `background:${s.color}`}"></i>${s.label}</span>`).join("")}</div>`;

function responsive(wrap, draw) {
  draw();
  let last = 0;
  new ResizeObserver(() => { const w = wrap.clientWidth; if (w !== last) { last = w; draw(); } }).observe(wrap);
}

function panelsBox(el, series, count) {
  el.insertAdjacentHTML("beforeend", legend(series));
  const wrap = document.createElement("div");
  wrap.className = "panels" + (count > 1 ? " survival" : " one");
  el.appendChild(wrap);
  return wrap;
}

function addPanel(wrap, title, note) {
  const div = document.createElement("div");
  div.className = "line-chart";
  div.innerHTML = `<div class="panel-title">${title}${note ? ` <small>${note}</small>` : ""}</div>`;
  const box = document.createElement("div");
  div.appendChild(box);
  wrap.appendChild(div);
  return box;
}

function hover(box, W, onMove) {
  const svg = box.querySelector("svg"), hit = svg.querySelector(".hit"), g = svg.querySelector(".hover");
  const move = e => {
    const r = svg.getBoundingClientRect();
    g.style.display = "";
    onMove((e.clientX - r.left) * (W / r.width), g, e);
  };
  hit.addEventListener("pointermove", move);
  hit.addEventListener("pointerdown", move);
  hit.addEventListener("pointerleave", () => { g.style.display = "none"; hideTip(); });
}

/** One line chart: xs shared by every line, lines = [{ s: series, v: values }]. */
function lineChart(box, { title, xs, lines, yMin, yMax, yTicks, xTicks, xLabel, yFmt, tipHead, tipFoot, aria, height }) {
  const W = Math.max(260, box.clientWidth), H = height;
  const pad = { l: 44, r: 14, t: 10, b: 34 };
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const x = v => pad.l + ((v - xs[0]) / (xs.at(-1) - xs[0])) * iw;
  const y = v => pad.t + ih - ((Math.max(yMin, Math.min(v, yMax)) - yMin) / (yMax - yMin)) * ih;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${aria}">`;
  for (const t of yTicks) {
    s += `<line class="gridline" x1="${pad.l}" x2="${pad.l + iw}" y1="${y(t)}" y2="${y(t)}"/>` +
      `<text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${yFmt(t)}</text>`;
  }
  xTicks.forEach((t, i) => {
    s += `<text x="${x(t)}" y="${H - 16}" text-anchor="${i === 0 ? "start" : i === xTicks.length - 1 ? "end" : "middle"}">${t >= 1000 ? fx(t / 1000, t % 1000 ? 1 : 0) + "k" : t}</text>`;
  });
  s += `<text x="${pad.l + iw / 2}" y="${H - 1}" text-anchor="middle">${xLabel}</text>`;
  for (const l of lines) {
    const path = xs.map((t, i) => `${i ? "L" : "M"}${x(t).toFixed(1)},${y(l.v[i]).toFixed(1)}`).join("");
    s += `<path class="series${l.s.dash ? " dash" : ""}" d="${path}" style="stroke:${l.s.color}"/>`;
  }
  s += `<g class="hover" style="display:none"><line class="cross" y1="${pad.t}" y2="${pad.t + ih}"/>` +
    lines.map(l => `<circle class="dot" r="4" style="fill:${l.s.color}"/>`).join("") + `</g>`;
  s += `<rect class="hit" x="${pad.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
  box.innerHTML = s;
  hover(box, W, (px, g, e) => {
    let i = 0;
    xs.forEach((t, k) => { if (Math.abs(x(t) - px) < Math.abs(x(xs[i]) - px)) i = k; });
    const cross = g.querySelector("line"), dots = g.querySelectorAll("circle");
    cross.setAttribute("x1", x(xs[i])); cross.setAttribute("x2", x(xs[i]));
    lines.forEach((l, k) => { dots[k].setAttribute("cx", x(xs[i])); dots[k].setAttribute("cy", y(l.v[i])); });
    const order = lines.slice().sort((a, b) => tipOrder(a, b, i));
    showTip(`<b>${title}</b> · ${tipHead(xs[i])}<br>` +
      order.map(l => `${sw(l.s.color)}${l.s.label}: <b>${yFmt(l.v[i], true)}</b>`).join("<br>") +
      `<br><span class="muted">${tipFoot}</span>`, e.clientX, e.clientY);
  });
  function tipOrder(a, b, i) { return lines.indexOf(b) - lines.indexOf(a); }
}

// ---------------------------------------------------------------- Phase 1: how well the rules predict

export const CURIOSITIES = [
  { key: "none", label: tr("no curiosity", "nessuna curiosità"), color: "var(--c-newborn)", dash: true },
  { key: "visits", label: tr("visits", "visite"), color: "var(--c-bias)" },
  { key: "surprise-counts", label: tr("surprise, counts", "sorpresa, conteggi"), color: "var(--c-tabular)", dash: true },
  { key: "surprise-scientist", label: tr("surprise, scientist", "sorpresa, scienziato"), color: "var(--c-tabular)" },
  { key: "progress", label: tr("learning progress", "progresso di apprendimento"), color: "var(--c-trained)" },
];
const LEARNERS = [
  ["linear", tr("The agent that sees (the reference)", "L'agente che vede (il riferimento)")],
  ["table", tr("The table (the control)", "La tabella (il controllo)")],
];

// Median loss without the conveyors on 10 maps never seen, every 250 steps of exploring; lower is better.
export async function renderPhase1(el, { learners = LEARNERS, height = 240 } = {}) {
  const d = await load("0.7-phase1.json");
  const xs = d.steps.slice(1); // at 0 steps every scientist knows nothing: 1.61, far above the chart
  const wrap = panelsBox(el, CURIOSITIES, learners.length);
  const holders = learners.map(([key, title]) => ({ key, title, box: addPanel(wrap, title, tr("median of 60 runs", "mediana di 60 corse")) }));
  responsive(wrap, () => {
    for (const { key, title, box } of holders) {
      const lines = CURIOSITIES.map(s => ({ s, v: d.learners[key][s.key].loss.slice(1) }));
      lineChart(box, {
        title, xs, lines, yMin: 0.12, yMax: 0.24, yTicks: [0.12, 0.15, 0.18, 0.21, 0.24],
        xTicks: [250, 1000, 2000, 3000], xLabel: tr("steps of exploring, with no task", "passi di esplorazione, senza compito"),
        yFmt: (v, tip) => fx(v, tip ? 3 : 2), height,
        tipHead: t => tr(`after ${num(t)} steps`, `dopo ${num(t)} passi`),
        tipFoot: tr("error of the rules on maps never seen, without the conveyors; lower is better", "errore delle regole su mappe mai viste, senza i nastri; più basso è meglio"),
        aria: `${title}: ${tr("error of the rules after 3,000 steps", "errore delle regole dopo 3.000 passi")}. ${lines.map(l => `${l.s.label} ${fx(l.v.at(-1), 3)}`).join("; ")}`,
      });
    }
  });
}

// Where the 3,000 steps of exploring went: steps on the noise room and cells visited, medians.
export async function renderWhere(el, { learner = "linear" } = {}) {
  const d = await load("0.7-phase1.json");
  const rows = CURIOSITIES.map(s => ({ s, ...d.learners[learner][s.key] }));
  const maxCells = Math.max(...rows.map(r => r.cells));
  const bar = (v, max, color) => `<span class="bar-track"><span class="bar-fill" style="width:${(v / max * 100).toFixed(1)}%;background:${color}"></span></span>`;
  el.insertAdjacentHTML("beforeend", `<div class="bars-07" role="table" aria-label="${tr("Where the 3,000 steps of exploring went, agent that sees, medians of 60 runs", "Dove sono andati i 3.000 passi di esplorazione, agente che vede, mediane di 60 corse")}">
    <div class="b-row b-head" role="row"><span role="columnheader">${tr("Curiosity", "Curiosità")}</span><span role="columnheader">${tr("Steps in the noise room, of 3,000", "Passi nella stanza del rumore, su 3.000")}</span><span role="columnheader">${tr("Cells visited", "Celle visitate")}</span></div>
    ${rows.map(r => `<div class="b-row" role="row"><span role="cell">${sw(r.s.color)}${r.s.label}</span>
      <span role="cell" class="b-cell">${bar(r.on_T, 3000, r.s.color)}<b>${num(Math.round(r.on_T))}</b></span>
      <span role="cell" class="b-cell">${bar(r.cells, maxCells, r.s.color)}<b>${num(Math.round(r.cells))}</b></span></div>`).join("")}
  </div>`);
}

// ---------------------------------------------------------------- Phase 2: the task on a new map

const TASK = [
  { key: "table-progress-nothing", label: tr("brings nothing", "non porta niente"), color: "var(--c-newborn)", dash: true },
  { key: "table-surprise-scientist-rules", label: tr("brings the rules of surprise", "porta le regole della sorpresa"), color: "var(--c-tabular)" },
  { key: "table-progress-rules", label: tr("brings the rules of progress", "porta le regole del progresso"), color: "var(--c-trained)" },
  { key: "table-none-true-rules", label: tr("is given the true rules", "riceve le regole vere"), color: "var(--c-bias)", dash: true },
];

// Mean greedy score of the checks, every 100 real steps of the task; the table. Higher is better.
export async function renderPhase2(el, { height = 250 } = {}) {
  const d = await load("0.7-phase2.json");
  const wrap = panelsBox(el, TASK, 1);
  const title = tr("The table, task on a new maze", "La tabella, compito in un labirinto nuovo");
  const box = addPanel(wrap, title, tr("mean of 60 runs", "media di 60 corse"));
  responsive(wrap, () => {
    const lines = TASK.map(s => ({ s, v: d.curves[s.key] }));
    lineChart(box, {
      title, xs: d.steps, lines, yMin: -600, yMax: 0, yTicks: [-600, -500, -400, -300, -200, -100, 0],
      xTicks: [100, 2000, 4000, 6000], xLabel: tr("real steps of the task", "passi reali del compito"),
      yFmt: (v, tip) => (v < 0 ? "−" : "") + num(Math.abs(Math.round(v))), height,
      tipHead: t => tr(`check after ${num(t)} steps`, `prova dopo ${num(t)} passi`),
      tipFoot: tr("score of a check without random moves; higher is better", "punteggio di una prova senza mosse a caso; più alto è meglio"),
      aria: `${title}: ${tr("area, the mean of all the checks", "area, la media di tutte le prove")}. ${TASK.map(s => `${s.label} ${fx(d.area[s.key], 1)}`).join("; ")}`,
    });
  });
}

// Home page: phase 1 for the agent that sees.
export function renderHome07(el) {
  return renderPhase1(el, { learners: [LEARNERS[0]], height: 220 });
}
