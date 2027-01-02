// Memories and concepts: the gain at the top of the page, and the charts. Plain JavaScript, no dependencies.
// Both come from data/memory-and-concepts.json, built from the marks of the exam on the 300 real things.
import { tr, fx, dataUrl } from "./i18n.js";

const ASKED = { 3: 5, 5: 3 };
const CHOOSING = [
  { k: "concept", label: tr("memories and concepts", "ricordi e concetti"), color: "var(--c-trained)" },
  { k: "alone", label: tr("no memories", "senza ricordi"), color: "var(--c-tabular)" },
];
const RANDOM = [
  { ...CHOOSING[0], k: "conceptRandom" },
  { ...CHOOSING[1], k: "aloneRandom" },
];
let cache;
const load = () => (cache ??= fetch(dataUrl("memory-and-concepts.json")).then(r => r.json()));

/** The picture at the top: points added by memories and concepts after 3 and 5 measurements, beside what was asked. */
export async function renderGain(el) {
  const d = await load(), W = 480, H = 300, base = 246, scale = 32, x = i => 130 + i * 205;
  const stops = [3, 5], gain = stops.map(n => d.concept[d.after.indexOf(n)] - d.alone[d.after.indexOf(n)]);
  let s = `<rect class="panel" width="${W}" height="${H}" rx="12"/>`;
  gain.forEach((g, i) => {
    const h = g * scale, a = base - ASKED[stops[i]] * scale;
    s += `<rect class="lit" x="${x(i) - 38}" y="${base - h}" width="76" height="${h}" rx="3"/><text x="${x(i)}" y="${i ? base - h - 9 : base - h + 24}" text-anchor="middle" style="font-weight:600;font-size:18px${i ? "" : ";fill:#2b323c"}">+${fx(g, 1)}</text>`;
    s += `<path class="read" d="M${x(i) - 54} ${a}H${x(i) + 54}" stroke-dasharray="6 4"/><text x="${x(i) + 60}" y="${a + 5}">${ASKED[stops[i]]} ${tr("asked", "chiesti")}</text>`;
    s += `<text x="${x(i)}" y="${base + 21}" text-anchor="middle">${tr(`after ${stops[i]}`, `dopo ${stops[i]}`)}</text>`;
  });
  s += `<text x="${W / 2}" y="${H - 11}" text-anchor="middle">${tr("measurements", "misure")}</text>`;
  const label = tr("Points added by memories and concepts: ", "Punti aggiunti da ricordi e concetti: ") + gain.map((g, i) => tr(`${fx(g, 1)} after ${stops[i]} measurements, ${ASKED[stops[i]]} asked`, `${fx(g, 1)} dopo ${stops[i]} misure, ${ASKED[stops[i]]} chiesti`)).join("; ");
  el.insertAdjacentHTML("afterbegin", `<svg class="dots-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${s}</svg>`);
}

/** Right predictions after 3, 4, 5, 7 and 10 measurements, with memories and without. */
async function renderLines(el, series, { height = 280 } = {}) {
  const d = await load();
  el.insertAdjacentHTML("beforeend", `<div class="legend" aria-hidden="true">${series.map(s => `<span><i class="line" style="background:${s.color}"></i>${s.label}</span>`).join("")}</div><div class="line-chart"></div>`);
  const box = el.lastElementChild;
  function draw() {
    const W = Math.max(240, box.clientWidth), H = height, pad = { l: 40, r: 22, t: 16, b: 36 }, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, low = 40;
    const x = n => pad.l + 16 + (n - 3) * (iw - 16) / 7, y = v => pad.t + ih - (v - low) / (100 - low) * ih;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tr("Right predictions after 3, 4, 5, 7 and 10 measurements", "Previsioni giuste dopo 3, 4, 5, 7 e 10 misure")}. ${series.map(q => `${q.label}: ${d[q.k].map(v => fx(v, 1) + "%").join(", ")}`).join("; ")}">`;
    for (const t of [40, 60, 80, 100]) s += `<line class="gridline" x1="${pad.l}" x2="${W - 4}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${t}%</text>`;
    for (const n of d.after) s += `<text x="${x(n)}" y="${H - 18}" text-anchor="middle">${n}</text>`;
    s += `<text x="${pad.l + iw / 2}" y="${H - 2}" text-anchor="middle">${tr("measurements", "misure")}</text>`;
    for (const q of series.slice().reverse()) s += `<path class="series" d="M${d[q.k].map((v, i) => `${x(d.after[i]).toFixed(1)},${y(v).toFixed(1)}`).join("L")}" style="stroke:${q.color}"/>${d[q.k].map((v, i) => `<circle class="dot" cx="${x(d.after[i]).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4" style="fill:${q.color}"/>`).join("")}`;
    // Numbers after 3 and after 5: above the upper line, below the lower one.
    for (const i of [0, 2]) s += `<text class="end" x="${x(d.after[i]) + (i ? 0 : 3)}" y="${y(d[series[0].k][i]) - (i ? 9 : 10)}" text-anchor="${i ? "middle" : "end"}">${fx(d[series[0].k][i], 1)}</text><text class="end" x="${x(d.after[i])}" y="${y(d[series[1].k][i]) + 19}" text-anchor="middle">${fx(d[series[1].k][i], 1)}</text>`;
    box.innerHTML = s + "</svg>";
  }
  draw();
  let width = box.clientWidth;
  new ResizeObserver(() => { if (box.clientWidth !== width) { width = box.clientWidth; draw(); } }).observe(box);
}
export const renderChoosing = el => renderLines(el, CHOOSING);
export const renderRandom = el => renderLines(el, RANDOM);
export const renderHome = el => renderLines(el, CHOOSING, { height: 240 });
