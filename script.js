const GEOCODING_BASE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_BASE_URL = 'https://api.open-meteo.com/v1/forecast';
const LAST_CITY_KEY = 'lastSearchedCity';

const WEATHER_CODE_LABELS = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Slight snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  80: 'Rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm'
};

const form = document.getElementById('search-form');
const cityInput = document.getElementById('city-input');
const searchBtn = document.getElementById('search-btn');
const statusEl = document.getElementById('status-message');
const currentWeatherEl = document.getElementById('current-weather');
const forecastGridEl = document.getElementById('forecast-grid');

function getWeatherLabel(code) {
  return WEATHER_CODE_LABELS[code] || 'Variable conditions';
}

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

function setLoading(isLoading) {
  searchBtn.disabled = isLoading;
  cityInput.disabled = isLoading;
}

async function findCity(name) {
  const url = `${GEOCODING_BASE_URL}?name=${encodeURIComponent(name)}&count=1&language=en&format=json`;
  let response;

  try {
    response = await fetch(url);
  } catch {
    throw new Error('Network problem while looking up the city. Please check your connection.');
  }

  if (!response.ok) {
    throw new Error('Network problem while reaching the city service.');
  }

  const data = await response.json();
  if (!data.results || data.results.length === 0) {
    throw new Error(`City not found for "${name}". Try another city name.`);
  }

  const topMatch = data.results[0];
  return {
    name: topMatch.name,
    country: topMatch.country || '',
    latitude: topMatch.latitude,
    longitude: topMatch.longitude
  };
}

async function getWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: 'temperature_2m,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    forecast_days: '5',
    timezone: 'auto'
  });

  let response;
  try {
    response = await fetch(`${FORECAST_BASE_URL}?${params.toString()}`);
  } catch {
    throw new Error('Network problem while fetching weather data. Please try again.');
  }

  if (!response.ok) {
    throw new Error('Network problem while loading the forecast.');
  }

  return response.json();
}

function renderWeather(cityInfo, weatherData) {
  currentWeatherEl.textContent = '';
  forecastGridEl.textContent = '';

  const cityHeading = document.createElement('h2');
  cityHeading.className = 'current-city';
  cityHeading.textContent = cityInfo.country
    ? `${cityInfo.name}, ${cityInfo.country}`
    : cityInfo.name;

  const tempEl = document.createElement('p');
  tempEl.className = 'current-temp';
  const currentTemp = Math.round(weatherData.current.temperature_2m);
  tempEl.textContent = `${currentTemp}°C`;

  const conditionEl = document.createElement('p');
  conditionEl.className = 'current-condition';
  conditionEl.textContent = getWeatherLabel(weatherData.current.weather_code);

  currentWeatherEl.append(cityHeading, tempEl, conditionEl);

  const dates = weatherData.daily.time;
  const maxTemps = weatherData.daily.temperature_2m_max;
  const minTemps = weatherData.daily.temperature_2m_min;
  const codes = weatherData.daily.weather_code;

  dates.forEach((dateStr, index) => {
    const card = document.createElement('article');
    card.className = 'forecast-card';

    const dateEl = document.createElement('p');
    dateEl.className = 'forecast-date';
    const parsedDate = new Date(`${dateStr}T00:00:00`);
    dateEl.textContent = parsedDate.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });

    const labelEl = document.createElement('p');
    labelEl.className = 'forecast-label';
    labelEl.textContent = getWeatherLabel(codes[index]);

    const tempsEl = document.createElement('p');
    tempsEl.className = 'forecast-temps';
    tempsEl.textContent = `High: ${Math.round(maxTemps[index])}°C · Low: ${Math.round(minTemps[index])}°C`;

    card.append(dateEl, labelEl, tempsEl);
    forecastGridEl.appendChild(card);
  });
}

async function handleCitySearch(rawCity) {
  const trimmed = rawCity.trim();
  if (!trimmed) {
    setStatus('Please enter a city name before searching.', true);
    return;
  }

  setLoading(true);
  setStatus('Loading weather data...', false);

  try {
    const cityInfo = await findCity(trimmed);
    const weatherData = await getWeather(cityInfo.latitude, cityInfo.longitude);
    renderWeather(cityInfo, weatherData);
    localStorage.setItem(LAST_CITY_KEY, cityInfo.name);
    setStatus(`Showing current weather and 5-day forecast for ${cityInfo.name}.`, false);
  } catch (error) {
    currentWeatherEl.textContent = '';
    forecastGridEl.textContent = '';
    setStatus(error.message || 'Network problem occurred.', true);
  } finally {
    setLoading(false);
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  handleCitySearch(cityInput.value);
});

const savedCity = localStorage.getItem(LAST_CITY_KEY);
if (savedCity) {
  cityInput.value = savedCity;
  handleCitySearch(savedCity);
}
