// Builds shortlist.html from profile.json and listings.json, so the page never has to be written out by hand.
// Usage: node scripts/build.mjs <search folder>        (default: apartment-search)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.resolve(process.argv[2] || "apartment-search");
// Windows tools often save JSON with a byte-order mark; JSON.parse refuses it, so drop it.
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8").replace(/^\uFEFF/, ""));
// sites, preferences, address and tenant are for Claude's own use: they stay out of a page the user may share.
const { sites, preferences, address, tenant, ...profile } = read("profile.json");
if (Array.isArray(profile.places)) profile.places = profile.places.map((p) => (p && typeof p === "object" ? (({ address, ...q }) => q)(p) : p));

const all = read("listings.json");
const list = Array.isArray(all) ? all : all.listings || [];
const kept = list.filter((x) => x && typeof x === "object" && !x.rejected);

// Dates written as ISO dates are turned into what the page shows, so ages stay right in later rounds.
const today = new Date(); today.setHours(0, 0, 0, 0);
const isoDay = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v ?? "")); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
for (const x of kept) {
  const posted = isoDay(x.postedOn); if (posted) x.postedDays = Math.max(0, Math.round((today - posted) / 864e5));
  const found = isoDay(x.foundOn); if (found) x.found = found.toLocaleDateString(profile.locale || "en", { month: "long", day: "numeric", year: found.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

// Catch data mistakes that would give a page that looks fine but is wrong. They are warnings: the page is still built.
const warn = [];
const FIELDS = new Set("id name url source rent rentIsPromo beds baths area type floor heat electricity hotWater bills stated laundry tags lacks fees extras furnished promo available fits postedDays postedOn found foundOn walk walkTo transit lat lng postal photo photosSeen photoCount look trust checks isNew status gone goneNote phone rejected".split(" "));
const places = Array.isArray(profile.places) ? profile.places.length : 0, must = new Set((profile.must || []).map(String));
const seen = new Set();
for (const x of kept) {
  const who = x.name || x.id || "a listing";
  for (const k of Object.keys(x)) if (!FIELDS.has(k)) warn.push(`${who}: unknown field "${k}"`);
  if (x.id != null && seen.has(String(x.id))) warn.push(`${who}: the id "${x.id}" is used twice`); seen.add(String(x.id));
  for (const k of ["heat", "electricity", "hotWater"]) if (x[k] !== undefined && x[k] !== null && typeof x[k] !== "boolean") warn.push(`${who}: ${k} should be true, false or null`);
  if (x.trust != null && !["ok", "check", "avoid"].includes(x.trust)) warn.push(`${who}: trust "${x.trust}" should be ok, check or avoid`);
  if (x.fits != null && !["yes", "ask", "no"].includes(x.fits)) warn.push(`${who}: fits "${x.fits}" should be yes, ask or no`);
  if (Array.isArray(x.walk) && x.walk.length !== places) warn.push(`${who}: walk has ${x.walk.length} entries for ${places} places`);
  for (const t of x.tags || []) if (must.size && !must.has(t) && [...must].some((m) => m.toLowerCase() === String(t).toLowerCase())) warn.push(`${who}: tag "${t}" differs from the must-have's spelling`);
  if (x.postedOn != null && !isoDay(x.postedOn)) warn.push(`${who}: postedOn should be a date like 2026-12-22`);
}
for (const p of profile.places || []) if (p && p.mode && !["walk", "bike", "transit", "drive"].includes(p.mode)) warn.push(`place ${p.name}: mode "${p.mode}" should be walk, bike, transit or drive`);

const tpl = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "shortlist-template.html"), "utf8");
// A translation must keep the English text's {names}, or the page prints them as they are.
if (profile.text && typeof profile.text === "object") {
  const block = tpl.slice(tpl.indexOf("const TEXT = {"), tpl.indexOf("};", tpl.indexOf("const TEXT = {")));
  const en = Object.fromEntries([...block.matchAll(/(\w+): "((?:[^"\\]|\\.)*)"/g)].map((m) => [m[1], m[2]]));
  const names = (v) => [...String(v).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
  for (const [k, v] of Object.entries(profile.text)) {
    if (!(k in en)) warn.push(`text.${k}: not a key of the page's text`);
    else if (names(v) !== names(en[k])) warn.push(`text.${k}: uses {${names(v)}} where the English uses {${names(en[k])}}`);
  }
}
const a = tpl.indexOf("/*DATA-START*/"), b = tpl.indexOf("/*DATA-END*/");
if (a < 0 || b < 0) throw new Error("The template has no DATA-START / DATA-END markers.");
// "<" is written as \u003c so text copied from an ad cannot end the script block.
const json = (v) => JSON.stringify(v, null, 1).replace(/</g, "\\u003c");
fs.writeFileSync(path.join(dir, "shortlist.html"),
  tpl.slice(0, a) + `/*DATA-START*/\nconst PROFILE = ${json(profile)};\nconst LISTINGS = ${json(kept)};\n` + tpl.slice(b));
// Photo links break: some sites need size settings in the link, others expire. Open each one so a broken photo is caught at build time, not by the user.
// Only public https links: an ad must not be able to make this script call the user's own network.
const publicHttps = (u) => { try { const h = new URL(u); if (h.protocol !== "https:") return false; const n = h.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return !(n === "localhost" || n.endsWith(".localhost") || n.endsWith(".local") || n.endsWith(".internal") || !n.includes(".") && !n.includes(":")
    || /^(127|10|0)\./.test(n) || /^192\.168\./.test(n) || /^169\.254\./.test(n) || /^172\.(1[6-9]|2\d|3[01])\./.test(n)
    || n === "::1" || /^f[cd][0-9a-f]{2}:/.test(n) || /^fe80:/.test(n)); } catch { return false; } };
const photoList = kept.filter((x) => typeof x.photo === "string" && publicHttps(x.photo));
const photoOk = async (x) => {
  try {
    const r = await fetch(x.photo, { signal: AbortSignal.timeout(15000), headers: { "user-agent": "Mozilla/5.0" } });
    const type = r.headers.get("content-type") || ""; r.body?.cancel();
    return r.ok && type.startsWith("image/") ? "ok" : `${r.status} ${type.split(";")[0]}`;
  } catch { return "offline"; }
};
if (photoList.length && !process.argv.includes("--no-photo-check")) {
  const results = [];
  for (let i = 0; i < photoList.length; i += 8) results.push(...await Promise.all(photoList.slice(i, i + 8).map(photoOk)));
  if (results.every((r) => r === "offline")) console.warn("Could not check the photo links (no network?).");
  else results.forEach((r, i) => { if (r !== "ok") warn.push(`${photoList[i].name || photoList[i].id}: the photo link does not load (${r === "offline" ? "no answer" : r}); find a working link in the ad or remove it`); });
}
if (warn.length) console.warn(`${warn.length} warning(s): fix these in the JSON and build again.\n- ` + warn.join("\n- "));
console.log(`Built ${path.join(dir, "shortlist.html")}: ${kept.length} on the page, ${list.length - kept.length} rejected and kept off it.`);
