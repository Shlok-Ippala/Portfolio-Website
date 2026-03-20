import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export function initExperienceScene() {
  const section = document.getElementById('experience-section');
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 0, 20);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  section.insertBefore(renderer.domElement, section.firstChild);

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, 1.0);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
  dirLight.position.set(10, 15, 10);
  scene.add(dirLight);

  const fillLight = new THREE.DirectionalLight(0x4466ff, 0.4);
  fillLight.position.set(-10, 5, -5);
  scene.add(fillLight);

  // Target X positions: evenly spaced
  const spread = 9;
  const offset = -4.7;
  const targetXPositions = [
    -spread * (2 / 3) + offset,
    0 + offset,
    spread * (2 / 3) + offset,
  ];

  // Animation settings
  const startX = -40;
  const rollSpeed = 0.18;
  const tyreCount = 3;
  const tyres = []; // sparse array, filled as models load
  let loadedCount = 0;
  let animationStarted = false;

  // Load tyre models — start off-screen left
  const loader = new GLTFLoader();
  const tyrePaths = ['/Soft Tyre.glb', '/Medium Tyre.glb', '/Hard Tyre.glb'];
  const tyreMeshNames = ['Object_16', 'Object_4', 'Object_10'];

  tyrePaths.forEach((path, i) => {
    loader.load(
      path,
      (gltf) => {
        const tyreModel = gltf.scene;
        tyreModel.scale.set(5, 5, 5);

        // Inner group: applies the facing rotation (Y 90°)
        const facingGroup = new THREE.Group();
        facingGroup.rotation.y = Math.PI / 2;
        facingGroup.add(tyreModel);

        // Outer group: handles position + rolling rotation (Z axis in world space)
        const rollGroup = new THREE.Group();
        rollGroup.position.set(startX, -2, 0);
        rollGroup.add(facingGroup);

        const box = new THREE.Box3().setFromObject(rollGroup);
        const size = box.getSize(new THREE.Vector3());
        const actualRadius = Math.max(size.y, size.z) / 2;

        tyreModel.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        tyres[i] = {
          mesh: rollGroup,
          rollTarget: tyreModel.getObjectByName(tyreMeshNames[i]),
          targetX: targetXPositions[i],
          currentX: startX,
          stopped: false,
          radius: actualRadius,
        };
        scene.add(rollGroup);
        loadedCount++;
      },
      undefined,
      (error) => {
        console.error(`Failed to load tyre ${i} (${path}):`, error);
      }
    );
  });

  // Experience cards — hidden until tyre stops
  const cards = document.querySelectorAll('.experience-card');

  function animate() {
    requestAnimationFrame(animate);

    if (animationStarted && loadedCount === tyreCount) {
      for (let i = 0; i < tyreCount; i++) {
        const tyre = tyres[i];
        if (!tyre || tyre.stopped) continue;

        tyre.currentX += rollSpeed;

        if (tyre.currentX >= tyre.targetX) {
          tyre.currentX = tyre.targetX;
          tyre.stopped = true;

          // Show corresponding card when tyre stops
          if (cards[i]) {
            cards[i].classList.add('visible');
          }
        }

        tyre.mesh.position.x = tyre.currentX;

        // Rolling rotation — applied to tyreModel on its local Z axis
        const distanceTraveled = tyre.currentX - startX;
        tyre.rollTarget.rotation.x = distanceTraveled / tyre.radius;
      }
    }

    renderer.render(scene, camera);
  }

  // Scroll trigger
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting && !animationStarted) {
        animationStarted = true;
      }
    });
  }, { threshold: 0.3 });

  observer.observe(section);

  // Resize handler
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  animate();
}
