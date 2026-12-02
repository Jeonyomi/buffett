"""Download the fonts (Google Fonts, SIL Open Font License 1.1), latin subset only.
Usage: python -I fetch_assets.py <workdir>
"""
import sys, os, re, urllib.request

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
      "Chrome/131.0.0.0 Safari/537.36")

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

FAMILIES = {
    "bodoni-moda": "https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..900;1,6..96,400..900&display=swap",
    "newsreader": "https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,200..800;1,6..72,200..800&display=swap",
    "plex-mono": "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap",
    "courier-prime": "https://fonts.googleapis.com/css2?family=Courier+Prime&display=swap",
}

def main():
    work = sys.argv[1]
    fdir = os.path.join(work, "fonts")
    cdir = os.path.join(work, "raw-fonts-css")
    os.makedirs(fdir, exist_ok=True); os.makedirs(cdir, exist_ok=True)
    for name, url in FAMILIES.items():
        css = get(url).decode("utf-8")
        open(os.path.join(cdir, name + ".css"), "w", encoding="utf-8").write(css)
        blocks = re.findall(r"/\*\s*([\w-]+)\s*\*/\s*@font-face\s*\{(.*?)\}", css, re.S)
        n = 0
        for subset, body in blocks:
            if subset != "latin":
                continue
            style = re.search(r"font-style:\s*(\w+)", body).group(1)
            wght = re.search(r"font-weight:\s*([^;]+);", body).group(1).strip()
            src = re.search(r"url\((https://[^)]+\.woff2)\)", body).group(1)
            data = get(src)
            tag = wght.replace(" ", "-")
            out = os.path.join(fdir, f"{name}-{style}-{tag}.woff2")
            open(out, "wb").write(data)
            print(f"font {name} {style} {wght}: {len(data)} bytes -> {os.path.basename(out)}")
            n += 1
        if not n:
            print("WARN no latin block for", name, "subsets:", [b[0] for b in blocks])

if __name__ == "__main__":
    main()
