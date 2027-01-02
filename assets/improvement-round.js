// Improvement round: the differences at the top of the page, and the charts. Plain JavaScript, no dependencies.
// Everything comes from data/improvement-round.json, built from the marks of the only check.
import { tr, fx, dataUrl } from "./i18n.js";

let cache;
const load = () => (cache ??= fetch(dataUrl("improvement-round.json")).then(r => r.json()));
const signed = v => (v > 0 ? "+" : v < 0 ? "−" : "") + fx(Math.abs(v), 1);

// What was asked of each difference. For the strange boxes it is asked of the whole line, for the others of the dot.
const ROWS = [
  { asked: 5, title: tr("Vapour pressure, after 3 measurements", "Pressione di vapore, dopo 3 misure") },
  { asked: -4, title: tr("Other quantities, after 3 measurements", "Altre grandezze, dopo 3 misure") },
  { asked: -2, title: tr("Strange boxes, after 10 measurements", "Scatole strane, dopo 10 misure") },
  { asked: -2, title: tr("Strange boxes, after 15 measurements", "Scatole strane, dopo 15 misure") },
  { asked: -1, title: tr("Real topics, after 10 measurements", "Argomenti veri, dopo 10 misure") },
];

/** The picture at the top: now minus before, with its 95% interval and the least that had been asked. */
export async function renderGains(el) {
  const d = await load(), W = 480, step = 56, top = 44, H = top + ROWS.length * step + 12, x = v => 166 + v * 23;
  let s = `<rect class="panel" width="${W}" height="${H}" rx="12"/><text x="${x(0) - 10}" y="25" text-anchor="end">← ${tr("worse", "peggio")}</text><text x="${x(0) + 10}" y="25">${tr("better", "meglio")} →</text>`;
  s += `<path d="M${x(0)} 14V${H - 12}" stroke="#8a94a1" stroke-width="1.5"/>`;
  ROWS.forEach((r, i) => {
    const [mean, low, high] = d.gains[i], y = top + i * step + 34;
    s += `<text x="24" y="${y - 17}" style="paint-order:stroke;stroke:#2b323c;stroke-width:5px">${r.title}</text>`;
    s += `<path d="M${x(low)} ${y}H${x(high)}" stroke="#ffd84a" stroke-width="3" stroke-linecap="round" opacity=".6"/><circle class="lit" cx="${x(mean)}" cy="${y}" r="6.5"/><path class="read" d="M${x(r.asked)} ${y - 11}V${y + 11}"/>`;
    s += `<text x="${W - 22}" y="${y + 5}" text-anchor="end" style="font-weight:600;font-size:17px">${signed(mean)}</text>`;
  });
  const label = tr("Points of right predictions, now minus before: ", "Punti di previsioni giuste, adesso meno prima: ") + ROWS.map((r, i) => `${r.title}: ${signed(d.gains[i][0])}, ${tr("asked at least", "chiesti almeno")} ${signed(r.asked)}`).join("; ");
  el.insertAdjacentHTML("afterbegin", `<svg class="dots-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${s}</svg>`);
}

const NOW = { k: "now", label: tr("now", "adesso"), color: "var(--c-trained)" };
const BEFORE = { k: "before", label: tr("before", "prima"), color: "var(--c-newborn)", dash: true };
const ALONE = { k: "alone", label: tr("no memories", "senza ricordi"), color: "var(--c-tabular)" };
const legend = series => `<div class="legend" aria-hidden="true">${series.map(s => `<span><i class="line${s.dash ? " dash" : ""}" style="${s.dash ? "border-color" : "background"}:${s.color}"></i>${s.label}</span>`).join("")}</div>`;

/** Lines of right predictions; `at` are the measurements whose numbers are written, on the left of the first and on the right of the last. */
function lines(box, data, series, after, { ticks, low, high, at, marks = after, height = 270 }) {
  const draw = () => {
    const W = Math.max(230, box.clientWidth), H = height, pad = { l: 38, r: 38, t: 12, b: 36 }, inner = at.length > 1 ? 40 : 8;
    const first = after[0], last = after.at(-1), x = n => pad.l + inner + (n - first) * (W - pad.l - pad.r - inner) / (last - first), y = v => pad.t + (high - v) / (high - low) * (H - pad.t - pad.b);
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tr("Right predictions", "Previsioni giuste")}. ${series.map(q => `${q.label}: ${marks.map(n => tr(`${fx(data[q.k][after.indexOf(n)], 1)}% after ${n}`, `${fx(data[q.k][after.indexOf(n)], 1)}% dopo ${n}`)).join(", ")}`).join("; ")}">`;
    for (const t of ticks) s += `<line class="gridline" x1="${pad.l}" x2="${W - 2}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${t}%</text>`;
    for (const n of marks) s += `<text x="${x(n)}" y="${H - 18}" text-anchor="middle">${n}</text>`;
    s += `<text x="${(pad.l + W - pad.r) / 2}" y="${H - 2}" text-anchor="middle">${tr("measurements", "misure")}</text>`;
    for (const q of series.slice().reverse()) s += `<path class="series${q.dash ? " dash" : ""}" d="M${data[q.k].map((v, i) => `${x(after[i]).toFixed(1)},${y(v).toFixed(1)}`).join("L")}" style="stroke:${q.color}"/>${data[q.k].map((v, i) => `<circle class="dot" cx="${x(after[i]).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${after.length > 5 ? 3 : 4}" style="fill:${q.color}"/>`).join("")}`;
    for (const n of at) {
      const i = after.indexOf(n), left = n === first, put = series.map(q => ({ v: data[q.k][i], y: y(data[q.k][i]) })).sort((a, b) => a.y - b.y);
      // Numbers too close to each other are pushed apart, keeping the middle one in its place.
      const mid = Math.floor(put.length / 2);
      for (let j = mid - 1; j >= 0; j--) put[j].y = Math.min(put[j].y, put[j + 1].y - 13);
      for (let j = mid + 1; j < put.length; j++) put[j].y = Math.max(put[j].y, put[j - 1].y + 13);
      for (const p of put) s += `<text class="end" x="${x(n) + (left ? -8 : 8)}" y="${p.y + 4}" text-anchor="${left ? "end" : "start"}">${fx(p.v, 1)}</text>`;
    }
    box.innerHTML = s + "</svg>";
  };
  draw();
  let width = box.clientWidth;
  new ResizeObserver(() => { if (box.clientWidth !== width) { width = box.clientWidth; draw(); } }).observe(box);
}

/** Vapour pressure and the other quantities, side by side: no memories, before, now. */
export async function renderThings(el, { only } = {}) {
  const d = await load(), groups = [["vapour", tr("Vapour pressure", "Pressione di vapore")], ["other", tr("Other quantities", "Altre grandezze")]].filter(g => !only || g[0] === only);
  el.insertAdjacentHTML("beforeend", legend([NOW, BEFORE, ALONE]) + `<div class="panels${only ? " one" : ""}">${groups.map(([k, name]) => `<div><div class="panel-title">${name} <small>${d[k].things} ${tr("things", "cose")}</small></div><div class="line-chart"></div></div>`).join("")}</div>`);
  groups.forEach(([k], i) => lines(el.querySelectorAll(".line-chart")[i], d[k], [NOW, BEFORE, ALONE], d.after, { ticks: [50, 60, 70, 80], low: 46, high: 86, at: [3, 5] }));
}

/** The strange boxes, measurement by measurement: the single mind against the networks made for boxes. */
export async function renderBoxes(el) {
  const d = await load(), series = [{ ...NOW, label: tr("now, the single mind", "adesso, la mente unica") }, { ...BEFORE, label: tr("before, the networks made for boxes", "prima, le reti fatte per le scatole") }];
  el.insertAdjacentHTML("beforeend", legend(series) + `<div class="line-chart"></div>`);
  lines(el.querySelector(".line-chart"), d.boxes, series, d.boxes.now.map((_, i) => i + 1), { ticks: [40, 60, 80, 100], low: 32, high: 100, at: [15], marks: [1, 5, 10, 15] });
}
