// Roadmap: selecting a station on the track shows that chapter below it.
// An address can also name an experiment (#v0-6, #one-mind): its chapter opens, with that experiment marked.
// Without JavaScript every chapter stays visible and the stations are plain anchor links.
(() => {
  const track = document.querySelector(".track");
  const stops = [...document.querySelectorAll(".stops .stop")];
  if (!track || !stops.length) return;
  const links = [...track.querySelectorAll("a")];
  const panel = document.querySelector(".stops");
  document.documentElement.classList.add("js-roadmap");

  function show(id, { scroll = false } = {}) {
    const named = id ? document.getElementById(id) : null;
    const stop = stops.find((s) => named && s.contains(named)) || stops.find((s) => s.classList.contains("now")) || stops.findLast((s) => s.classList.contains("done")) || stops[0];
    stops.forEach((s) => s.classList.toggle("on", s === stop));
    panel.querySelectorAll(".from-link").forEach((li) => li.classList.remove("from-link"));
    if (named?.matches(".tries li")) named.classList.add("from-link");
    links.forEach((a) => {
      const on = a.hash === "#" + stop.id;
      a.parentElement.classList.toggle("sel", on);
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    if (scroll) {
      const r = panel.getBoundingClientRect();
      if (r.top > innerHeight - 120 || r.top < 0) panel.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    return stop;
  }

  links.forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const stop = show(a.hash.slice(1), { scroll: true });
    history.replaceState(null, "", "#" + stop.id);
  }));

  // Arrow keys move along the track.
  track.addEventListener("keydown", (e) => {
    const i = links.indexOf(document.activeElement);
    if (i < 0) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = links[Math.max(0, Math.min(links.length - 1, i + step))];
    next.focus();
    show(next.hash.slice(1), { scroll: true });
    history.replaceState(null, "", next.hash);
  });

  const initial = location.hash.slice(1);
  show(initial);
  if (initial && panel.contains(document.getElementById(initial))) requestAnimationFrame(() => {
    // On a narrow screen the track is vertical and long: go straight to the experiment asked for.
    const marked = panel.querySelector(".from-link");
    if (marked && matchMedia("(max-width: 72rem)").matches) marked.scrollIntoView({ block: "center" });
    else track.scrollIntoView({ block: "start" });
  });
  addEventListener("hashchange", () => show(location.hash.slice(1)));
})();
