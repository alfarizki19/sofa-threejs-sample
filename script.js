
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';


// ==================================================
// 01. MODEL SETTINGS
// ==================================================

const MODEL_PATH = './assets/models/sofa.glb';

const DRACO_PATH = 'https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/libs/draco/gltf/';


// ==================================================
// 02. BACKGROUND & RENDERER SETTINGS
// ==================================================

const BACKGROUND = '#1f2022';

const EXPOSURE = 0.75;

const MAX_PIXEL_RATIO = 2;


// ==================================================
// 03. ENVIRONMENT LIGHTING
// ==================================================

const ENVIRONMENT_INTENSITY = 0.55;

const ENVIRONMENT_ROTATION = 55;

const ENVIRONMENT_BLUR = 0.04;


// ==================================================
// 04. HEMISPHERE LIGHTING
// ==================================================

const HEMISPHERE_SKY_COLOR = 0xffffff;

const HEMISPHERE_GROUND_COLOR = 0x555560;

const HEMISPHERE_INTENSITY = 0.65;


// ==================================================
// 05. DIRECTIONAL LIGHTING
// ==================================================

const DIRECTIONAL_COLOR = 0xffffff;

const DIRECTIONAL_INTENSITY = 0.4;

// Horizontal rotation in degrees
const DIRECTIONAL_ROTATION = 90;

// Light elevation relative to model
const DIRECTIONAL_HEIGHT = 3.0;

// Horizontal distance relative to model
const DIRECTIONAL_DISTANCE = 3.0;


// ==================================================
// 06. SHADOW SETTINGS
// ==================================================

const SHADOW_ENABLED = true;

const SHADOW_OPACITY = 0.28;

const SHADOW_RESOLUTION = 1024;

const SHADOW_NORMAL_BIAS = 0.008;


// ==================================================
// 07. CAMERA SETTINGS
// ==================================================

const CAMERA_FOV = 40;

const CAMERA_VIEW_X = 1.35;
const CAMERA_VIEW_Y = 0.8;
const CAMERA_VIEW_Z = 1.65;

const CAMERA_PADDING = 1.2;

const CAMERA_MIN_ZOOM = 0.3;
const CAMERA_MAX_ZOOM = 4.0;


// ==================================================
// 08. ORBIT CONTROL SETTINGS
// ==================================================

const ENABLE_DAMPING = true;

const DAMPING_FACTOR = 0.08;

const MAX_POLAR_ANGLE = 90;


// ==================================================
// 09. HTML ELEMENTS
// ==================================================

const viewer = document.getElementById('viewer');
const status = document.getElementById('status');
const reset = document.getElementById('reset');


// ==================================================
// 10. INITIALIZE VIEWER
// ==================================================

function init() {

  // ------------------------------------------------
  // Scene
  // ------------------------------------------------

  const scene = new THREE.Scene();

  scene.background = new THREE.Color(BACKGROUND);


  // ------------------------------------------------
  // Camera
  // ------------------------------------------------

  const camera = new THREE.PerspectiveCamera(
    CAMERA_FOV,
    1,
    0.01,
    100
  );

  camera.position.set(4, 3, 5);


  // ------------------------------------------------
  // Renderer
  // ------------------------------------------------

  const renderer = new THREE.WebGLRenderer({
    antialias: true
  });

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
  );

  renderer.outputColorSpace = THREE.SRGBColorSpace;

  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  renderer.toneMappingExposure = EXPOSURE;

  renderer.shadowMap.enabled = SHADOW_ENABLED;

  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  viewer.appendChild(renderer.domElement);


  // ------------------------------------------------
  // Orbit Controls
  // ------------------------------------------------

  const controls = new OrbitControls(
    camera,
    renderer.domElement
  );

  controls.enableDamping = ENABLE_DAMPING;

  controls.dampingFactor = DAMPING_FACTOR;

  controls.maxPolarAngle =
    THREE.MathUtils.degToRad(MAX_POLAR_ANGLE);

  controls.target.set(0, 0.5, 0);

  controls.update();


  // ------------------------------------------------
  // Environment Lighting
  // ------------------------------------------------

  const pmrem = new THREE.PMREMGenerator(renderer);

  const room = new RoomEnvironment();

  const environment = pmrem.fromScene(
    room,
    ENVIRONMENT_BLUR
  );

  scene.environment = environment.texture;

  scene.environmentIntensity = ENVIRONMENT_INTENSITY;

  scene.environmentRotation.y =
    THREE.MathUtils.degToRad(ENVIRONMENT_ROTATION);

  room.dispose();

  pmrem.dispose();


  // ------------------------------------------------
  // Hemisphere Light
  // ------------------------------------------------

  const hemisphereLight = new THREE.HemisphereLight(
    HEMISPHERE_SKY_COLOR,
    HEMISPHERE_GROUND_COLOR,
    HEMISPHERE_INTENSITY
  );

  scene.add(hemisphereLight);


  // ------------------------------------------------
  // Directional Light
  // ------------------------------------------------

  const keyLight = new THREE.DirectionalLight(
    DIRECTIONAL_COLOR,
    DIRECTIONAL_INTENSITY
  );

  keyLight.castShadow = SHADOW_ENABLED;

  keyLight.shadow.mapSize.set(
    SHADOW_RESOLUTION,
    SHADOW_RESOLUTION
  );

  scene.add(keyLight, keyLight.target);


  // ------------------------------------------------
  // Shadow Catcher
  // ------------------------------------------------

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShadowMaterial({
      opacity: SHADOW_OPACITY
    })
  );

  floor.rotation.x = -Math.PI / 2;

  floor.receiveShadow = true;

  floor.visible = false;

  scene.add(floor);


  // ------------------------------------------------
  // GLB & Draco Loader
  // ------------------------------------------------

  const draco = new DRACOLoader();

  draco.setDecoderPath(DRACO_PATH);

  const loader = new GLTFLoader();

  loader.setDRACOLoader(draco);


  // ------------------------------------------------
  // Model Bounds
  // ------------------------------------------------

  let bounds = null;

  const viewDirection = new THREE.Vector3(
    CAMERA_VIEW_X,
    CAMERA_VIEW_Y,
    CAMERA_VIEW_Z
  ).normalize();


  // ------------------------------------------------
  // Automatic Camera Framing
  // ------------------------------------------------

  function frameModel() {

    if (!bounds) return;

    const sphere = bounds.getBoundingSphere(
      new THREE.Sphere()
    );

    const radius = Math.max(sphere.radius, 0.01);

    const verticalFov =
      THREE.MathUtils.degToRad(camera.fov);

    const horizontalFov =
      2 * Math.atan(
        Math.tan(verticalFov / 2) * camera.aspect
      );

    const distance =
      radius /
      Math.sin(
        Math.min(verticalFov, horizontalFov) / 2
      ) *
      CAMERA_PADDING;

    controls.target.copy(sphere.center);

    camera.position
      .copy(sphere.center)
      .addScaledVector(viewDirection, distance);

    camera.near = Math.max(radius * 0.002, 0.001);

    camera.far = Math.max(distance * 12, radius * 30);

    camera.updateProjectionMatrix();

    controls.minDistance = radius * CAMERA_MIN_ZOOM;

    controls.maxDistance = distance * CAMERA_MAX_ZOOM;

    controls.update();

  }


  // ------------------------------------------------
  // Responsive Viewer
  // ------------------------------------------------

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


  // ------------------------------------------------
  // Load GLB Model
  // ------------------------------------------------

  loader.load(

    MODEL_PATH,

    (gltf) => {

      const model = gltf.scene;

      model.traverse((child) => {

        if (child.isMesh) {

          child.castShadow = SHADOW_ENABLED;

          child.receiveShadow = SHADOW_ENABLED;

        }

      });

      scene.add(model);

      bounds = new THREE.Box3().setFromObject(model);

      if (bounds.isEmpty()) {

        status.textContent =
          'The GLB contains no visible geometry.';

        bounds = null;

        return;

      }


      // --------------------------------------------
      // Model Center & Radius
      // --------------------------------------------

      const center = bounds.getCenter(
        new THREE.Vector3()
      );

      const radius = Math.max(
        bounds.getBoundingSphere(
          new THREE.Sphere()
        ).radius,
        0.01
      );


      // --------------------------------------------
      // Floor Position
      // --------------------------------------------

      floor.position.set(
        center.x,
        bounds.min.y - radius * 0.001,
        center.z
      );

      floor.scale.setScalar(radius * 20);

      floor.visible = SHADOW_ENABLED;


      // --------------------------------------------
      // Directional Light Position
      // --------------------------------------------

      keyLight.target.position.copy(center);

      const angle = THREE.MathUtils.degToRad(
        DIRECTIONAL_ROTATION
      );

      keyLight.position.copy(center).addScaledVector(

        new THREE.Vector3(

          Math.sin(angle) * DIRECTIONAL_DISTANCE,

          DIRECTIONAL_HEIGHT,

          Math.cos(angle) * DIRECTIONAL_DISTANCE

        ),

        radius

      );


      // --------------------------------------------
      // Shadow Camera
      // --------------------------------------------

      const shadowCamera = keyLight.shadow.camera;

      shadowCamera.left = -radius * 2;

      shadowCamera.right = radius * 2;

      shadowCamera.bottom = -radius * 2;

      shadowCamera.top = radius * 2;

      shadowCamera.near = radius * 0.1;

      shadowCamera.far = radius * 12;

      shadowCamera.updateProjectionMatrix();

      keyLight.shadow.normalBias =
        radius * SHADOW_NORMAL_BIAS;


      // --------------------------------------------
      // Finalize Model
      // --------------------------------------------

      frameModel();

      reset.disabled = false;

      status.hidden = true;

    },


    // Loading Progress

    (event) => {

      if (event.lengthComputable && event.total > 0) {

        const progress = Math.round(
          event.loaded / event.total * 100
        );

        status.textContent =
          `Loading model... ${progress}%`;

      }

    },


    // Loading Error

    (error) => {

      console.error('GLB loading failed:', error);

      status.textContent =
        `Unable to load model. Check the file at ${MODEL_PATH} and run this page through a local web server.`;

    }

  );


  // ------------------------------------------------
  // Render Loop
  // ------------------------------------------------

  renderer.setAnimationLoop(() => {

    controls.update();

    renderer.render(scene, camera);

  });

}


// ==================================================
// 11. START VIEWER
// ==================================================

try {

  init();

} catch (error) {

  console.error(
    'Viewer initialization failed:',
    error
  );

  status.textContent =
    'Unable to initialize the 3D viewer. Check WebGL support and the browser console.';

}
