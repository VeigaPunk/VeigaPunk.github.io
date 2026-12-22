#!/usr/bin/env python3
"""Static checks over every tracked page, stylesheet and the sitemap. Stdlib only."""
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://veigapunk.github.io"
IMAGE_BUDGET = 210_000
errors = []
# demos/*session*.html are generated third-party exports, published as-is.
pages = sorted(p for p in [*ROOT.glob("*.html"), *ROOT.glob("*/index.html")])


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.tags, self.ids = [], set()
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if "id" in attrs:
            if attrs["id"] in self.ids:
                errors.append(f"duplicate id {attrs['id']}")
            self.ids.add(attrs["id"])


def url_of(path):
    return "/" + path.relative_to(ROOT).as_posix().removesuffix("index.html")


def file_for(path):
    target = ROOT / unquote(path).lstrip("/")
    return target / "index.html" if path.endswith("/") else target


parsed = {url_of(p): Page(p.read_text(encoding="utf-8")) for p in pages}


def check_ref(base, ref):
    url = urlsplit(urljoin(SITE + base, ref))
    if f"{url.scheme}://{url.netloc}" != SITE:
        return
    if ref.startswith(SITE) and not file_for(url.path).parent.is_dir():
        return  # sibling project site on the same origin
    if not file_for(url.path).is_file():
        errors.append(f"{base}: broken link {ref}")
    elif url.fragment and url.path in parsed and unquote(url.fragment) not in parsed[url.path].ids:
        errors.append(f"{base}: missing anchor {ref}")


for base, page in parsed.items():
    names = {t for t, _ in page.tags}
    metas = {a.get("name") for t, a in page.tags if t == "meta"}
    if not any(t == "html" and a.get("lang") for t, a in page.tags):
        errors.append(f"{base}: no lang")
    if "title" not in names or "viewport" not in metas:
        errors.append(f"{base}: no title or viewport")
    for tag, a in page.tags:
        for ref in filter(None, (a.get("src"), a.get("href"), a.get("srcset"))):
            check_ref(base, ref)
            external = urlsplit(ref).netloc and not ref.startswith(SITE)
            loads = tag in ("script", "img", "source") or a.get("rel") in ("stylesheet", "preload", "icon")
            if external and loads:
                errors.append(f"{base}: third-party asset {ref}")
        if tag == "img" and not {"alt", "width", "height"} <= a.keys():
            errors.append(f"{base}: img without alt/width/height {a.get('src')}")
        if a.get("rel") == "canonical" and a["href"] != SITE + base and base not in ("/404.html", "/sekhmet/"):
            errors.append(f"{base}: canonical is {a['href']}")

for css in [*ROOT.glob("*.css"), *ROOT.glob("*/*.css")]:
    for ref in re.findall(r"url\([\"']?([^)\"']+)", css.read_text(encoding="utf-8")):
        if not ref.startswith(("data:", "#")):
            check_ref("/" + css.relative_to(ROOT).as_posix(), ref)

locs = re.findall(r"<loc>(.*?)</loc>", (ROOT / "sitemap.xml").read_text(encoding="utf-8"))
for loc in locs:
    check_ref("/", loc)
if len(set(locs)) != len(locs):
    errors.append("sitemap: duplicate <loc>")
for base in parsed:
    if base not in ("/404.html", "/sekhmet/", "/demos/") and SITE + base not in locs:
        errors.append(f"sitemap: {base} missing")

for image in (ROOT / "images").iterdir():
    if image.stat().st_size > IMAGE_BUDGET:
        errors.append(f"{image.name}: over the {IMAGE_BUDGET}-byte image budget")
    if image.suffix == ".jpg" and not image.with_suffix(".avif").is_file():
        errors.append(f"{image.name}: no .avif next to it")

for icon in json.loads((ROOT / "site.webmanifest").read_text(encoding="utf-8")).get("icons", []):
    check_ref("/", icon["src"])
if json.loads((ROOT / "vercel.json").read_text(encoding="utf-8")).get("trailingSlash") is not True:
    errors.append("vercel.json: trailingSlash must be true, pages use relative asset URLs")

for error in errors:
    print("MISS", error)
print(f"{'FAIL' if errors else 'OK '} {len(parsed)} pages, {len(locs)} sitemap URLs")
sys.exit(bool(errors))
