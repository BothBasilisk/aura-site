// Closed boxes: the drawing of a box, the recorded games and the charts. Plain JavaScript, no dependencies.
// Games come from data/closed-boxes-games.json, charts from data/closed-boxes.json, built from the runs of the experiment.
import { showTip, hideTip, sw } from "./charts.js";
import { tr, fx, num, dataUrl } from "./i18n.js";

const STEPS = 21;
const volts = i => num(i / 4);
const at = p => tr(`A at ${volts(p.a)} V and B at ${volts(p.b)} V`, `A a ${volts(p.a)} V e B a ${volts(p.b)} V`);
const other = k => (k === "A" ? "B" : "A");
const cap = s => s[0].toUpperCase() + s.slice(1);
const percent = x => (x > 0 && x < .01 ? "<1%" : x < 1 && x > .99 ? ">99%" : Math.round(x * 100) + "%");
const read1 = v => fx(Math.abs(v) < .05 ? 0 : v, 1).replace("-", "−");

/* ---- the laws in words ---- */
function describe(t) {
  const from = t.hasThreshold ? tr(` from ${fx(t.threshold, 1)} V up`, ` da ${fx(t.threshold, 1)} V in su`) : "";
  const o = other(t.driver), v = fx(t.switchAt, 1);
  if (t.switchKind === "NONE") return tr(`${t.driver} pushes the current${from}, ${o} does not count`, `${t.driver} spinge la corrente${from}, ${o} non conta`);
  const above = t.switchKind === "ON_ABOVE";
  return tr(`${t.driver} pushes the current${from}, but only if ${o} is ${above ? "above" : "below"} ${v} V`, `${t.driver} spinge la corrente${from}, ma solo se ${o} è ${above ? "sopra" : "sotto"} ${v} V`);
}
function describeBox(b) {
  if (!b.strange) return describe(b) + ".";
  const x = b.first, y = other(x), t = fx(b.threshold, 1), p = fx(b.place, 1);
  return {
    SUM: tr(`${x} pushes the current from ${t} V up, ${y} from ${p} V up, and the two effects add up.`, `${x} spinge la corrente da ${t} V in su, ${y} da ${p} V in su, e i due effetti si sommano.`),
    WINDOW: tr(`${x} pushes the current, but only when ${y} is near ${p} V.`, `${x} spinge la corrente, ma solo quando ${y} è vicino a ${p} V.`),
  }[b.kind] + tr(" It is a law Aura does not know.", " È una legge che Aura non conosce.");
}

/* ---- the drawing of a box: knobs, what is believed inside, lamp ---- */
const LIGHT = "#ffd84a", OFF = "#66707e", INK = "#2b323c", PART = "#dfe3e9", HAND = "#e0611f", FAINT = "#aeb6c2", KNOB_X = 52, LAMP = { x: 352, y: 116 }, RAIL = { A: 58, B: 160 };
const SIGN = { SUM: ["A + B", tr("they add up", "si sommano")], WINDOW: ["∩", tr("only near one point", "solo in un punto")] };
const mix = (r, x) => { const p = Math.max(0, Math.min(1, x)) * (r.length - 1), i = Math.min(r.length - 2, Math.floor(p)); return `rgb(${r[i].map((c, k) => Math.round(c + (r[i + 1][k] - c) * (p - i))).join()})`; };
const glow = x => mix([[35, 41, 50], [128, 98, 38], [255, 216, 74]], x);
const label = (x, y, text, size = 13, color = "#fff", anchor = "middle") => `<text x="${x}" y="${y}" font-size="${size}" font-weight="600" fill="${color}" text-anchor="${anchor}">${text}</text>`;
/** @param on whether current passes, or undefined if nobody knows yet: then the wire is dashed */
const wire = (d, on) => `<path d="${d}" fill="none" stroke="${on ? LIGHT : on === undefined ? FAINT : OFF}" stroke-width="4" stroke-linejoin="round"${on === undefined ? ' stroke-dasharray="6 6"' : ""}/>`;
const unknown = (x, y, w, h, sign = "?", size = 24) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#3a4350" stroke="${FAINT}" stroke-width="1.5" stroke-dasharray="5 5"/>${label(x + w / 2, y + h / 2 + size / 3, sign, size)}`;
function knob(name, v) {
  const y = RAIL[name];
  return `<circle cx="${KNOB_X}" cy="${y}" r="27" fill="${PART}"/><g transform="rotate(${-135 + 270 * v / 20} ${KNOB_X} ${y})"><rect x="${KNOB_X - 3}" y="${y - 25}" width="6" height="19" rx="3" fill="${HAND}"/></g>${label(KNOB_X, y + 45, `${name}: ${volts(v)} V`, 14)}`;
}
/** The inside of a box for a law; a part that is undefined is drawn as a question mark. */
function mechanism(m, a, b, current) {
  if (m.block) return wire("M80 58H140", a > 0) + wire("M80 160H140", b > 0) + wire(`M290 ${LAMP.y}H330`, current === null ? undefined : current >= .05) + unknown(140, 34, 150, 150, m.block[0], 40) + label(215, 168, m.block[1], 14);
  const v = { A: a / 4, B: b / 4 }, y = RAIL[m.driver], o = other(m.driver), oy = RAIL[o], down = m.driver === "A", S = 268;
  const pushed = v[m.driver] === 0 ? false : m.hasThreshold === undefined ? undefined : v[m.driver] > (m.hasThreshold ? m.threshold : 0), has = m.switchKind !== "NONE";
  const on = !has || (m.switchKind === undefined ? undefined : m.switchKind === "ON_ABOVE" ? v[o] > m.switchAt : v[o] <= m.switchAt), out = pushed === false || on === false ? false : pushed && on;
  let s = wire(`M80 ${y}H128`, v[m.driver] > 0) + wire(`M196 ${y}H${has ? S - 24 : LAMP.x}`, pushed) + wire(`M${has ? S + 24 : LAMP.x - 1} ${y}H${LAMP.x}V${LAMP.y}`, out);
  s += m.hasThreshold === undefined ? unknown(128, y - 25, 68, 50) : `<rect x="128" y="${y - 25}" width="68" height="50" rx="10" fill="${PART}"/><path d="${m.hasThreshold ? `M139 ${y + 14}H158L185 ${y - 14}` : `M139 ${y + 14}L185 ${y - 14}`}" fill="none" stroke="${HAND}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (m.hasThreshold) s += label(162, down ? y - 34 : y + 42, tr(`from ${fx(m.threshold, 1)} V up`, `da ${fx(m.threshold, 1)} V in su`), 14);
  if (!has) return s + label(100, oy + 5, tr("does not count", "non conta"), 14, FAINT, "start");
  s += `<path d="M80 ${oy}H${S}V${y + (down ? 27 : -27)}" fill="none" stroke="${FAINT}" stroke-width="2.5" stroke-dasharray="4 4"/>`;
  s += m.switchKind === undefined ? unknown(S - 24, y - 24, 48, 48) : `<circle cx="${S - 24}" cy="${y}" r="5" fill="${PART}"/><circle cx="${S + 24}" cy="${y}" r="5" fill="${PART}"/><path d="M${S - 24} ${y}L${on ? `${S + 24} ${y}` : `${S + 16} ${y - (down ? 24 : -24)}`}" stroke="${HAND}" stroke-width="5" stroke-linecap="round"/>`;
  if (m.switchKind) s += label(178, oy + (down ? 20 : -10), m.switchKind === "ON_ABOVE" ? tr(`on above ${fx(m.switchAt, 1)} V`, `acceso sopra ${fx(m.switchAt, 1)} V`) : tr(`on below ${fx(m.switchAt, 1)} V`, `acceso sotto ${fx(m.switchAt, 1)} V`), 14);
  return s;
}
/** @param current the milliamperes that come out, or null if nobody has read them yet; @param top those of the brightest lamp */
function boxInside(a, b, current, top, m) {
  const light = current === null ? 0 : Math.max(0, Math.min(1, current / top));
  return `<rect x="1" y="1" width="398" height="230" rx="14" fill="${INK}" stroke="#4a5361"/>${mechanism(m, a, b, current)}${knob("A", a)}${knob("B", b)}` +
    `<circle cx="${LAMP.x}" cy="${LAMP.y}" r="38" fill="${LIGHT}" opacity="${light * .3}"/><circle cx="${LAMP.x}" cy="${LAMP.y}" r="24" fill="${current === null ? "#3a4350" : glow(light)}" stroke="${FAINT}" stroke-width="2"/>` +
    (current === null ? label(LAMP.x, LAMP.y + 8, "?", 22) : "") + label(LAMP.x, m.driver === "B" ? LAMP.y - 42 : LAMP.y + 58, current === null ? tr("current", "corrente") : `${read1(current)} mA`, 14);
}
const boxSvg = (name, inside) => `<svg class="box-svg" viewBox="0 0 400 232" role="img" aria-label="${name}">${inside}</svg>`;

/** The picture at the top of the page: a box seen from inside. */
export function renderBox(el) {
  const law = { driver: "A", hasThreshold: true, switchKind: "ON_ABOVE", threshold: 1.5, switchAt: 2.6 };
  el.insertAdjacentHTML("afterbegin", boxSvg(tr("A box with two knobs, A and B, and a lamp. Inside, ", "Una scatola con due manopole, A e B, e una lampadina. Dentro, ") + describe(law), boxInside(16, 14, 1.5, 2.1, law)));
}

/* ---- the recorded games ---- */
const TITLES = [
  tr("1. A law Aura knows", "1. Una legge che Aura conosce"),
  tr("2. A strange law, very narrow", "2. Una legge strana, molto stretta"),
  tr("3. A strange law, two currents", "3. Una legge strana, due correnti"),
  tr("4. An instrument that is often wrong", "4. Uno strumento che sbaglia tanto"),
];
const CERTAIN = .9;
const alive = f => f.types.filter(t => t.belief >= .05).length;
/** What Aura believes is inside. A part is known only if the laws that contain it add up to more than 90%. */
function mind(f) {
  if (f.saysNone) return { block: ["?", tr("a law never seen", "legge mai vista")] };
  const sum = (types, test) => types.filter(test).reduce((all, t) => all + t.belief, 0), driver = ["A", "B"].find(k => sum(f.types, t => t.driver === k) > CERTAIN);
  if (!driver) return { block: ["?", tr(`${alive(f)} ideas in play`, `${alive(f)} idee in gara`)] };
  const its = f.types.filter(t => t.driver === driver), best = its.reduce((x, y) => (y.belief > x.belief ? y : x));
  const sure = (key, values) => values.find(v => sum(its, t => t[key] === v) > CERTAIN * sum(its, () => true));
  return { driver, hasThreshold: sure("hasThreshold", [true, false]), switchKind: sure("switchKind", ["NONE", "ON_ABOVE", "ON_BELOW"]), threshold: best.threshold, switchAt: best.switchAt };
}
/** What Aura says before a measurement: sentences chosen from its numbers. */
function plan(game, f, n) {
  const p = f.next, [one, two] = p.voices.filter(v => v.type >= 0), where = tr(`I set ${at(p)}. `, `Metto ${at(p)}. `);
  if (n === 0) return tr(`I know nothing yet. ${where}It is the point that teaches me most about all the rest.`, `Non so ancora niente. ${where}È il punto che mi insegna di più su tutto il resto.`);
  if (f.saysNone) return (game.frames[n - 1].saysNone ? "" : tr("No law I know works, so I learn the shape piece by piece. ", "Nessuna legge che conosco funziona, quindi imparo la forma pezzo per pezzo. ")) + where + tr("It is where I miss the most important piece.", "È dove mi manca il pezzo più importante.");
  if (two && f.types[two.type].belief >= .05 && Math.abs(one.current - two.current) > 2 * game.rules.noise)
    return where + tr(`Here the two laws I believe most disagree: the first expects ${read1(one.current)} mA, the second ${read1(two.current)}. Let's see who is right.`, `Qui le due leggi a cui credo di più non sono d'accordo: la prima prevede ${read1(one.current)} mA, la seconda ${read1(two.current)}. Vediamo chi ha ragione.`);
  if (f.declared >= 0) return tr(`The law seems clear to me. ${where}This makes the values more precise.`, `La legge mi sembra chiara. ${where}Così preciso meglio i valori.`);
  return where + tr("It is the point that removes most doubt.", "È il punto che mi toglie più dubbi.");
}
/** What Aura says after a measurement. */
function learned(game, f, before) {
  const m = f.measured, gap = Math.abs(m.current - m.expected), limit = 2 * Math.hypot(m.doubt, game.rules.noise);
  const read = tr(`I read ${read1(m.current)} mA. `, `Ho letto ${read1(m.current)} mA. `) + (gap > limit ? tr(`What a surprise, I expected ${read1(m.expected)}. `, `Che sorpresa, mi aspettavo ${read1(m.expected)}. `) : m.doubt > .3 ? "" : tr("More or less what I expected. ", "Più o meno quello che mi aspettavo. "));
  if (f.saysNone) return read + (before.saysNone ? tr("One more piece of the shape.", "Un pezzo in più della forma.") : tr("None of the laws I know explains it!", "Nessuna delle leggi che conosco lo spiega!"));
  if (f.declared >= 0) return read + (before.declared === f.declared ? tr("My idea holds.", "La mia idea regge.") : tr(`I think I have got it: ${describe(f.types[f.declared])}!`, `Credo di aver capito: ${describe(f.types[f.declared])}!`));
  const now = alive(f), gone = alive(before) - now;
  return read + (gone > 0 ? tr(`I drop ${gone === 1 ? "one idea" : gone + " ideas"}: ${now === 1 ? "one is left" : now + " are left"}.`, `Scarto ${gone === 1 ? "un'idea" : gone + " idee"}: ${now === 1 ? "ne resta una" : `ne restano ${now}`}.`) : tr("It is not enough to decide yet.", "Non basta ancora per decidere."));
}

/** The recorded games, one step at a time. Even steps: about to measure; odd ones: just read. */
export async function renderGames(el) {
  const games = await fetch(dataUrl("closed-boxes-games.json")).then(r => r.json());
  el.innerHTML = `<label class="game-pick">${tr("Game", "Partita")} <select data-k="pick">${TITLES.map((t, i) => `<option value="${i}">${t}</option>`).join("")}</select></label>
    <div class="game-grid"><div>
      ${boxSvg(tr("The box as Aura imagines it", "La scatola come la immagina Aura"), "").replace("<svg", '<svg data-k="box"')}
      <div class="game-turn" data-k="turn" hidden><label>${tr("Knob", "Manopola")} A <input type="range" data-k="a" min="0" max="20"></label><label>${tr("Knob", "Manopola")} B <input type="range" data-k="b" min="0" max="20"></label></div>
      <div class="game-says" aria-live="polite"><b data-k="step"></b><p data-k="says"></p></div>
      <div class="game-bar"><button data-k="back" aria-label="${tr("Back", "Indietro")}">◀</button><button class="main" data-k="next"></button></div>
    </div><div>
      <div class="game-bar"><button data-k="try">${tr("Turn the knobs yourself", "Gira tu le manopole")}</button><button data-k="open" aria-expanded="false"></button></div>
      <div data-k="real" hidden><p class="game-h">${tr("What is really inside", "Com'è fatta davvero")}</p>${boxSvg(tr("The true box", "La scatola vera"), "").replace("<svg", '<svg data-k="truth"')}<p class="small" data-k="law"></p></div>
      <p class="game-h">${tr("Its ideas", "Le sue idee")}</p><ul class="game-ideas" data-k="ideas"></ul>
    </div></div>`;
  const $ = Object.fromEntries([...el.querySelectorAll("[data-k]")].map(e => [e.dataset.k, e]));
  let game, step, question, open;
  const top = () => Math.max(1, ...game.frames.map(f => f.measured?.current ?? 0)), last = () => 2 * (game.frames.length - 1) - 1;
  const frame = () => game.frames[Math.ceil(step / 2)];
  const turned = () => ({ a: +$.a.value, b: +$.b.value });
  function draw() {
    const f = frame(), n = Math.ceil(step / 2), read = step % 2 === 1, m = f.measured, shown = question ?? (read ? m : f.next), truth = game.box.truth[shown.a * STEPS + shown.b] / 1000;
    $.turn.hidden = !question; $.try.hidden = !!question; $.real.hidden = !open; $.open.setAttribute("aria-expanded", open);
    $.open.textContent = open ? tr("Close the box again", "Richiudi la scatola") : tr("Open the box", "Apri la scatola");
    $.box.innerHTML = boxInside(shown.a, shown.b, question ? truth : read ? m.current : null, top(), mind(f));
    if (open) { $.truth.innerHTML = boxInside(shown.a, shown.b, truth, top(), game.box.strange ? { block: SIGN[game.box.kind] } : game.box); $.law.textContent = cap(describeBox(game.box)); }
    if (question) {
      const expected = f.predictions[shown.a * STEPS + shown.b] / 1000, off = Math.round(Math.abs(expected - truth) * 1000), right = off <= Math.round(game.rules.tolerance * 1000);
      // Two decimals, or three when rounding would seem to contradict the verdict.
      const digits = (Math.abs(Math.round(expected * 100) - Math.round(truth * 100)) <= game.rules.tolerance * 100 + 1e-6) === right ? 2 : 3;
      $.a.value = shown.a; $.b.value = shown.b; $.a.setAttribute("aria-valuetext", `${volts(shown.a)} V`); $.b.setAttribute("aria-valuetext", `${volts(shown.b)} V`); $.step.textContent = tr(`You set ${at(shown)}`, `Hai messo ${at(shown)}`);
      $.says.innerHTML = tr(`Aura expects ${fx(expected, digits)} mA. What really comes out is ${fx(truth, digits)}. `, `Aura si aspetta ${fx(expected, digits)} mA. In realtà esce ${fx(truth, digits)}. `) + `<strong class="${right ? "ok" : "ko"}">${right ? tr("✓ Right", "✓ Giusta") : tr("✗ Wrong", "✗ Sbagliata")}</strong>`;
    } else {
      $.step.textContent = read ? tr(`Measurement ${n} of ${game.frames.length - 1}`, `Misura ${n} di ${game.frames.length - 1}`) : tr(`Before measurement ${n + 1}`, `Prima della misura ${n + 1}`);
      $.says.textContent = read ? learned(game, f, game.frames[n - 1]) : plan(game, f, n);
    }
    $.next.textContent = question ? tr("Back to the game", "Torna alla partita") : step === last() ? tr("End of the game", "Fine della partita") : read ? tr("And now?", "E adesso?") : tr("Measure", "Misura");
    $.next.setAttribute("aria-disabled", !question && step === last()); $.back.setAttribute("aria-disabled", !question && step === 0);
    const all = f.types.map(t => ({ text: cap(describe(t)), belief: t.belief })).concat({ text: tr("No law I know", "Nessuna legge che conosco"), belief: f.none }).sort((x, y) => y.belief - x.belief);
    $.ideas.innerHTML = n === 0 ? `<li>${tr("For now it knows 12 types of law and believes them all the same.", "Per ora conosce 12 tipi di legge e ci crede allo stesso modo.")}</li>`
      : all.filter((t, i) => i === 0 || t.belief >= .05).slice(0, 4).map(t => `<li><div><span>${t.text}</span><span>${percent(t.belief)}</span></div><i style="width:${t.belief * 100}%"></i></li>`).join("");
  }
  const begin = i => { game = games[i]; step = 0; question = null; open = false; draw(); };
  $.pick.onchange = () => begin(+$.pick.value);
  $.next.onclick = () => { if (question) question = null; else step = Math.min(last(), step + 1); draw(); };
  $.back.onclick = () => { if (question) question = null; else step = Math.max(0, step - 1); draw(); };
  $.open.onclick = () => { open = !open; draw(); };
  $.try.onclick = () => { const p = step % 2 ? frame().measured : frame().next; question = { a: p.a, b: p.b }; draw(); $.a.focus({ preventScroll: true }); };
  $.a.oninput = $.b.oninput = () => { question = turned(); draw(); };
  begin(0);
}

/* ---- charts ---- */
const SERIES = [
  { k: "aura", label: "Aura", color: "var(--c-trained)" },
  { k: "list", label: tr("the best list", "la lista migliore"), color: "var(--c-tabular)" },
  { k: "regular", label: tr("spread regularly", "misure regolari"), color: "var(--c-bias)", dash: true },
  { k: "random", label: tr("at random", "a caso"), color: "var(--c-newborn)", dash: true },
];
const N = 30;
const PANELS = [
  { group: "known", title: tr("Laws Aura knows", "Leggi che Aura conosce"), low: 20 },
  { group: "strange", title: tr("Strange laws", "Leggi strane"), low: 20, mark: 15 },
];
/** Right predictions after each measurement, small multiples on the same axes. Other experiments pass their own file, series and panels. */
export async function renderCurves(el, { panels = PANELS, height = 250, series = SERIES, file = "closed-boxes.json" } = {}) {
  const d = await fetch(dataUrl(file)).then(r => r.json());
  el.insertAdjacentHTML("beforeend", `<div class="legend" aria-hidden="true">${series.map(s => `<span><i class="line${s.dash ? " dash" : ""}" style="${s.dash ? `border-top-color:${s.color}` : `background:${s.color}`}"></i>${s.label}</span>`).join("")}</div>`);
  const wrap = document.createElement("div");
  wrap.className = "panels" + (panels.length > 1 ? " survival" : " one");
  el.appendChild(wrap);
  const holders = panels.map(p => {
    const div = document.createElement("div");
    div.className = "line-chart";
    div.innerHTML = `<div class="panel-title">${p.title} <small>${tr(`${num(d[p.group][series[0].k].boxes)} boxes`, `${num(d[p.group][series[0].k].boxes)} scatole`)}</small></div><div></div>`;
    wrap.appendChild(div);
    return { p, box: div.lastChild };
  });
  function draw() {
    for (const { p, box } of holders) {
      const W = Math.max(260, box.clientWidth), H = height, pad = { l: 40, r: 12, t: 10, b: 34 }, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const x = n => pad.l + ((n - 1) / (N - 1)) * iw, y = v => pad.t + ih - ((v - p.low) / (100 - p.low)) * ih, of = s => d[p.group][s.k].right;
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${p.title}: ${tr("right predictions after 5, 15 and 30 measurements", "previsioni giuste dopo 5, 15 e 30 misure")}. ${series.map(q => `${q.label}: ${[5, 15, 30].map(n => fx(of(q)[n - 1], 1) + "%").join(", ")}`).join("; ")}">`;
      for (const t of [20, 40, 60, 80, 100]) s += `<line class="gridline" x1="${pad.l}" x2="${pad.l + iw}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${t}%</text>`;
      if (p.mark) s += `<line class="ref" x1="${x(p.mark)}" x2="${x(p.mark)}" y1="${pad.t}" y2="${pad.t + ih}"/>`;
      for (const n of [1, 5, 10, 15, 20, 25, 30]) s += `<text x="${x(n)}" y="${H - 16}" text-anchor="middle">${n}</text>`;
      s += `<text x="${pad.l + iw / 2}" y="${H - 1}" text-anchor="middle">${tr("measurements", "misure")}</text>`;
      for (const q of series.slice().reverse()) s += `<path class="series${q.dash ? " dash" : ""}" d="M${of(q).map((v, i) => `${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`).join("L")}" style="stroke:${q.color}"/>`;
      s += `<g class="hover" style="display:none"><line class="cross" y1="${pad.t}" y2="${pad.t + ih}"/>${series.map(q => `<circle class="dot" r="4" style="fill:${q.color}"/>`).join("")}</g><rect class="hit" x="${pad.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
      box.innerHTML = s;
      const svg = box.firstChild, g = svg.querySelector(".hover"), hit = svg.querySelector(".hit");
      hit.onpointermove = hit.onpointerdown = e => {
        const r = svg.getBoundingClientRect(), n = Math.min(N, Math.max(1, Math.round(((e.clientX - r.left) * W / r.width - pad.l) / iw * (N - 1)) + 1));
        g.style.display = "";
        g.querySelector("line").setAttribute("x1", x(n)); g.querySelector("line").setAttribute("x2", x(n));
        g.querySelectorAll("circle").forEach((c, k) => { c.setAttribute("cx", x(n)); c.setAttribute("cy", y(of(series[k])[n - 1])); });
        showTip(`<b>${p.title}</b> · ${tr(n === 1 ? "after 1 measurement" : `after ${n} measurements`, n === 1 ? "dopo 1 misura" : `dopo ${n} misure`)}<br>` + series.map(q => `${sw(q.color)}${q.label}: <b>${fx(of(q)[n - 1], 1)}%</b>`).join("<br>"), e.clientX, e.clientY);
      };
      hit.onpointerleave = () => { g.style.display = "none"; hideTip(); };
    }
  }
  draw();
  let width = wrap.clientWidth;
  new ResizeObserver(() => { if (wrap.clientWidth !== width) { width = wrap.clientWidth; draw(); } }).observe(wrap);
}
/** Home: the laws Aura knows only. */
export const renderHomeBoxes = el => renderCurves(el, { panels: [PANELS[0]], height: 220 });
