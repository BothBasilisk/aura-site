// Neural networks: one box seen by two minds, and the chart. Plain JavaScript, no dependencies.
// Boxes come from data/neural-networks-boxes.json, the chart from data/neural-networks.json, both built from the experiment.
import { renderCurves } from "./closed-boxes.js";
import { tr, fx, num, dataUrl } from "./i18n.js";

const STEPS = 21, LIMIT = 150, GAP = 14, LEFT = 32, TOP = 14, WIDTH = LEFT + 20 * GAP + 14, HEIGHT = TOP + 20 * GAP + 32;
const MINDS = [
  { k: "surface", name: tr("With the surface", "Con la superficie") },
  { k: "networks", name: tr("With the networks", "Con le reti") },
];
const KINDS = {
  SUM: tr("Two currents that add up", "Due correnti che si sommano"),
  PRODUCT: tr("The knobs multiplied", "Le manopole moltiplicate"),
  WINDOW: tr("Only with a knob near one value", "Solo con una manopola vicina a un valore"),
  DIFFERENCE: tr("The difference of the knobs", "La differenza fra le manopole"),
};
let cache;
const load = () => (cache ??= fetch(dataUrl("neural-networks-boxes.json")).then(r => r.json()));
const isRight = (box, k, n, i) => Math.abs(box[k].expected[n - 1][i] - box.truth[i]) <= LIMIT;
const share = (box, k, n) => box.truth.filter((_, i) => isRight(box, k, n, i)).length / box.truth.length;
const percent = x => fx(100 * x, 0) + "%";
const volts = i => num(i / 4);

/** The 441 positions of the knobs: a lit dot is a right prediction, a ring a measurement. A goes right, B goes up. */
function dots(box, mind, n, chosen) {
  const x = i => LEFT + Math.floor(i / STEPS) * GAP, y = i => TOP + (STEPS - 1 - i % STEPS) * GAP;
  let s = "";
  for (let i = 0; i < box.truth.length; i++) s += isRight(box, mind.k, n, i) ? `<circle class="lit" cx="${x(i)}" cy="${y(i)}" r="5"/>` : `<circle class="off" cx="${x(i)}" cy="${y(i)}" r="2.6"/>`;
  for (const i of new Set(box[mind.k].at.slice(0, n))) s += `<circle class="read" cx="${x(i)}" cy="${y(i)}" r="6.2"/>`;
  if (chosen !== undefined) s += `<rect class="chosen" x="${x(chosen) - 9}" y="${y(chosen) - 9}" width="18" height="18" rx="4"/>`;
  return `<svg class="dots-svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${mind.name}: ${tr(`right in ${percent(share(box, mind.k, n))} of the positions after ${n} ${n === 1 ? "measurement" : "measurements"}`, `giuste nel ${percent(share(box, mind.k, n))} delle posizioni dopo ${n} ${n === 1 ? "misura" : "misure"}`)}">
    <rect class="panel" width="${WIDTH}" height="${HEIGHT}" rx="12"/>${s}<text x="${LEFT + 10 * GAP}" y="${HEIGHT - 8}" text-anchor="middle">A →</text><text x="17" y="${TOP + 10 * GAP}" text-anchor="middle" transform="rotate(-90 17 ${TOP + 10 * GAP})">B →</text></svg>`;
}

/** The picture at the top of the page: the box of the product after 15 measurements. */
export async function renderPair(el) {
  const box = (await load()).find(b => b.kind === "PRODUCT");
  el.insertAdjacentHTML("afterbegin", `<div class="dots-pair">${MINDS.map(m => `<div><p>${m.name} <b>${percent(share(box, m.k, 15))}</b></p>${dots(box, m, 15)}</div>`).join("")}</div>`);
}

/** Four boxes, one for each kind of strange law, with a slider for the measurements. */
export async function renderMinds(el) {
  const boxes = await load();
  el.innerHTML = `<label class="game-pick">${tr("Box", "Scatola")} <select data-k="pick">${boxes.map((b, i) => `<option value="${i}">${i + 1}. ${KINDS[b.kind]}</option>`).join("")}</select></label>
    <label class="dots-slider"><span data-k="count" aria-hidden="true"></span><input type="range" data-k="n" min="1" max="${boxes[0].surface.at.length}" value="15" aria-label="${tr("Measurements made", "Misure fatte")}"></label>
    <div class="dots-pair">${MINDS.map(m => `<div><p>${m.name} <b data-k="${m.k}-share"></b></p><div data-k="${m.k}"></div></div>`).join("")}</div>
    <ul class="dots-key"><li><i class="lit"></i>${tr("right", "giusta")}</li><li><i class="off"></i>${tr("wrong", "sbagliata")}</li><li><i class="read"></i>${tr("measured", "misurata")}</li></ul>
    <div class="game-turn"><label>${tr("Knob", "Manopola")} A <input type="range" data-k="a" min="0" max="20" value="12"></label><label>${tr("Knob", "Manopola")} B <input type="range" data-k="b" min="0" max="20" value="12"></label></div>
    <div class="game-says" aria-live="polite"><b data-k="where"></b><p data-k="says"></p></div>`;
  const $ = Object.fromEntries([...el.querySelectorAll("[data-k]")].map(e => [e.dataset.k, e]));
  function draw() {
    const box = boxes[+$.pick.value], n = +$.n.value, a = +$.a.value, b = +$.b.value, chosen = a * STEPS + b, mA = v => fx(Math.abs(v) < 5 ? 0 : v / 1000, 2).replace("-", "−");
    $.count.textContent = tr(`After ${n} ${n === 1 ? "measurement" : "measurements"}`, `Dopo ${n} ${n === 1 ? "misura" : "misure"}`);
    $.a.setAttribute("aria-valuetext", `${volts(a)} V`); $.b.setAttribute("aria-valuetext", `${volts(b)} V`);
    for (const m of MINDS) { $[m.k].innerHTML = dots(box, m, n, chosen); $[m.k + "-share"].textContent = percent(share(box, m.k, n)); }
    $.where.textContent = tr(`A at ${volts(a)} V, B at ${volts(b)} V: ${mA(box.truth[chosen])} mA really come out`, `A a ${volts(a)} V, B a ${volts(b)} V: in realtà escono ${mA(box.truth[chosen])} mA`);
    $.says.innerHTML = MINDS.map(m => { const right = isRight(box, m.k, n, chosen); return `${m.name}: ${mA(box[m.k].expected[n - 1][chosen])} mA <strong class="${right ? "ok" : "ko"}">${right ? tr("✓ right", "✓ giusta") : tr("✗ wrong", "✗ sbagliata")}</strong>`; }).join("<br>");
  }
  $.pick.onchange = $.n.oninput = $.a.oninput = $.b.oninput = draw;
  // A tap on a dot turns the knobs there.
  for (const m of MINDS) $[m.k].onclick = e => {
    const r = $[m.k].firstElementChild.getBoundingClientRect(), scale = WIDTH / r.width, clamp = v => Math.max(0, Math.min(STEPS - 1, Math.round(v)));
    $.a.value = clamp(((e.clientX - r.left) * scale - LEFT) / GAP); $.b.value = STEPS - 1 - clamp(((e.clientY - r.top) * scale - TOP) / GAP); draw();
  };
  draw();
}

const NETWORKS = { k: "networks", label: tr("Aura with the networks", "Aura con le reti"), color: "var(--c-trained)" }, SURFACE = { k: "surface", label: tr("Aura with the surface", "Aura con la superficie"), color: "var(--c-tabular)" };
const SERIES = [
  NETWORKS, SURFACE,
  { k: "list", label: tr("the list, with the same networks", "la lista, con le stesse reti"), color: "var(--c-newborn)", dash: true },
  { k: "every_way", label: tr("networks that practised on every way", "reti esercitate su tutti i modi"), color: "var(--c-bias)", dash: true },
];
const STRANGE = { file: "neural-networks.json", panels: [{ group: "strange", title: tr("Strange laws", "Leggi strane"), low: 20, mark: 15 }] };
export const renderNetworkCurves = el => renderCurves(el, { ...STRANGE, series: SERIES, height: 300 });
/** Home: only the networks and the surface. */
export const renderHomeNetworks = el => renderCurves(el, { ...STRANGE, series: [NETWORKS, SURFACE], height: 220 });
