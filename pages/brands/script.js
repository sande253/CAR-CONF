import { getBrand, getBrandsForCountry, getCountry, mergeState, readState } from "/shared/js/storage.js";

const state = readState();
document.body.classList.toggle("light-mode", state.theme === "light");

const themeToggle = document.getElementById("themeToggle");
const rail = document.getElementById("brandRail");
const marketTitle = document.getElementById("marketTitle");
const marketMeta = document.getElementById("marketMeta");
const country = getCountry(state.countryCode);
const availableBrands = getBrandsForCountry(state.countryCode);

marketTitle.textContent = `${country.name} showroom brands`;
marketMeta.textContent = `${country.inventory} · ${country.regulation} · ${country.currency}`;

function renderBrands() {
  const logoMap = {
    'jeep': 'jeep.png',
    'dodge': 'dodge.png',
    'ram': 'ram.png',
    'peugeot': 'peugeot.png',
    'citroen': 'citroen.png',
    'maserati': 'maserati.png',
    'alfa-romeo': 'alfa.png',
    'fiat': 'Fiat.png',
    'chrysler': 'chrysler.png',
    'opel': 'opel.png',
    'vauxhall': 'Vauxhall.png',
    'ds': 'ds.png',
    'abarth': 'Abarth.png',
    'lancia': 'Lancia-Logo.png',
    'leapmotor': 'Leapmotor.png'
  };

  rail.innerHTML = availableBrands.map((brand) => `
    <article class="brand-card" data-brand="${brand.slug}">
      <div class="brand-logo-container">
        <img src="/logos/${logoMap[brand.slug] || 'jeep.png'}" alt="${brand.name}" class="brand-logo">
      </div>
      <span class="eyebrow">${brand.badge}</span>
      <h2>${brand.name}</h2>
      <p>${brand.summary}</p>
      <div class="brand-card-bottom">
        <div class="chip-row">
          <span class="chip">${brand.family}</span>
          <span class="chip">AI summary ready</span>
          <span class="chip">Localized lineup</span>
        </div>
        <button class="primary-button">Enter showroom</button>
      </div>
    </article>
  `).join("");
}

rail.addEventListener("click", (event) => {
  const card = event.target.closest("[data-brand]");
  if (!card) return;
  const brand = getBrand(card.dataset.brand);
  mergeState({ brandSlug: brand.slug });
  window.location.href = "/models";
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("light-mode") ? "dark" : "light";
  document.body.classList.toggle("light-mode", nextTheme === "light");
  mergeState({ theme: nextTheme });
});

renderBrands();
