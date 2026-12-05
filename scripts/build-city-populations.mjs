// Builds the offline location data (all GeoNames data, CC BY 4.0).
//
//   node scripts/build-city-populations.mjs [--cities500 cities500.txt] [--pins IN.txt]
//
// Always:
//   lib/server/data/us-city-population.json  [name, stateCode, population][]   (from `all-the-cities`)
// With --pins (https://download.geonames.org/export/zip/IN.zip → IN.txt):
//   lib/server/data/in-pincodes.json         [pin, district, stateCode, lat, lng][]
// With --cities500 (https://download.geonames.org/export/dump/cities500.zip → cities500.txt):
//   lib/server/data/in-locations.json        { states: [code, name, lat, lng][],
//                                              cities: [name, stateCode, lat, lng, population, aliases?][] }
// Without a flag, the matching India file is left as it is.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const outDir = path.join(process.cwd(), "lib/server/data");
mkdirSync(outDir, { recursive: true });

const arg = (flag) => {
  const i = process.argv.indexOf(flag);
  return i > -1 ? process.argv[i + 1] : null;
};
const round = (n) => Math.round(n * 10000) / 10000;
const squash = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z]/g, "");

// ── United States: populations only (cities and ZIPs come from `zipcodes`) ──
const us = require("all-the-cities")
  .filter((c) => c.country === "US" && /^[A-Z]{2}$/.test(c.adminCode) && c.population > 0)
  .map((c) => [c.name, c.adminCode, c.population])
  .sort((a, b) => b[2] - a[2]);
writeFileSync(path.join(outDir, "us-city-population.json"), JSON.stringify(us));
console.log(`Wrote ${us.length} US cities`);

// ── India: state codes → names ──
const stateNames = new Map(
  readFileSync(path.join(process.cwd(), "scripts/geonames-admin1-in.tsv"), "utf8")
    .split("\n")
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("\t")),
);
// Official names where GeoNames uses a short form.
stateNames.set("01", "Andaman and Nicobar Islands");
// Old GeoNames codes for Dadra & Nagar Haveli (06) and Daman & Diu (32), merged into 52.
const MERGED = { "06": "52", "32": "52" };

// ── India PIN codes ──
const pinFile = arg("--pins");
const pinsPath = path.join(outDir, "in-pincodes.json");
if (pinFile) {
  const ALIASES = { pondicherry: "puducherry", andamanandnicobarislands: "andamanandnicobarislands" };
  const codeByName = new Map([...stateNames].map(([code, name]) => [squash(name), code]));
  codeByName.set("andamanandnicobar", "01");

  // One row per post office; group them into one entry per PIN.
  const groups = new Map();
  for (const line of readFileSync(pinFile, "utf8").split("\n")) {
    const f = line.split("\t");
    if (f.length < 11 || !/^\d{6}$/.test(f[1])) continue;
    const lat = Number(f[9]);
    const lng = Number(f[10]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const g = groups.get(f[1]) ?? { lat: 0, lng: 0, n: 0, state: f[3], districts: new Map() };
    g.lat += lat;
    g.lng += lng;
    g.n += 1;
    g.districts.set(f[5], (g.districts.get(f[5]) ?? 0) + 1);
    groups.set(f[1], g);
  }

  const pins = [];
  for (const [pin, g] of groups) {
    const district = [...g.districts].sort((a, b) => b[1] - a[1])[0][0];
    const key = squash(g.state);
    // GeoNames still files Leh and Kargil under Jammu and Kashmir; they are in Ladakh (41).
    const state = /^(leh|kargil)/i.test(district) ? "41" : codeByName.get(ALIASES[key] ?? key);
    if (state) pins.push([pin, district, state, round(g.lat / g.n), round(g.lng / g.n)]);
  }
  pins.sort((a, b) => a[0].localeCompare(b[0]));
  writeFileSync(pinsPath, JSON.stringify(pins));
  console.log(`Wrote ${pins.length} Indian PIN codes`);
}

// ── India: states and cities ──
const citiesFile = arg("--cities500");
if (citiesFile) {
  // English-letter alternate names people type ("Bangalore", "Madras",
  // "Bokaro Steel City"). All of them are kept: GeoNames lists them A–Z, so a
  // cap would drop well-known old names that sort late.
  const aliasesOf = (ascii, alternates) => {
    const seen = new Set([ascii.toLowerCase()]);
    const out = [];
    for (const alt of alternates.split(",")) {
      const a = alt.trim();
      if (!/^[A-Z][A-Za-z .-]{2,39}$/.test(a) || a === a.toUpperCase()) continue;
      if (seen.has(a.toLowerCase())) continue;
      seen.add(a.toLowerCase());
      out.push(a);
    }
    return out;
  };

  const inCities = [];
  for (const line of readFileSync(citiesFile, "utf8").split("\n")) {
    const f = line.split("\t");
    if (f.length < 15 || f[8] !== "IN" || f[6] !== "P") continue;
    const code = MERGED[f[10]] ?? f[10];
    if (!stateNames.has(code)) continue;
    const ascii = f[2] || f[1];
    const aliases = aliasesOf(ascii, f[3]);
    const row = [ascii, code, round(Number(f[4])), round(Number(f[5])), Number(f[14]) || 0];
    if (aliases.length) row.push(aliases);
    inCities.push(row);
  }

  // Every district from the PIN data should be findable, even if GeoNames has
  // no city of that name in the state (population 0, so it ranks last).
  if (existsSync(pinsPath)) {
    const have = new Set(
      inCities.flatMap(([name, code, , , , aliases = []]) =>
        [name, ...aliases].map((n) => `${squash(n)}|${code}`),
      ),
    );
    const districts = new Map();
    for (const [, district, code, lat, lng] of JSON.parse(readFileSync(pinsPath, "utf8"))) {
      const key = `${squash(district)}|${code}`;
      if (have.has(key)) continue;
      const d = districts.get(key) ?? { district, code, lat: 0, lng: 0, n: 0 };
      d.lat += lat;
      d.lng += lng;
      d.n += 1;
      districts.set(key, d);
    }
    for (const d of districts.values()) {
      inCities.push([d.district, d.code, round(d.lat / d.n), round(d.lng / d.n), 0]);
    }
    console.log(`Added ${districts.size} districts from PIN data`);
  }
  inCities.sort((a, b) => b[4] - a[4] || a[0].localeCompare(b[0]));

  // State centre = population-weighted average of its cities.
  const sums = new Map();
  for (const [, code, lat, lng, people] of inCities) {
    const w = Math.max(people, 1);
    const s = sums.get(code) ?? { lat: 0, lng: 0, w: 0 };
    s.lat += lat * w;
    s.lng += lng * w;
    s.w += w;
    sums.set(code, s);
  }
  const inStates = [...stateNames].map(([code, name]) => {
    const s = sums.get(code);
    return [code, name, s ? round(s.lat / s.w) : 0, s ? round(s.lng / s.w) : 0];
  });

  writeFileSync(
    path.join(outDir, "in-locations.json"),
    JSON.stringify({ states: inStates, cities: inCities }),
  );
  console.log(`Wrote ${inStates.length} Indian states and ${inCities.length} Indian places`);
}
