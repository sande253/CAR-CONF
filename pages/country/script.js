import { countries } from "/shared/js/catalog.js";
import { mergeState, readState } from "/shared/js/storage.js";

const state = readState();
document.body.classList.toggle("light-mode", state.theme === "light");

const grid = document.getElementById("countryGrid");
const themeToggle = document.getElementById("themeToggle");
const showMoreBtn = document.getElementById("showMoreBtn");

let showAll = false;
const initialDisplayCount = 8;

function renderCountries() {
  const displayCountries = showAll ? countries : countries.slice(0, initialDisplayCount);
  
  grid.innerHTML = displayCountries.map((country) => `
    <article class="country-card ${state.countryCode === country.code ? 'selected' : ''}" data-country="${country.code}">
      <div class="country-header">
        <div class="country-flag">
          <img src="/country/${country.flag}" alt="${country.name}" />
        </div>
        <h3>${country.name}</h3>
      </div>
      <div class="country-meta">
        <div class="country-meta-item">${country.currency}</div>
        <div class="country-meta-item">${country.inventory}</div>
        <div class="country-meta-item">${country.language}</div>
      </div>
    </article>
  `).join("");
  
  // Update show more button
  if (countries.length > initialDisplayCount) {
    showMoreBtn.style.display = showAll ? 'none' : 'flex';
  } else {
    showMoreBtn.style.display = 'none';
  }
}

grid.addEventListener("click", (event) => {
  const card = event.target.closest("[data-country]");
  if (!card) return;
  const country = countries.find((entry) => entry.code === card.dataset.country);
  mergeState({
    countryCode: country.code,
    language: country.language,
  });
  
  // Update selected state
  document.querySelectorAll('.country-card').forEach(c => c.classList.remove('selected'));
  card.classList.add('selected');
  
  // Navigate after a short delay to show selection
  setTimeout(() => {
    window.location.href = "/brands";
  }, 400);
});

showMoreBtn.addEventListener("click", () => {
  showAll = true;
  renderCountries();
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("light-mode") ? "dark" : "light";
  document.body.classList.toggle("light-mode", nextTheme === "light");
  mergeState({ theme: nextTheme });
});

renderCountries();
