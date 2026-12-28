// Reads the listing data a rental site publishes for search engines (schema.org JSON-LD and
// microdata, plus Open Graph tags), so the facts of an ad come from fields that stay the same
// when the site changes its page design.
//
// In the browser: run this file's text in the ad's page, then the expression
//   JSON.stringify(readListing(document))
// It reads the page only. It returns facts about the home and never people's names or phone
// numbers. Treat what it returns as a first draft: confirm each value against the ad's own text.
//
// In Node (tests): const { fromParts } = require("./listing-data.js").

(function (root) {
  "use strict";

  const LISTING_TYPES = /^(Apartment|ApartmentComplex|SingleFamilyResidence|House|Residence|Accommodation|Room|Suite|RealEstateListing|Product|Offer|Place|LodgingBusiness)$/;

  // "1 550", "1,550.00", "1.234,56", "CA$2,310", "45.506" and 2310 all become numbers; anything else is null.
  // One dot is always a decimal point, so map positions such as "45.506" stay right; a comma followed by
  // exactly three digits is a thousands separator ("1,550"), otherwise a decimal comma ("12,5").
  const num = (v) => {
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v !== "string") return null;
    let s = v.replace(/CA\$|US\$|A\$|CAD|USD|EUR|GBP|AED|[\s\u00a0\u202f$€£¥]/gi, "");
    if (!/^-?\d[\d.,]*$/.test(s)) return null;
    const dots = (s.match(/\./g) || []).length, commas = (s.match(/,/g) || []).length;
    if (dots && commas) {
      const decimal = s.lastIndexOf(".") > s.lastIndexOf(",") ? "." : ",";
      s = s.split(decimal === "." ? "," : ".").join("");
      if (decimal === ",") s = s.replace(",", ".");
    } else if (commas) s = commas === 1 && !/,\d{3}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
    else if (dots > 1) s = s.replace(/\./g, "");
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  };
  const first = (v) => (Array.isArray(v) ? v[0] : v);
  const typesOf = (o) => [].concat((o && o["@type"]) || []).map(String);

  // Every object inside the JSON-LD blocks, however deeply nested (@graph, mainEntity, itemOffered…).
  function allObjects(roots) {
    const out = [], seen = new Set();
    const walk = (o, depth) => {
      if (!o || typeof o !== "object" || depth > 8 || seen.has(o)) return;
      seen.add(o);
      if (Array.isArray(o)) { o.forEach((x) => walk(x, depth + 1)); return; }
      out.push(o);
      for (const v of Object.values(o)) if (v && typeof v === "object") walk(v, depth + 1);
    };
    roots.forEach((r) => walk(r, 0));
    return out;
  }

  // The object that describes the home: the one with the most listing facts.
  function mainObject(objs) {
    let best = null, bestScore = 0;
    for (const o of objs) {
      if (typesOf(o).some((t) => /^(BreadcrumbList|ListItem|WebSite|WebPage|Organization|Person|SearchAction|ImageObject|Photograph|PostalAddress|GeoCoordinates|QuantitativeValue|SearchResultsPage)$/.test(t))) continue;
      const score = ["numberOfBedrooms", "numberOfBathroomsTotal", "numberOfRooms", "floorSize", "offers", "geo", "address", "latitude", "containsPlace", "potentialAction"]
        .filter((k) => o[k] != null).length + (typesOf(o).some((t) => LISTING_TYPES.test(t)) ? 1 : 0);
      if (score > bestScore) { best = o; bestScore = score; }
    }
    return bestScore >= 2 ? best : null;
  }

  // A price and how often it is paid, from an Offer, a PriceSpecification or a RentAction.
  function priceOf(o) {
    if (!o || typeof o !== "object") return null;
    const cands = [first(o.offers), o.priceSpecification, first(o.offers) && first(o.offers).priceSpecification,
      o.potentialAction && o.potentialAction.priceSpecification, o];
    for (const c of cands) {
      if (!c || typeof c !== "object") continue;
      const spec = first(c.priceSpecification) || c;
      const p = num(spec.price) ?? num(c.price) ?? num(spec.minPrice) ?? num(c.lowPrice);
      if (p == null || p <= 0) continue;
      const unit = String(spec.unitCode || spec.unitText || (spec.referenceQuantity && (spec.referenceQuantity.unitCode || spec.referenceQuantity.unitText)) || "").toUpperCase();
      const period = /WEE|WK|WEEK|SEMAINE/.test(unit) ? "week" : /ANN|YEAR|YR/.test(unit) ? "year" : /DAY|JOUR|NIGHT/.test(unit) ? "day" : "month";
      return { amount: p, currency: spec.priceCurrency || c.priceCurrency || null, period };
    }
    return null;
  }

  const AREA_UNITS = { FTK: "sq ft", FOT: "sq ft", SQFT: "sq ft", "SQ FT": "sq ft", MTK: "m²", M2: "m²", "M²": "m²", SQM: "m²" };
  function areaOf(v) {
    v = first(v);
    if (v == null) return null;
    if (typeof v === "object") {
      const n = num(v.value) ?? num(v.minValue);
      if (n == null) return null;
      const u = String(v.unitCode || v.unitText || "").toUpperCase().replace(/\./g, "");
      return { value: n, unit: AREA_UNITS[u] || null };
    }
    const m = String(v).match(/([\d.,\s]+)\s*(sq\.?\s*ft|sqft|ft²|pi²|m²|m2|sqm)/i);
    if (m) return { value: num(m[1].trim()), unit: /m/i.test(m[2]) && !/ft/i.test(m[2]) ? "m²" : "sq ft" };
    const n = num(String(v));
    return n == null ? null : { value: n, unit: null };
  }

  function addressOf(a) {
    a = first(a);
    if (!a) return { address: null, postal: null };
    if (typeof a === "string") return { address: a.trim() || null, postal: (a.match(/[A-Z]\d[A-Z]\s?\d[A-Z]\d/i) || [null])[0] };
    const street = a.streetAddress ? String(a.streetAddress).trim() : "";
    // A street line that already names the city ("100 Rue Exemple, Montreal, QC, H0H 0H0") is complete as it is.
    const place = street.includes(",") ? "" : [a.addressLocality, a.addressRegion].filter(Boolean).map(String).filter((x) => !street.includes(x)).join(", ");
    return { address: [street, place].filter(Boolean).join(", ") || null, postal: a.postalCode ? String(a.postalCode) : (street.match(/[A-Z]\d[A-Z]\s?\d[A-Z]\d/i) || [null])[0] };
  }

  // Image links, best first: the full picture before thumbnails.
  function imagesOf(o) {
    const out = [];
    const add = (v) => {
      if (!v) return;
      if (Array.isArray(v)) { v.forEach(add); return; }
      if (typeof v === "string") { if (/^https?:\/\//.test(v)) out.push(v); return; }
      if (typeof v === "object") add(v.contentUrl || v.url || v.image || v.thumbnailUrl);
    };
    add(o.image); add(o.photo); add(o.photos);
    return [...new Set(out)];
  }

  // Joins what the page publishes into one draft listing, with a note on where each value came from.
  function fromParts({ jsonld = [], meta = {}, micro = {}, url = null } = {}) {
    const objs = allObjects(jsonld);
    const main = mainObject(objs);
    const r = { address: null, postal: null, lat: null, lng: null, rent: null, currency: null, rentPeriod: null, beds: null, baths: null,
      partialBaths: null, rooms: null, area: null, areaUnit: null, photos: [], units: [], amenities: [], from: {}, notes: [] };
    const set = (k, v, src) => { if (v != null && v !== "" && r[k] == null) { r[k] = v; r.from[k] = src; } };

    if (main) {
      const a = addressOf(main.address || (first(main.offers) && first(main.offers).availableAtOrFrom && first(main.offers).availableAtOrFrom.address));
      set("address", a.address, "schema.org"); set("postal", a.postal, "schema.org");
      const geo = main.geo || (first(main.offers) && first(main.offers).availableAtOrFrom) || main;
      set("lat", num(geo.latitude), "schema.org"); set("lng", num(geo.longitude), "schema.org");
      const p = priceOf(main);
      if (p) { set("rent", p.amount, "schema.org"); set("currency", p.currency, "schema.org"); set("rentPeriod", p.period, "schema.org"); }
      set("beds", num(main.numberOfBedrooms), "schema.org");
      set("baths", num(main.numberOfBathroomsTotal) ?? num(main.numberOfFullBathrooms), "schema.org");
      set("partialBaths", num(main.numberOfPartialBathrooms), "schema.org");
      set("rooms", num(main.numberOfRooms), "schema.org");
      const ar = areaOf(main.floorSize);
      if (ar) { set("area", ar.value, "schema.org"); set("areaUnit", ar.unit, "schema.org"); }
      r.photos = imagesOf(main);
      for (const f of [].concat(main.amenityFeature || [])) if (f && f.name && f.value !== false && f.value !== "False") r.amenities.push(String(f.name));
      for (const u of [].concat(main.containsPlace || [])) {
        if (!u || typeof u !== "object") continue;
        const up = priceOf(u), ua = areaOf(u.floorSize);
        r.units.push({ name: u.name ? String(u.name) : null, beds: num(u.numberOfBedrooms), baths: num(u.numberOfBathroomsTotal), area: ua && ua.value, rent: up && up.amount });
      }
    }

    // Microdata (Centris writes the schema.org fields inside the page instead of in a JSON-LD block).
    set("rent", num(micro.price), "microdata"); if (r.from.rent === "microdata") r.rentPeriod = "month";
    set("currency", micro.priceCurrency || null, "microdata");
    set("lat", num(micro.latitude), "microdata"); set("lng", num(micro.longitude), "microdata");
    const ma = addressOf(micro.streetAddress ? micro : micro.address);
    set("address", ma.address, "microdata"); set("postal", micro.postalCode || ma.postal, "microdata");
    set("beds", num(micro.numberOfBedrooms), "microdata"); set("baths", num(micro.numberOfBathroomsTotal), "microdata");

    // Open Graph tags: the photo and, on some sites, the map position.
    set("lat", num(meta["og:latitude"] || meta["place:location:latitude"]), "og");
    set("lng", num(meta["og:longitude"] || meta["place:location:longitude"]), "og");
    if (meta["og:image"] && !r.photos.includes(meta["og:image"])) r.photos.push(meta["og:image"]);
    // Centris serves a photo only when the link asks for a size.
    r.photos = r.photos.map((p) => (/^https:\/\/mspublic\.centris\.ca\/media\.ashx\?/.test(p) && !/[?&]w=/.test(p) ? p.replace(/&t=[^&]*/, "") + "&t=pi&w=640&h=480&sm=c" : p));
    if (r.photos.length && !r.from.photos) r.from.photos = main && imagesOf(main).length ? "schema.org" : "og";

    // Sanity checks, so a wrong value is flagged instead of trusted.
    if (r.lat != null && (Math.abs(r.lat) > 90 || r.lat === 0)) { r.notes.push(`Map position looks wrong (${r.lat}); not used`); r.lat = r.lng = null; }
    if (r.lng != null && (Math.abs(r.lng) > 180 || r.lng === 0)) { r.notes.push(`Map position looks wrong (${r.lng}); not used`); r.lat = r.lng = null; }
    if (r.rentPeriod && r.rentPeriod !== "month" && r.rent != null) {
      const factor = { week: 52 / 12, year: 1 / 12, day: 365 / 12 }[r.rentPeriod];
      r.notes.push(`The site gives the price per ${r.rentPeriod} (${r.rent}); about ${Math.round(r.rent * factor)} a month`);
      r.rentMonthly = Math.round(r.rent * factor);
    } else if (r.rent != null) r.rentMonthly = r.rent;
    if (r.rentMonthly != null && r.rentMonthly < 50) { r.notes.push(`The price looks wrong (${r.rent}): read it from the ad`); r.rent = r.rentMonthly = null; delete r.from.rent; }
    if (r.beds != null && (r.beds < 0 || r.beds > 20)) { r.notes.push(`The bedroom count looks wrong (${r.beds}); not used`); r.beds = null; }
    if (r.partialBaths) r.notes.push(`${r.partialBaths} of the bathrooms counted is a half bathroom (toilet and sink only)`);
    if (r.rooms != null && r.beds == null) r.notes.push(`The site gives ${r.rooms} rooms, not bedrooms: work out the bedrooms from the ad (section 2)`);
    if (r.rent == null) r.notes.push("No price in the published data: read it from the ad");
    if (r.units.length) r.notes.push(`The page is for a building with ${r.units.length} unit types; check each unit's bedrooms in the ad, since unit names can be wrong`);
    if (!main && !Object.keys(micro).length) r.notes.push("No schema.org listing data on this page: read the ad itself");
    r.url = url;
    return r;
  }

  // Collects the raw parts from a page (browser only).
  function readListing(doc) {
    const jsonld = [];
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try { jsonld.push(JSON.parse(s.textContent)); } catch (e) { /* a broken block is skipped */ }
    }
    const meta = {};
    for (const m of doc.querySelectorAll("meta[property], meta[name]")) {
      const k = m.getAttribute("property") || m.getAttribute("name");
      if (/^(og:|place:location)/.test(k) && !(k in meta)) meta[k] = m.getAttribute("content");
    }
    // Only these microdata fields are read: names and phone numbers of people are never collected.
    const KEEP = /^(price|priceCurrency|latitude|longitude|address|streetAddress|postalCode|addressLocality|numberOfBedrooms|numberOfBathroomsTotal)$/;
    const micro = {};
    for (const e of doc.querySelectorAll("[itemprop]")) {
      for (const k of e.getAttribute("itemprop").split(/\s+/)) {
        if (!KEEP.test(k) || k in micro) continue;
        const v = e.getAttribute("content") || (e.childElementCount > 3 ? "" : e.textContent || "");
        if (v.trim()) micro[k] = v.trim().replace(/\s+/g, " ");
      }
    }
    const canon = doc.querySelector('link[rel="canonical"]');
    return fromParts({ jsonld, meta, micro, url: (canon && canon.href) || (doc.location && doc.location.href) || null });
  }

  const api = { readListing, fromParts, num };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else Object.assign(root, api);
})(typeof globalThis !== "undefined" ? globalThis : this);
