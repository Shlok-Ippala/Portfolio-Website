import { initCarScene } from './car-scene.js';
import { initExperienceScene } from './experience-scene.js';

initCarScene();
initExperienceScene();

// Scroll reveal animations
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
}, { threshold: 0.15 });

document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

// 3D Skills Carousel
(function () {
  const cards = document.querySelectorAll('#skills-track .skill-card');
  const count = cards.length;
  const radius = 150;
  let angle = 0;
  const speed = 0.003;
  let paused = false;

  const carousel = document.getElementById('skills-carousel');

  function updateCarousel() {
    for (let i = 0; i < count; i++) {
      const theta = angle + (i / count) * Math.PI * 2;
      const x = Math.sin(theta) * radius;
      const z = Math.cos(theta) * radius;
      const scale = 1;
      const opacity = (z + radius) / (2 * radius) * 0.8 + 0.2;

      const rotateY = theta * (180 / Math.PI);
      cards[i].style.transform = `translate(-50%, -50%) translateX(${x}px) translateZ(${z}px) rotateY(${rotateY}deg)`;
      cards[i].style.opacity = opacity;
      cards[i].style.zIndex = Math.round(z + radius);
    }
    angle += speed;
    requestAnimationFrame(updateCarousel);
  }

  updateCarousel();
})();

// Quattro sprite animation
(function () {
  const img = document.getElementById('quattro-anim');
  const frames = ['/Quattro frame 3.png', '/Quattro frame 2.png', '/Quattro.png'];
  let frameIndex = 0;

  // Preload frames
  frames.forEach((src) => { new Image().src = src; });

  setInterval(() => {
    frameIndex = (frameIndex + 1) % frames.length;
    img.src = frames[frameIndex];
  }, 150);
})();

// Nav background on scroll
const nav = document.getElementById('main-nav');
window.addEventListener('scroll', () => {
  if (window.scrollY > 50) {
    nav.classList.add('scrolled');
  } else {
    nav.classList.remove('scrolled');
  }
});
