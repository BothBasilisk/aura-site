// Language support for the charts. The page language comes from <html lang>; English is the default.
// Each text shown by a chart is written in both languages next to each other with tr(english, italian),
// so a change to one is easy to carry to the other.

export const lang = document.documentElement.lang.toLowerCase().startsWith("it") ? "it" : "en";

/** The text for the page language. */
export const tr = (en, it) => (lang === "it" ? it : en);

const SEP = lang === "it" ? { group: ".", decimal: "," } : { group: ",", decimal: "." };
/** A number with exactly `digits` decimals, written the local way (1,234.5 in English, 1.234,5 in Italian).
 *  It rounds like toFixed, so both languages always show the same digits. */
export function fx(v, digits = 0) {
  const [int, dec] = Math.abs(v).toFixed(digits).split(".");
  const sign = v < 0 && Number(Math.abs(v).toFixed(digits)) !== 0 ? "-" : "";
  return sign + int.replace(/\B(?=(\d{3})+(?!\d))/g, SEP.group) + (dec ? SEP.decimal + dec : "");
}
/** A number written the local way, with as many decimals as it has. */
export const num = v => fx(v, Math.min(3, (String(v).split(".")[1] || "").length));

/** Address of a file in /data, the same from every language folder. */
export const dataUrl = file => new URL(`../data/${file}`, import.meta.url);
