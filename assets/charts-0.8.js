// Charts for experiment 0.8 (memory of the rules). Plain JavaScript, no dependencies.
// Data comes from data/0.8-memory.json, built from the experiment's own file data/0.8-memory-runs.csv.
import { showTip, hideTip, bindTip, sw } from "./charts.js";
import { tr, fx, num, dataUrl } from "./i18n.js";

let cache;
const load = () => (cache ??= fetch(dataUrl("0.8-memory.json")).then(r => r.json()));

export const CONDITIONS = [
  { key: "nothing", label: tr("starts from nothing", "parte da zero"), short: tr("from nothing", "da zero"), color: "var(--c-newborn)" },
  { key: "loaded", label: tr("loads yesterday's memory", "carica la memoria di ieri"), short: tr("memory", "memoria"), color: "var(--c-trained)" },
  { key: "true-rules", label: tr("is given the true rules", "riceve le regole vere"), short: tr("true rules", "regole vere"), color: "var(--c-bias)" },
];

const legend = list => `<div class="legend" aria-hidden="true">${list.map(s =>
  `<span><i style="background:${s.color}"></i>${s.label}</span>`).join("")}</div>`;

/** One panel of horizontal bars, one bar per condition, scaled from 0 to max. */
function conditionPanel(d, { title, note, measure, max, ticks, digits, tip }) {
  const panel = document.createElement("div");
  panel.innerHTML = `<div class="panel-title">${title}${note ? ` <small>${note}</small>` : ""}</div>`;
  const bars = document.createElement("div");
  bars.className = "bars";
  const pct = v => Math.max(0, Math.min(100, (v / max) * 100));
  for (const c of CONDITIONS) {
    const v = d.summary[c.key][measure].mean;
    const lab = document.createElement("div");
    lab.className = "lab"; lab.textContent = c.short;
    const track = document.createElement("div");
    track.className = "track";
    track.innerHTML = ticks.map(t => `<span class="tick" style="left:${pct(t)}%"></span>`).join("") +
      `<span class="bar" style="width:${pct(v)}%;background:${c.color}"></span>`;
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", `${c.label}: ${fx(v, digits)}`);
    const val = document.createElement("div");
    val.className = "val"; val.textContent = fx(v, digits);
    bars.append(lab, track, val);
    bindTip(track, () => `${sw(c.color)}<b>${c.label}</b><br>${title}: <b>${fx(v, digits)}</b> ${tr("(mean of 200 runs)", "(media di 200 corse)")}` +
      (tip ? `<br><span class="muted">${tip}</span>` : ""));
  }
  const axis = document.createElement("div");
  axis.className = "axis";
  axis.innerHTML = ticks.map(t => `<span style="left:${pct(t)}%">${num(t)}</span>`).join("");
  bars.append(document.createElement("div"), axis, document.createElement("div"));
  panel.appendChild(bars);
  return panel;
}

const PANELS = {
  d2: {
    title: tr("Falls per arrival next to lava", "Cadute per arrivo accanto alla lava"), note: tr("the main measure, lower is better", "la misura principale, più basso è meglio"),
    measure: "d2", max: 0.07, ticks: [0, 0.03, 0.06], digits: 3,
    tip: tr("falls into lava divided by the times the agent arrived next to it", "cadute nella lava divise per le volte che l'agente ci è arrivato accanto"),
  },
  chosen: {
    title: tr("Falls it chose", "Cadute scelte"), note: tr("per run, lower is better", "per corsa, più basso è meglio"),
    measure: "chosen_falls", max: 5, ticks: [0, 2, 4], digits: 1,
    tip: tr("the step into lava was one of its best moves, not a random one", "il passo nella lava era una delle sue mosse migliori, non una a caso"),
  },
  early: {
    title: tr("Falls in the first 1,000 steps", "Cadute nei primi 1.000 passi"), note: tr("per run, lower is better", "per corsa, più basso è meglio"),
    measure: "early_falls", max: 8, ticks: [0, 4, 8], digits: 1,
    tip: tr("before the agent has learned much of the new map", "prima che l'agente abbia imparato molto della mappa nuova"),
  },
};

// The three conditions on the main measure and two diagnostics.
export async function renderConditions(el, keys = ["d2", "chosen", "early"]) {
  const d = await load();
  el.insertAdjacentHTML("beforeend", legend(CONDITIONS));
  const wrap = document.createElement("div");
  wrap.className = "cond-bars";
  for (const k of keys) wrap.appendChild(conditionPanel(d, PANELS[k]));
  el.appendChild(wrap);
}

export const renderHome08 = el => renderConditions(el, ["d2", "chosen"]);

// Where the falls come from: chosen falls and random (ε) falls, mean per run, stacked.
export async function renderFalls(el) {
  const d = await load();
  const parts = [
    { key: "chosen_falls", label: tr("chosen: one of its best moves", "scelte: una delle sue mosse migliori"), color: "var(--cell-L)" },
    { key: "random_falls", label: tr("random: the 10% of moves made at random", "a caso: il 10% di mosse fatte a caso"), color: "color-mix(in srgb, var(--c-newborn) 45%, transparent)" },
  ];
  el.insertAdjacentHTML("beforeend", legend(parts));
  const max = 40, pct = v => (v / max) * 100;
  const bars = document.createElement("div");
  bars.className = "bars";
  for (const c of CONDITIONS) {
    const s = d.summary[c.key];
    const lab = document.createElement("div");
    lab.className = "lab"; lab.textContent = c.short;
    const track = document.createElement("div");
    track.className = "track";
    let left = 0;
    track.innerHTML = [0, 10, 20, 30, 40].map(t => `<span class="tick" style="left:${pct(t)}%"></span>`).join("") +
      parts.map(p => { const w = pct(s[p.key].mean); const h = `<span class="bar" style="left:${left}%;width:${w}%;background:${p.color};border-radius:0"></span>`; left += w; return h; }).join("");
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", `${c.label}: ${parts.map(p => `${p.label} ${fx(s[p.key].mean, 1)}`).join(", ")}`);
    const val = document.createElement("div");
    val.className = "val"; val.textContent = fx(s.falls.mean, 1);
    bars.append(lab, track, val);
    bindTip(track, () => `${sw(c.color)}<b>${c.label}</b> · ${tr("falls per run, mean of 200", "cadute per corsa, media di 200")}<br>` +
      parts.map(p => `${sw(p.color)}${p.label}: <b>${fx(s[p.key].mean, 1)}</b>`).join("<br>") +
      `<br>${tr("arrivals next to lava", "arrivi accanto alla lava")}: <b>${fx(s.arrivals.mean, 0)}</b>`);
  }
  const axis = document.createElement("div");
  axis.className = "axis";
  axis.innerHTML = [0, 10, 20, 30, 40].map(t => `<span style="left:${pct(t)}%">${t}</span>`).join("");
  bars.append(document.createElement("div"), axis, document.createElement("div"));
  el.appendChild(bars);
}

// The 200 paired differences of the main measure, nothing − loaded, as a histogram, with the mean and its interval.
export async function renderPaired(el) {
  const d = await load();
  const diffs = d.paired_d2_nothing_minus_loaded;
  const lo = -0.045, hi = 0.08, w = 0.005, n = Math.round((hi - lo) / w);
  const counts = new Array(n).fill(0);
  for (const v of diffs) counts[Math.min(n - 1, Math.max(0, Math.floor((v - lo) / w + 1e-9)))]++;
  const top = Math.max(...counts);
  const box = document.createElement("div");
  box.className = "line-chart";
  el.appendChild(box);
  const draw = () => {
    const W = Math.max(280, box.clientWidth), H = 230;
    const pad = { l: 34, r: 12, t: 26, b: 36 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const x = v => pad.l + ((v - lo) / (hi - lo)) * iw;
    const yMax = Math.ceil(top / 10) * 10;
    const y = v => pad.t + ih - (v / yMax) * ih;
    const [ciLo, ciHi] = d.ci.d2;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tr(
      `Histogram of 200 paired differences; ${Math.round(d.loaded_better_share * 100)}% are above zero; mean ${fx(d.ci.d2_mean, 4)}, interval ${fx(ciLo, 4)} to ${fx(ciHi, 4)}`,
      `Istogramma di 200 differenze a coppie; il ${Math.round(d.loaded_better_share * 100)}% è sopra zero; media ${fx(d.ci.d2_mean, 4)}, intervallo da ${fx(ciLo, 4)} a ${fx(ciHi, 4)}`)}">`;
    for (let t = 0; t <= yMax; t += 10) s += `<line class="gridline" x1="${pad.l}" x2="${pad.l + iw}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`;
    counts.forEach((c, i) => {
      if (!c) return;
      const a = lo + i * w;
      s += `<rect class="bin${i < Math.round(-lo / w) ? " neg" : ""}" x="${x(a) + 1}" y="${y(c)}" width="${Math.max(1, x(a + w) - x(a) - 2)}" height="${y(0) - y(c)}" data-i="${i}"/>`;
    });
    s += `<line class="zero" x1="${x(0)}" x2="${x(0)}" y1="${pad.t - 4}" y2="${pad.t + ih}"/>`;
    s += `<line class="ci" x1="${x(ciLo)}" x2="${x(ciHi)}" y1="${pad.t - 12}" y2="${pad.t - 12}"/><circle class="mean" r="4.5" cx="${x(d.ci.d2_mean)}" cy="${pad.t - 12}"/>`;
    s += `<text x="${x(ciHi) + 8}" y="${pad.t - 8}">${tr("mean and 95% interval", "media e intervallo al 95%")}</text>`;
    for (const t of [-0.04, -0.02, 0, 0.02, 0.04, 0.06, 0.08]) s += `<text x="${x(t)}" y="${H - 18}" text-anchor="middle">${t > 0 ? "+" : ""}${fx(t, 2)}</text>`;
    s += `<text x="${pad.l}" y="${H - 2}">← ${tr("with memory it falls more", "con la memoria cade di più")}</text><text x="${pad.l + iw}" y="${H - 2}" text-anchor="end">${tr("with memory it falls less", "con la memoria cade di meno")} →</text>`;
    s += `<rect class="hit" x="${pad.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
    box.innerHTML = s;
    const svg = box.querySelector("svg"), hit = svg.querySelector(".hit");
    const move = e => {
      const r = svg.getBoundingClientRect();
      const v = lo + (((e.clientX - r.left) * (W / r.width) - pad.l) / iw) * (hi - lo);
      const i = Math.min(n - 1, Math.max(0, Math.floor((v - lo) / w)));
      const a = lo + i * w;
      showTip(`<b>${tr("Pairs with a difference", "Coppie con differenza")} ${fx(a, 3)} … ${fx(a + w, 3)}</b>: ${counts[i]}<br>` +
        `<span class="muted">${tr(`falls per arrival, from nothing − with memory; above 0 in ${Math.round(d.loaded_better_share * 100)}% of the 200 pairs`,
          `cadute per arrivo, da zero − con la memoria; sopra 0 nel ${Math.round(d.loaded_better_share * 100)}% delle 200 coppie`)}</span>`, e.clientX, e.clientY);
    };
    hit.addEventListener("pointermove", move);
    hit.addEventListener("pointerdown", move);
    hit.addEventListener("pointerleave", hideTip);
  };
  draw();
  let last = 0;
  new ResizeObserver(() => { const cw = box.clientWidth; if (cw !== last) { last = cw; draw(); } }).observe(box);
}
