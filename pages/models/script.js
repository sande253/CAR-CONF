import { getBrand, getModelsForBrand, mergeState, readState, formatMoney } from "/shared/js/storage.js";

const state = readState();
document.body.classList.toggle("light-mode", state.theme === "light");

const themeToggle = document.getElementById("themeToggle");
const brand = getBrand(state.brandSlug);
const brandTitle = document.getElementById("brandTitle");
const brandMeta = document.getElementById("brandMeta");
const modelCarousel = document.getElementById("modelCarousel");
const filterWrap = document.getElementById("recommendationFilters");

brandTitle.textContent = `${brand.name} model lineup`;
brandMeta.textContent = `${brand.family} · ${brand.badge} · curated recommendations`;

const allModels = getModelsForBrand(brand.slug);
let activeFilter = "All";

const filters = ["All", "Most fuel efficient", "Best for city driving", "Best off-road", "Best luxury package"];

function matchesFilter(model) {
  if (activeFilter === "All") return true;
  return model.intelligence.some((item) => item.toLowerCase() === activeFilter.toLowerCase());
}

function renderFilters() {
  filterWrap.className = "chip-row recommendation-filters";
  filterWrap.innerHTML = filters.map((filter) => `
    <button class="chip" data-filter="${filter}" ${filter === activeFilter ? 'style="border-color:#2d3f8f"' : ""}>${filter}</button>
  `).join("");
}

function renderModels() {
  const visible = allModels.filter(matchesFilter);
  modelCarousel.innerHTML = visible.map((model) => `
    <article class="model-card" data-model="${model.id}">
      <div class="model-card-top">
        <span class="eyebrow">${model.trim}</span>
        <h2>${model.name}</h2>
        <p>${model.hero}. ${model.powertrain}. ${model.delivery} delivery timeline.</p>
        <div class="chip-row">
          <span class="chip">${model.category}</span>
          <span class="chip">${model.availability}</span>
          <span class="chip">${formatMoney(model.msrp)}</span>
        </div>
      </div>
      <div class="model-bottom">
        <div class="stat-grid">
          <div class="stat"><strong>${model.horsepower} hp</strong><span>Horsepower</span></div>
          <div class="stat"><strong>${model.torque}</strong><span>Torque</span></div>
          <div class="stat"><strong>${model.zero100}</strong><span>0–100</span></div>
          <div class="stat"><strong>${model.drivetrain}</strong><span>Drivetrain</span></div>
          <div class="stat"><strong>${model.seating}</strong><span>Seating</span></div>
          <div class="stat"><strong>${model.delivery}</strong><span>Delivery</span></div>
        </div>
        <div class="chip-row">
          ${model.intelligence.map((item) => `<span class="chip">${item}</span>`).join("")}
        </div>
        <button class="primary-button">Open Configurator</button>
      </div>
    </article>
  `).join("");
}

filterWrap.addEventListener("click", (event) => {
  const chip = event.target.closest("[data-filter]");
  if (!chip) return;
  activeFilter = chip.dataset.filter;
  renderFilters();
  renderModels();
});

modelCarousel.addEventListener("click", (event) => {
  const card = event.target.closest("[data-model]");
  if (!card) return;
  const model = allModels.find((entry) => entry.id === card.dataset.model);
  mergeState({
    modelId: model.id,
    exteriorColor: model.colors[0],
    interiorMaterial: model.materials[0],
    environment: model.environments[0],
  });
  window.location.href = "/configurator";
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("light-mode") ? "dark" : "light";
  document.body.classList.toggle("light-mode", nextTheme === "light");
  mergeState({ theme: nextTheme });
});

renderFilters();
renderModels();
