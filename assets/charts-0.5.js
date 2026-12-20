// Charts for experiment 0.5 (planning with the world model). Plain JavaScript, no dependencies.
// Data comes from data/0.5-survival.json, derived from the runs of the experiment (one line per run).
import { showTip, hideTip, sw } from "./charts.js";
import { tr, fx, num, dataUrl } from "./i18n.js";

const SERIES = [
  { c: 0, label: tr("no planning", "senza pianificazione"), color: "var(--c-tabular)" },
  { c: 0.001, label: tr("c = 0.1%", "c = 0,1%"), color: "var(--c-bias)", dash: true },
  { c: 0.01, label: "c = 1%", color: "var(--c-trained)" },
];
const PANELS = [
  { group: "all", title: tr("All maps", "Tutte le mappe") },
  { group: "size 10", title: "10 × 10" },
  { group: "size 15", title: "15 × 15" },
  { group: "size 20", title: "20 × 20" },
];
const LIMIT = 20000;

let dataP;
const data = () => (dataP ??= fetch(dataUrl("0.5-survival.json")).then(r => r.json()));
const pick = (group, c) => Object.entries(group).find(([k]) => Number(k) === c)[1];

/** First step at which the share reaches 50%, or null if it never does within the limit. */
function half(share, every) {
  const i = share.findIndex(v => v >= 50);
  return i < 0 ? null : i * every;
}

const legend = () => `<div class="legend" aria-hidden="true">${SERIES.map(s =>
  `<span><i class="line${s.dash ? " dash" : ""}" style="${s.dash ? `border-top-color:${s.color}` : `background:${s.color}`}"></i>${s.label}</span>`).join("")}</div>`;

// Small multiples on the same axes: share of the runs that reached the target within x real steps.
export async function renderSurvival(el, { panels = PANELS, height = 230 } = {}) {
  const d = await data();
  const every = d.every;
  el.insertAdjacentHTML("beforeend", legend());
  const wrap = document.createElement("div");
  wrap.className = "panels" + (panels.length > 1 ? " survival" : " one");
  el.appendChild(wrap);
  const holders = panels.map(p => {
    const div = document.createElement("div");
    div.className = "line-chart";
    div.innerHTML = `<div class="panel-title">${p.title} <small>${tr(`${num(pick(d.groups[p.group], 0).runs)} runs per line`, `${num(pick(d.groups[p.group], 0).runs)} corse per linea`)}</small></div>`;
    const box = document.createElement("div");
    div.appendChild(box);
    wrap.appendChild(div);
    return { p, box, lines: SERIES.map(s => ({ s, share: pick(d.groups[p.group], s.c).share })) };
  });

  function draw() {
    for (const { p, box, lines } of holders) {
      const W = Math.max(260, box.clientWidth), H = height;
      const pad = { l: 38, r: 12, t: 10, b: 34 };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const x = v => pad.l + (v / LIMIT) * iw;
      const y = v => pad.t + ih - (v / 100) * ih;
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${p.title}: ${tr("share of runs that became good by real step", "quota di corse diventate buone per passo reale")}. ${lines.map(l => { const h = half(l.share, every); return tr(
        `${l.s.label}: half good ${h === null ? "never" : "at " + num(h) + " steps"}, ${fx(l.share.at(-1), 0)}% by 20,000`,
        `${l.s.label}: ${h === null ? "metà mai buone entro il limite" : "metà buone a " + num(h) + " passi"}, ${fx(l.share.at(-1), 0)}% entro 20.000`); }).join("; ")}">`;
      for (const t of [0, 25, 50, 75, 100]) {
        s += `<line class="${t === 50 ? "ref" : "gridline"}" x1="${pad.l}" x2="${pad.l + iw}" y1="${y(t)}" y2="${y(t)}"/>` +
          `<text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${t}%</text>`;
      }
      for (const t of [0, 5000, 10000, 15000, 20000]) {
        s += `<text x="${x(t)}" y="${H - 16}" text-anchor="${t === 0 ? "start" : t === LIMIT ? "end" : "middle"}">${t === 0 ? 0 : t / 1000 + "k"}</text>`;
      }
      s += `<text x="${pad.l + iw / 2}" y="${H - 1}" text-anchor="middle">${tr("real steps", "passi reali")}</text>`;
      for (const l of lines) {
        // a survival curve is a staircase: draw it as steps, not slopes
        let path = "";
        l.share.forEach((v, i) => {
          const px = x(i * every).toFixed(1), py = y(v).toFixed(1);
          path += i === 0 ? `M${px},${py}` : `H${px}V${py}`;
        });
        s += `<path class="series${l.s.dash ? " dash" : ""}" d="${path}" style="stroke:${l.s.color}"/>`;
      }
      s += `<g class="hover" style="display:none"><line class="cross" y1="${pad.t}" y2="${pad.t + ih}"/>` +
        lines.map(l => `<circle class="dot" r="4" style="fill:${l.s.color}"/>`).join("") + `</g>`;
      s += `<rect class="hit" x="${pad.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
      box.innerHTML = s;
      const svg = box.querySelector("svg"), g = svg.querySelector(".hover"), hit = svg.querySelector(".hit");
      const cross = g.querySelector("line"), dots = g.querySelectorAll("circle");
      const move = e => {
        const r = svg.getBoundingClientRect();
        const px = (e.clientX - r.left) * (W / r.width);
        const i = Math.min(LIMIT / every, Math.max(0, Math.round(((px - pad.l) / iw) * (LIMIT / every))));
        g.style.display = "";
        cross.setAttribute("x1", x(i * every)); cross.setAttribute("x2", x(i * every));
        lines.forEach((l, k) => { dots[k].setAttribute("cx", x(i * every)); dots[k].setAttribute("cy", y(l.share[i])); });
        showTip(`<b>${p.title}</b> · ${tr(`within ${num(i * every)} real steps`, `entro ${num(i * every)} passi reali`)}<br>` +
          lines.slice().reverse().map(l => {
            const h = half(l.share, every);
            return `${sw(l.s.color)}${l.s.label}: <b>${fx(l.share[i], 1)}%</b> ${tr("good", "buone")}` +
              ` <span class="muted nw">(${h === null ? tr("never reaches half", "non arriva mai a metà") : tr("half at ", "metà a ") + num(h)})</span>`;
          }).join("<br>"), e.clientX, e.clientY);
      };
      hit.addEventListener("pointermove", move);
      hit.addEventListener("pointerdown", move);
      hit.addEventListener("pointerleave", () => { g.style.display = "none"; hideTip(); });
    }
  }
  draw();
  let last = 0;
  new ResizeObserver(() => { const w = wrap.clientWidth; if (w !== last) { last = w; draw(); } }).observe(wrap);
}

// Home page: the main result only, all maps together.
export function renderHome05(el) {
  return renderSurvival(el, { panels: [PANELS[0]], height: 220 });
}
