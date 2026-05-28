// Vehicle data
const vehicles = [
  {
    name: 'DODGE CHARGER DAYTONA',
    specs: ['670 HP', '0-100 IN 3.3S', 'AWD'],
    image: 'dodge'
  },
  {
    name: 'MASERATI GRECALE FOLGORE',
    specs: ['550 HP', '0-100 IN 4.1S', 'AWD'],
    image: 'maserati'
  },
  {
    name: 'OPEL ASTRA ELECTRIC',
    specs: ['213 HP', '320 KM RANGE', 'FWD'],
    image: 'opel'
  }
];

// Background slideshow with cinematic transitions
const slides = document.querySelectorAll('.slide');
let currentSlide = 0;

function nextSlide() {
  slides[currentSlide].classList.remove('active');
  currentSlide = (currentSlide + 1) % slides.length;
  slides[currentSlide].classList.add('active');
  
  // Update vehicle metadata
  updateVehicleMetadata(currentSlide);
}

// Update vehicle metadata
function updateVehicleMetadata(index) {
  const metadata = document.getElementById('vehicleMetadata');
  const vehicle = vehicles[index];
  
  metadata.style.opacity = '0';
  metadata.style.transform = 'translateX(40px)';
  
  setTimeout(() => {
    document.querySelector('.vehicle-name').textContent = vehicle.name;
    document.querySelector('.vehicle-specs').innerHTML = vehicle.specs.map((spec, i) => 
      i < vehicle.specs.length - 1 
        ? `<span class="spec-item">${spec}</span><span class="spec-divider">•</span>`
        : `<span class="spec-item">${spec}</span>`
    ).join('');
    
    metadata.style.opacity = '1';
    metadata.style.transform = 'translateX(0)';
  }, 300);
}

// Change slide every 6 seconds
setInterval(nextSlide, 6000);

// AI Prompts rotation
const aiPrompts = [
  'Show electric trims',
  'Compare AWD',
  'Best for families',
  'Open interior',
  'View financing',
  'Check availability'
];

let currentPromptIndex = 0;

function rotateAIPrompts() {
  const promptElements = document.querySelectorAll('.ai-prompt');
  
  promptElements.forEach((el, i) => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(20px)';
    
    setTimeout(() => {
      const newIndex = (currentPromptIndex + i) % aiPrompts.length;
      el.textContent = aiPrompts[newIndex];
      el.style.opacity = '1';
      el.style.transform = 'translateX(0)';
    }, 200 * i);
  });
  
  currentPromptIndex = (currentPromptIndex + 3) % aiPrompts.length;
}

// Rotate AI prompts every 5 seconds
setInterval(rotateAIPrompts, 5000);

// Language selector
const languageSelector = document.getElementById('languageSelector');
if (languageSelector) {
  languageSelector.addEventListener('change', (e) => {
    console.log('Language changed to:', e.target.value);
  });
}

// Parallax effect on mouse move
let mouseX = 0;
let mouseY = 0;
let currentX = 0;
let currentY = 0;

document.addEventListener('mousemove', (e) => {
  mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
  mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
});

function animateParallax() {
  currentX += (mouseX - currentX) * 0.05;
  currentY += (mouseY - currentY) * 0.05;
  
  // Apply parallax to different layers
  const lightRays = document.querySelector('.light-rays');
  if (lightRays) {
    lightRays.style.transform = `rotate(-15deg) translate(${currentX * 20}px, ${currentY * 20}px)`;
  }
  
  const metadata = document.querySelector('.vehicle-metadata');
  if (metadata) {
    metadata.style.transform = `translate(${currentX * 10}px, ${currentY * 10}px)`;
  }
  
  const aiPromptsEl = document.querySelector('.ai-prompts');
  if (aiPromptsEl) {
    aiPromptsEl.style.transform = `translateY(-50%) translate(${currentX * 15}px, ${currentY * 15}px)`;
  }
  
  requestAnimationFrame(animateParallax);
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  updateVehicleMetadata(0);
  animateParallax();
});
