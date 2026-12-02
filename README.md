# Warren E. Buffett, 1930–2026

A 25-slide animated tribute, built by an AI agent on December 2, 2026, the day after Berkshire Hathaway announced his death.

**Open the deck: https://warrenebuffett.vercel.app/**

[![Title slide of the deck](public/og.jpg)](https://warrenebuffett.vercel.app/)

Add `#` and a slide number to the address to open on that slide. The calculator is slide 16: https://warrenebuffett.vercel.app/#16

## The prompt

> Make a presentation celebrating the achievements and legacy of Warren Buffett. You can go all out creatively. I want this presentation to be the most elaborately, insanely amazing presentation you've ever seen, with all sorts of graphics, transitions, whatever you want. I believe you can make it amazing because you have taste and you have the ability. Good luck, Claude.

A later request the same day asked for photographs of the people in the deck and the logos of the companies it names. They are listed under [Pictures](#pictures).

| | |
|---|---|
| Model | Claude Opus 5.5, model ID `claude-opus-5-5` |
| Harness | Hermes Agent (Nous Research) |
| Date | 2026-12-02 (KST) |

## What is in it

- **Prologue.** "Decide what you would like your obituary to say and live the life to deserve it."
- **I · Omaha.** Born as the country entered the Depression: the Dow closed at 41.22 before his second birthday and above 50,000 in February 2026. Three shares of Cities Service, a tax return at 14, Benjamin Graham and Mr. Market, and the partnership's 31.6% a year from 1957 to 1968.
- **II · Berkshire.** The eighth of a point that made him buy a dying textile mill, the float, Charlie Munger, See's Candies, the holdings kept for decades, and the 1999 technology boom he sat out.
- **III · The long hill.** "Buy American. I Am." in 2008, the BNSF purchase, the ten-year bet against hedge funds, 61 years of Berkshire against the S&P 500 with a calculator, the snowball, and the tax bill.
- **IV · The teacher.** Sixty years of letters (click any year), the giving, the succession, "Teacher", and his last Thanksgiving message.
- **Notes.** Sources, then picture credits.

Every figure comes from Berkshire Hathaway's letters, annual reports and news releases, the Buffett Partnership letters or another source named on the slide. `FACTS.md` lists each one with its source and date. The charts and calculators compound the annual report's rounded yearly figures; the Mr. Market chart is a simulation. Nothing here is investment advice.

## Controls

- Keyboard: arrows or space to advance, `G` for the overview, `F` for full screen, `S` for sound, Home and End.
- Touch: swipe or tap to advance, tap the left edge to go back.

The deck is laid out for a 16:9 screen. On a phone, turn it sideways.

## Pictures

Eleven photographs, thirteen logos and his signature, all from Wikimedia Commons. `CREDITS.md` and slide 25 give the author and licence of each.

- The photographs are public domain or licensed CC BY 2.0, CC BY-SA 2.0 or CC BY-SA 4.0. Each is cropped, resized and printed in a single ink colour. Nothing in a photograph is retouched.
- The logos are trademarks of their owners. They appear only to identify the companies and foundations named on the slides, in one ink colour with their shapes unchanged.
- This tribute is independent. Berkshire Hathaway and the other companies and foundations shown did not make, sponsor or endorse it.

## Build

    bash tools/b.sh        # checks the scripts with node, then writes public/index.html
    bash tools/check.sh    # confirms public/index.html is exactly what the sources build

Both need Python 3 and Node.js and install nothing. `tools/build.py` inlines the CSS, the three scripts, the fonts, the pictures and the chart data into one HTML file, which makes no network request when it runs. Vercel serves `public/` as it is, with no build step.

| Path | Contents |
|---|---|
| `src/` | slides, styles, the WebGL engraving background (`engine.js`), the deck controller (`deck.js`), charts and per-slide behaviour (`fx.js`) |
| `data/deck_data.json` | Berkshire and S&P 500 yearly results 1965–2025, partnership results 1957–1968, the bet |
| `assets/` | photographs (WebP), logos and the signature (SVG), and `credits.json` |
| `fonts/` | the four embedded typefaces and their licences |
| `public/` | the deployed files |
| `tools/` | build and check scripts, and the scripts that fetched the fonts and pictures and derived the data |
| `FACTS.md`, `CREDITS.md` | sources of every figure; picture credits |

`tools/fetch_pictures.py` downloads the Commons files and `tools/make_pictures.py` crops and inks them. `tools/make_data.py` read text extracted from Berkshire's 2025 annual report, the 2017 letter and the Buffett Partnership letters. Those documents belong to their publishers and are not in this repository.

## Third-party material

- Fonts: Bodoni Moda, Newsreader, IBM Plex Mono and Courier Prime, each under the SIL Open Font License 1.1. The licence texts are in `fonts/licenses/`.
- Pictures: see `CREDITS.md`.
- Quotations come from Warren Buffett's letters and the publications named on each slide.
