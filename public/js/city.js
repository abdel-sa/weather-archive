// City page: reads ?topic=<City>, shows video placeholder, chart, date picker and hour slider.

const els = {
  topicError: document.getElementById('topic-error'),
  topicErrorText: document.getElementById('topic-error-text'),
  content: document.getElementById('city-content'),
  cityName: document.getElementById('city-name'),
  dateInput: document.getElementById('date-input'),
  dayList: document.getElementById('day-list'),
  dateError: document.getElementById('date-error'),
  hourSlider: document.getElementById('hour-slider'),
  hourLabel: document.getElementById('hour-label'),
  hourStrip: document.getElementById('hour-strip'),
  valueTemp: document.getElementById('value-temp'),
  valueHumidity: document.getElementById('value-humidity'),
  valuePressure: document.getElementById('value-pressure'),
};

const state = {
  city: null,
  days: [],          // [{ date, available }]
  weather: null,     // data of the selected day (or null)
  hour: null,        // selected hour (or null)
};

let chart = null;

// ---------- Helpers ----------

function formatHour (hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}

function parseIsoDate (isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatDay (isoDate) {
  return parseIsoDate(isoDate).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

function formatLongDate (isoDate) {
  return parseIsoDate(isoDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function availableHours () {
  return state.weather ? state.weather.hours.map(entry => entry.hour) : [];
}

function valuesForHour (hour) {
  return state.weather.hours.find(entry => entry.hour === hour);
}

// Finds the closest available hour. "direction" (+1 / -1) decides which side
// is checked first, so moving the slider can jump over missing hours.
function nearestAvailableHour (target, direction) {
  const hours = availableHours();
  for (let offset = 0; offset < 24; offset++) {
    const first = target + offset * direction;
    const second = target - offset * direction;
    if (hours.includes(first)) return first;
    if (hours.includes(second)) return second;
  }
  return null;
}

function showDateError (message) {
  els.dateError.textContent = message;
}

function clearDateError () {
  els.dateError.textContent = '';
}

// ---------- Chart ----------

function createChart () {
  const labels = Array.from({ length: 24 }, (_, hour) => formatHour(hour));

  // Bigger point for the selected hour
  const pointRadius = context => (context.dataIndex === state.hour ? 7 : 3);
  const pointHoverRadius = context => (context.dataIndex === state.hour ? 8 : 5);

  chart = new Chart(document.getElementById('weather-chart'), {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Temperature (°C)',
          data: [],
          borderColor: '#e4572e',
          backgroundColor: '#e4572e',
          yAxisID: 'yTemp',
          tension: 0.3,
          pointRadius,
          pointHoverRadius,
        },
        {
          label: 'Humidity (%)',
          data: [],
          borderColor: '#2b7bd6',
          backgroundColor: '#2b7bd6',
          yAxisID: 'yHumidity',
          tension: 0.3,
          pointRadius,
          pointHoverRadius,
        },
        {
          label: 'Pressure (hPa)',
          data: [],
          borderColor: '#5b6b7f',
          backgroundColor: '#5b6b7f',
          borderDash: [6, 4],
          yAxisID: 'yPressure',
          tension: 0.3,
          pointRadius,
          pointHoverRadius,
        },
      ],
    },
    options: {
      locale: 'en-GB', // same number format as the rest of the page
      responsive: true,
      maintainAspectRatio: false,
      spanGaps: false, // missing hours are shown as gaps
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'bottom', labels: { usePointStyle: true } },
      },
      scales: {
        x: {
          title: { display: true, text: 'Hour' },
        },
        // One y-axis per measurement, coloured like its line
        yTemp: {
          position: 'left',
          title: { display: true, text: '°C', color: '#e4572e' },
          ticks: { color: '#e4572e' },
        },
        yHumidity: {
          position: 'right',
          min: 0,
          max: 100,
          title: { display: true, text: '%', color: '#2b7bd6' },
          ticks: { color: '#2b7bd6' },
          grid: { drawOnChartArea: false },
        },
        yPressure: {
          position: 'right',
          title: { display: true, text: 'hPa', color: '#5b6b7f' },
          ticks: { color: '#5b6b7f' },
          grid: { drawOnChartArea: false },
        },
      },
    },
  });
}

function updateChartData () {
  const byHour = Array(24).fill(null);
  if (state.weather) {
    state.weather.hours.forEach(entry => { byHour[entry.hour] = entry; });
  }
  chart.data.datasets[0].data = byHour.map(entry => (entry ? entry.temperature : null));
  chart.data.datasets[1].data = byHour.map(entry => (entry ? entry.humidity : null));
  chart.data.datasets[2].data = byHour.map(entry => (entry ? entry.pressure : null));
  chart.update();
}

function highlightHourInChart () {
  if (state.hour === null) {
    chart.setActiveElements([]);
    chart.tooltip.setActiveElements([], { x: 0, y: 0 });
  } else {
    const active = chart.data.datasets.map((_, datasetIndex) => ({ datasetIndex, index: state.hour }));
    chart.setActiveElements(active);
    chart.tooltip.setActiveElements(active, { x: 0, y: 0 });
  }
  chart.update();
}

// ---------- Hour slider ----------

function renderHourStrip () {
  const hours = availableHours();
  els.hourStrip.innerHTML = '';
  for (let hour = 0; hour < 24; hour++) {
    const cell = document.createElement('span');
    cell.className = 'hour-cell';
    if (!hours.includes(hour)) cell.classList.add('missing');
    if (hour === state.hour) cell.classList.add('selected');
    cell.title = hours.includes(hour) ? formatHour(hour) : `${formatHour(hour)} - no data`;
    els.hourStrip.appendChild(cell);
  }
}

function selectHour (hour) {
  state.hour = hour;

  if (hour === null) {
    els.hourLabel.textContent = '--:--';
    els.valueTemp.textContent = '–';
    els.valueHumidity.textContent = '–';
    els.valuePressure.textContent = '–';
  } else {
    const values = valuesForHour(hour);
    els.hourSlider.value = hour;
    els.hourLabel.textContent = formatHour(hour);
    els.valueTemp.textContent = `${values.temperature.toFixed(1)} °C`;
    els.valueHumidity.textContent = `${values.humidity} %`;
    els.valuePressure.textContent = `${values.pressure.toFixed(1)} hPa`;
  }

  renderHourStrip();
  highlightHourInChart();
}

function onSliderInput () {
  const wanted = Number(els.hourSlider.value);
  const direction = state.hour === null || wanted >= state.hour ? 1 : -1;
  selectHour(nearestAvailableHour(wanted, direction));
}

// ---------- Date picker ----------

function renderDayList () {
  els.dayList.innerHTML = '';
  state.days.forEach(day => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'day';
    button.textContent = formatDay(day.date);
    button.disabled = !day.available;
    button.title = day.available ? formatLongDate(day.date) : `${formatLongDate(day.date)} - no data`;
    if (state.weather && state.weather.date === day.date) {
      button.classList.add('selected');
      button.setAttribute('aria-pressed', 'true');
    } else {
      button.setAttribute('aria-pressed', 'false');
    }
    button.addEventListener('click', () => selectDate(day.date));
    els.dayList.appendChild(button);
  });
}

async function selectDate (isoDate) {
  els.dateInput.value = isoDate;
  clearDateError();

  const first = state.days[0].date;
  const last = state.days[state.days.length - 1].date;

  if (!isoDate) {
    state.weather = null;
    showDateError('Please select a date.');
  } else if (isoDate < first || isoDate > last) {
    state.weather = null;
    showDateError(`The archive only covers ${formatLongDate(first)} to ${formatLongDate(last)}. Please choose a date in this range.`);
  } else {
    state.weather = await WeatherData.getWeatherData(state.city, isoDate);
    if (!state.weather) {
      showDateError(`Sorry, there is no weather data for ${formatLongDate(isoDate)}. Please choose another day.`);
    }
  }

  els.hourSlider.disabled = !state.weather;
  renderDayList();
  updateChartData();

  // Keep the selected hour if possible, otherwise jump to the closest one
  const startHour = state.hour === null ? 12 : state.hour;
  selectHour(state.weather ? nearestAvailableHour(startHour, 1) : null);
}

// ---------- Page setup ----------

function showTopicError (message) {
  els.topicErrorText.textContent = message;
  els.topicError.hidden = false;
  els.content.hidden = true;
  document.title = 'City not found · The Weather Archive';
}

async function init () {
  const topic = new URLSearchParams(window.location.search).get('topic');

  if (!topic || !topic.trim()) {
    showTopicError('No city was selected. Please search for a city on the start page.');
    return;
  }

  state.city = await WeatherData.resolveCity(topic);
  if (!state.city) {
    showTopicError(`Sorry, "${topic}" is not part of The Weather Archive. Please choose a city from the list on the start page.`);
    return;
  }

  document.title = `${state.city} · The Weather Archive`;
  els.cityName.textContent = state.city;
  els.content.hidden = false;

  state.days = await WeatherData.getArchiveDays(state.city);
  els.dateInput.min = state.days[0].date;
  els.dateInput.max = state.days[state.days.length - 1].date;

  createChart();

  els.dateInput.addEventListener('change', () => selectDate(els.dateInput.value));
  els.hourSlider.addEventListener('input', onSliderInput);

  // Start with the most recent day that has data
  const latest = [...state.days].reverse().find(day => day.available);
  if (latest) {
    selectDate(latest.date);
  } else {
    showDateError('There is no weather data for this city yet.');
  }
}

init();
