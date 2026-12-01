// Data layer for The Weather Archive.
//
// Everything the UI needs comes from the functions in this file.
// For the draft they return deterministic dummy data. Later they will be
// replaced by fetch() calls to the API (Lambda + RDS Postgres + Redis),
// e.g. GET /api/cities, GET /api/cities/:city/dates, GET /api/cities/:city/weather?date=...
// The functions are already async, so the UI code will not need to change.

const CITIES = [
  { name: 'Vienna',    baseTemp: 9,  baseHumidity: 70 },
  { name: 'Berlin',    baseTemp: 7,  baseHumidity: 75 },
  { name: 'Paris',     baseTemp: 10, baseHumidity: 74 },
  { name: 'London',    baseTemp: 10, baseHumidity: 80 },
  { name: 'Rome',      baseTemp: 15, baseHumidity: 68 },
  { name: 'Madrid',    baseTemp: 13, baseHumidity: 55 },
  { name: 'Prague',    baseTemp: 6,  baseHumidity: 74 },
  { name: 'Amsterdam', baseTemp: 9,  baseHumidity: 82 },
  { name: 'Budapest',  baseTemp: 9,  baseHumidity: 70 },
  { name: 'Warsaw',    baseTemp: 5,  baseHumidity: 76 },
];

const ARCHIVE_DAYS = 14;

// ---------- Helpers ----------

// Turns a string into a 32-bit number (FNV-1a hash).
function hashString (text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// Small seeded random number generator (mulberry32).
// The same seed always gives the same sequence -> stable dummy data.
function createRandom (seedText) {
  let seed = hashString(seedText);
  return function random () {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Formats a Date as "YYYY-MM-DD" in local time.
function toIsoDate (date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function round (value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function findCity (name) {
  if (!name) return null;
  const query = name.trim().toLowerCase();
  return CITIES.find(city => city.name.toLowerCase() === query) || null;
}

// ---------- Dummy availability ----------

// The archive covers the last 14 complete days (yesterday and before).
function archiveDates () {
  const dates = [];
  const today = new Date();
  for (let i = ARCHIVE_DAYS; i >= 1; i--) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    dates.push(toIsoDate(day));
  }
  return dates;
}

// Roughly every 5th day has no data (e.g. webcam was offline).
function isDateAvailable (cityName, isoDate) {
  return hashString(`${cityName}|${isoDate}|day`) % 5 !== 0;
}

// Roughly every 6th hour is missing within an available day.
function isHourAvailable (cityName, isoDate, hour) {
  return hashString(`${cityName}|${isoDate}|${hour}`) % 6 !== 0;
}

// ---------- Dummy weather values ----------

function generateHour (city, isoDate, hour, dayShift) {
  const random = createRandom(`${city.name}|${isoDate}|${hour}|values`);

  // Daily cycle: coldest around 04:00, warmest around 15:00.
  const cycle = Math.sin(((hour - 9) / 24) * 2 * Math.PI);

  const temperature = city.baseTemp + dayShift.temp + 5 * cycle + (random() - 0.5);
  const humidity = city.baseHumidity + dayShift.humidity - 15 * cycle + (random() - 0.5) * 4;
  const pressure = 1013 + dayShift.pressure + (hour / 23) * dayShift.pressureTrend + (random() - 0.5) * 0.6;

  return {
    hour,
    temperature: round(temperature, 1),
    humidity: Math.round(Math.min(100, Math.max(20, humidity))),
    pressure: round(pressure, 1),
  };
}

// ---------- Public API (to be replaced by real API calls) ----------

// Returns the list of all city names.
async function getCities () {
  return CITIES.map(city => city.name);
}

// Returns the canonical city name, or null if the city is unknown.
async function resolveCity (name) {
  const city = findCity(name);
  return city ? city.name : null;
}

// Returns all days of the archive window with an "available" flag.
// Example: [{ date: '2026-11-17', available: true }, ...]
async function getArchiveDays (cityName) {
  const city = findCity(cityName);
  if (!city) return [];
  return archiveDates().map(date => ({
    date,
    available: isDateAvailable(city.name, date),
  }));
}

// Returns the hourly mean values for one city and day.
// Missing hours are not included in "hours".
// Returns null if there is no data for that day.
async function getWeatherData (cityName, isoDate) {
  const city = findCity(cityName);
  if (!city || !archiveDates().includes(isoDate) || !isDateAvailable(city.name, isoDate)) {
    return null;
  }

  const dayRandom = createRandom(`${city.name}|${isoDate}|day-values`);
  const dayShift = {
    temp: (dayRandom() - 0.5) * 8,
    humidity: (dayRandom() - 0.5) * 12,
    pressure: (dayRandom() - 0.5) * 20,
    pressureTrend: (dayRandom() - 0.5) * 8,
  };

  const hours = [];
  for (let hour = 0; hour < 24; hour++) {
    if (isHourAvailable(city.name, isoDate, hour)) {
      hours.push(generateHour(city, isoDate, hour, dayShift));
    }
  }

  return {
    city: city.name,
    date: isoDate,
    hours,
    videoUrl: null, // will be provided by the VideoService later
  };
}

// Make the API available to the other scripts.
window.WeatherData = {
  getCities,
  resolveCity,
  getArchiveDays,
  getWeatherData,
};
