// Search with autocomplete on the start page.
// Only cities from the list can be chosen. Keyboard: Arrow Up/Down, Enter, Escape.

const form = document.getElementById('search-form');
const input = document.getElementById('city-input');
const list = document.getElementById('city-list');
const errorText = document.getElementById('search-error');

let allCities = [];
let matches = [];      // cities currently shown in the list
let activeIndex = -1;  // highlighted entry (-1 = none)

// ---------- List rendering ----------

function findMatches (query) {
  const q = query.trim().toLowerCase();
  if (!q) return allCities;
  const startsWith = allCities.filter(city => city.toLowerCase().startsWith(q));
  const contains = allCities.filter(city => !city.toLowerCase().startsWith(q) && city.toLowerCase().includes(q));
  return [...startsWith, ...contains];
}

function renderList () {
  list.innerHTML = '';

  if (matches.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'suggestion-empty';
    empty.textContent = 'No matching city';
    list.appendChild(empty);
  }

  matches.forEach((city, index) => {
    const item = document.createElement('li');
    item.id = `city-option-${index}`;
    item.className = 'suggestion';
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', index === activeIndex ? 'true' : 'false');
    item.textContent = city;

    // mousedown instead of click, so the input does not lose focus first
    item.addEventListener('mousedown', event => {
      event.preventDefault();
      chooseCity(city);
    });
    list.appendChild(item);
  });

  if (activeIndex >= 0) {
    input.setAttribute('aria-activedescendant', `city-option-${activeIndex}`);
    document.getElementById(`city-option-${activeIndex}`).scrollIntoView({ block: 'nearest' });
  } else {
    input.removeAttribute('aria-activedescendant');
  }
}

function openList () {
  matches = findMatches(input.value);
  activeIndex = -1;
  renderList();
  list.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function closeList () {
  list.hidden = true;
  activeIndex = -1;
  input.setAttribute('aria-expanded', 'false');
  input.removeAttribute('aria-activedescendant');
}

function moveHighlight (step) {
  if (list.hidden) {
    openList();
  }
  if (matches.length === 0) return;
  activeIndex = (activeIndex + step + matches.length) % matches.length;
  renderList();
}

// ---------- Selection and submit ----------

function chooseCity (city) {
  input.value = city;
  clearError();
  closeList();
}

function showError (message) {
  errorText.textContent = message;
  input.setAttribute('aria-invalid', 'true');
}

function clearError () {
  errorText.textContent = '';
  input.removeAttribute('aria-invalid');
}

async function submitSearch () {
  const city = await WeatherData.resolveCity(input.value);

  if (!input.value.trim()) {
    showError('Please enter a city name.');
    input.focus();
    return;
  }
  if (!city) {
    showError('Please choose a city from the list.');
    openList();
    input.focus();
    return;
  }

  window.location.href = `city.html?topic=${encodeURIComponent(city)}`;
}

// ---------- Events ----------

input.addEventListener('input', () => {
  clearError();
  openList();
});

input.addEventListener('focus', openList);

input.addEventListener('blur', closeList);

input.addEventListener('keydown', event => {
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault();
      moveHighlight(1);
      break;
    case 'ArrowUp':
      event.preventDefault();
      moveHighlight(-1);
      break;
    case 'Enter':
      // Enter on a highlighted entry selects it, otherwise the form is submitted
      if (!list.hidden && activeIndex >= 0) {
        event.preventDefault();
        chooseCity(matches[activeIndex]);
      }
      break;
    case 'Escape':
      closeList();
      break;
  }
});

form.addEventListener('submit', event => {
  event.preventDefault();
  closeList();
  submitSearch();
});

// ---------- Start ----------

WeatherData.getCities().then(cities => {
  allCities = cities;
});
