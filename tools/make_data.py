"""Build data/deck_data.json from the saved source texts.

Usage: python -I tools/make_data.py <workdir>

Sources (saved under research/txt):
  letters_2025ltr.txt  Berkshire 2025 annual letter (Feb 28, 2026), table
                       "Berkshire's Performance vs. the S&P 500", 1965-2025
  bpl_complete.txt     Buffett Partnership letters; Jan 22, 1969 letter table
                       of yearly results 1957-1968
  letters_2017ltr.txt  "The Bet" final scorecard, 2008-2017
"""
import json, os, re, sys

work = sys.argv[1]
txt = os.path.join(work, "research", "txt")


def num(s):
    s = s.strip().replace("%", "").replace(",", "")
    neg = s.startswith("(") and s.endswith(")")
    s = s.strip("()")
    v = float(s)
    return -v if neg else v


# ---- Berkshire vs S&P 500, 1965-2025 -------------------------------------
lines = [l.strip() for l in open(os.path.join(txt, "letters_2025ltr.txt"), encoding="utf-8")]
perf = []
for i, l in enumerate(lines):
    m = re.match(r"^(19[6-9]\d|20[0-2]\d) \.", l)
    if not m:
        continue
    y = int(m.group(1))
    vals = [x for x in lines[i + 1:i + 6] if re.fullmatch(r"\(?-?[\d.]+\)?%?", x)]
    if len(vals) >= 2 and 1965 <= y <= 2025:
        perf.append({"y": y, "brk": num(vals[0]), "spx": num(vals[1])})
perf.sort(key=lambda r: r["y"])
assert [r["y"] for r in perf] == list(range(1965, 2026)), [r["y"] for r in perf]

b = s = 1.0
for r in perf:
    b *= 1 + r["brk"] / 100
    s *= 1 + r["spx"] / 100
    r["bIdx"] = round(b, 4)
    r["sIdx"] = round(s, 4)
n = len(perf)
cagr_b = b ** (1 / n) - 1
cagr_s = s ** (1 / n) - 1
print(f"BRK $1 -> ${b:,.0f}  (letter: overall gain 6,099,294% -> $60,993.94)")
print(f"SPX $1 -> ${s:,.2f}  (letter: overall gain 46,061% -> $461.61)")
print(f"CAGR BRK {cagr_b*100:.2f}%  SPX {cagr_s*100:.2f}%  (letter 19.7% / 10.5%)")

# share of the whole 1964-2025 dollar gain that arrived after a given age
idx = {1964: 1.0}
idx.update({r["y"]: r["bIdx"] for r in perf})
final = idx[2025]
after_age = {}
for age in range(34, 96):
    y = 1930 + age  # age at the end of year y
    after_age[age] = (final - idx[y]) / (final - 1)
for a in (40, 50, 60, 65, 70, 80):
    print(f"gain earned after age {a} (end of {1930+a}): {after_age[a]*100:.2f}%")
half = next(a for a in range(34, 96) if after_age[a] < 0.5)
print("half of the dollar gain came after age", half - 1, "->", half)

# ---- Buffett Partnership 1957-1968 (Jan 22, 1969 letter) ------------------
bl = [l.strip() for l in open(os.path.join(txt, "bpl_complete.txt"), encoding="utf-8")]
# the Jan 22, 1969 letter is the last one with the table; it follows "Our Performance in 1968"
p68 = bl.index("Our Performance in 1968")
start = next(i for i, l in enumerate(bl) if i > p68 and l.startswith("The following summarizes the year-by-year performance of the Dow"))
bpl = []
i = start
while len(bpl) < 12:
    if re.fullmatch(r"19[56]\d", bl[i]):
        y = int(bl[i])
        bpl.append({"y": y, "dow": num(bl[i + 1]), "bpl": num(bl[i + 2]), "lp": num(bl[i + 3])})
        i += 4
    else:
        i += 1
assert [r["y"] for r in bpl] == list(range(1957, 1969))
d = p = l = 1.0
for r in bpl:
    d *= 1 + r["dow"] / 100; p *= 1 + r["bpl"] / 100; l *= 1 + r["lp"] / 100
print(f"BPL 1957-68 cumulative: Dow {100*(d-1):.1f}% (letter 185.7)  BPL {100*(p-1):.1f}% (2610.6)  LP {100*(l-1):.1f}% (1403.5)")

# ---- The bet 2008-2017 (2017 letter) --------------------------------------
t = [l.strip() for l in open(os.path.join(txt, "letters_2017ltr.txt"), encoding="utf-8")]
k = t.index("Here’s the final scorecard for the bet:")
bet = []
j = k
while len(bet) < 10:
    if re.fullmatch(r"20(0[89]|1\d)", t[j]):
        row = t[j + 1:j + 7]
        bet.append({"y": int(t[j]), "v": [None if x == "N/A" else float(x.replace("%", "")) for x in row]})
        j += 7
    else:
        j += 1
cum = [1.0] * 6
for r in bet:
    for c in range(6):
        if r["v"][c] is not None:
            cum[c] *= 1 + r["v"][c] / 100
print("bet cumulative:", [f"{100*(c-1):.1f}%" for c in cum], "(letter A 21.7 B 42.3 C 87.7 D 2.8 E 27.0 S&P 125.8)")

data = {
    "perf": perf,
    "perfSummary": {"cagrB": 19.7, "cagrS": 10.5, "gainB": 6099294, "gainS": 46061, "years": "1965-2025"},
    "afterAge": {str(a): round(v, 6) for a, v in after_age.items()},
    "bpl": bpl,
    "bplSummary": {"dow": 9.1, "bpl": 31.6, "lp": 25.3, "cumDow": 185.7, "cumBpl": 2610.6, "cumLp": 1403.5},
    "bet": bet,
    "betFinal": {"A": 21.7, "B": 42.3, "C": 87.7, "D": 2.8, "E": 27.0, "SP": 125.8},
}
os.makedirs(os.path.join(work, "data"), exist_ok=True)
json.dump(data, open(os.path.join(work, "data", "deck_data.json"), "w", encoding="utf-8"), indent=1)
print("wrote data/deck_data.json:", len(perf), "perf rows,", len(bpl), "bpl rows,", len(bet), "bet rows")
