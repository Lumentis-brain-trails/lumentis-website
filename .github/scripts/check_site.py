"""Static checks for the site: local references resolve, no placeholders left, the form is wired.

Run from the repository root: `python3 .github/scripts/check_site.py`. Exits 1 on any problem.
"""
import html.parser
import pathlib
import sys
from urllib.parse import urlparse

ROOT = pathlib.Path(".")
PAGES = ["index.html", "privacy.html"]


class Refs(html.parser.HTMLParser):
    """Collect href/src values, element ids and placeholder markers from one page."""

    def __init__(self):
        super().__init__()
        self.refs, self.ids, self.todos, self.forms = [], set(), 0, []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        for key in ("href", "src"):
            if a.get(key):
                self.refs.append(a[key])
        if a.get("id"):
            self.ids.add(a["id"])
        if "todo" in (a.get("class") or "").split() or "draft-pill" in (a.get("class") or ""):
            self.todos += 1
        if tag == "form":
            self.forms.append(a)


problems = []
parsed = {}
for page in PAGES:
    p = Refs()
    p.feed((ROOT / page).read_text(encoding="utf-8"))
    parsed[page] = p
for page, p in parsed.items():
    if p.todos:
        problems.append(f"{page}: {p.todos} placeholder(s) left (.todo / draft pill)")
    for ref in p.refs:
        u = urlparse(ref)
        if u.scheme in ("http", "https", "mailto", "tel") or ref.startswith("data:"):
            continue
        path, frag = u.path, u.fragment
        target = page if not path else path.lstrip("/")
        if path and not (ROOT / target).exists():
            problems.append(f"{page}: missing file {ref}")
        elif frag and target in parsed and frag not in parsed[target].ids:
            problems.append(f"{page}: missing anchor {ref}")
form = [f for f in parsed["index.html"].forms if f.get("id") == "contactForm"]
if not form or form[0].get("name") != "contact" or form[0].get("data-netlify") != "true":
    problems.append("index.html: contact form is not wired to Netlify Forms (name=contact, data-netlify=true)")
print("\n".join(problems) or "site checks passed")
sys.exit(1 if problems else 0)
