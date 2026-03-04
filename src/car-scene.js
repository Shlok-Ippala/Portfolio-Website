import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { typeTitle } from './typewriter.js';

export function initCarScene() {
  // Scene setup
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  const sceneSection = document.getElementById('scene-section');
  const renderer = new THREE.WebGLRenderer({ alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setSize(window.innerWidth, window.innerHeight);
  sceneSection.appendChild(renderer.domElement);

  // Orbit controls so you can move the camera with your mouse
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = false; // Disabled until driver mode

  // Basic lighting so the model is visible
  const ambientLight = new THREE.AmbientLight(0xffffff, 1);
  scene.add(ambientLight);

  // Ground plane
  const groundGeometry = new THREE.CircleGeometry(20, 64);
  const groundMaterial = new THREE.MeshStandardMaterial({ color: '#1a1a1a' });
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -5;
  ground.position.z = 3;
  scene.add(ground);


  // Raycasting for interactions
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let steeringWheel = null;
  let isDragging = false;
  let isResetting = false;
  let previousMouseX = 0;
  const steeringSensitivity = 0.01;
  const maxSteerAngle = Math.PI / 2; // ±90 degrees

  // State management
  let carModel = null;
  let mode = 'showcase'; // 'showcase' | 'transitioning' | 'exiting' | 'driver'
  let transitionProgress = 0;
  const transitionSpeed = 0.02;
  const exitBtn = document.getElementById('exit-btn');

  // Project carousel
  const projectsOverlay = document.getElementById('projects-overlay');
  const projectsTrack = document.getElementById('projects-track');
  const cardWidth = window.innerWidth * 0.52; // 50vw card + 2vw gap
  let currentProjectIndex = 0;
  let carouselOffset = 0;
  const totalProjects = 3;

  // Showcase camera settings (orbiting view from afar)
  const showcaseDistance = 35;
  const showcaseHeight = 10;
  let showcaseAngle = 0;
  const showcaseRotationSpeed = 0.005;
  const showcaseTarget = new THREE.Vector3(0, 0, 3);

  // Driver camera settings (current cockpit view)
  const driverCameraPos = new THREE.Vector3(0, 1.5, 3);
  const driverTarget = new THREE.Vector3(0, 1, -3);

  // Transition start values (captured when click happens)
  const transitionStartPos = new THREE.Vector3();
  const transitionStartTarget = new THREE.Vector3();

  // Title overlay (DOM ref needed for show/hide on transitions)
  const titleOverlay = document.getElementById('title-overlay');
  typeTitle('title-text', ['Welcome!', 'Click on the car to drive and look at my projects'], { typeSpeeds: [50, 30], lineBreakDelay: 800 });

  // Load the model
  const loader = new GLTFLoader();
  loader.load('/Senna Car with Moveable Wheel.glb', (gltf) => {
    scene.add(gltf.scene);
    gltf.scene.rotation.y = Math.PI;
    console.log('Model loaded!');
    gltf.scene.position.set(0, -2, 10);
    carModel = gltf.scene;

    steeringWheel = gltf.scene.getObjectByName('pCylinder51_steeringWheel_0');
    console.log('Steering wheel found:', !!steeringWheel);

    // Set initial showcase camera position
    camera.position.set(showcaseDistance, showcaseHeight, 0);
    camera.lookAt(showcaseTarget);

    // Temporary: log the model's bounding box to understand its size
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    console.log('Center:', center);
    console.log('Size:', size);
    // Print all object names so we can find the steering wheel
    gltf.scene.traverse((child) => {
      console.log(child.name);
    });
  });

  // Click to transition into driver mode
  renderer.domElement.addEventListener('pointerdown', (event) => {
    if (mode === 'showcase' && carModel) {
      // Raycast to check if the car was clicked
      mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObject(carModel, true);

      if (intersects.length > 0) {
        mode = 'transitioning';
        transitionProgress = 0;
        transitionStartPos.copy(camera.position);
        transitionStartTarget.copy(showcaseTarget);
        titleOverlay.classList.add('hidden');
      }
      return;
    }

    // Steering wheel interaction (only in driver mode)
    if (mode !== 'driver' || !steeringWheel) return;

    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObject(steeringWheel, true);

    if (intersects.length > 0) {
      isDragging = true;
      previousMouseX = event.clientX;
    }
  });

  renderer.domElement.addEventListener('pointermove', (event) => {
    if (!isDragging || !steeringWheel) return;

    const deltaX = event.clientX - previousMouseX;
    const newRotation = steeringWheel.rotation.z + deltaX * steeringSensitivity;

    // Compute what carouselOffset would be and clamp to valid range
    const proposedOffset = currentProjectIndex + (newRotation / maxSteerAngle);
    const clampedOffset = THREE.MathUtils.clamp(proposedOffset, 0, totalProjects - 1);

    // Back-compute the allowed rotation from the clamped offset
    steeringWheel.rotation.z = (clampedOffset - currentProjectIndex) * maxSteerAngle;
    carouselOffset = clampedOffset;

    projectsTrack.style.transform = `translateX(-${carouselOffset * cardWidth}px)`;
    previousMouseX = event.clientX;
  });

  window.addEventListener('pointerup', () => {
    if (isDragging) {
      isDragging = false;
      isResetting = true;
      currentProjectIndex = THREE.MathUtils.clamp(Math.round(carouselOffset), 0, totalProjects - 1);
    }
  });

  // Exit button — return to showcase
  exitBtn.addEventListener('click', () => {
    if (mode !== 'driver') return;
    mode = 'exiting';
    transitionProgress = 0;
    transitionStartPos.copy(camera.position);
    transitionStartTarget.copy(driverTarget);
    exitBtn.classList.remove('visible');
    projectsOverlay.classList.remove('visible');

    // Reset carousel state
    currentProjectIndex = 0;
    carouselOffset = 0;
    projectsTrack.style.transform = 'translateX(0px)';
  });

  function animate() {
    requestAnimationFrame(animate);

    if (mode === 'showcase') {
      // Orbit the camera around the car
      showcaseAngle += showcaseRotationSpeed;
      camera.position.x = showcaseTarget.x + Math.cos(showcaseAngle) * showcaseDistance;
      camera.position.z = showcaseTarget.z + Math.sin(showcaseAngle) * showcaseDistance;
      camera.position.y = showcaseHeight;
      camera.lookAt(showcaseTarget);
    }

    if (mode === 'transitioning') {
      transitionProgress += transitionSpeed;
      const t = smoothstep(transitionProgress);

      camera.position.lerpVectors(transitionStartPos, driverCameraPos, t);

      const currentTarget = new THREE.Vector3();
      currentTarget.lerpVectors(transitionStartTarget, driverTarget, t);
      camera.lookAt(currentTarget);

      if (transitionProgress >= 1) {
        mode = 'driver';
        camera.position.copy(driverCameraPos);
        camera.lookAt(driverTarget);
        projectsOverlay.classList.add('visible');
        exitBtn.classList.add('visible');
      }
    }

    if (mode === 'exiting') {
      transitionProgress += transitionSpeed;
      const t = smoothstep(transitionProgress);

      const showcasePos = new THREE.Vector3(
        Math.cos(showcaseAngle) * showcaseDistance,
        showcaseHeight,
        Math.sin(showcaseAngle) * showcaseDistance
      );

      camera.position.lerpVectors(transitionStartPos, showcasePos, t);

      const currentTarget = new THREE.Vector3();
      currentTarget.lerpVectors(transitionStartTarget, showcaseTarget, t);
      camera.lookAt(currentTarget);

      if (transitionProgress >= 1) {
        mode = 'showcase';
        titleOverlay.classList.remove('hidden');
      }
    }

    if (isResetting && steeringWheel) {
      steeringWheel.rotation.z *= 0.9;
      carouselOffset += (currentProjectIndex - carouselOffset) * 0.1;
      projectsTrack.style.transform = `translateX(-${carouselOffset * cardWidth}px)`;

      if (Math.abs(steeringWheel.rotation.z) < 0.001 && Math.abs(carouselOffset - currentProjectIndex) < 0.001) {
        steeringWheel.rotation.z = 0;
        carouselOffset = currentProjectIndex;
        projectsTrack.style.transform = `translateX(-${carouselOffset * cardWidth}px)`;
        isResetting = false;
      }
    }

    renderer.render(scene, camera);
  }

  function smoothstep(t) {
    t = THREE.MathUtils.clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  animate();
}
