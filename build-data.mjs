import fs from "fs";
import { geoContains, geoArea } from "d3-geo";
const P = "d3-celestial-0.7.35/package/data/", O = "/mnt/user-data/outputs/ridi/data.js";
const r = f => JSON.parse(fs.readFileSync(P + f)), n = x => +x.toFixed(2);
const all = r("stars.8.json").features, names = r("starnames.json");
const old = new Function(fs.readFileSync(O, "utf8") + ";return SKY_DATA")();
old.stars = all.filter(f => f.properties.mag <= 7.5).map(f => [...f.geometry.coordinates.map(n), f.properties.mag, n(+f.properties.bv || 0)]);
old.starNames = all.filter(f => f.properties.mag <= 2.6 && names[f.id]?.name).map(f => [names[f.id].name, ...f.geometry.coordinates]);
// Sample the real Milky Way contours: weight = how many brightness levels contain the point
const levels = r("mw.json").features.map(f => {
  if (geoArea(f) > 2 * Math.PI) f.geometry.coordinates.forEach(p => p.forEach(q => q.reverse()));
  return f;
});
old.milky = [];
for (let dec = -88; dec <= 88; dec += 2) for (let ra = -180; ra < 180; ra += 2 / Math.cos(dec * Math.PI / 180)) {
  const w = levels.filter(f => geoContains(f, [ra, dec])).length;
  if (w) old.milky.push([n(ra), dec, w]);
}
fs.writeFileSync(O, "// From d3-celestial (BSD-3). J2000 [RA deg, Dec deg, ...]\nvar SKY_DATA=" + JSON.stringify(old) + ";\n");
console.log(old.stars.length, old.starNames.length, old.milky.length, levels.length);
