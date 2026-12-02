"""Download the deck's pictures from Wikimedia Commons into assets-raw/.

Usage: python -I fetch_pictures.py <workdir>
Reads assets/credits.json (Commons file name and local raw file name of every picture).
Photos are fetched as Commons' 1000px-wide thumbnails (the original when it is narrower),
SVG files as originals. tools/make_pictures.py then makes assets/ from assets-raw/.
"""
import json, sys, time, urllib.parse, urllib.request
from pathlib import Path

API = "https://commons.wikimedia.org/w/api.php"
UA = "BuffettTributeDeck/1.0 (https://github.com/Jeonyomi/buffett; tribute presentation, image credits)"


def fetch(url):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
                return r.read()
        except Exception:
            if attempt == 3:
                raise
            time.sleep(3 + 4 * attempt)


def main():
    work = Path(sys.argv[1])
    raw = work / "assets-raw"
    raw.mkdir(exist_ok=True)
    for item in json.loads((work / "assets" / "credits.json").read_text(encoding="utf-8")):
        q = {"action": "query", "titles": item["commons_file"], "prop": "imageinfo", "iiprop": "url|mime",
             "iiurlwidth": "1000", "format": "json", "formatversion": "2"}
        info = json.loads(fetch(API + "?" + urllib.parse.urlencode(q)))["query"]["pages"][0]["imageinfo"][0]
        url = info["url"] if info["mime"] == "image/svg+xml" else (info.get("thumburl") or info["url"])
        data = fetch(url)
        (raw / item["raw_file"]).write_bytes(data)
        print(f"{item['raw_file']:24s} {len(data):8d} B  {item['commons_file']}")
        time.sleep(0.5)


if __name__ == "__main__":
    main()
