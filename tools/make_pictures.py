"""Make the deck's pictures from the Wikimedia Commons downloads.

Usage: python -I make_pictures.py <workdir>
Reads   <workdir>/assets-raw/ (files fetched by tools/fetch_pictures.py)
Writes  <workdir>/assets/  photos as WebP (cropped, resized, printed in one ink colour)
                           logos and the signature as cleaned SVG (shapes unchanged)

Every photo is cropped around the face that OpenCV found in the source (boxes below), so the
crops can be rebuilt without OpenCV. The licence and author of each file are in CREDITS.md.
"""
import re, sys
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps

INK = {   # (dark, light) in sRGB: the photo's black prints as `dark`, its white as `light`
    "paper": ((24, 35, 30), (241, 234, 219)),
    "green": ((16, 58, 43), (241, 234, 219)),
    "red": ((104, 34, 26), (241, 234, 219)),
    "night": ((11, 20, 17), (239, 230, 207)),
}

# name: source file, face box (x, y, w, h) in the source, output size, crop width / face width,
# face centre as a fraction of the crop height, ink
PHOTOS = {
    "pt-buffett-2015": ("p-buffett-2015.jpg", (219, 169, 483, 483), (600, 760), 2.3, 0.40, "paper"),
    "pt-yearbook-1947": ("p-yearbook-1947.jpg", (44, 140, 229, 229), (360, 450), 1.65, 0.47, "paper"),
    "pt-graham-1950": ("p-graham-1950.jpg", (157, 45, 160, 160), (380, 480), 2.4, 0.36, "paper"),
    "pt-stanton-1957": ("p-stanton-1957.jpg", (91, 71, 214, 214), (300, 380), 1.5, 0.44, "paper"),
    "pt-buffett-2005": ("p-buffett-2005.jpg", None, (472, 472), 2.0, 0.46, "green"),
    "pt-munger-2010": ("p-munger-2010.jpg", (126, 69, 280, 280), (472, 472), 1.9, 0.46, "red"),
    "pt-gates-2014": ("p-gates-2014.jpg", (138, 197, 607, 328), (480, 320), 1.35, 0.42, "paper"),
    "pt-abel": ("p-abel.jpg", (54, 96, 398, 398), (300, 380), 1.4, 0.42, "night"),
    "pt-howardg-2011": ("p-howardg-2011.jpg", (154, 127, 173, 173), (300, 380), 2.3, 0.40, "night"),
    "pt-howardh": ("p-howardh.jpg", (7, 71, 141, 141), (300, 380), 1.25, 0.42, "paper"),
    "pt-students-2010": ("p-students-a.jpg", (149, 176, 370, 370), (400, 500), 1.9, 0.42, "paper"),
}
# a face box of None means: use the box given here (set after looking at the detection overlay)
FACE_OVERRIDE = {"pt-buffett-2005": (400, 250, 450, 470)}

LOGOS = {  # output name: source file
    "lg-berkshire": "l-berkshire.svg", "lg-geico": "l-geico.svg", "lg-sees": "l-sees.svg",
    "lg-amex": "l-amex-2018.svg", "lg-apple": "l-apple.svg", "lg-coke": "l-coke.svg", "lg-moodys": "l-moodys.svg",
    "lg-goldman": "l-goldman.svg", "lg-ge": "l-ge.svg", "lg-wrigley": "l-wrigley.svg", "lg-bnsf": "l-bnsf.svg",
    "lg-gates-fdn": "l-gates-fdn.svg", "lg-giving-pledge": "l-giving-pledge.svg", "sg-buffett": "l-signature.svg",
}


def crop_box(size, face, out, k, fy):
    W, H = size
    x, y, w, h = face
    cx, cy = x + w / 2, y + h / 2
    aspect = out[0] / out[1]
    cw = w * k
    ch = cw / aspect
    if ch > H:                      # limited by the image height
        ch = H; cw = ch * aspect
    if cw > W:                      # limited by the image width
        cw = W; ch = cw / aspect
    left = min(max(0, cx - cw / 2), W - cw)
    top = min(max(0, cy - ch * fy), H - ch)
    return tuple(int(round(v)) for v in (left, top, left + cw, top + ch))


def ink(img, dark, light):
    g = ImageOps.grayscale(img)
    g = ImageOps.autocontrast(g, cutoff=(0.6, 0.4))
    g = g.filter(ImageFilter.UnsharpMask(radius=1.4, percent=55, threshold=2))
    chans = [g.point(lambda v, d=d, l=l: round(d + (l - d) * v / 255)) for d, l in zip(dark, light)]
    return Image.merge("RGB", chans)


def clean_svg(s):
    s = re.sub(r"<\?xml[^>]*\?>", "", s)
    s = re.sub(r"<!DOCTYPE[^>]*>", "", s, flags=re.S)
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    s = re.sub(r"<metadata\b.*?</metadata>", "", s, flags=re.S)
    s = re.sub(r"<sodipodi:namedview\b[^>]*?/>", "", s, flags=re.S)
    s = re.sub(r"<sodipodi:namedview\b[^>]*>.*?</sodipodi:namedview>", "", s, flags=re.S)
    s = re.sub(r"<title\b.*?</title>", "", s, flags=re.S)
    if re.search(r"(?i)<script|foreignObject|\son\w+\s*=|<image\b|(?:href|src)\s*=\s*[\"']https?:", s):
        raise SystemExit("svg contains active or external content")
    m = re.search(r"<svg\b[^>]*>", s)
    tag = m.group(0)
    if "viewBox" not in tag:
        w = re.search(r'\swidth="([\d.]+)', tag); h = re.search(r'\sheight="([\d.]+)', tag)
        tag2 = tag[:-1] + f' viewBox="0 0 {w.group(1)} {h.group(1)}">'
        s = s.replace(tag, tag2, 1)
    s = re.sub(r"\n\s*\n+", "\n", s).strip() + "\n"
    ET.fromstring(s)               # must still be well-formed XML
    return s


def main():
    work = Path(sys.argv[1])
    raw, out = work / "assets-raw", work / "assets"
    out.mkdir(exist_ok=True)
    for name, (src, face, size, k, fy, tone) in PHOTOS.items():
        face = face or FACE_OVERRIDE[name]
        im = Image.open(raw / src).convert("RGB")
        box = crop_box(im.size, face, size, k, fy)
        pic = ink(im.crop(box).resize(size, Image.LANCZOS), *INK[tone])
        dst = out / (name + ".webp")
        pic.save(dst, "WEBP", quality=80, method=6)
        print(f"{name:18s} {src:22s} crop {box} -> {size} {tone:6s} {dst.stat().st_size // 1024} KB")
    for name, src in LOGOS.items():
        s = clean_svg((raw / src).read_text(encoding="utf-8"))
        (out / (name + ".svg")).write_text(s, encoding="utf-8", newline="\n")
        print(f"{name:18s} {src:22s} {len(s.encode())} B")


if __name__ == "__main__":
    main()
