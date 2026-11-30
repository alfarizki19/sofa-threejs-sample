import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Change these settings to suit your asset.
const MODEL_PATH = './assets/models/sofa.glb';
const BACKGROUND = '#1f2022';
const DRACO_PATH = 'https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/libs/draco/gltf/';

const viewer = document.getElementById('viewer');
const status = document.getElementById('status');
const reset = document.getElementById('reset');

function init() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKGROUND);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
  camera.position.set(4, 3, 5);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  viewer.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2;
  controls.target.set(0, 0.5, 0);
  controls.update();

  // Generated studio environment: no external HDR file required.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.55;
  scene.environmentRotation.y = THREE.MathUtils.degToRad(45);
  room.dispose();
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xffffff, 0x555560, 0.65));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.normalBias = 0.015;
  scene.add(keyLight, keyLight.target);

  // Transparent shadow catcher keeps the backdrop visually seamless.
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShadowMaterial({ opacity: 0.28 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.visible = false;
  scene.add(floor);

  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_PATH);
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  let bounds = null;
  const viewDirection = new THREE.Vector3(1.35, 0.8, 1.65).normalize();

  // Frame the complete model without changing its original scale or pivot.
  function frameModel() {
    if (!bounds) return;
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 0.01);
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect);
    const distance = radius / Math.sin(Math.min(verticalFov, horizontalFov) / 2) * 1.2;
    controls.target.copy(sphere.center);
    camera.position.copy(sphere.center).addScaledVector(viewDirection, distance);
    camera.near = Math.max(radius * 0.002, 0.001);
    camera.far = Math.max(distance * 12, radius * 30);
    camera.updateProjectionMatrix();
    controls.minDistance = radius * 0.3;
    controls.maxDistance = distance * 4;
    controls.update();
  }

  function resize() {
    const width = Math.max(viewer.clientWidth, 1);
    const height = Math.max(viewer.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }
  resize();
  window.addEventListener('resize', () => {
    resize();
    frameModel();
  });
  reset.addEventListener('click', frameModel);

  loader.load(MODEL_PATH, (gltf) => {
    const model = gltf.scene;
    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    scene.add(model);
    bounds = new THREE.Box3().setFromObject(model);
    if (bounds.isEmpty()) {
      status.textContent = 'The GLB contains no visible geometry.';
      bounds = null;
      return;
    }

    const center = bounds.getCenter(new THREE.Vector3());
    const radius = Math.max(bounds.getBoundingSphere(new THREE.Sphere()).radius, 0.01);
    floor.position.set(center.x, bounds.min.y - radius * 0.001, center.z);
    floor.scale.setScalar(radius * 20);
    floor.visible = true;

    keyLight.target.position.copy(center);

    const lightRotation = 60;
    const lightHeight = 4;
    const lightDistance = 3;

    const angle = THREE.MathUtils.degToRad(lightRotation);

    keyLight.position.copy(center).addScaledVector(
    new THREE.Vector3(
        Math.sin(angle) * lightDistance,
        lightHeight,
        Math.cos(angle) * lightDistance
          ),
        radius
    );

    const shadowCamera = keyLight.shadow.camera;
    shadowCamera.left = shadowCamera.bottom = -radius * 2;
    shadowCamera.right = shadowCamera.top = radius * 2;
    shadowCamera.near = radius * 0.1;
    shadowCamera.far = radius * 12;
    shadowCamera.updateProjectionMatrix();
    keyLight.shadow.normalBias = radius * 0.008;

    frameModel();
    reset.disabled = false;
    status.hidden = true;
  }, (event) => {
    if (event.lengthComputable && event.total > 0) {
      status.textContent = `Loading model… ${Math.round(event.loaded / event.total * 100)}%`;
    }
  }, (error) => {
    console.error('GLB loading failed:', error);
    status.textContent = `Unable to load model. Check the file at ${MODEL_PATH} and run this page through a local web server.`;
  });

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });
}

try {
  init();
} catch (error) {
  console.error('Viewer initialization failed:', error);
  status.textContent = 'Unable to initialize the 3D viewer. Check WebGL support and the browser console.';
}
