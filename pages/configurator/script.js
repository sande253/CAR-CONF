import { ensureValidSelection, getBrand, getCountry, getModel, mergeState, readState, formatMoney, buildCopilotContext } from "/shared/js/storage.js";

const state = ensureValidSelection();
document.body.classList.toggle("light-mode", state.theme === "light");

const viewer = document.getElementById("vehicleViewer");
const placeholder = document.getElementById("stagePlaceholder");
const stageView = document.getElementById("stageView");
const toastEl = document.getElementById("toast");
const messagesEl = document.getElementById("messages");
const inputEl = document.getElementById("chatInput");
const sendBtn = document.getElementById("sendBtn");
const statusEl = document.getElementById("copilotStatus");
const memoryStrip = document.getElementById("memoryStrip");
const promptsEl = document.getElementById("suggestedPrompts");
const languageSelect = document.getElementById("languageSelect");

const colorMap = {
  "Baltic Grey Metallic": "#7d8798",
  "Diamond Black Crystal": "#232833",
  "Bright White": "#f3f4f6",
  "Earl Gray": "#86858b",
  "Black": "#17171b",
  "Ocean Green": "#2f6b60",
  "After Dark": "#1b1d24",
};

const tabs = ["Exterior", "Interior", "Performance", "Technology", "Safety", "Packages"];
const cameraModes = ["Exterior", "Interior", "360°", "Exploded view", "AR mode"];
const suggestedPrompts = [
  "Best family SUV under $50k",
  "Which trim has adaptive suspension?",
  "Compare AWD vs FWD",
  "Show available colors in matte finish",
  "Explain financing for this trim",
];

let runtimeState = {
  ...state,
  currentView: state.currentView || "exterior",
  currentTab: state.currentTab || "Exterior",
  zoomed: false,
  rotating: false,
  rotationTimer: null,
  chatHistory: state.chatHistory || [],
  providerStatus: "Copilot is ready.",
};

function getSelectedData() {
  return {
    country: getCountry(runtimeState.countryCode),
    brand: getBrand(runtimeState.brandSlug),
    model: getModel(runtimeState.modelId),
  };
}

function syncSession() {
  mergeState(runtimeState);
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toastEl.classList.remove("show"), 2200);
}

function setStatus(text) {
  runtimeState.providerStatus = text;
  statusEl.textContent = text;
}

function renderHeader() {
  const { brand, model } = getSelectedData();
  document.getElementById("configHeaderTitle").textContent = `${brand.name} ${model.name} experience`;
  document.getElementById("brandEyebrow").textContent = `${brand.name} · ${brand.badge}`;
  document.getElementById("vehicleTitle").textContent = model.name;
  document.getElementById("vehicleTrim").textContent = model.trim;
  document.getElementById("countryChip").textContent = runtimeState.countryCode;
}

function renderSelectors() {
  const { model, country } = getSelectedData();
  document.getElementById("colorSelector").innerHTML = model.colors.map((color) => `
    <button class="option-card ${runtimeState.exteriorColor === color ? "active" : ""}" data-color="${color}">
      <div class="swatch-row">
        <span class="swatch" style="background:${colorMap[color] || "#8b8f9c"}"></span>
        <span>${color}</span>
      </div>
    </button>
  `).join("");

  document.getElementById("materialSelector").innerHTML = model.materials.map((material) => `
    <button class="option-card ${runtimeState.interiorMaterial === material ? "active" : ""}" data-material="${material}">
      ${material}
    </button>
  `).join("");

  document.getElementById("environmentSelector").innerHTML = model.environments.map((environment) => `
    <button class="option-card ${runtimeState.environment === environment ? "active" : ""}" data-environment="${environment}">
      ${environment}
    </button>
  `).join("");

  document.getElementById("primarySpecs").innerHTML = `
    <div class="spec-item"><span>Transmission</span><strong>${model.category === "EV" ? "Single-speed automatic" : "8-Speed Automatic"}</strong></div>
    <div class="spec-item"><span>Drivetrain</span><strong>${model.drivetrain}</strong></div>
    <div class="spec-item"><span>Seating</span><strong>${model.seating}</strong></div>
    <div class="spec-item"><span>Powertrain</span><strong>${model.powertrain}</strong></div>
  `;

  document.getElementById("msrpValue").textContent = formatMoney(model.msrp, country.currency, country.locale);
  document.getElementById("financeValue").textContent = formatMoney(model.finance, country.currency, country.locale);
  document.getElementById("leaseValue").textContent = formatMoney(Math.round(model.msrp / 96), country.currency, country.locale);

  document.getElementById("specAccordion").innerHTML = `
    <div class="spec-item"><span>Horsepower</span><strong>${model.horsepower} hp</strong></div>
    <div class="spec-item"><span>Torque</span><strong>${model.torque}</strong></div>
    <div class="spec-item"><span>0–100</span><strong>${model.zero100}</strong></div>
    <div class="spec-item"><span>Availability</span><strong>${model.availability}</strong></div>
    <div class="spec-item"><span>Delivery</span><strong>${model.delivery}</strong></div>
    <div class="spec-item"><span>Regional market</span><strong>${country.name}</strong></div>
  `;
}

function renderTabs() {
  document.getElementById("topTabs").innerHTML = tabs.map((tab) => `
    <button class="tab-button ${runtimeState.currentTab === tab ? "active" : ""}" data-tab="${tab}">${tab}</button>
  `).join("");
}

function renderCameraControls() {
  document.getElementById("cameraControls").innerHTML = cameraModes.map((mode) => `
    <button class="option-card" data-camera="${mode}">${mode}</button>
  `).join("");
}

function renderHotspots() {
  const { model } = getSelectedData();
  const hotspotWrap = document.getElementById("stageHotspots");
  hotspotWrap.innerHTML = [
    { label: "Lighting", top: "20%", left: "62%" },
    { label: "Wheel design", top: "68%", left: "70%" },
    { label: "Aero line", top: "42%", left: "34%" },
  ].map((spot) => `
    <button class="hotspot" style="top:${spot.top};left:${spot.left}" data-hotspot="${spot.label}">
      ${spot.label}
    </button>
  `).join("");

  if (model.interactive3d) {
    placeholder.classList.add("hidden");
    viewer.style.display = "block";
  } else {
    viewer.style.display = "none";
    placeholder.classList.remove("hidden");
    placeholder.innerHTML = `
      <div class="stage-placeholder-card">
        <span class="eyebrow">${model.trim}</span>
        <h3>${model.name}</h3>
        <p>This premium prototype currently includes a live interactive 3D asset for the Jeep flagship flow. ${model.name} is still fully represented with AI sales context, trims, pricing, environments, and recommendation logic.</p>
      </div>
    `;
  }
}

function setStageEnvironment() {
  stageView.classList.remove("env-studio", "env-outdoor", "env-night");
  stageView.classList.add(`env-${runtimeState.environment}`);
}

function renderPrompts() {
  promptsEl.innerHTML = suggestedPrompts.map((prompt) => `
    <button class="chip" data-prompt="${prompt}">${prompt}</button>
  `).join("");
}

function renderLanguages() {
  const options = ["English (US)", "English (UK)", "French", "German", "Italian", "Japanese", "Hindi", "Arabic"];
  languageSelect.innerHTML = options.map((option) => `
    <option value="${option}" ${runtimeState.language === option ? "selected" : ""}>${option}</option>
  `).join("");
}

function renderMemory() {
  const pills = [
    `Country: ${getCountry(runtimeState.countryCode).name}`,
    `View: ${runtimeState.currentView}`,
    `Env: ${runtimeState.environment}`,
    `Color: ${runtimeState.exteriorColor}`,
  ];
  memoryStrip.innerHTML = pills.map((pill) => `<span class="memory-pill">${pill}</span>`).join("");
}

function appendBubble(text, role, extraClass = "") {
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${role} ${extraClass}`.trim();
  bubble.textContent = text;
  messagesEl.appendChild(bubble);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return bubble;
}

async function streamAssistantReply(text) {
  const bubble = appendBubble("", "assistant");
  for (let i = 0; i < text.length; i += 1) {
    bubble.textContent += text[i];
    if (i % 8 === 0) {
      await new Promise((resolve) => window.setTimeout(resolve, 8));
    }
  }
  return bubble;
}

function renderHistory() {
  const history = runtimeState.chatHistory || [];
  if (!history.length) return;
  messagesEl.innerHTML = "";
  history.slice(-8).forEach((item) => appendBubble(item.content, item.role === "user" ? "user" : "assistant"));
}

function buildCurrentContext() {
  const base = buildCopilotContext();
  return {
    ...base,
    environment: runtimeState.environment,
    language: runtimeState.language,
    name: `${base.brand} ${base.model} ${base.trim}`,
  };
}

function applyColorToModel() {
  if (!viewer.model) return;
  const hex = colorMap[runtimeState.exteriorColor] || "#7d8798";
  const rgba = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = rgba.map((value) => value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4)).concat(1);
  (viewer.model?.materials || []).forEach((material) => {
    if (/paint|body|car|roof/i.test(material.name)) {
      try {
        material.pbrMetallicRoughness.setBaseColorFactor(linear);
      } catch (error) {
      }
    }
  });
}

function resetViewerCamera() {
  viewer.cameraOrbit = "-32deg 76deg 12.4m";
  viewer.cameraTarget = "0m 0.62m 0m";
  viewer.fieldOfView = "24deg";
  viewer.jumpCameraToGoal?.();
  runtimeState.currentView = "exterior";
  renderMemory();
}

function applyCameraMode(modeLabel) {
  const mode = modeLabel.toLowerCase();
  if (mode.includes("interior")) {
    runtimeState.currentView = "interior";
    viewer.cameraOrbit = "0deg 82deg 5.4m";
    viewer.fieldOfView = "28deg";
    viewer.jumpCameraToGoal?.();
    showToast("Interior camera");
  } else if (mode.includes("360")) {
    runtimeState.currentView = "360";
    viewer.cameraOrbit = "0deg 76deg 13.8m";
    viewer.fieldOfView = "24deg";
    viewer.jumpCameraToGoal?.();
    showToast("360 view");
  } else if (mode.includes("exploded")) {
    showToast("Exploded view emphasis");
  } else if (mode.includes("ar")) {
    viewer.activateAR?.();
    showToast("Opening AR mode");
  } else {
    resetViewerCamera();
    showToast("Exterior camera");
  }
  syncSession();
}

function handleStageAction(action) {
  if (action === "rotate") {
    if (runtimeState.rotationTimer) {
      clearInterval(runtimeState.rotationTimer);
      runtimeState.rotationTimer = null;
      showToast("Rotation paused");
      return;
    }
    runtimeState.rotationTimer = window.setInterval(() => {
      const current = /^(-?\d+(?:\.\d+)?)deg\s+(\d+(?:\.\d+)?)deg\s+(\d+(?:\.\d+)?)m$/.exec(viewer.cameraOrbit || "-32deg 76deg 12.4m");
      if (!current) return;
      viewer.cameraOrbit = `${Number(current[1]) + 0.9}deg ${current[2]}deg ${current[3]}m`;
    }, 50);
    showToast("Rotation started");
  }
  if (action === "zoom") {
    runtimeState.zoomed = !runtimeState.zoomed;
    viewer.cameraOrbit = runtimeState.zoomed ? "-32deg 76deg 10.2m" : "-32deg 76deg 12.4m";
    viewer.fieldOfView = runtimeState.zoomed ? "20deg" : "24deg";
    viewer.jumpCameraToGoal?.();
    showToast(runtimeState.zoomed ? "Zoomed in" : "Zoom reset");
  }
  if (action === "fullscreen") {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => showToast("Fullscreen unavailable"));
    } else {
      document.exitFullscreen();
    }
  }
  if (action === "reset") {
    resetViewerCamera();
    showToast("Camera reset");
  }
  if (action === "screenshot") {
    viewer.toBlob?.({ idealAspect: true }).then((blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "premium-configurator-build.png";
      link.click();
      URL.revokeObjectURL(url);
      showToast("Screenshot exported");
    }).catch(() => showToast("Screenshot unavailable"));
  }
  if (action === "ar") {
    viewer.activateAR?.();
    showToast("AR launch requested");
  }
}

async function sendMessage(prompt) {
  const message = (prompt || inputEl.value).trim();
  if (!message || sendBtn.disabled) return;

  const priorHistory = runtimeState.chatHistory.slice(-8);
  appendBubble(message, "user");
  runtimeState.chatHistory.push({ role: "user", content: message });
  inputEl.value = "";
  sendBtn.disabled = true;
  setStatus("Copilot is responding...");
  const typing = appendBubble("Copilot is thinking...", "assistant", "typing");

  try {
    const response = await fetch("/api/copilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        currentColor: runtimeState.exteriorColor,
        currentView: runtimeState.currentView,
        history: priorHistory,
        context: buildCurrentContext(),
      }),
    });
    const payload = await response.json().catch(() => ({}));
    typing.remove();

    if (!response.ok) {
      throw new Error(payload.error || "Copilot request failed.");
    }

    (payload.actions || []).forEach((action) => {
      if (action.type === "set_view") {
        applyCameraMode(action.value === "360" ? "360°" : action.value);
      }
      if (action.type === "set_color") {
        runtimeState.exteriorColor = action.value;
        renderSelectors();
        applyColorToModel();
      }
    });

    await streamAssistantReply(payload.reply);
    runtimeState.chatHistory.push({ role: "assistant", content: payload.reply });
    setStatus(payload.provider === "groq" ? `Groq AI is live: ${payload.model}` : "Demo fallback is active.");
    syncSession();
    renderMemory();
  } catch (error) {
    typing.remove();
    appendBubble(error.message || "Copilot is temporarily unavailable.", "assistant");
    setStatus("Demo fallback is active.");
  } finally {
    sendBtn.disabled = false;
  }
}

function setupVoice() {
  const voiceBtn = document.getElementById("voiceBtn");
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    voiceBtn.addEventListener("click", () => showToast("Voice input is not supported in this browser"));
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  voiceBtn.addEventListener("click", () => {
    recognition.start();
    setStatus("Listening...");
  });

  recognition.addEventListener("result", (event) => {
    inputEl.value = event.results[0][0].transcript;
    setStatus(runtimeState.providerStatus);
  });

  recognition.addEventListener("end", () => {
    if (!sendBtn.disabled) setStatus(runtimeState.providerStatus);
  });
}

function attachEvents() {
  document.getElementById("themeToggle").addEventListener("click", () => {
    const nextTheme = document.body.classList.contains("light-mode") ? "dark" : "light";
    document.body.classList.toggle("light-mode", nextTheme === "light");
    runtimeState.theme = nextTheme;
    syncSession();
  });

  document.getElementById("colorSelector").addEventListener("click", (event) => {
    const card = event.target.closest("[data-color]");
    if (!card) return;
    runtimeState.exteriorColor = card.dataset.color;
    renderSelectors();
    applyColorToModel();
    renderMemory();
    syncSession();
  });

  document.getElementById("materialSelector").addEventListener("click", (event) => {
    const card = event.target.closest("[data-material]");
    if (!card) return;
    runtimeState.interiorMaterial = card.dataset.material;
    renderSelectors();
    renderMemory();
    syncSession();
  });

  document.getElementById("environmentSelector").addEventListener("click", (event) => {
    const card = event.target.closest("[data-environment]");
    if (!card) return;
    runtimeState.environment = card.dataset.environment;
    renderSelectors();
    setStageEnvironment();
    renderMemory();
    syncSession();
  });

  document.getElementById("cameraControls").addEventListener("click", (event) => {
    const card = event.target.closest("[data-camera]");
    if (!card) return;
    applyCameraMode(card.dataset.camera);
    renderMemory();
  });

  document.getElementById("topTabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-tab]");
    if (!button) return;
    runtimeState.currentTab = button.dataset.tab;
    renderTabs();
    syncSession();
  });

  document.querySelectorAll(".prompt-action").forEach((button) => {
    button.addEventListener("click", () => sendMessage(button.dataset.focus));
  });

  document.querySelector(".floating-controls").addEventListener("click", (event) => {
    const button = event.target.closest("[data-stage-action]");
    if (!button) return;
    handleStageAction(button.dataset.stageAction);
  });

  document.getElementById("stageHotspots").addEventListener("click", (event) => {
    const button = event.target.closest("[data-hotspot]");
    if (!button) return;
    showToast(`${button.dataset.hotspot} highlighted`);
  });

  promptsEl.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-prompt]");
    if (!chip) return;
    sendMessage(chip.dataset.prompt);
  });

  sendBtn.addEventListener("click", () => sendMessage());
  inputEl.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  languageSelect.addEventListener("change", () => {
    runtimeState.language = languageSelect.value;
    renderMemory();
    syncSession();
    showToast(`Language context set to ${languageSelect.value}`);
  });

  document.getElementById("saveBuildBtn").addEventListener("click", () => {
    syncSession();
    showToast("Configuration saved in this session");
  });

  document.getElementById("compareBtn").addEventListener("click", () => {
    window.location.href = "/models";
  });

  document.getElementById("shareBtn").addEventListener("click", async () => {
    const { brand, model } = getSelectedData();
    const shareText = `${brand.name} ${model.name} ${model.trim} · ${runtimeState.exteriorColor} · ${runtimeState.environment}`;
    try {
      await navigator.clipboard.writeText(shareText);
      showToast("Build summary copied");
    } catch (error) {
      showToast(shareText);
    }
  });
}

async function initializeStatus() {
  try {
    const response = await fetch("/health");
    const payload = await response.json().catch(() => ({}));
    if (payload.groq_enabled) {
      setStatus(`Groq AI is live: ${payload.groq_model}`);
    }
  } catch (error) {
  }
}

function initializeViewer() {
  viewer.addEventListener("load", applyColorToModel);
  resetViewerCamera();
  applyColorToModel();
}

function initialize() {
  renderHeader();
  renderSelectors();
  renderTabs();
  renderCameraControls();
  renderLanguages();
  renderPrompts();
  renderHotspots();
  renderMemory();
  renderHistory();
  setStageEnvironment();
  attachEvents();
  setupVoice();
  initializeStatus();
  initializeViewer();
}

initialize();
