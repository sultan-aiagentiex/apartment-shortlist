// Tests for skills/find/scripts/listing-data.js. The ads are made up, but each one has the same shape as
// the data a real site published in December 2026 (Kijiji, Rentals.ca, Centris, Craigslist, Facebook).
// Every line printed starts with "ok" or "FAIL"; the run exits with an error if any check fails.
const path = require("path");
const { fromParts, num, readListing } = require(path.join(__dirname, "..", "skills", "find", "scripts", "listing-data.js"));

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "ok" : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
};
const has = (name, list, re) => check(name, list.some((x) => re.test(x)), true);

// Numbers as sites write them.
for (const [text, want] of [["2310", 2310], ["1 550", 1550], ["1\u202f550", 1550], ["1,550", 1550], ["1,550.00", 1550], ["1.234,56", 1234.56],
  ["12,5", 12.5], ["CA$2,166", 2166], ["$2,310", 2310], ["45.506900", 45.5069], ["45.506", 45.506], ["-73.612", -73.612],
  ["-73.6204501", -73.6204501], ["1.250.000", 1250000], ["666.0", 666], ["2", 2], ["", null], ["call us", null], ["2-3", null], [null, null], [NaN, null]])
  check(`number "${text}"`, num(text), want);

// Kijiji: a full JSON-LD listing (type ApartmentComplex) with an Offer, floor size in square feet and a map position.
let r = fromParts({
  jsonld: [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, item: { "@id": "/", name: "Home" } }] },
    { "@context": "https://schema.org", "@type": "ApartmentComplex", name: "two bed two bath near the park",
      image: [{ "@type": "ImageObject", creditText: "Kijiji", contentUrl: "https://media.example/1.jpg", url: "https://www.kijiji.ca/v-x/1" }, { "@type": "ImageObject", contentUrl: "https://media.example/2.jpg" }],
      offers: { "@type": "Offer", price: 2310, priceCurrency: "CAD", validFrom: "2026-10-21",
        availableAtOrFrom: { "@type": "Place", latitude: 45.51234, longitude: -73.61234, address: { "@type": "PostalAddress", streetAddress: "100 Rue Exemple, Montreal, QC, H0H 0H0" } } },
      numberOfBedrooms: 2, numberOfBathroomsTotal: 2, numberOfRooms: 2, floorSize: { "@type": "QuantitativeValue", unitCode: "FTK", value: 1105 },
      address: { "@type": "PostalAddress", streetAddress: "100 Rue Exemple, Montreal, QC, H0H 0H0", addressLocality: "City of Montréal", addressCountry: "CA" },
      geo: { "@type": "GeoCoordinates", latitude: 45.51234, longitude: -73.61234 },
      amenityFeature: [{ "@type": "LocationFeatureSpecification", name: "Laundry In Building", value: true }, { name: "Parking", value: false }] }],
  meta: { "og:image": "https://media.example/1.jpg", "og:latitude": "45.5", "og:longitude": "-73.5" } });
check("kijiji rent", [r.rent, r.currency, r.rentPeriod, r.rentMonthly], [2310, "CAD", "month", 2310]);
check("kijiji rooms", [r.beds, r.baths, r.area, r.areaUnit], [2, 2, 1105, "sq ft"]);
check("kijiji address", [r.address, r.postal], ["100 Rue Exemple, Montreal, QC, H0H 0H0", "H0H 0H0"]);
check("kijiji map position comes from schema.org, not the rounded og tags", [r.lat, r.lng, r.from.lat], [45.51234, -73.61234, "schema.org"]);
check("kijiji photos, full pictures first, no repeats", r.photos, ["https://media.example/1.jpg", "https://media.example/2.jpg"]);
check("kijiji amenities skip the false ones", r.amenities, ["Laundry In Building"]);
check("kijiji: an offer's validFrom is not taken as anything", "postedOn" in r || "available" in r, false);
check("kijiji: nothing to flag", r.notes, []);

// Rentals.ca: a building (ApartmentComplex) with units in containsPlace, prices in a RentAction, and a phone number.
r = fromParts({
  jsonld: [{ "@context": "http://schema.org", "@type": "ApartmentComplex", name: "200 Avenue Exemple", telephone: "+1-514-555-0100",
    geo: { "@type": "GeoCoordinates", latitude: 45.5238811, longitude: -73.6187402 },
    address: { "@type": "PostalAddress", addressCountry: "CA", addressLocality: "Montréal", addressRegion: "Québec", postalCode: "H0H 0H0", streetAddress: "200 avenue Exemple" },
    photo: [{ "@type": "Photograph", thumbnailUrl: "https://img.example/small/1.jpg", image: "https://img.example/large/1.jpg" }],
    containsPlace: [
      { "@type": "Apartment", name: "1 Bedroom", potentialAction: { "@type": "RentAction", priceSpecification: { "@type": "PriceSpecification", price: 1500, priceCurrency: "CAD" } }, floorSize: { "@type": "QuantitativeValue", unitCode: "FTK", value: "666.0" } },
      { "@type": "Apartment", name: "2 Bedroom", potentialAction: { "@type": "RentAction", priceSpecification: { price: "1985.00", priceCurrency: "CAD" } }, floorSize: { unitCode: "FTK", value: "948.0" } }] }],
  meta: { "og:image": "https://img.example/og.jpg" } });
check("rentals.ca address joins street, city and province", [r.address, r.postal], ["200 avenue Exemple, Montréal, Québec", "H0H 0H0"]);
check("rentals.ca map position", [r.lat, r.lng], [45.5238811, -73.6187402]);
check("rentals.ca units", r.units, [{ name: "1 Bedroom", beds: null, baths: null, area: 666, rent: 1500 }, { name: "2 Bedroom", beds: null, baths: null, area: 948, rent: 1985 }]);
check("rentals.ca photos: the large picture, not the thumbnail, then og:image", r.photos, ["https://img.example/large/1.jpg", "https://img.example/og.jpg"]);
check("rentals.ca: no single price for a building", r.rent, null);
has("rentals.ca: says to check each unit", r.notes, /unit types/);
check("rentals.ca: the phone number is never returned", JSON.stringify(r).includes("555-0100"), false);

// Centris: no JSON-LD; schema.org microdata in the page, and an og:image without a size.
r = fromParts({ meta: { "og:image": "https://mspublic.centris.ca/media.ashx?id=EXAMPLE0000PHOTO000000001&t=pi&f=I" },
  micro: { price: "1995", priceCurrency: "CAD", latitude: "45.5347272800", longitude: "-73.6349244900", address: "300, Rue Exemple, apt. 5, Montréal (Rosemont)" } });
check("centris rent from microdata", [r.rent, r.currency, r.rentPeriod, r.from.rent], [1995, "CAD", "month", "microdata"]);
check("centris map position with long decimals", [r.lat, r.lng], [45.53472728, -73.63492449]);
check("centris address", r.address, "300, Rue Exemple, apt. 5, Montréal (Rosemont)");
check("centris photo link gets the size Centris needs", r.photos, ["https://mspublic.centris.ca/media.ashx?id=EXAMPLE0000PHOTO000000001&f=I&t=pi&w=640&h=480&sm=c"]);
check("centris: a link that already has a size is left alone",
  fromParts({ meta: { "og:image": "https://mspublic.centris.ca/media.ashx?id=X&t=pi&w=640&h=480&sm=c" } }).photos, ["https://mspublic.centris.ca/media.ashx?id=X&t=pi&w=640&h=480&sm=c"]);

// Craigslist: an Apartment with numbers written as text, a map position at the top level, and no price.
r = fromParts({ jsonld: [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [] },
  { "@context": "http://schema.org", "@type": "Apartment", name: "GRAND 4½ RÉNOVÉ", numberOfBedrooms: "2", numberOfBathroomsTotal: 1, latitude: "45.506900", longitude: "-73.840700",
    address: { "@type": "PostalAddress", addressRegion: "QC", addressCountry: "CA", streetAddress: "rue Exemple", addressLocality: "Pierrefonds" } }] });
check("craigslist rooms written as text", [r.beds, r.baths], [2, 1]);
check("craigslist map position at the top level", [r.lat, r.lng], [45.5069, -73.8407]);
has("craigslist: says the price must come from the ad", r.notes, /No price/);

// Facebook Marketplace: nothing published.
r = fromParts({});
check("facebook: nothing invented", [r.rent, r.beds, r.lat, r.address, r.photos.length], [null, null, null, null, 0]);
has("facebook: says to read the ad itself", r.notes, /No schema\.org listing data/);

// Other countries and odd data.
r = fromParts({ jsonld: [{ "@context": "https://schema.org", "@graph": [{ "@type": "WebPage", name: "Flat" },
  { "@type": "Apartment", numberOfBedrooms: 1, numberOfBathroomsTotal: 1, floorSize: { value: "45", unitCode: "MTK" },
    offers: { "@type": "Offer", priceSpecification: { "@type": "UnitPriceSpecification", price: "240", priceCurrency: "GBP", unitCode: "WEE" } }, address: "Hulme, Manchester M15 5AA" }] }] });
check("UK weekly rent is flagged and converted", [r.rent, r.rentPeriod, r.rentMonthly, r.currency], [240, "week", 1040, "GBP"]);
check("square metres", [r.area, r.areaUnit], [45, "m²"]);
check("listing found inside @graph", r.beds, 1);
r = fromParts({ jsonld: [{ "@type": "Apartment", numberOfRooms: 3, offers: { price: "1.100", priceCurrency: "EUR" }, address: { streetAddress: "Hauptstraße 1", addressLocality: "Berlin" } }] });
check("German listing gives rooms, not bedrooms", [r.beds, r.rooms], [null, 3]);
has("German listing: says to work out bedrooms", r.notes, /rooms, not bedrooms/);
has("a price that reads as 1.1 is flagged, not used", r.notes, /price looks wrong/);
check("the flagged price is removed", [r.rent, r.rentMonthly], [null, null]);
r = fromParts({ jsonld: [{ "@type": "SingleFamilyResidence", numberOfBedrooms: 3, numberOfFullBathrooms: 2, numberOfPartialBathrooms: 1,
  offers: { price: 180000, priceCurrency: "AED", priceSpecification: { price: 180000, priceCurrency: "AED", unitText: "YEAR" } }, geo: { latitude: 0, longitude: 0 } }] });
check("yearly rent", [r.rentPeriod, r.rentMonthly], ["year", 15000]);
check("full bathrooms counted, half bathroom flagged", [r.baths, r.partialBaths], [2, 1]);
has("half bathroom note", r.notes, /half bathroom/);
check("a 0,0 map position is not used", [r.lat, r.lng], [null, null]);
r = fromParts({ jsonld: [{ "@type": "Apartment", numberOfBedrooms: 99, latitude: 120, longitude: 20, offers: { price: "call" } }] });
check("impossible values are not used", [r.beds, r.lat, r.rent], [null, null, null]);
r = fromParts({ jsonld: [{ "@type": "Organization", name: "Agency", address: { streetAddress: "1 Agent St" }, telephone: "555" }, { "@type": "Person", name: "Jane Agent" }] });
check("an agency's own address is not taken as the home's", r.address, null);
check("nothing from a Person is returned", JSON.stringify(r).includes("Jane"), false);
const cyc = { "@type": "Apartment", numberOfBedrooms: 2, offers: { price: 1900 } }; cyc.self = cyc;
check("a block that refers to itself does not hang", fromParts({ jsonld: [cyc] }).beds, 2);
check("empty input", fromParts().notes.length > 0, true);

// The browser collector, on a minimal stand-in for a page's document.
const el = (attrs, text = "", kids = 0) => ({ getAttribute: (k) => (k in attrs ? attrs[k] : null), textContent: text, childElementCount: kids });
const fakeDoc = (parts) => ({
  querySelectorAll: (sel) => parts[sel] || [],
  querySelector: (sel) => (parts[sel] || [])[0] || null,
  location: { href: "https://www.example.com/ad/1" } });
r = readListing(fakeDoc({
  'script[type="application/ld+json"]': [{ textContent: "{ not json" }, { textContent: JSON.stringify({ "@type": "Apartment", numberOfBedrooms: 2, offers: { price: 2000, priceCurrency: "CAD" }, geo: { latitude: 45.5, longitude: -73.6 } }) }],
  "meta[property], meta[name]": [el({ property: "og:image", content: "https://img.example/a.jpg" }), el({ name: "description", content: "x" })],
  "[itemprop]": [el({ itemprop: "name" }, "Jane Agent"), el({ itemprop: "telephone" }, "514-555-0100"), el({ itemprop: "price", content: "9999" }), el({ itemprop: "address" }, "lots of nested text", 9)] }));
check("collector: a broken JSON-LD block is skipped, the good one is read", [r.beds, r.rent, r.lat], [2, 2000, 45.5]);
check("collector: JSON-LD wins over microdata", r.from.rent, "schema.org");
check("collector: og:image is read", r.photos, ["https://img.example/a.jpg"]);
check("collector: names and phone numbers are never read", /Jane|555/.test(JSON.stringify(r)), false);
check("collector: the page address is kept", r.url, "https://www.example.com/ad/1");

r = readListing(fakeDoc({
  "meta[property], meta[name]": [el({ property: "og:image", content: "https://mspublic.centris.ca/media.ashx?id=Z&t=pi" })],
  "[itemprop]": [el({ itemprop: "name" }, "Jane Broker"), el({ itemprop: "price", content: "1995" }), el({ itemprop: "priceCurrency", content: "CAD" }),
    el({ itemprop: "latitude", content: "45.5347272800" }), el({ itemprop: "longitude", content: "-73.6349244900" }), el({ itemprop: "address" }, " 300, Rue Exemple,\n apt. 5 ", 0)] }));
check("collector on a Centris-style page: microdata is read", [r.rent, r.lat, r.lng, r.address], [1995, 45.53472728, -73.63492449, "300, Rue Exemple, apt. 5"]);
check("collector on a Centris-style page: the broker's name is not read", JSON.stringify(r).includes("Jane"), false);

console.log(failed ? `${failed} FAILED` : "all passed");
process.exit(failed ? 1 : 0);
