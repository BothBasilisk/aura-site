// Draws the worlds of experiment 0.10: a map with walls, objects (colour, shape, size) and machines A to E.
// Cells: "." floor, "#" wall, "S" start, "M0".."M4" machine, and an object as colour (r g b), shape (c s t), size (1 2 3).
import { wallHatch } from "./charts.js";
import { tr } from "./i18n.js";

const COLOR = { r: ["red", "rosso"], g: ["green", "verde"], b: ["blue", "blu"] };
const SHAPE = { c: ["circle", "cerchio"], s: ["square", "quadrato"], t: ["triangle", "triangolo"] };
const SIZE = { 1: ["small", "piccolo"], 2: ["medium", "medio"], 3: ["large", "grande"] };
const HALF = { 1: .15, 2: .26, 3: .38 };

export const machineName = i => "ABCDE"[i];
const objectName = ([color, shape, size]) => tr(`${SIZE[size][0]} ${COLOR[color][0]} ${SHAPE[shape][0]}`, `${SHAPE[shape][1]} ${COLOR[color][1]} ${SIZE[size][1]}`);

function objectShape([color, shape, size], x, y) {
  const h = HALF[size], cls = `class="o-${color}"`;
  if (shape === "c") return `<circle ${cls} cx="${x}" cy="${y}" r="${h}"/>`;
  if (shape === "s") return `<rect ${cls} x="${x - h}" y="${y - h}" width="${2 * h}" height="${2 * h}"/>`;
  return `<polygon ${cls} points="${x},${y - h} ${x + h},${y + h} ${x - h},${y + h}"/>`;
}

/** Draws every figure with data-world inside el. */
export function renderWorlds(el) {
  for (const fig of el.querySelectorAll("[data-world]")) {
    const cells = fig.querySelector("script").textContent.trim().split("\n").map(l => l.trim().split(/\s+/));
    const hatch = wallHatch();
    let svg = `<svg class="map-svg world-svg" viewBox="-0.05 -0.05 ${cells[0].length + .1} ${cells.length + .1}" role="img" aria-label="${fig.dataset.world}">${hatch.defs}`;
    cells.forEach((row, r) => row.forEach((cell, c) => {
      const at = `x="${c + .03}" y="${r + .03}" width=".94" height=".94" rx=".08"`, x = c + .5, y = r + .5;
      if (cell === "#") { svg += `<rect class="w" ${at} ${hatch.fill}/>`; return; }
      svg += `<rect class="f" ${at}/>`;
      if (cell === "S") svg += `<circle class="c-S" cx="${x}" cy="${y}" r=".42"/><text class="t-S" x="${x}" y="${r + .53}">S</text>`;
      else if (cell[0] === "M") {
        const name = machineName(Number(cell[1]));
        svg += `<g><title>${tr(`machine ${name}`, `macchina ${name}`)}</title><rect class="m" ${at}/><text class="t-m" x="${x}" y="${r + .54}">${name}</text></g>`;
      } else if (cell !== ".") svg += `<g><title>${objectName(cell)}</title>${objectShape(cell, x, y)}</g>`;
    }));
    fig.insertAdjacentHTML("afterbegin", svg + "</svg>");
  }
}
