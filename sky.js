// Astronomy only (no page code), shared by the website and verify.js.
(function (g) {
  const PLANETS = ["Mercury","Venus","Mars","Jupiter","Saturn","Uranus","Neptune"];
  const RAD = Math.PI / 180;

  function compute(A, data, cfg, year, refraction = "normal") {
    // "year" may also be a Date, for any other moment
    const date = year instanceof Date ? year : new Date(Date.UTC(year, cfg.month - 1, cfg.day, cfg.hour - cfg.utcOffset, cfg.minute));
    const time = A.MakeTime(date);
    const obs = new A.Observer(cfg.latitude, cfg.longitude, cfg.elevation);
    const rot = A.Rotation_EQJ_HOR(time, obs);
    // J2000 vector -> altitude, azimuth and an east/north/up unit vector
    const horizon = v => {
      const s = A.HorizonFromVector(A.RotateVector(rot, v), refraction);
      const c = Math.cos(s.lat * RAD);
      return { alt: s.lat, az: s.lon, v: [c * Math.sin(s.lon * RAD), c * Math.cos(s.lon * RAD), Math.sin(s.lat * RAD)] };
    };
    const fixed = (ra, dec) => horizon(new A.Vector(
      Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD), time));
    const body = name => {
      const eq = A.Equator(name, time, obs, false, true); // topocentric J2000
      return Object.assign({ name, mag: A.Illumination(name, time).mag }, horizon(eq.vec));
    };
    const angle = A.MoonPhase(time);
    const phases = ["New Moon","Waxing crescent","First quarter","Waxing gibbous","Full Moon","Waning gibbous","Last quarter","Waning crescent"];
    const moon = Object.assign(body("Moon"), {
      phase: phases[Math.floor(((angle + 22.5) % 360) / 45)],
      lit: A.Illumination("Moon", time).phase_fraction
    });
    return {
      year, date, moon, sun: body("Sun"), planets: PLANETS.map(body),
      stars: data.stars.map(([ra, dec, mag, bv]) => Object.assign(fixed(ra, dec), { mag, bv })),
      lines: data.lines.map(con => con.map(line => line.map(([ra, dec]) => fixed(ra, dec)))),
      names: data.names.map(([name, ra, dec]) => Object.assign(fixed(ra, dec), { name })),
      starNames: data.starNames.map(([name, ra, dec]) => Object.assign(fixed(ra, dec), { name })),
      milky: data.milky.map(([ra, dec, w]) => Object.assign(fixed(ra, dec), { w })),
      polaris: fixed(37.9546, 89.2641)
    };
  }
  g.Sky = { compute };
})(typeof window === "undefined" ? globalThis : window);
