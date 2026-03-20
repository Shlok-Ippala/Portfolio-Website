import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { typeTitle } from './typewriter.js';

export function initCarScene() {
  // Scene setup
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  const sceneSection = document.getElementById('scene-section');
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  sceneSection.appendChild(renderer.domElement);

  // Post-processing
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  renderPass.clearAlpha = 0;
  composer.addPass(renderPass);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.4, 0.3, 0.85
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
  dirLight.position.set(10, 15, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 60;
  dirLight.shadow.camera.left = -20;
  dirLight.shadow.camera.right = 20;
  dirLight.shadow.camera.top = 20;
  dirLight.shadow.camera.bottom = -20;
  dirLight.shadow.bias = -0.0001;
  scene.add(dirLight);

  const fillLight = new THREE.DirectionalLight(0x4466ff, 0.4);
  fillLight.position.set(-10, 5, -5);
  scene.add(fillLight);

  const spotLight = new THREE.SpotLight(0xffffff, 1.0, 50, Math.PI / 6, 0.5, 1);
  spotLight.position.set(0, 20, 5);
  spotLight.castShadow = true;
  spotLight.shadow.mapSize.width = 1024;
  spotLight.shadow.mapSize.height = 1024;
  scene.add(spotLight);

  // Ground plane - darker to match new UI
  const groundGeometry = new THREE.CircleGeometry(40, 64);
  const groundMaterial = new THREE.MeshStandardMaterial({ color: '#050505' });
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -5;
  ground.position.z = 3;
  ground.receiveShadow = true;
  scene.add(ground);

  // Floating particles
  const particleCount = 300;
  const particleGeometry = new THREE.BufferGeometry();
  const particlePositions = new Float32Array(particleCount * 3);
  const particleVelocities = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const i3 = i * 3;
    particlePositions[i3]     = (Math.random() - 0.5) * 60;
    particlePositions[i3 + 1] = Math.random() * 25 - 5;
    particlePositions[i3 + 2] = (Math.random() - 0.5) * 60;
    particleVelocities[i3]     = (Math.random() - 0.5) * 0.01;
    particleVelocities[i3 + 1] = Math.random() * 0.005 + 0.002;
    particleVelocities[i3 + 2] = (Math.random() - 0.5) * 0.01;
  }
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const particles = new THREE.Points(particleGeometry, new THREE.PointsMaterial({
    color: 0xe10600, // F1 Red particles
    size: 0.1,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  }));
  scene.add(particles);

  // Raycasting for interactions
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let steeringWheel = null;
  let rightTyre = null;
  let leftTyre = null;
  let isDragging = false;
  let isResetting = false;
  let previousMouseX = 0;
  const steeringSensitivity = 0.01;
  const maxSteerAngle = Math.PI / 2; // ±90 degrees

  // State management
  let carModel = null;
  let mode = 'waiting'; // 'waiting' | 'intro' | 'showcase' | 'transitioning' | 'exiting' | 'driver'
  let transitionProgress = 0;
  const transitionSpeed = 0.02;
  const exitBtn = document.getElementById('exit-btn');

  // Project carousel
  const projectsOverlay = document.getElementById('projects-overlay');
  const projectsTrack = document.getElementById('projects-track');
  const cardWidth = window.innerWidth * 0.34; // 32vw card + 2vw gap
  let currentProjectIndex = 0;
  let carouselOffset = 0;
  const totalProjects = 4;

  // Project nav buttons
  const prevBtn = document.getElementById('project-prev');
  const nextBtn = document.getElementById('project-next');

  prevBtn.addEventListener('click', () => {
    if (currentProjectIndex > 0) {
      currentProjectIndex--;
      isResetting = true;
    }
  });

  nextBtn.addEventListener('click', () => {
    if (currentProjectIndex < totalProjects - 1) {
      currentProjectIndex++;
      isResetting = true;
    }
  });

  // Showcase camera settings (orbiting view from afar)
  const showcaseDistance = 35;
  const showcaseHeight = 10;
  let showcaseAngle = 0;
  const showcaseRotationSpeed = 0.005;
  const showcaseTarget = new THREE.Vector3(0, 0, 3);

  // Intro zoom settings
  const introStartDistance = 800;
  const introStartHeight = 200;
  const introSpeed = 0.005;
  let introProgress = 0;
  const particleMaxOpacity = 0.4;
  const particleFadeSpeed = 0.005;

  // Driver camera settings (current cockpit view)
  const driverCameraPos = new THREE.Vector3(0, 1.5, 3);
  const driverTarget = new THREE.Vector3(0, 1, -3);

  // Transition start values (captured when click happens)
  const transitionStartPos = new THREE.Vector3();
  const transitionStartTarget = new THREE.Vector3();

  // HUD Message overlay
  const titleOverlay = document.getElementById('title-overlay');
  const driverHint = document.getElementById('driver-hint');
  typeTitle('title-text', ['INITIALIZING...', 'PILOT DETECTED.', 'SELECT COCKPIT TO ENGAGE.'], { typeSpeeds: [30, 20], lineBreakDelay: 600 });

  // Set camera to far starting position immediately
  camera.position.set(introStartDistance, introStartHeight, 0);
  camera.lookAt(showcaseTarget);

  // Load the model
  const loader = new GLTFLoader();
  loader.load('/Senna Car with Moveable Wheel 2.glb', (gltf) => {
    scene.add(gltf.scene);
    gltf.scene.rotation.y = Math.PI;
    console.log('Model loaded!');
    gltf.scene.position.set(0, -2, 10);
    carModel = gltf.scene;

    steeringWheel = gltf.scene.getObjectByName('pCylinder51_steeringWheel_0');
    rightTyre = gltf.scene.getObjectByName('polySurface41_Tyre_0');
    leftTyre = gltf.scene.getObjectByName('polySurface59_Tyre_0');

    gltf.scene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          child.material.transparent = false;
          child.material.opacity = 1;
          child.material.depthWrite = true;
          child.material.alphaTest = 0;
          if (child.material.emissive) {
            child.material.emissive.set(0x000000);
          }
        }
      }
    });

    // Model loaded — start the intro zoom
    mode = 'intro';
  });

  // Click to transition into driver mode
  renderer.domElement.addEventListener('pointerdown', (event) => {
    if ((mode === 'showcase' || mode === 'intro' || mode === 'waiting') && carModel) {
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
    prevBtn.classList.remove('visible');
    nextBtn.classList.remove('visible');
    driverHint.classList.remove('visible');

    // Reset carousel state
    currentProjectIndex = 0;
    carouselOffset = 0;
    projectsTrack.style.transform = 'translateX(0px)';
  });

  function animate() {
    requestAnimationFrame(animate);

    if (mode === 'waiting') {
      showcaseAngle += showcaseRotationSpeed;
      camera.position.x = showcaseTarget.x + Math.cos(showcaseAngle) * introStartDistance;
      camera.position.z = showcaseTarget.z + Math.sin(showcaseAngle) * introStartDistance;
      camera.position.y = introStartHeight;
      camera.lookAt(showcaseTarget);
    }

    if (mode === 'intro') {
      introProgress += introSpeed;
      const t = smoothstep(introProgress);
      const currentDistance = THREE.MathUtils.lerp(introStartDistance, showcaseDistance, t);
      const currentHeight = THREE.MathUtils.lerp(introStartHeight, showcaseHeight, t);
      showcaseAngle += showcaseRotationSpeed;
      camera.position.x = showcaseTarget.x + Math.cos(showcaseAngle) * currentDistance;
      camera.position.z = showcaseTarget.z + Math.sin(showcaseAngle) * currentDistance;
      camera.position.y = currentHeight;
      camera.lookAt(showcaseTarget);
      if (introProgress >= 1) {
        mode = 'showcase';
      }
    }

    if (mode === 'showcase') {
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
        prevBtn.classList.add('visible');
        nextBtn.classList.add('visible');
        exitBtn.classList.add('visible');
        driverHint.classList.add('visible');
        document.getElementById('driver-hint-text').textContent = '';
        typeTitle('driver-hint-text', ['TELEMETRY ONLINE. ROTATE WHEEL TO BROWSE PROJECTS.'], { typeSpeeds: [20] });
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

    // Sync tyre rotation with steering wheel
    if (steeringWheel && rightTyre && leftTyre) {
      const maxTyreAngle = 2 * maxSteerAngle * 0.3;
      const tyreAngle = THREE.MathUtils.clamp(steeringWheel.rotation.z * 0.3, -maxTyreAngle, maxTyreAngle);
      rightTyre.rotation.y = -tyreAngle;
      leftTyre.rotation.y = tyreAngle;
    }

    // Fade in particles after intro
    if (mode !== 'waiting' && mode !== 'intro' && particles.material.opacity < particleMaxOpacity) {
      particles.material.opacity = Math.min(particles.material.opacity + particleFadeSpeed, particleMaxOpacity);
    }

    // Animate particles
    const posArray = particles.geometry.attributes.position.array;
    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      posArray[i3]     += particleVelocities[i3];
      posArray[i3 + 1] += particleVelocities[i3 + 1];
      posArray[i3 + 2] += particleVelocities[i3 + 2];
      if (posArray[i3 + 1] > 25) {
        posArray[i3]     = (Math.random() - 0.5) * 60;
        posArray[i3 + 1] = -5;
        posArray[i3 + 2] = (Math.random() - 0.5) * 60;
      }
    }
    particles.geometry.attributes.position.needsUpdate = true;

    composer.render();
  }

  function smoothstep(t) {
    t = THREE.MathUtils.clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  });

  animate();
}
