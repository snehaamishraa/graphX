// Builds lib/server/data/us-city-population.json from the `all-the-cities`
// package (GeoNames data, CC BY 4.0). Run once with:
//   node scripts/build-city-populations.mjs
// Output: [name, stateCode, population][] for every US city with 1,000+ people.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const cities = require("all-the-cities");

const rows = cities
  .filter((c) => c.country === "US" && /^[A-Z]{2}$/.test(c.adminCode) && c.population > 0)
  .map((c) => [c.name, c.adminCode, c.population])
  .sort((a, b) => b[2] - a[2]);

const out = path.join(process.cwd(), "lib/server/data/us-city-population.json");
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(rows));
console.log(`Wrote ${rows.length} US cities to ${path.relative(process.cwd(), out)}`);
