// One mind for every topic: the gain at the top of the page, and the chart. Plain JavaScript, no dependencies.
// Both come from data/one-mind.json, built from the marks of the exam on the 800 real topics.
import { tr, fx, dataUrl } from "./i18n.js";

const ASKED = 5;
const SERIES = [
  { k: "chosen", label: tr("Aura, choosing where to measure", "Aura, scegliendo dove misurare"), color: "var(--c-trained)" },
  { k: "random", label: tr("Aura, measurements at random", "Aura, misure a caso"), color: "var(--c-trained)", dash: true },
  { k: "rival", label: tr("the rival, same measurements at random", "il rivale, stesse misure a caso"), color: "var(--c-tabular)" },
];
let cache;
const load = () => (cache ??= fetch(dataUrl("one-mind.json")).then(r => r.json()));

/** The picture at the top: points above the rival after 5, 10, 20 and 40 measurements. */
export async function renderGain(el) {
  const d = await load(), W = 480, H = 300, base = 246, scale = 14, x = i => 66 + i * 112;
  const gain = d.after.map((_, i) => d.random[i] - d.rival[i]);
  let s = `<rect class="panel" width="${W}" height="${H}" rx="12"/>`;
  // The second number goes inside its bar: above it there is the line of what was asked.
  gain.forEach((g, i) => {
    const h = Math.max(3, g * scale);
    s += `<rect class="lit" x="${x(i) - 30}" y="${base - h}" width="60" height="${h}" rx="3"/><text x="${x(i)}" y="${i === 1 ? base - h + 21 : base - h - 9}" text-anchor="middle" style="font-weight:600;font-size:18px${i === 1 ? ";fill:#2b323c" : ""}">+${fx(g, 1)}</text><text x="${x(i)}" y="${base + 21}" text-anchor="middle">${d.after[i]}</text>`;
  });
  s += `<path class="read" d="M${x(1) - 44} ${base - ASKED * scale}H${x(1) + 44}" stroke-dasharray="6 4"/><text x="${x(1) + 50}" y="${base - ASKED * scale + 5}">${tr("5 asked", "5 chiesti")}</text>`;
  s += `<text x="${W / 2}" y="${H - 11}" text-anchor="middle">${tr("measurements", "misure")}</text>`;
  const label = tr("Points above the rival on real topics: ", "Punti sopra il rivale con argomenti veri: ") + gain.map((g, i) => tr(`${fx(g, 1)} after ${d.after[i]} measurements`, `${fx(g, 1)} dopo ${d.after[i]} misure`)).join(", ");
  el.insertAdjacentHTML("afterbegin", `<svg class="dots-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${s}</svg>`);
}

/** Right predictions after 5, 10, 20 and 40 measurements. The four stops are at equal distances. */
export async function renderMarks(el, { height = 300 } = {}) {
  const d = await load();
  el.insertAdjacentHTML("beforeend", `<div class="legend" aria-hidden="true">${SERIES.map(s => `<span><i class="line${s.dash ? " dash" : ""}" style="${s.dash ? `border-top-color:${s.color}` : `background:${s.color}`}"></i>${s.label}</span>`).join("")}</div><div class="line-chart"></div>`);
  const box = el.lastElementChild;
  function draw() {
    const W = Math.max(260, box.clientWidth), H = height, pad = { l: 40, r: 26, t: 16, b: 36 }, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, low = 40;
    const x = i => pad.l + 14 + i * (iw - 14) / 3, y = v => pad.t + ih - (v - low) / (100 - low) * ih;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tr("Right predictions after 5, 10, 20 and 40 measurements", "Previsioni giuste dopo 5, 10, 20 e 40 misure")}. ${SERIES.map(q => `${q.label}: ${d[q.k].map(v => fx(v, 1) + "%").join(", ")}`).join("; ")}">`;
    for (const t of [40, 60, 80, 100]) s += `<line class="gridline" x1="${pad.l}" x2="${W - 4}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${t}%</text>`;
    d.after.forEach((n, i) => { s += `<text x="${x(i)}" y="${H - 18}" text-anchor="middle">${n}</text>`; });
    s += `<text x="${pad.l + iw / 2}" y="${H - 2}" text-anchor="middle">${tr("measurements", "misure")}</text>`;
    for (const q of SERIES.slice().reverse()) s += `<path class="series${q.dash ? " dash" : ""}" d="M${d[q.k].map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("L")}" style="stroke:${q.color}"/>${d[q.k].map((v, i) => `<circle class="dot" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4" style="fill:${q.color}"/>`).join("")}`;
    // Numbers where the lines are far enough apart to be read: after 5 and after 10.
    for (const i of [0, 1]) s += `<text class="end" x="${x(i)}" y="${y(d.chosen[i]) - 9}" text-anchor="middle">${fx(d.chosen[i], 1)}</text><text class="end" x="${x(i) + (i ? 9 : 0)}" y="${y(d.rival[i]) + (i ? 14 : 18)}" text-anchor="${i ? "start" : "middle"}">${fx(d.rival[i], 1)}</text>`;
    if (W > 420) s += `<text class="end" x="${x(0) + 8}" y="${y(d.random[0]) + 15}">${fx(d.random[0], 1)}</text></svg>`;
    box.innerHTML = s;
  }
  draw();
  let width = box.clientWidth;
  new ResizeObserver(() => { if (box.clientWidth !== width) { width = box.clientWidth; draw(); } }).observe(box);
}
/** Home: the same chart, lower. */
export const renderHomeMarks = el => renderMarks(el, { height: 240 });
