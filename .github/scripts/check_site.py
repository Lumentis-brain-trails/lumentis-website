"""Static checks for the site: local references resolve, no placeholders left, the form is wired.

Run from the repository root: `python3 .github/scripts/check_site.py`. Exits 1 on any problem.
"""
import html.parser
import json
import pathlib
import subprocess
import sys
from urllib.parse import urlparse

ROOT = pathlib.Path(".")
PAGES = ["index.html", "privacy.html", "download.html"]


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
# a protected download (tools/protect-download.mjs): every part the manifest names is
# there with the size it says, nothing else is, and no file is published unencrypted
for manifest in sorted(ROOT.glob("downloads/*/manifest.json")):
    found = json.loads(manifest.read_text(encoding="utf-8"))
    named = {part["file"]: part["bytes"] for part in found["parts"]}
    for name, size in named.items():
        part = manifest.parent / name
        if not part.exists() or part.stat().st_size != size:
            problems.append(f"{manifest.parent}: {name} is missing or not {size} bytes")
    for other in manifest.parent.iterdir():
        if other.name != "manifest.json" and other.name not in named:
            problems.append(f"{manifest.parent}: {other.name} is not in the manifest")
# what git tracks (and what is about to be added), not what merely sits in the folder:
# the password file lives there, ignored
tracked = subprocess.run(
    ["git", "ls-files", "--cached", "--others", "--exclude-standard"],
    capture_output=True, text=True, check=True,
).stdout.split("\n")
for name in tracked:
    if name.endswith((".apk", ".ipa", ".aab")) or pathlib.PurePath(name).name.startswith(".env"):
        problems.append(f"{name}: an app file or a password file must never be in the repository")
print("\n".join(problems) or "site checks passed")
sys.exit(1 if problems else 0)
