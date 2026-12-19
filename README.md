# Aura · research notes

Public site of **Aura**, a personal research project on curiosity-driven learning:
a small agent (not a language model) that explores its world out of curiosity.

The site is plain HTML, CSS and JavaScript with no build step, served by GitHub Pages.
It contains texts and experiment data only; the agent's code lives in a separate private repository.

- `index.html`: what Aura is and why
- `versions.html`: every released version, with what it showed and a link to its results
- `experiment-0.6.html`: experiment 0.6, can the agent discover a hidden rule, write it down and use it?
- `experiment-0.5.html`: experiment 0.5, does planning with the model of the world need less experience?
- `experiment-0.4.html`: experiment 0.4, is surprise a better curiosity than counting visits, and does noise capture it?
- `experiment-0.3.html`: experiment 0.3, does the agent generalize to mazes it has never seen?
- `experiment-0.2.html`: experiment 0.2, does curiosity help find a hidden reward?
- `roadmap.html`: milestones 0.1 to 1.0 on a track; selecting a version shows its details (`assets/roadmap.js`)
- `data/`: experiment data exported by the experiment runs

Preview locally with any static server, for example `python3 -m http.server`.
