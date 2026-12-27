// Edit these to change the observing place, time or years.
var CONFIG = {
  name: "Ridi", place: "Dhaka, Bangladesh",
  latitude: 23.8103, longitude: 90.4125, elevation: 10,   // degrees, degrees, metres
  hour: 21, minute: 0, utcOffset: 6, zone: "Bangladesh Standard Time",
  month: 12, day: 27, firstYear: 2007
};
// The latest birthday that has arrived (in the observing zone); grows by itself every year
(function () {
  const n = new Date(Date.now() + CONFIG.utcOffset * 3600e3);
  const arrived = n.getUTCMonth() + 1 > CONFIG.month || (n.getUTCMonth() + 1 === CONFIG.month && n.getUTCDate() >= CONFIG.day);
  CONFIG.lastYear = n.getUTCFullYear() - (arrived ? 0 : 1);
})();
