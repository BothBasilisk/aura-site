// Real boxes: the twenty circuits of the exam as they were measured, and the chart. Plain JavaScript, no dependencies.
// Boxes come from data/real-boxes-measured.json, the chart from data/real-boxes.json, both built from the readings of the exam.
import { renderCurves } from "./closed-boxes.js";
import { tr, fx, num, dataUrl } from "./i18n.js";

const STEPS = 21, LIMIT = 0.15, GAP = 14, LEFT = 32, TOP = 14, WIDTH = LEFT + 20 * GAP + 14, HEIGHT = TOP + 20 * GAP + 32;
const KINDS = {
  "plain": (p, o) => tr(`${p} pushes, ${o} does nothing`, `${p} spinge, ${o} non fa niente`),
  "on-above-gradual": (p, o) => tr(`${p} pushes, ${o} turns it on little by little`, `${p} spinge, ${o} accende poco a poco`),
  "on-above-sharp": (p, o) => tr(`${p} pushes, ${o} turns it on sharply`, `${p} spinge, ${o} accende di colpo`),
  "on-below": (p, o) => tr(`${p} pushes, ${o} turns it off`, `${p} spinge, ${o} spegne`),
  "two-pushes": () => tr("A and B push together", "A e B spingono insieme"),
  "lower-decides": () => tr("the lower knob decides", "decide la manopola più bassa"),
  "half-switched": (p, o) => tr(`${p} pushes through two branches, ${o} opens one`, `${p} spinge in due rami, ${o} ne apre uno`),
};
const kind = box => KINDS[box.kind](box.pushes, box.pushes === "A" ? "B" : "A");
const root = document.documentElement.lang === "it" ? "../" : "";
let cache;
const load = () => (cache ??= fetch(dataUrl("real-boxes-measured.json")).then(r => r.json()));
const isRight = (box, i) => Math.abs(box.expected[i] - box.truth[i]) <= LIMIT;
const percent = box => box.right === box.truth.length ? "100%" : fx(100 * box.right / box.truth.length, 1) + "%";
const volts = i => num(i / 5);
const mA = v => fx(Math.abs(v) < 0.005 ? 0 : v, 2).replace("-", "−");

/** What Aura said, in the words of the page. The recorded words are in English. */
function thought(text) {
  if (text === "not sure yet") return tr("“I am not sure yet”", "“Non sono ancora sicura”");
  if (text === "none of the laws I know") return tr("“None of the laws I know”", "“Nessuna delle leggi che conosco”");
  const m = text.match(/^knob ([AB]) pushes(?: above ([\d.]+) V)?, (?:the other does nothing|knob ([AB]) turns it (on|off) above ([\d.]+) V)$/), v = x => num(+x);
  const push = tr(`Knob ${m[1]} pushes`, `La manopola ${m[1]} spinge`) + (m[2] ? tr(` above ${v(m[2])} V`, ` sopra ${v(m[2])} V`) : "");
  const other = m[3] ? tr(`knob ${m[3]} turns it ${m[4]} above ${v(m[5])} V`, `la ${m[3]} ${m[4] === "on" ? "accende" : "spegne"} sopra ${v(m[5])} V`) : tr("the other does nothing", "l'altra non fa niente");
  return tr(`“${push}, ${other}”`, `“${push}, ${other}”`);
}

/** The 441 positions of the knobs. A goes right, B goes up. */
function panel(label, circles, rings, chosen) {
  const x = i => LEFT + Math.floor(i / STEPS) * GAP, y = i => TOP + (STEPS - 1 - i % STEPS) * GAP;
  let s = "";
  for (let i = 0; i < STEPS * STEPS; i++) { const [name, r] = circles(i); s += `<circle class="${name}" cx="${x(i)}" cy="${y(i)}" r="${r}"/>`; }
  for (const i of rings) s += `<circle class="read" cx="${x(i)}" cy="${y(i)}" r="6.2"/>`;
  if (chosen !== undefined) s += `<rect class="chosen" x="${x(chosen) - 9}" y="${y(chosen) - 9}" width="18" height="18" rx="4"/>`;
  return `<svg class="dots-svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${label}">
    <rect class="panel" width="${WIDTH}" height="${HEIGHT}" rx="12"/>${s}<text x="${LEFT + 10 * GAP}" y="${HEIGHT - 8}" text-anchor="middle">A →</text><text x="17" y="${TOP + 10 * GAP}" text-anchor="middle" transform="rotate(-90 17 ${TOP + 10 * GAP})">B →</text></svg>`;
}
/** The current that really comes out: the larger the dot, the more current. */
function currents(box, n, chosen) {
  const most = Math.max(...box.truth);
  return panel(tr(`The current that really comes out of box ${box.box}, at most ${mA(most)} mA, with the first ${n} measurements of Aura`, `La corrente che esce davvero dalla scatola ${box.box}, al massimo ${mA(most)} mA, con le prime ${n} misure di Aura`),
    i => { const v = Math.max(0, box.truth[i]) / most; return v < 0.01 ? ["off", 1.6] : ["lit", (1.6 + 4.6 * Math.sqrt(v)).toFixed(1)]; }, box.at.slice(0, n), chosen);
}
/** Where the predictions made after 15 measurements are right. */
const marks = (box, chosen) => panel(tr(`Box ${box.box}: right in ${percent(box)} of the positions after 15 measurements`, `Scatola ${box.box}: giuste nel ${percent(box)} delle posizioni dopo 15 misure`),
  i => isRight(box, i) ? ["lit", 5] : ["off", 2.6], box.at, chosen);
const REAL = tr("The current that really comes out", "La corrente che esce davvero"), PREDICTED = tr("What Aura predicts", "Cosa prevede Aura");

/** The picture at the top of the page. */
export async function renderHeroBox(el) {
  const box = (await load())[19];
  el.insertAdjacentHTML("afterbegin", `<div class="dots-pair"><div><p>${REAL}</p>${currents(box, 15)}</div><div><p>${PREDICTED} <b>${percent(box)}</b></p>${marks(box)}</div></div>`);
}

/** The twenty boxes: the circuit, the 15 measurements one by one, and the marks. */
export async function renderExam(el) {
  const boxes = await load(), group = known => boxes.filter(b => b.known === known).map(b => `<option value="${b.box - 1}">${b.box}. ${kind(b)}</option>`).join("");
  el.innerHTML = `<label class="game-pick">${tr("Box", "Scatola")} <select data-k="pick"><optgroup label="${tr("Near to a law Aura knows", "Vicine a una legge che Aura conosce")}">${group(true)}</optgroup><optgroup label="${tr("Strange laws", "Leggi strane")}">${group(false)}</optgroup></select></label>
    <div class="circuit-scroll"><img class="circuit" data-k="circuit" width="918" height="448" alt=""></div>
    <label class="dots-slider"><span data-k="count" aria-hidden="true"></span><input type="range" data-k="n" min="1" max="15" value="15" aria-label="${tr("Measurements made", "Misure fatte")}"></label>
    <div class="game-says exam-says" aria-live="polite"><b data-k="read"></b><p data-k="thought"></p></div>
    <div class="dots-pair"><div><p>${REAL}</p><div data-k="real"></div></div><div><p>${PREDICTED} <b data-k="share"></b></p><div data-k="marks"></div></div></div>
    <ul class="dots-key"><li><i class="read"></i>${tr("measured by Aura", "misurata da Aura")}</li><li><i class="lit"></i>${tr("on the left, current: the larger, the more. On the right, a right prediction", "a sinistra, corrente: più è grande, più ne esce. A destra, una previsione giusta")}</li><li><i class="off"></i>${tr("almost no current, or a wrong prediction", "quasi niente corrente, o una previsione sbagliata")}</li></ul>
    <div class="game-turn"><label>${tr("Knob", "Manopola")} A <input type="range" data-k="a" min="0" max="20" value="12"></label><label>${tr("Knob", "Manopola")} B <input type="range" data-k="b" min="0" max="20" value="12"></label></div>
    <div class="game-says exam-says" aria-live="polite"><b data-k="where"></b><p data-k="says"></p></div>`;
  const $ = Object.fromEntries([...el.querySelectorAll("[data-k]")].map(e => [e.dataset.k, e]));
  function draw() {
    const box = boxes[+$.pick.value], n = +$.n.value, a = +$.a.value, b = +$.b.value, chosen = a * STEPS + b, at = box.at[n - 1], ok = isRight(box, chosen);
    const file = `${root}assets/circuits/${root ? "it" : "en"}/box-${String(box.box).padStart(2, "0")}.svg`;
    if ($.circuit.getAttribute("src") !== file) { $.circuit.src = file; $.circuit.alt = tr(`Drawing of circuit ${box.box} on the breadboard: ${kind(box)}`, `Disegno del circuito ${box.box} sulla basetta: ${kind(box)}`); }
    $.count.textContent = tr(`Measurement ${n} of 15`, `Misura ${n} di 15`);
    $.read.textContent = tr(`A at ${volts(Math.floor(at / STEPS))} V, B at ${volts(at % STEPS)} V: Aura reads ${mA(box.current[n - 1])} mA`, `A a ${volts(Math.floor(at / STEPS))} V, B a ${volts(at % STEPS)} V: Aura legge ${mA(box.current[n - 1])} mA`);
    $.thought.textContent = thought(box.thought[n - 1]);
    $.a.setAttribute("aria-valuetext", `${volts(a)} V`); $.b.setAttribute("aria-valuetext", `${volts(b)} V`);
    $.real.innerHTML = currents(box, n, chosen); $.marks.innerHTML = marks(box, chosen); $.share.textContent = percent(box);
    $.where.textContent = tr(`A at ${volts(a)} V, B at ${volts(b)} V: ${mA(box.truth[chosen])} mA really come out`, `A a ${volts(a)} V, B a ${volts(b)} V: in realtà escono ${mA(box.truth[chosen])} mA`);
    $.says.innerHTML = tr(`After 15 measurements Aura predicts ${mA(box.expected[chosen])} mA`, `Dopo 15 misure Aura prevede ${mA(box.expected[chosen])} mA`) + ` <strong class="${ok ? "ok" : "ko"}">${ok ? tr("✓ right", "✓ giusta") : tr("✗ wrong", "✗ sbagliata")}</strong>`;
  }
  $.pick.value = "5"; // the one box where Aura was wrongly sure
  $.pick.onchange = $.n.oninput = $.a.oninput = $.b.oninput = draw;
  // A tap on a dot turns the knobs there.
  for (const holder of [$.real, $.marks]) holder.onclick = e => {
    const r = holder.firstElementChild.getBoundingClientRect(), scale = WIDTH / r.width, clamp = v => Math.max(0, Math.min(STEPS - 1, Math.round(v)));
    $.a.value = clamp(((e.clientX - r.left) * scale - LEFT) / GAP); $.b.value = STEPS - 1 - clamp(((e.clientY - r.top) * scale - TOP) / GAP); draw();
  };
  draw();
}

const SERIES = [
  { k: "aura", label: "Aura", color: "var(--c-trained)" },
  { k: "list", label: tr("the prepared list", "la lista preparata"), color: "var(--c-newborn)", dash: true },
  { k: "random", label: tr("at random", "a caso"), color: "var(--c-tabular)" },
];
const KNOWN = { group: "known", title: tr("Laws Aura knows", "Leggi che Aura conosce"), low: 20, mark: 15 };
export const renderRealCurves = el => renderCurves(el, { file: "real-boxes.json", panels: [KNOWN, { group: "strange", title: tr("Strange laws", "Leggi strane"), low: 20, mark: 15 }], series: SERIES, height: 280 });
/** Home: the laws Aura knows only. */
export const renderHomeReal = el => renderCurves(el, { file: "real-boxes.json", panels: [KNOWN], series: SERIES, height: 220 });
