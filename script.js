const statusEl = document.getElementById('status');
const updatedEl = document.getElementById('updated');
const cityInput = document.getElementById('city-input');
const form = document.getElementById('location-form');
const useLocationBtn = document.getElementById('use-location');

const temperatureEl = document.getElementById('temperature');
const feelsLikeEl = document.getElementById('feels-like');
const conditionEl = document.getElementById('condition');
const locationEl = document.getElementById('location-name');
const humidityEl = document.getElementById('humidity');
const windEl = document.getElementById('wind');
const precipEl = document.getElementById('precip');
const directionEl = document.getElementById('direction');

const WEATHER_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Heavy drizzle',
  56: 'Freezing drizzle',
  57: 'Heavy freezing drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Heavy freezing rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Light showers',
  81: 'Rain showers',
  82: 'Violent rain showers',
  85: 'Snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Thunderstorm with heavy hail'
};

function setStatus(message, tone = 'info') {
  if (!statusEl) return;
  const palette = {
    info: '#4b5563',
    success: '#059669',
    error: '#dc2626'
  };
  statusEl.textContent = message || '';
  statusEl.style.color = palette[tone] || palette.info;
}

function formatWindDirection(degrees) {
  if (typeof degrees !== 'number') return '—';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(degrees / 45) % 8;
  return `${dirs[idx]} ${Math.round(degrees)}°`;
}

function describeWeather(code) {
  return WEATHER_CODES[code] || 'Condition unknown';
}

async function geocodeCity(query) {
  // Request several matches so we can pick a good candidate (helps with cities like Chennai).
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Geocoding failed');
  const data = await res.json();
  if (!data.results || !data.results.length) throw new Error('No matching locations');

  // Prefer the most populated match; fall back to the first result.
  const match = data.results.reduce((best, item) => {
    const candidatePop = typeof item.population === 'number' ? item.population : 0;
    const bestPop = typeof best.population === 'number' ? best.population : 0;
    return candidatePop > bestPop ? item : best;
  }, data.results[0]);

  return {
    latitude: match.latitude,
    longitude: match.longitude,
    name: `${match.name}${match.admin1 ? ', ' + match.admin1 : ''}${match.country ? ', ' + match.country : ''}`
  };
}

async function fetchWeather(coords) {
  const { latitude, longitude, name } = coords;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,wind_speed_10m,wind_direction_10m,weather_code&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Weather request failed');
  const data = await res.json();
  if (!data.current) throw new Error('No weather data available');
  updateUI(data.current, name);
}

function updateUI(current, place) {
  const temp = typeof current.temperature_2m === 'number' ? Math.round(current.temperature_2m) : '—';
  const feels = typeof current.apparent_temperature === 'number' ? Math.round(current.apparent_temperature) : '—';
  const humidity = typeof current.relative_humidity_2m === 'number' ? `${Math.round(current.relative_humidity_2m)}%` : '—';
  const precip = typeof current.precipitation === 'number' ? `${current.precipitation.toFixed(1)} mm` : '—';
  const wind = typeof current.wind_speed_10m === 'number' ? `${Math.round(current.wind_speed_10m)} km/h` : '—';
  const direction = formatWindDirection(current.wind_direction_10m);

  temperatureEl.textContent = `${temp}°`;
  feelsLikeEl.textContent = `${feels}°`;
  humidityEl.textContent = humidity;
  precipEl.textContent = precip;
  windEl.textContent = wind;
  directionEl.textContent = direction;
  conditionEl.textContent = describeWeather(current.weather_code);
  locationEl.textContent = place || 'Your location';

  updatedEl.textContent = new Date(current.time || Date.now()).toLocaleString();
  setStatus('');
}

async function handleCitySearch(event) {
  event.preventDefault();
  const query = cityInput.value.trim();
  if (!query) return setStatus('Enter a city to search.', 'info');
  try {
    setStatus('Searching for city…');
    const coords = await geocodeCity(query);
    setStatus('Fetching weather…');
    await fetchWeather(coords);
    setStatus('Loaded latest conditions.', 'success');
  } catch (err) {
    console.error(err);
    setStatus(err.message || 'Unable to fetch weather right now.', 'error');
  }
}

function handleGeolocation() {
  if (!navigator.geolocation) {
    setStatus('Geolocation not supported on this device.', 'error');
    return;
  }
  setStatus('Locating you…');
  navigator.geolocation.getCurrentPosition(async position => {
    const { latitude, longitude } = position.coords;
    try {
      await fetchWeather({ latitude, longitude, name: 'Current location' });
      setStatus('Loaded weather for your spot.', 'success');
    } catch (err) {
      console.error(err);
      setStatus('Unable to load your local weather.', 'error');
    }
  }, () => {
    setStatus('Location blocked. Use manual search instead.', 'error');
  });
}

function init() {
  form.addEventListener('submit', handleCitySearch);
  useLocationBtn.addEventListener('click', handleGeolocation);
  // Load a friendly default so the UI is not empty.
  geocodeCity('London').then(coords => fetchWeather(coords)).catch(() => setStatus('Enter a city to begin.'));
}

init();
