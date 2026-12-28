# Changelog

## 1.4.0 (December 2026)

- Licence: PolyForm Strict 1.0.0 (personal and non-commercial use; no selling, changing or sharing copies).
- The examples, tests and screenshots now use invented addresses, people and companies.

## 1.3.1 (December 2026)

- In Quebec, where tenants never pay for cold water, an ad that includes "water" now counts as including hot water, instead of leaving it as a question.

## 1.3.0 (December 2026)

- New `scripts/listing-data.js`: before reading an ad's text, Claude reads the facts the site publishes for search engines (schema.org data, microdata and the page's preview photo). These stay the same when a site changes its page design, so the price, rooms, size, address, map position and photo links are less likely to come out wrong. It converts weekly and yearly rents, repairs Centris photo links that have no size, flags values that look wrong, and never returns people's names or phone numbers. Checked on real ads from Kijiji, Rentals.ca, Centris and Craigslist; Facebook Marketplace publishes no such data, so its ads are still read from the page.
- New tests for it (`tests/listing-data-test.cjs`), run on every push.

## 1.2.0 (December 2026)

- Renamed: the plugin is now `apartments` and the skill `find`, so it starts with `/apartments:find` instead of `/apartment-shortlist:find-apartments`. If you installed 1.1.0 or earlier, uninstall `apartment-shortlist` and install `apartments@apartments`.
- The build script opens every photo link and warns about any that do not load.

## 1.1.0 (December 2026)

Fixes from four reviews: a code review, a review against Anthropic's skill-writing guidance, a bug hunt with unusual data, and walk-throughs of searches in Berlin and Dubai.

**The page**
- A rent that is only a promo price asks for the regular rent; a move-in date that has passed says "(passed)"; an electricity bill that includes heating still rises in winter; a cooling bill marked `peak` rises in summer.
- An all-included place over budget is no longer shown in green, and the headline no longer counts places marked "Not for us".
- An ad that does not state bedrooms or bathrooms only raises a question when the minimum is above 1.
- Marks and the saved view belong to each page, so two searches opened from files no longer share them. Marks saved by version 1.0 are read once.
- Repeated ids no longer tie two listings together; a listing without an id keeps the same one when others come and go.
- Long building types, site names and tags wrap instead of running off the card; checklist labels stay on one line; printing uses light colours.
- Loading marks says when a file matches no apartment, and the same file can be loaded again. Focus stays on the list after a card leaves the view. Trip times use the page's language, and translated tile labels get their plural form.
- A "2+ bathrooms" filter.

**The build script**
- Warns about data mistakes: unknown fields, a `walk` list of the wrong length, repeated ids, wrong values, tags that differ from a must-have's spelling, and translations with wrong `{names}`.
- Works out `postedDays` from `postedOn`, and the "found" date from `foundOn`, at every build.
- Leaves `tenant` out of the page.

**The skill**
- The description says what it is for in the words people use (flat, room, sublet) and what it is not for.
- Asks for the user's own places (an office, a school) instead of picking the nearest one; times drives and transit at a weekday morning rush.
- Germany: warm and cold rent, permits, swap-only and fixed-term ads, documents landlords expect. The Gulf: rent by number of cheques, cooling bills.
- "Reject" from the user means Not for us; a marked place is never dropped without asking. Ads not opened in one round are opened first in the next.
- Search radius in miles where sites use miles; a realistic driving speed in the distance pre-check; every photo link is opened before it is saved.
- `evals/evals.json`: three test searches with the fields a correct run should record.

## 1.0.0 (December 2026)

First release as a Claude Code plugin.

- The `find-apartments` skill (now `find`): searches rental sites in your own browser and builds a shortlist page.
- Real monthly cost with bills, and a separate figure for a winter month.
- Travel times to your places, a trust check on every ad, and a verdict against what you asked for.
- A place that goes over budget in a winter month, or lacks the laundry you asked for, no longer counts as meeting everything.
- The page keeps its tab, filters, sort and scroll position when the browser reloads it.
- A serious warning on an ad (a price the ad contradicts, a far below-market price, a "bedroom" that is really a den) stops it from counting as a fit, and places whose only open question is the move-in date sort first.
- Cards, list and side-by-side compare views; marks for shared, contacted, visited and not for us.
- Installs with `/plugin`, or as a plain skill folder.
