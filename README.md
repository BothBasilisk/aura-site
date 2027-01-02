# Aura · research notes

Public site of **Aura**, a personal research project on curiosity-driven learning:
a small agent (not a language model) that explores its world out of curiosity.

The site is plain HTML, CSS and JavaScript with no build step, served by GitHub Pages.
It contains texts and experiment data only; the agent's code lives in a separate private repository.

- `index.html`: what Aura is and why
- `versions.html`: every experiment, in the chapters of the roadmap, with what it showed and a link to its results
- `experiment-improvement-round.html`: can two faults of Aura be corrected without spoiling the rest? (`assets/improvement-round.js`)
- `experiment-memory-and-concepts.html`: does what Aura studied help it with something new? 300 real things never seen (`assets/memory-and-concepts.js`)
- `experiment-one-mind.html`: can one small mind study any topic? 800 real topics never seen, against a good classic method (`assets/one-mind.js`)
- `experiment-real-boxes.html`: Aura 1.0, does Aura understand a real circuit it has never seen? With the twenty circuits and Aura's measurements one by one (`assets/real-boxes.js`)
- `experiment-neural-networks.html`: the neural networks, does practice on invented laws help Aura predict? With the same box seen by two minds (`assets/neural-networks.js`)
- `experiment-closed-boxes.html`: the closed boxes, can Aura find a law by choosing what to measure? With recorded games (`assets/closed-boxes.js`)
- `experiment-0.6.html`: experiment 0.6, can the agent discover a hidden rule, write it down and use it?
- `experiment-0.7.html`: experiment 0.7, is the agent a better explorer when curious about what it is learning?
- `experiment-0.8.html`: experiment 0.8, does an agent fall less when it remembers yesterday's rules?
- `experiment-0.9.html`: experiment 0.9, does what curiosity found yesterday help with today's task?
- `experiment-0.10.html`: experiment 0.10, does an experiment chosen out of curiosity teach more than trying everything in order?
- `experiment-0.11.html`: experiment 0.11, does Aura notice that it does not know?
- `experiment-0.12.html`: experiment 0.12, can Aura write a law that is not on its list?
- `experiment-0.13.html`: experiment 0.13, what if a law of yesterday is wrong today?
- `experiment-0.14.html`: experiment 0.14, can Aura remember what laws are like?
- `experiment-0.15.html`: experiment 0.15, do all of Aura's abilities work together?
- `experiment-0.5.html`: experiment 0.5, does planning with the model of the world need less experience?
- `experiment-0.4.html`: experiment 0.4, is surprise a better curiosity than counting visits, and does noise capture it?
- `experiment-0.3.html`: experiment 0.3, does the agent generalize to mazes it has never seen?
- `experiment-0.2.html`: experiment 0.2, does curiosity help find a hidden reward?
- `roadmap.html`: seven chapters on a track; selecting one shows its experiments (`assets/roadmap.js`). A new experiment goes inside a chapter, it is not a new station
- `data/`: experiment data exported by the experiment runs
- `it/`: the same pages in Italian, one file per English page, with the same name

## Languages

The site is in English, with an Italian version of every page under `it/`.
Each page links to its other-language copy in the header (EN / IT) and declares it to search engines with
`hreflang` links; English is the default (`x-default`). Nobody is redirected automatically: the reader chooses.

- Text in the pages is translated by hand. Maps, ids, charts and data are shared: the Italian pages load the
  same `assets/` and `data/` files.
- Text drawn by the charts is written in both languages next to each other with `tr(english, italian)` from
  `assets/i18n.js`, which also writes numbers the local way (1,234.5 in English, 1.234,5 in Italian).
- Share images for Italian pages are in `assets/share/it/`.
- When a page changes, change its Italian copy in the same commit, then run
  `python3 scripts/check_translations.py`: it checks that every page has its copy, the right language links,
  the same structure and exactly the same maps.

Preview locally with any static server, for example `python3 -m http.server`.
