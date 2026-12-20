// Charts for experiment 0.6 (discovering rules). Plain JavaScript, no dependencies.
// Data comes from data/0.6-prediction.json and data/0.6-survival.json, derived from the experiment's own files.
import { showTip, hideTip, sw } from "./charts.js";
import { tr, fx, num, dataUrl } from "./i18n.js";

const cache = {};
const load = file => (cache[file] ??= fetch(dataUrl(file)).then(r => r.json()));

const legend = series => `<div class="legend" aria-hidden="true">${series.map(s =>
  `<span><i class="line${s.dash ? " dash" : ""}" style="${s.dash ? `border-top-color:${s.color}` : `background:${s.color}`}"></i>${s.label}</span>`).join("")}</div>`;

/** Draws a set of panels again whenever their width changes. */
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

// ---------------------------------------------------------------- Part 1: do the rules hold on new maps?

const PREDICTORS = [
  { key: "uniform", label: tr("knows nothing (1/5 each)", "non sa niente (1/5 ciascuna)"), color: "var(--c-newborn)", dash: true },
  { key: "tree", label: tr("decision tree", "albero di decisione"), color: "var(--c-tabular)" },
  { key: "symbolic", label: tr("symbolic scientist", "scienziato simbolico"), color: "var(--c-trained)" },
  { key: "true-rule", label: tr("the true rule", "la regola vera"), color: "var(--c-bias)", dash: true },
];

// Log-loss on the slippery cells of 20 maps never seen, by steps of training; lower is better.
const CONFIGS = [["one map", tr("Trained on one map", "Addestrato su una mappa")], ["ten maps", tr("Trained on ten maps in a row", "Addestrato su dieci mappe di fila")]];

export async function renderPrediction(el, { configs = CONFIGS, height = 240 } = {}) {
  const d = await load("0.6-prediction.json");
  const wrap = panelsBox(el, PREDICTORS, configs.length);
  const holders = configs.map(([key, title]) => ({ key, title, c: d.configs[key], box: addPanel(wrap, title, tr("median of 10 runs", "mediana di 10 corse")) }));
  const YMAX = 2.25, steps = d.configs["one map"].steps;
  const lx = Math.log10(steps[0]), hx = Math.log10(steps.at(-1));

  responsive(wrap, () => {
    for (const { title, c, box } of holders) {
      const W = Math.max(260, box.clientWidth), H = height;
      const pad = { l: 38, r: 14, t: 10, b: 34 };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const x = v => pad.l + ((Math.log10(v) - lx) / (hx - lx)) * iw;
      const y = v => pad.t + ih - (Math.min(v, YMAX) / YMAX) * ih;
      const at = (p, i) => c[p.key]["on-T"][i];
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${title}: ${tr("log-loss on the slippery cells after 20,000 steps of training", "log-loss sulle celle scivolose dopo 20.000 passi di addestramento")}. ${PREDICTORS.map(p => `${p.label} ${fx(at(p, steps.length - 1), 2)}`).join("; ")}">`;
      for (const t of [0, 0.5, 1, 1.5, 2]) {
        s += `<line class="gridline" x1="${pad.l}" x2="${pad.l + iw}" y1="${y(t)}" y2="${y(t)}"/>` +
          `<text x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${fx(t, 1)}</text>`;
      }
      steps.forEach((t, i) => {
        s += `<text x="${x(t)}" y="${H - 16}" text-anchor="${i === 0 ? "start" : i === steps.length - 1 ? "end" : "middle"}">${t >= 1000 ? t / 1000 + "k" : t}</text>`;
      });
      s += `<text x="${pad.l + iw / 2}" y="${H - 1}" text-anchor="middle">${tr("steps of training (log scale)", "passi di addestramento (scala logaritmica)")}</text>`;
      for (const p of PREDICTORS) {
        const path = steps.map((t, i) => `${i ? "L" : "M"}${x(t).toFixed(1)},${y(at(p, i)).toFixed(1)}`).join("");
        s += `<path class="series${p.dash ? " dash" : ""}" d="${path}" style="stroke:${p.color}"/>`;
      }
      s += `<g class="hover" style="display:none"><line class="cross" y1="${pad.t}" y2="${pad.t + ih}"/>` +
        PREDICTORS.map(p => `<circle class="dot" r="4" style="fill:${p.color}"/>`).join("") + `</g>`;
      s += `<rect class="hit" x="${pad.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
      box.innerHTML = s;
      hover(box, W, (px, g, e) => {
        let i = 0;
        steps.forEach((t, k) => { if (Math.abs(x(t) - px) < Math.abs(x(steps[i]) - px)) i = k; });
        const cross = g.querySelector("line"), dots = g.querySelectorAll("circle");
        cross.setAttribute("x1", x(steps[i])); cross.setAttribute("x2", x(steps[i]));
        PREDICTORS.forEach((p, k) => { dots[k].setAttribute("cx", x(steps[i])); dots[k].setAttribute("cy", y(at(p, i))); });
        showTip(`<b>${title}</b> · ${tr(`after ${num(steps[i])} steps`, `dopo ${num(steps[i])} passi`)}<br>` +
          PREDICTORS.slice().reverse().map(p => `${sw(p.color)}${p.label}: <b>${fx(at(p, i), 2)}</b>`).join("<br>") +
          `<br><span class="muted">${tr("log-loss on T, lower is better", "log-loss su T, più basso è meglio")}</span>`, e.clientX, e.clientY);
      });
    }
  });
}

// ---------------------------------------------------------------- Part 2: dreaming with the rules

const LIMIT = 20000;
const SURVIVAL = {
  main: [
    { key: "none", label: tr("no dreams", "senza sogni"), color: "var(--c-newborn)", dash: true },
    { key: "counts", label: tr("dreams with the counts", "sogni con i conteggi"), color: "var(--c-tabular)" },
    { key: "rules-cross", label: tr("rules found on the map", "regole trovate sulla mappa"), color: "var(--c-trained)" },
    { key: "carried-cross", label: tr("rules carried from other maps", "regole portate da altre mappe"), color: "var(--c-bias)" },
  ],
  exploration: [
    { key: "counts", label: tr("counts", "conteggi"), color: "var(--c-tabular)", dash: true },
    { key: "rules-cross", label: tr("rules", "regole"), color: "var(--c-trained)", dash: true },
    { key: "x5-counts-imaginable-cross", label: tr("counts, larger budget", "conteggi, budget più grande"), color: "var(--c-tabular)" },
    { key: "x1-rules-cross", label: tr("rules, larger budget", "regole, budget più grande"), color: "var(--c-trained)" },
  ],
};
const PANELS = [
  { group: "all", title: tr("All maps", "Tutte le mappe") },
  { group: "size 10", title: "10 × 10" },
  { group: "size 15", title: "15 × 15" },
  { group: "size 20", title: "20 × 20" },
];

function half(share, every) {
  const i = share.findIndex(v => v >= 50);
  return i < 0 ? null : i * every;
}

// Small multiples: share of the runs that reached the target within x real steps.
export async function renderDreamSurvival(el, { part = "main", panels = PANELS, height = 230 } = {}) {
  const d = await load("0.6-survival.json");
  const every = d.every, series = SURVIVAL[part];
  const wrap = panelsBox(el, series, panels.length);
  const holders = panels.map(p => {
    const g = d[part][p.group];
    return { p, box: addPanel(wrap, p.title, tr(`${num(g[series[0].key].runs)} runs per line`, `${num(g[series[0].key].runs)} corse per linea`)), lines: series.map(s => ({ s, share: g[s.key].share })) };
  });

  responsive(wrap, () => {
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
      hover(box, W, (px, g, e) => {
        const i = Math.min(LIMIT / every, Math.max(0, Math.round(((px - pad.l) / iw) * (LIMIT / every))));
        const cross = g.querySelector("line"), dots = g.querySelectorAll("circle");
        cross.setAttribute("x1", x(i * every)); cross.setAttribute("x2", x(i * every));
        lines.forEach((l, k) => { dots[k].setAttribute("cx", x(i * every)); dots[k].setAttribute("cy", y(l.share[i])); });
        showTip(`<b>${p.title}</b> · ${tr(`within ${num(i * every)} real steps`, `entro ${num(i * every)} passi reali`)}<br>` +
          lines.slice().reverse().map(l => {
            const h = half(l.share, every);
            return `${sw(l.s.color)}${l.s.label}: <b>${fx(l.share[i], 1)}%</b> ${tr("good", "buone")}` +
              ` <span class="muted nw">(${h === null ? tr("never reaches half", "non arriva mai a metà") : tr("half at ", "metà a ") + num(h)})</span>`;
          }).join("<br>"), e.clientX, e.clientY);
      });
    }
  });
}

// Home page: the rule on new maps, the runs trained on ten maps.
export function renderHome06(el) {
  return renderPrediction(el, { configs: [CONFIGS[1]], height: 220 });
}
