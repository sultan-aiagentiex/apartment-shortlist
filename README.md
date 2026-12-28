# Apartment shortlist

[![Tests](https://github.com/sultan-aiagentiex/apartment-shortlist/actions/workflows/tests.yml/badge.svg)](https://github.com/sultan-aiagentiex/apartment-shortlist/actions/workflows/tests.yml) [![License: PolyForm Strict 1.0.0](https://img.shields.io/badge/license-PolyForm%20Strict%201.0.0-blue.svg)](LICENSE) ![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-d97757)

A Claude skill that finds apartments for you and tells you what each one really costs, how far it is from the places that matter to you, and whether the ad can be trusted.

Rental ads are hard to compare. One says $1,700 "plus utilities", another says $1,950 "all included", and a third never mentions heating at all. This skill puts every ad on the same footing and checks it against what you asked for.

![The results page: the headline result, the brief it was judged against, a map with a numbered pin per apartment, and the first three apartment cards](docs/overview.jpg)

*A test search in Manchester, UK, for an invented renter. The addresses, letting agents and photos in these screenshots are replaced with invented ones.*

## What it does

You answer a few questions: city, budget, bedrooms, move-in date, and the places you need to be near. You can also give a link to a place you like, as a reference. Claude then:

- searches the rental sites your city uses, in your own browser
- reads every promising ad and looks at the photos
- works out the **real monthly cost**, with a separate figure for a winter month
- checks travel times to your places on Google Maps: on foot, by bike, by transit or by car
- runs a **trust check** on each ad and keeps likely scams off the list
- builds a page you can filter, sort, compare and mark up

After that you steer by talking: "look for more", "these look old", "is this one still available?".

It adapts to where you are: local currency, square feet or square metres, the sites people use there, how rent is quoted, and what tenants usually pay on top. The page can be shown in your language, including right-to-left ones.

Asking it to "look for more" never shows you the same ad twice: it remembers every ad it has opened, including the ones it rejected, and marks the new finds.

## What the page shows

- **The result first.** The headline says how many apartments meet everything you asked for, how many need an answer first, and how many miss something.
- **A map** with your places and each apartment as a numbered pin.
- **A card per apartment**: the ad's main photo, the real monthly cost, your own requirements checked one line at a time, the bills (heating, electricity, hot water, and any others common where you live, such as internet), what the photos show, and the trust check.
- **Three views**: cards, a compact list, and a side-by-side comparison that marks the best value in each row.
- **Tracking.** Mark each place as sent to a friend, contacted, visited or not for us, copy a ready-made message to the landlord, or call the number from the ad. Listings found rented on a later round move to a Gone tab.

![Left: one apartment's card, with its verdict, real monthly cost with the utilities and council tax added, how it compares with the page's average, each requirement checked with walk and bike times, who pays each bill, what the photos show, the trust check and the tracking buttons. Right: the same page on a phone, stacked in one column](docs/cardphone.jpg)

![The compare view, in light mode: five apartments side by side, with the best value in each row marked](docs/compare.jpg)

To see it with made-up listings, open [`skills/find/shortlist-template.html`](skills/find/shortlist-template.html) in a browser.

## What you need

- **Claude Code or the Claude desktop app.**
- **Claude in Chrome**, the browser extension. The skill reads rental sites in your own Chrome, the way you would.
- **Your own sign-ins.** Sign in to Facebook yourself before you start if you want Marketplace searched. Many listing sites can be searched without an account, but some show full addresses or let you contact landlords only when signed in (ImmoScout24 in Germany, for example): sign in to those yourself too. Claude never types a password or creates an account for you.
- **An internet connection**, for the sites, Google Maps, and the map and photos on the page. No Google key is needed.

Without Claude in Chrome the skill still works in a smaller way: paste ads or links, and it does the cost and trust checks. It cannot open the map without a browser, so travel times are left out.

## Install

### As a Claude Code plugin (recommended)

In Claude Code, run:

```
/plugin install apartments --marketplace sultan-aiagentiex/apartment-shortlist
```

On Claude Code older than 2.1.275, add the marketplace first, then install:

```
/plugin marketplace add sultan-aiagentiex/apartment-shortlist
/plugin install apartments@apartments
```

Updates arrive through `/plugin` like any other plugin.

### As a plain skill

Download this repository (on GitHub: Code, then Download ZIP, and unzip it; or `git clone` it), then copy the skill folder into your Claude skills folder. From inside the downloaded folder:

macOS or Linux:

```bash
mkdir -p ~/.claude/skills && cp -r skills/find ~/.claude/skills/
```

Windows (PowerShell):

```powershell
New-Item -ItemType Directory -Force "$HOME\.claude\skills" | Out-Null; Copy-Item -Recurse skills\find "$HOME\.claude\skills\"
```

## Use it

Start a new session and just ask. For example:

- "Find me a 2-bedroom in Quebec City under $1,600 with utilities, walking distance to Université Laval, moving in July 1."
- "I need a 1-bedroom in Berlin near TU Berlin, up to 1,100 euros warm, from March."
- "We're a family of four looking for a 3-bedroom in Dubai near DIFC and our kids' school, about 180k AED a year."
- "Look for more."
- "These look old and cramped, find brighter ones."
- "Not for us: the one on Willow Lane."
- "Is the one on Birch Street still available?"
- "Check this ad for me: <link>"

You can also start it by name: `/apartments:find` when installed as a plugin, or `/find` as a plain skill.

Your search is saved in an `apartment-search/` folder where you run it (a search in another city gets its own folder): your answers, every listing looked at, and the page. Those files are plain text on your computer and include the places you told Claude about, such as your workplace or your children's school. The page shows them on its map, so look before you share it with anyone.

## How it uses rental sites

Claude browses in your own browser, one ad at a time, as you would, and only reads: it does not message sellers or change anything in your accounts unless you ask. It does not collect listings in bulk, and it stops using a site that shows a CAPTCHA or blocks it.

Many rental sites restrict automated access in their terms of use, and an assistant driving your browser may count. You are using your own account, so check the terms of the sites you search and decide for yourself.

## Files

| File | What it does |
|---|---|
| `skills/find/SKILL.md` | The instructions the skill gives Claude |
| `skills/find/shortlist-template.html` | The results page the skill fills in |
| `skills/find/scripts/build.mjs` | A small script that builds the page from the saved search, if Node is installed |
| `skills/find/scripts/listing-data.js` | Reads the facts a rental site publishes for search engines (schema.org data and the page's preview photo), so an ad's price, rooms, address and photos still come out right when the site changes its design |
| `.claude-plugin/` | The plugin and marketplace files that let Claude Code install this repository with `/plugin` |
| `tests/page-test.cjs`, `tests/listing-data-test.cjs` | The tests (below) |
| `evals/evals.json` | Three test searches (Quebec City, Manchester, Dubai) with what a correct run must record. Run each prompt in a fresh session and check the expectations by hand |
| `docs/` | The screenshots on this page, all from the Manchester test search |

## Tests

`node tests/page-test.cjs` runs the page against awkward data (missing prices, bad values, other currencies, right-to-left text). Every line should start with `ok`; any `FAIL` or `CRASH` makes the run fail. Run it after any change to the page template. `node tests/listing-data-test.cjs` runs the listing reader on made-up ads shaped like each site's real data, and on numbers, prices and map positions written in different ways. GitHub runs both on every push, together with a build of a small example page.

## Limits

- A search takes time and uses part of your Claude usage allowance, because Claude opens and reads each ad. The first round is kept short (about 12 ads). To spend less, run the search on a smaller, cheaper Claude model and keep the larger one for other work.
- The utility estimates are rough yearly averages. Winter bills run higher. Ask landlords for last year's bills.
- The trust check reads warning signs. It cannot prove an ad is real. Never pay a deposit before you have seen the place.
- Walking times are Google Maps estimates for the address in the ad. When an ad gives only a postal code, they are less exact.
- Photos are shown from where the rental site hosts them. Some sites' photo links expire, so older cards can lose their photo.
- Your marks (shared, contacted, visited) are saved in one browser. The foot of the page can save them to a file and load them on another device. Claude cannot read them unless you give it that file.
- Sites that show only the city on each result, such as Facebook Marketplace, cost more to search: every ad has to be opened to learn the street, and most turn out too far.
- To save usage, Claude looks at a few photos per apartment, not all of them. Each card says how many it saw.
- The page loads its map, fonts and photos from the internet, so those three need a connection.
- It needs Claude with a browser tool, and you signed in to the rental sites in that browser. Without one, paste ads into the chat and Claude does everything else.
- Rental sites can slow down or block automated visits, and their terms limit them. The skill reads slowly, like a person, and stops on a site that blocks it instead of trying to get around the block.
- Official checks such as an electricity estimate or a property roll often have an "I'm not a robot" box. Claude fills in the form and asks you to tick the box; it never ticks it for you.
- Facebook photo links expire within days, so Facebook cards usually show no photo. The card's link still opens the ad.
- Seeing the place in person is the only real check. Everything on the page is there to help you decide which places are worth that visit.

## License

[PolyForm Strict 1.0.0](LICENSE): you may use this for your own apartment search and other non-commercial purposes (the licence also covers charities, schools and public bodies). You may not sell it, use it in a business, change it or build on it (even for yourself), or share copies of it. GitHub's terms let anyone fork a public repository on GitHub; a fork gives no right to change, use commercially or redistribute the code. Read [LICENSE](LICENSE) for the exact terms.

Use it only for your own search. Rental sites' terms forbid collecting their listings in bulk, so do not use it, or anything built on it, to gather listings for anyone else.
