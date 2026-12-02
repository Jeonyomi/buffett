"""Assemble the single-file deck.

Usage: python -I build.py <workdir> <out.html> [--stamp "YYYY-MM-DD HH:MM"] [--copy <delivery.html>]

Inlines the CSS, the scripts, the fonts (base64 woff2), the pictures in assets/
(WebP photos, SVG logos) and the chart data into one HTML file that makes no
network request. The public address and the repository address come from
<workdir>/site.json. With --stamp the build time written into the file is the
given text, so a rebuild can be compared byte for byte with an earlier build.
"""
import sys, os, base64, json, datetime, re, shutil

def read(p):
    return open(p, encoding="utf-8", newline="").read()

FACES = [
    ('"Bodoni Moda"', "normal", "400 900", "bodoni-moda-normal-400-900.woff2"),
    ('"Bodoni Moda"', "italic", "400 900", "bodoni-moda-italic-400-900.woff2"),
    ('"Newsreader"', "normal", "200 800", "newsreader-normal-200-800.woff2"),
    ('"Newsreader"', "italic", "200 800", "newsreader-italic-200-800.woff2"),
    ('"IBM Plex Mono"', "normal", "400", "plex-mono-normal-400.woff2"),
    ('"IBM Plex Mono"', "normal", "500", "plex-mono-normal-500.woff2"),
    ('"Courier Prime"', "normal", "400", "courier-prime-normal-400.woff2"),
]

def font_face(work):
    out = []
    for fam, style, wght, fn in FACES:
        b = base64.b64encode(open(os.path.join(work, "fonts", fn), "rb").read()).decode("ascii")
        out.append(f"@font-face{{font-family:{fam};font-style:{style};font-weight:{wght};"
                   f"font-display:block;src:url(data:font/woff2;base64,{b}) format('woff2')}}")
    return "\n".join(out)

MIME = {".webp": "image/webp", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg"}

def picture(work, name):
    """data: URI of assets/<name>.webp or .svg (exactly one must exist)."""
    found = [ext for ext in MIME if os.path.exists(os.path.join(work, "assets", name + ext))]
    if len(found) != 1:
        sys.exit(f"picture {name}: expected one file in assets/, found {found}")
    b = base64.b64encode(open(os.path.join(work, "assets", name + found[0]), "rb").read()).decode("ascii")
    return f"data:{MIME[found[0]]};base64,{b}"

def main():
    args = sys.argv[1:]
    stamp = copy = None
    if "--stamp" in args:
        i = args.index("--stamp"); stamp = args[i + 1]; del args[i:i + 2]
    if "--copy" in args:
        i = args.index("--copy"); copy = args[i + 1]; del args[i:i + 2]
    work, out = args[0], args[1]
    if stamp is None:
        stamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    if not re.fullmatch(r"\d{4}-\d\d-\d\d \d\d:\d\d", stamp):
        sys.exit("stamp must look like 2026-12-02 11:30")
    src = os.path.join(work, "src")
    tpl = read(os.path.join(src, "index.template.html"))
    data = json.load(open(os.path.join(work, "data", "deck_data.json"), encoding="utf-8"))
    site = json.load(open(os.path.join(work, "site.json"), encoding="utf-8"))
    for key in ("url", "repo"):
        if not re.fullmatch(r"https://[A-Za-z0-9./_-]+", site[key]) or site[key].endswith("/"):
            sys.exit(f"site.json {key} must be an https address without a trailing slash")
    parts = {
        "FONTS": font_face(work),
        "CSS": read(os.path.join(src, "styles.css")),
        "SLIDES": read(os.path.join(src, "slides.html")),
        "DATA": json.dumps(data, separators=(",", ":")),
        "ENGINE": read(os.path.join(src, "engine.js")),
        "DECK": read(os.path.join(src, "deck.js")),
        "FX": read(os.path.join(src, "fx.js")),
        "BUILD": stamp,
    }
    html = tpl
    for k, v in parts.items():
        html = html.replace("{{" + k + "}}", v)
    html = html.replace("{{SITE}}", site["url"]).replace("{{REPO}}", site["repo"])
    html, n_img = re.subn(r"\{\{IMG:([a-z0-9-]+)\}\}", lambda m: picture(work, m.group(1)), html)
    left = re.findall(r"\{\{[A-Z]+(?::[^}]*)?\}\}", html)
    if left:
        print("WARN unreplaced:", left)
    for name in ("ENGINE", "DECK", "FX"):
        if "</script" in parts[name].lower():
            print("WARN </script> inside", name)
    if "\r" in html:
        sys.exit("a source file has CR line endings; the build must be LF only")
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    open(out, "w", encoding="utf-8", newline="\n").write(html)
    n_slides = len(re.findall(r'<section class="slide', parts["SLIDES"]))
    print(f"built {out}: {len(html.encode('utf-8'))/1024:.0f} KB, {n_slides} slides, {n_img} pictures, stamp {stamp}")
    if copy:
        shutil.copyfile(out, copy)
        print("copied to", copy)

if __name__ == "__main__":
    main()
