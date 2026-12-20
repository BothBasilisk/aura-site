"""Checks that the Italian pages in it/ stay in step with the English ones.

Run from the repository root:  python3 scripts/check_translations.py
For every page it checks that the Italian copy exists, declares the right language and links,
has the same structure (sections, ids, charts, links) and draws exactly the same maps.
Text is not compared: it is meant to differ. Exit status 1 if anything is off."""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

BASE = "https://bothbasilisk.github.io/aura-site/"
ROOT = Path(__file__).resolve().parent.parent


class Skeleton(HTMLParser):
    """The tags of a page with the attributes that carry structure, not words.
    Only the ../ in front of the shared assets/ and data/ folders is ignored, so a page link that
    leaves it/ by mistake is still caught."""
    KEEP = ("id", "class", "href", "src", "style")

    def __init__(self):
        super().__init__()
        self.tags = []

    def handle_starttag(self, tag, attrs):
        kept = tuple(sorted((k, re.sub(r"^\.\./(?=assets/|data/)", "", v or "")) for k, v in attrs if k in self.KEEP))
        self.tags.append(("<", tag, kept))

    def handle_endtag(self, tag):
        self.tags.append((">", tag))


def main_of(html):
    return re.search(r"<main>.*</main>", html, re.S).group(0)


def skeleton(html):
    parser = Skeleton()
    parser.feed(main_of(html))
    return parser.tags


def maps(html):
    return re.findall(r'<script type="text/plain">(.*?)</script>', html, re.S)


def check(page, problems):
    en_path, it_path = ROOT / page, ROOT / "it" / page
    if not it_path.exists():
        problems.append(f"{page}: no Italian copy in it/")
        return
    en, it = en_path.read_text(encoding="utf-8"), it_path.read_text(encoding="utf-8")
    url = "" if page == "index.html" else page
    want = {
        "en": [f'<html lang="en">', f'<link rel="canonical" href="{BASE}{url}">', f'href="it/{url}" lang="it" hreflang="it"'],
        "it": [f'<html lang="it">', f'<link rel="canonical" href="{BASE}it/{url}">', f'href="../{url}" lang="en" hreflang="en"'],
    }
    alternates = [f'<link rel="alternate" hreflang="en" href="{BASE}{url}">',
                  f'<link rel="alternate" hreflang="it" href="{BASE}it/{url}">',
                  f'<link rel="alternate" hreflang="x-default" href="{BASE}{url}">']
    for lang, html in (("en", en), ("it", it)):
        for snippet in want[lang] + alternates:
            if snippet not in html:
                problems.append(f"{lang}/{page}: missing {snippet}")
    if maps(en) != maps(it):
        problems.append(f"{page}: the maps differ between the English and the Italian page")
    a, b = skeleton(en), skeleton(it)
    if a != b:
        at = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
        problems.append(f"{page}: structure differs at tag {at}: {a[at] if at < len(a) else None} vs {b[at] if at < len(b) else None}")


def run():
    problems = []
    pages = sorted(p.name for p in ROOT.glob("*.html"))
    for page in pages:
        check(page, problems)
    for extra in sorted(p.name for p in (ROOT / "it").glob("*.html")):
        if extra not in pages:
            problems.append(f"it/{extra}: no English page with this name")
    for p in problems:
        print(p)
    print(f"{len(pages)} pages checked, {len(problems)} problems")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(run())
