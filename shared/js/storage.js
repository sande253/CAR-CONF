import { brands, countries, models } from "/shared/js/catalog.js";

const STORAGE_KEY = "luxury-configurator-state-v3";

const defaultState = {
  theme: "dark",
  countryCode: "US",
  brandSlug: "jeep",
  modelId: "jeep-grand-cherokee",
  exteriorColor: "Baltic Grey Metallic",
  interiorMaterial: "Global Black Nappa Leather",
  environment: "studio",
  currentView: "exterior",
  currentTab: "Exterior",
  language: "English (US)",
  chatHistory: [],
};

export function readState() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultState, ...JSON.parse(raw) } : { ...defaultState };
  } catch (error) {
    return { ...defaultState };
  }
}

export function writeState(state) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  return state;
}

export function mergeState(partial) {
  const next = { ...readState(), ...partial };
  writeState(next);
  return next;
}

export function getCountry(code) {
  return countries.find((country) => country.code === code) || countries[0];
}

export function getBrand(slug) {
  return brands.find((brand) => brand.slug === slug) || brands[0];
}

export function getModel(modelId) {
  return models.find((model) => model.id === modelId) || models[0];
}

export function getModelsForBrand(brandSlug) {
  return models.filter((model) => model.brand === brandSlug);
}

export function getBrandsForCountry(countryCode) {
  const country = getCountry(countryCode);
  return brands.filter((brand) => country.brands.includes(brand.slug) && models.some((model) => model.brand === brand.slug));
}

export function ensureValidSelection() {
  const state = readState();
  const availableBrands = getBrandsForCountry(state.countryCode);
  const brandExists = availableBrands.some((brand) => brand.slug === state.brandSlug);
  const selectedBrand = brandExists ? state.brandSlug : availableBrands[0]?.slug || "jeep";
  const brandModels = getModelsForBrand(selectedBrand);
  const modelExists = brandModels.some((model) => model.id === state.modelId);
  const selectedModel = modelExists ? state.modelId : brandModels[0]?.id || "jeep-grand-cherokee";
  const resolvedModel = getModel(selectedModel);

  return mergeState({
    brandSlug: selectedBrand,
    modelId: selectedModel,
    exteriorColor: resolvedModel.colors.includes(state.exteriorColor) ? state.exteriorColor : resolvedModel.colors[0],
    interiorMaterial: resolvedModel.materials.includes(state.interiorMaterial) ? state.interiorMaterial : resolvedModel.materials[0],
    environment: resolvedModel.environments.includes(state.environment) ? state.environment : resolvedModel.environments[0],
    language: getCountry(state.countryCode).language,
  });
}

export function formatMoney(amount, currency = "USD", locale = "en-US") {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch (error) {
    return `$${Number(amount).toLocaleString()}`;
  }
}

export function buildCopilotContext() {
  const state = ensureValidSelection();
  const country = getCountry(state.countryCode);
  const brand = getBrand(state.brandSlug);
  const model = getModel(state.modelId);

  return {
    name: `${brand.name} ${model.name} ${model.trim}`,
    brand: brand.name,
    model: model.name,
    trim: model.trim,
    msrp: model.msrp,
    finance_estimate: model.finance,
    towing_capacity_lbs: model.towing,
    transmission: model.category === "EV" ? "Single-speed automatic" : "8-Speed Automatic",
    drivetrain: model.drivetrain,
    seating: model.seating,
    powertrain: model.powertrain,
    sunroof: "A panoramic roof package is available on selected premium trims where noted in the experience.",
    country: country.name,
    currency: country.currency,
    language: state.language,
    environment: state.environment,
    available_colors: model.colors,
    available_materials: model.materials,
  };
}
