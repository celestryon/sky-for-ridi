const $ = id => document.getElementById(id);
const canvas = $("sky"), ctx = canvas.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let cache = new Map();
const sky = y => {
  if (!cache.has(y)) { if (cache.size > 3) cache.clear(); cache.set(y, Sky.compute(Astronomy, SKY_DATA, CONFIG, y)); }
  return cache.get(y);
};
// Where the viewer is looking (degrees). Starts south-east, toward Orion.
const view = { az: 120, alt: 36, fov: 115 };
let dirty = true;
const redraw = () => dirty = true;
let from, to, start = 0;

const compass = az => ["N","NE","E","SE","S","SW","W","NW"][Math.round(az / 45) % 8];
const dateText = y => `${CONFIG.day} ${new Date(2000, CONFIG.month - 1).toLocaleString("en", { month: "long" })} ${y}`;

// Picker values are in the configured zone
const shift = d => new Date(d.getTime() + CONFIG.utcOffset * 3600e3);
const inputValue = d => shift(d).toISOString().slice(0, 16);
let live = false;

const isToday = () => { const n = new Date(); return n.getMonth() + 1 === CONFIG.month && n.getDate() === CONFIG.day; };

function show(key) { // a birthday year, or a Date
  // A birthday evening that hasn't reached 9 PM yet shows the present moment instead
  if (!(key instanceof Date) && Date.UTC(key, CONFIG.month - 1, CONFIG.day, CONFIG.hour - CONFIG.utcOffset, CONFIG.minute) > Date.now()) key = new Date();
  const custom = key instanceof Date, year = custom ? null : key;
  from = to || sky(key); to = custom ? Sky.compute(Astronomy, SKY_DATA, CONFIG, key) : sky(key);
  const local = shift(to.date);
  const day = custom ? local.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : dateText(year);
  const hour = custom ? local.getUTCHours() : CONFIG.hour, minute = custom ? local.getUTCMinutes() : CONFIG.minute;
  $("moment").value = inputValue(to.date);
  $("now").setAttribute("aria-pressed", live); start = performance.now(); redraw();
  const s = to, m = s.moon;
  const up = s.planets.filter(p => p.alt > 0);
  $("date").textContent = day; $("shown").textContent = local.getUTCFullYear(); const y = local.getUTCFullYear();
  const birthday = local.getUTCMonth() + 1 === CONFIG.month && local.getUTCDate() === CONFIG.day;
  if (!custom || birthday) $("year").value = y;
  const t = `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
  $("when").textContent = `${t}, ${CONFIG.zone}, ${CONFIG.place}` + (live ? " (live)" : "") +
    (s.sun.alt > -.8 ? ". The Sun is up, so stars would be hidden." : s.sun.alt > -12 ? ". Twilight: only brighter objects show." : "");
  $("moon").textContent = `${m.phase}, ${Math.round(m.lit * 100)}% lit. ` +
    (m.alt > 0 ? `${Math.round(m.alt)}° up in the ${compass(m.az)}.` : "Below the horizon at this hour.");
  $("planets").innerHTML = s.planets.map(p => `<li><button data-name="${p.name}" ${p.alt > 0 ? "" : "disabled"}><b>${p.name}${p.mag > 5.5 ? " (needs optics)" : ""}</b><span>${
    p.alt > 0 ? `${Math.round(p.alt)}° ${compass(p.az)}` : "below horizon"}</span></button></li>`).join("");
  canvas.setAttribute("aria-label", `Drag or use arrow keys to look around. Night sky on ${day}. Planets above the horizon: ${up.map(p => p.name).join(", ") || "none"}.`);
  const age = y - CONFIG.firstYear;
  // "Happy Birthday" only when the viewer's own calendar says it is that day
  const special = !birthday ? null
    : age === 0 ? [`The day ${CONFIG.name} was born`, "The evening the sky gained one more reason to shine."]
    : isToday() && y === new Date().getFullYear() ? [`Happy Birthday, ${CONFIG.name} ❤️`, "This one is today’s sky, and it’s yours."]
    : [`One of ${CONFIG.name}’s precious birthdays`, `The year she turned ${age}.`];
  $("special").hidden = !special;
  if (special) { $("special").children[0].textContent = special[0]; $("special").children[1].textContent = special[1]; }
}

// Soft glow sprite, reused for the Milky Way and bright stars
function sprite(rgb) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(.35, `rgba(${rgb},.45)`); r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c;
}
const mist = sprite("150,170,230"), halo = sprite("215,225,255");
const tint = bv => bv < 0 ? "#b7ccff" : bv < .4 ? "#e4ecff" : bv < .8 ? "#fff6dd" : bv < 1.3 ? "#ffdfae" : "#ffc295";

function draw(now) {
  requestAnimationFrame(draw);
  if (!to || (!dirty && now - start > 1500)) return;
  dirty = false;
  const dpr = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  $("fov").textContent = `FOV ${Math.round(view.fov)}°`;
  let k = still ? 1 : Math.min(1, (now - start) / 1400); k = k * k * (3 - 2 * k);

  // Stereographic view toward (view.az, view.alt)
  const D = Math.PI / 180, A = view.az * D, H = view.alt * D;
  const sA = Math.sin(A), cA = Math.cos(A), sH = Math.sin(H), cH = Math.cos(H);
  const S = Math.max(w, h * .9) / (4 * Math.tan(view.fov * D / 4));
  const project = v => {
    const n = Math.hypot(v[0], v[1], v[2]) || 1, E = v[0] / n, N = v[1] / n, U = v[2] / n;
    const X = E * cA - N * sA, Y = -(E * sA + N * cA) * sH + U * cH, Z = (E * sA + N * cA) * cH + U * sH;
    if (Z < -.3) return null;
    const x = w / 2 + 2 * S * X / (1 + Z), y = h / 2 - 2 * S * Y / (1 + Z);
    return x > -60 && x < w + 60 && y > -60 && y < h + 60 ? { x, y, up: U >= 0 } : { x, y, up: false };
  };
  const at = (a, b) => k === 1 ? project(b.v) : project([0, 1, 2].map(i => a.v[i] + (b.v[i] - a.v[i]) * k));
  const circle = (x, y, r, color) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = color; ctx.fill(); };
  const glow = (img, p, r, alpha) => { ctx.globalAlpha = alpha; ctx.drawImage(img, p.x - r, p.y - r, 2 * r, 2 * r); ctx.globalAlpha = 1; };

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  const sunAlt = to.sun.alt;
  bg.addColorStop(0, sunAlt > -.8 ? "#1d4376" : "#030614"); bg.addColorStop(1, sunAlt > -.8 ? "#5c83b5" : sunAlt > -12 ? "#3a3f73" : "#14224d");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = "lighter";
  to.milky.forEach((m, i) => { const p = at(from.milky[i], m); if (p && p.up) glow(mist, p, S * .06, .018 * m.w); });
  to.stars.forEach((s, i) => {
    const p = at(from.stars[i], s);
    if (!p || !p.up) return;
    const size = Math.max(.7, Math.pow(10, -.13 * s.mag) * 4.6);
    ctx.globalAlpha = Math.max(.3, Math.min(1, (8.2 - s.mag) / 4));
    if (size < 1.8) { ctx.fillStyle = tint(s.bv); ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size); }
    else circle(p.x, p.y, size / 1.6, tint(s.bv));
    ctx.globalAlpha = 1;
    if (s.mag < 2) glow(halo, p, size * 4, .55);
  });
  ctx.globalCompositeOperation = "source-over";

  if ($("figures").checked) {
    ctx.strokeStyle = "#d8b46a70"; ctx.lineWidth = 1; ctx.beginPath();
    to.lines.forEach((con, i) => con.forEach((line, j) => {
      let last = null;
      line.forEach((pt, n) => {
        const p = at(from.lines[i][j][n], pt);
        if (p && last && (p.up || last.up)) { ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); }
        last = p;
      });
    }));
    ctx.stroke();
  }

  // Labels never overlap: the first one to claim a space wins
  const taken = [[w / 2 - 200, 0, w / 2 + 200, $("special").hidden ? 92 : 165]]; // keep clear of the date
  const label = (s, x, y, color, font) => {
    ctx.font = font; ctx.textAlign = "center";
    const half = ctx.measureText(s).width / 2 + 3, box = [x - half, y - 14, x + half, y + 4];
    if (taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return;
    taken.push(box);
    ctx.lineWidth = 3; ctx.strokeStyle = "#030614cc"; ctx.strokeText(s, x, y);
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  };

  const su = at(from.sun, to.sun);
  if (su && su.up) { glow(halo, su, 60, .9); circle(su.x, su.y, 11, "#ffe9a8"); label("Sun", su.x, su.y + 30, "#fff3cf", "400 16px Jost, sans-serif"); }
  const m = at(from.moon, to.moon);
  if (m && m.up) {
    const mv = to.moon.v, here = project(mv), sun = project(mv.map((q, i) => q + .02 * to.sun.v[i]));
    const r = Math.max(11, S / 55), lit = to.moon.lit;
    glow(halo, m, r * 4, .5 * lit);
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(Math.atan2(sun.y - here.y, sun.x - here.x));
    circle(0, 0, r, "#26304f");
    ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    ctx.ellipse(0, 0, r * Math.abs(1 - 2 * lit), r, 0, Math.PI / 2, -Math.PI / 2, lit < .5);
    ctx.fillStyle = "#fff3cf"; ctx.fill(); ctx.restore();
    label("Moon", m.x, m.y + r + 18, "#fff3cf", "400 16px Jost, sans-serif");
  }
  to.planets.forEach((b, i) => {
    const p = at(from.planets[i], b);
    if (!p || !p.up) return;
    const r = b.mag > 5.5 ? 2.5 : 5;
    glow(halo, p, r * 3.5, .5); circle(p.x, p.y, r, b.name === "Mars" ? "#ff9b76" : "#ffd98a");
    label(b.name, p.x, p.y - 11, "#ffd98a", "400 16px Jost, sans-serif");
  });
  to.starNames.forEach((s, i) => {
    const p = at(from.starNames[i], s);
    if (p && p.up) label(s.name, p.x, p.y + 18, "#eef1ff", "300 13px Jost, sans-serif");
  });
  if ($("figures").checked) to.names.forEach((c, i) => {
    const p = at(from.names[i], c);
    if (p && p.up) label(c.name, p.x, p.y, "#e2c78c", "italic 600 18px 'Cormorant Garamond', Georgia, serif");
  });

  // Ground: in this projection the horizon is an exact circle
  const t = Math.max(H, .005), hr = 2 * S / Math.sin(t), hy = h / 2 - 2 * S / Math.tan(t);
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.arc(w / 2, hy, hr, 0, 2 * Math.PI);
  ctx.fillStyle = "#02040cf2"; ctx.fill("evenodd");
  ctx.beginPath(); ctx.arc(w / 2, hy, hr, 0, 2 * Math.PI); ctx.strokeStyle = "#d8b46a88"; ctx.lineWidth = 1.2; ctx.stroke();
  ["N","NE","E","SE","S","SW","W","NW"].forEach((c, i) => {
    const p = project([Math.sin(i * 45 * D), Math.cos(i * 45 * D), 0]);
    if (p) label(c, p.x, p.y + 20, "#d8b46a", "400 15px Jost, sans-serif");
  });
}

// Look around: drag, arrow keys, wheel, pinch
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function look(daz, dalt, zoom = 1) {
  view.az = (view.az + daz + 360) % 360; view.alt = clamp(view.alt + dalt, 0, 89);
  view.fov = clamp(view.fov * zoom, 40, 150); redraw();
}
const touches = new Map();
const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); };
canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, e); };
canvas.onpointerup = canvas.onpointercancel = e => touches.delete(e.pointerId);
canvas.onpointermove = e => {
  const old = touches.get(e.pointerId);
  if (!old) return;
  if (touches.size > 1) {
    const before = spread(); touches.set(e.pointerId, e); look(0, 0, before / (spread() || 1));
  } else {
    const deg = view.fov / Math.max(canvas.clientWidth, canvas.clientHeight);
    touches.set(e.pointerId, e); look((old.clientX - e.clientX) * deg, (e.clientY - old.clientY) * deg);
  }
};
canvas.addEventListener("wheel", e => { e.preventDefault(); look(0, 0, Math.exp(e.deltaY * .001)); }, { passive: false });
canvas.onkeydown = e => {
  const move = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5], "+": [0, 0, .9], "-": [0, 0, 1.1] }[e.key];
  if (move) { e.preventDefault(); look(...move); }
};
$("planets").onclick = e => {
  const b = e.target.closest("button"), p = b && to.planets.find(x => x.name === b.dataset.name);
  if (p) { view.az = p.az; view.alt = clamp(p.alt, 0, 89); redraw(); }
};
$("figures").onchange = redraw;
addEventListener("resize", redraw);
document.fonts.ready.then(redraw);
$("info").open = innerWidth > 800;

// Reference location, from config.js
const deg = (v, plus, minus) => `${Math.abs(v).toFixed(4)}° ${v < 0 ? minus : plus}`;
$("where").textContent = `📍 Earth, ${CONFIG.place}, ${CONFIG.elevation} m`;
$("coords").textContent = `${deg(CONFIG.latitude, "N", "S")}, ${deg(CONFIG.longitude, "E", "W")}`;

const slider = $("year");
slider.min = CONFIG.firstYear; slider.max = CONFIG.lastYear;
slider.oninput = () => { live = false; show(+slider.value); };
$("moment").onfocus = () => $("moment").max = inputValue(new Date());
$("moment").onchange = () => {
  const t = Date.parse($("moment").value + "Z") - CONFIG.utcOffset * 3600e3;
  if (Number.isNaN(t)) return;
  live = false;
  const min = Date.parse($("moment").min + "Z") - CONFIG.utcOffset * 3600e3;
  show(new Date(Math.max(min, Math.min(t, Date.now())))); // never past the present
};
$("now").onclick = () => { live = true; show(new Date()); };
setInterval(() => { if (live) show(new Date()); }, 30000);
$("first").textContent = `Return to ${CONFIG.firstYear}`;
$("last").textContent = `Jump to ${CONFIG.lastYear}`;
$("first").onclick = () => { live = false; show(CONFIG.firstYear); };
$("last").onclick = () => { live = false; show(CONFIG.lastYear); };
$("enter").onclick = () => { $("intro").classList.add("gone"); $("main").inert = false; show(CONFIG.firstYear); slider.focus({ preventScroll: true }); };
$("finish").onclick = () => { $("wish").textContent = isToday() ? `Happy Birthday, ${CONFIG.name} ❤️` : `For ${CONFIG.name} ❤️`; $("closing").hidden = false; $("main").inert = true; $("back").focus(); };
$("back").onclick = () => { $("closing").hidden = true; $("main").inert = false; };
show(CONFIG.firstYear);
requestAnimationFrame(draw);
