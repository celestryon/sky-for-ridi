// Run: node verify.js   (checks every configured year)
const A = require("./vendor/astronomy.browser.min.js");
const fs = require("fs"), vm = require("vm");
vm.runInThisContext(fs.readFileSync(__dirname + "/data.js", "utf8"));
vm.runInThisContext(fs.readFileSync(__dirname + "/config.js", "utf8"));
require("./sky.js");
let failed = 0;
for (let y = CONFIG.firstYear; y <= CONFIG.lastYear; y++) {
  const s = Sky.compute(A, SKY_DATA, CONFIG, y);
  const all = [s.moon, s.sun, s.polaris, ...s.planets, ...s.stars];
  const ok = all.every(o => Number.isFinite(o.alt) && Number.isFinite(o.az))
    && Math.abs(s.polaris.alt - CONFIG.latitude) < 1   // Polaris sits near your latitude
    && s.sun.alt < -18;                                // fully dark at this hour
  if (!ok) failed++;
  console.log(y, ok ? "OK  " : "FAIL", `Moon ${s.moon.phase} ${Math.round(s.moon.lit * 100)}% alt ${s.moon.alt.toFixed(1)}`,
    "| up:", s.planets.filter(p => p.alt > 0).map(p => p.name).join(", "));
}
process.exit(failed ? 1 : 0);
