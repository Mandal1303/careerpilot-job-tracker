import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ECOSYSTEM_MODULES, TERRITORY_HUBS } from '../data/growthosData';
import {
  CAMERA_PRESETS,
  CameraPresetConfig,
  computeSatellitePosition,
  dampValue,
  projectIndiaGeoToDisc,
} from '../utils/spatialMath';
import { createProceduralTextures } from './proceduralTextures';

export type FinishPresetId = 'obsidian-gold' | 'titanium-emerald' | 'champagne-bronze';

export interface FinishPalette {
  id: FinishPresetId;
  label: string;
  swatchHex: string;
  bodyColor: number;
  accentMetalColor: number;
  crystalColor: number;
  emissiveColor: number;
  rimLightColor: number;
}

export const FINISH_PALETTES: Record<FinishPresetId, FinishPalette> = {
  'obsidian-gold': {
    id: 'obsidian-gold',
    label: 'Obsidian Gold',
    swatchHex: '#ffd60a',
    bodyColor: 0x161614,
    accentMetalColor: 0xffd60a,
    crystalColor: 0x10b981,
    emissiveColor: 0xffd60a,
    rimLightColor: 0xffd60a,
  },
  'titanium-emerald': {
    id: 'titanium-emerald',
    label: 'Titanium Emerald',
    swatchHex: '#10b981',
    bodyColor: 0x20262a,
    accentMetalColor: 0xcbd5e1,
    crystalColor: 0x10b981,
    emissiveColor: 0x10b981,
    rimLightColor: 0x34d399,
  },
  'champagne-bronze': {
    id: 'champagne-bronze',
    label: 'Champagne Bronze',
    swatchHex: '#e0a96d',
    bodyColor: 0x1b1714,
    accentMetalColor: 0xe0a96d,
    crystalColor: 0xf59e0b,
    emissiveColor: 0xfbbf24,
    rimLightColor: 0xf59e0b,
  },
};

export interface GrowthCoreSceneCallbacks {
  onSelectModule: (moduleId: string) => void;
  onSelectHub: (hubId: string) => void;
  onWebglError?: (message: string) => void;
}

export interface GrowthCoreController {
  setExplodeFactor: (value: number) => void;
  setFinish: (finish: FinishPresetId) => void;
  setCameraPreset: (presetId: CameraPresetConfig['id']) => void;
  setSelectedModule: (moduleId: string) => void;
  setSelectedHub: (hubId: string) => void;
  dispose: () => void;
}

// Pre-allocated scratch helpers (Zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _pointerNdc = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createPolygonShape(sides: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/**
 * Mounts the GrowthOS 3D Spatial Core scene into `container` with composite
 * multi-part PBR geometry, studio RoomEnvironment reflections, 36-node India
 * InstancedMesh territory array, damped camera transitions, and software-WebGL pacing.
 */
export function mountGrowthCoreScene(
  container: HTMLElement,
  callbacks: GrowthCoreSceneCallbacks,
): GrowthCoreController {
  const isSoftwareGl = detectSoftwareWebGL();
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 320);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch {
    callbacks.onWebglError?.('WebGL is unavailable in this browser context.');
    return {
      setExplodeFactor: () => {},
      setFinish: () => {},
      setCameraPreset: () => {},
      setSelectedModule: () => {},
      setSelectedHub: () => {},
      dispose: () => {},
    };
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080808);
  scene.fog = new THREE.FogExp2(0x080808, 0.056);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 120);
  const initialPreset = CAMERA_PRESETS.hero;
  camera.position.set(initialPreset.position.x, initialPreset.position.y, initialPreset.position.z);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(initialPreset.target.x, initialPreset.target.y, initialPreset.target.z);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 4.2;
  controls.maxDistance = 16.5;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI / 2 - 0.06;
  controls.update();

  // Studio environment reflections (mandatory on every device, including software WebGL)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  pmremGenerator.dispose();

  // Balanced 3-point warm/cool studio lighting rig (1 shadow caster)
  const hemiFill = new THREE.HemisphereLight(0x88acd9, 0x161411, 0.95);
  scene.add(hemiFill);

  const keyLight = new THREE.DirectionalLight(0xfff1d4, 2.35);
  keyLight.position.set(6.5, 11.5, 6.0);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 26;
  const shadowExtent = 7.5;
  keyLight.shadow.camera.left = -shadowExtent;
  keyLight.shadow.camera.right = shadowExtent;
  keyLight.shadow.camera.top = shadowExtent;
  keyLight.shadow.camera.bottom = -shadowExtent;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffd60a, 1.35);
  rimLight.position.set(-7.0, 5.5, -6.5);
  scene.add(rimLight);

  const corePointLight = new THREE.PointLight(0xffd60a, 3.2, 11, 2);
  corePointLight.position.set(0, 2.15, 0);
  scene.add(corePointLight);

  // Procedural textures
  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const textures = createProceduralTextures(maxAnisotropy);

  // Shared PBR Materials with deliberate roughness/metalness contrast (>= 0.25 delta)
  const matAnodizedHull = new THREE.MeshStandardMaterial({
    color: FINISH_PALETTES['obsidian-gold'].bodyColor,
    roughness: 0.72,
    metalness: 0.28,
    bumpMap: textures.brushedBump,
    bumpScale: 0.012,
  });

  const matMachinedMetal = new THREE.MeshPhysicalMaterial({
    color: FINISH_PALETTES['obsidian-gold'].accentMetalColor,
    roughness: 0.2,
    metalness: 0.95,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
    bumpMap: textures.brushedBump,
    bumpScale: 0.006,
  });

  const matTitaniumTrim = new THREE.MeshStandardMaterial({
    color: 0x3b3d42,
    roughness: 0.34,
    metalness: 0.88,
  });

  const matCoreCrystal = new THREE.MeshPhysicalMaterial({
    color: FINISH_PALETTES['obsidian-gold'].crystalColor,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.68 : 0.96,
    ior: 1.62,
    thickness: 1.1,
    emissive: new THREE.Color(0x064e3b),
    emissiveIntensity: 0.45,
  });

  const matEmissiveCore = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: new THREE.Color(FINISH_PALETTES['obsidian-gold'].emissiveColor),
    emissiveIntensity: 2.0,
    roughness: 0.25,
    metalness: 0.1,
  });

  const matTerritoryDial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.territoryDial,
    roughness: 0.42,
    metalness: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const matFloor = new THREE.MeshStandardMaterial({
    color: 0x6b6b6b,
    map: textures.floorGrid,
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.18,
  });

  const matContactShadow = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });

  const matConduit = new THREE.MeshStandardMaterial({
    color: 0x262626,
    roughness: 0.38,
    metalness: 0.82,
  });

  const matArcGold = new THREE.MeshStandardMaterial({
    color: 0xffd60a,
    emissive: new THREE.Color(0xffd60a),
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.6,
    transparent: true,
    opacity: 0.65,
  });

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [
    matAnodizedHull,
    matMachinedMetal,
    matTitaniumTrim,
    matCoreCrystal,
    matEmissiveCore,
    matTerritoryDial,
    matFloor,
    matContactShadow,
    matConduit,
    matArcGold,
  ];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometriesToDispose.push(g);
    return g;
  };

  // Studio architectural ground plane (y = 0)
  const floorMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(28, 64)), matFloor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  // Soft radial contact shadow disc directly beneath the monolith (y = 0.015)
  const shadowDisc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.2, 9.2)), matContactShadow);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  scene.add(shadowDisc);

  // =========================================================================
  // COMPOSITE HERO MONOLITH (11 distinct procedural parts, pivoted at y = 0)
  // =========================================================================
  const monolithRoot = new THREE.Group();
  monolithRoot.position.set(0, 0, 0);
  scene.add(monolithRoot);

  // Part 1: Beveled octagonal obsidian foundation plinth (ExtrudeGeometry)
  const baseShape = createPolygonShape(8, 3.05);
  const baseGeo = trackGeo(
    new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.09,
      bevelSegments: 3,
    }),
  );
  baseGeo.rotateX(-Math.PI / 2);
  baseGeo.translate(0, 0.08, 0);
  const basePlinth = new THREE.Mesh(baseGeo, matAnodizedHull);
  basePlinth.castShadow = true;
  basePlinth.receiveShadow = true;
  monolithRoot.add(basePlinth);

  // Part 2: Brushed-gold chamfered perimeter collar ring (LatheGeometry)
  const collarPoints = [
    new THREE.Vector2(2.42, 0.42),
    new THREE.Vector2(2.68, 0.42),
    new THREE.Vector2(2.74, 0.52),
    new THREE.Vector2(2.58, 0.58),
    new THREE.Vector2(2.42, 0.54),
  ];
  const collarGeo = trackGeo(new THREE.LatheGeometry(collarPoints, 48));
  const collarRing = new THREE.Mesh(collarGeo, matMachinedMetal);
  collarRing.castShadow = true;
  monolithRoot.add(collarRing);

  // Part 3: Recessed radial Pan-India territory data platter (offset in Y >= 0.02)
  const platterGroup = new THREE.Group();
  monolithRoot.add(platterGroup);

  const platterMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.44, 2.46, 0.1, 48)),
    matTerritoryDial,
  );
  platterMesh.position.y = 0.49;
  platterMesh.receiveShadow = true;
  platterGroup.add(platterMesh);

  // Part 4: Lower structural pedestal column + 4 beveled architectural buttress fins
  const columnGroup = new THREE.Group();
  monolithRoot.add(columnGroup);

  const coreColumn = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.42, 0.62, 0.95, 8)),
    matTitaniumTrim,
  );
  coreColumn.position.y = 0.98;
  coreColumn.castShadow = true;
  columnGroup.add(coreColumn);

  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.85, 0);
  finShape.lineTo(0.32, 0.88);
  finShape.lineTo(0, 0.88);
  finShape.closePath();
  const finGeo = trackGeo(
    new THREE.ExtrudeGeometry(finShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    }),
  );
  finGeo.translate(0.35, 0.55, -0.04);

  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(finGeo, matAnodizedHull);
    fin.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
    fin.castShadow = true;
    columnGroup.add(fin);
  }

  // Part 5: 4 curved TubeGeometry data conduits linking the base rim to the gimbal cradle
  const conduitGroup = new THREE.Group();
  monolithRoot.add(conduitGroup);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 2.52, 0.52, Math.sin(a) * 2.52),
      new THREE.Vector3(Math.cos(a) * 2.15, 1.35, Math.sin(a) * 2.15),
      new THREE.Vector3(Math.cos(a) * 1.48, 2.05, Math.sin(a) * 1.48),
    ]);
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 24, 0.045, 8, false));
    const tubeMesh = new THREE.Mesh(tubeGeo, matConduit);
    tubeMesh.castShadow = true;
    conduitGroup.add(tubeMesh);

    // Machined gold trunnion joint at conduit tip
    const joint = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 16)),
      matMachinedMetal,
    );
    joint.position.set(Math.cos(a) * 1.48, 2.05, Math.sin(a) * 1.48);
    joint.rotation.z = Math.PI / 2;
    joint.rotation.y = -a;
    conduitGroup.add(joint);
  }

  // Part 6 & 7: Dual Counter-Rotating Brushed Gold & Titanium Gimbal Assembly
  const gimbalAssembly = new THREE.Group();
  gimbalAssembly.position.y = 2.15;
  monolithRoot.add(gimbalAssembly);

  const outerGimbal = new THREE.Group();
  const outerRingMesh = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.36, 0.068, 16, 64)),
    matMachinedMetal,
  );
  outerRingMesh.castShadow = true;
  outerGimbal.add(outerRingMesh);

  // Cardinal precision collar lugs on outer gimbal
  const lugGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.22, 0.18));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const lug = new THREE.Mesh(lugGeo, matTitaniumTrim);
    lug.position.set(Math.cos(a) * 1.36, Math.sin(a) * 1.36, 0);
    lug.rotation.z = a;
    outerGimbal.add(lug);
  }
  gimbalAssembly.add(outerGimbal);

  const innerGimbal = new THREE.Group();
  const innerRingMesh = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.04, 0.048, 14, 56)),
    matTitaniumTrim,
  );
  innerRingMesh.rotation.y = Math.PI / 2;
  innerGimbal.add(innerRingMesh);
  gimbalAssembly.add(innerGimbal);

  // Part 8 & 9: Faceted Optical Core Crystal (LatheGeometry) + Luminous Gold Spire
  const coreCrystalGroup = new THREE.Group();
  coreCrystalGroup.position.y = 2.15;
  monolithRoot.add(coreCrystalGroup);

  const crystalProfile = [
    new THREE.Vector2(0.001, -0.78),
    new THREE.Vector2(0.36, -0.34),
    new THREE.Vector2(0.54, 0.0),
    new THREE.Vector2(0.36, 0.34),
    new THREE.Vector2(0.001, 0.78),
  ];
  const crystalGeo = trackGeo(new THREE.LatheGeometry(crystalProfile, 8));
  const crystalMesh = new THREE.Mesh(crystalGeo, matCoreCrystal);
  crystalMesh.renderOrder = 2;
  coreCrystalGroup.add(crystalMesh);

  const spireMesh = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.24, 0)),
    matEmissiveCore,
  );
  coreCrystalGroup.add(spireMesh);

  // Part 10: Floating Crown Signal Halo Ring + 6 Gold Calibration Beads
  const crownGroup = new THREE.Group();
  crownGroup.position.y = 3.55;
  monolithRoot.add(crownGroup);

  const crownRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.92, 0.026, 12, 48)),
    matMachinedMetal,
  );
  crownRing.rotation.x = Math.PI / 2;
  crownGroup.add(crownRing);

  const beadGeo = trackGeo(new THREE.SphereGeometry(0.06, 14, 14));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bead = new THREE.Mesh(beadGeo, matEmissiveCore);
    bead.position.set(Math.cos(a) * 0.92, 0, Math.sin(a) * 0.92);
    crownGroup.add(bead);
  }

  // =========================================================================
  // 36-STATE PAN-INDIA TERRITORY PYLONS (InstancedMesh) + 6 SELECTABLE HUBS
  // =========================================================================
  const pylonGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.036, 1, 6));
  pylonGeo.translate(0, 0.5, 0);
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.78,
  });
  materialsToDispose.push(pylonMat);

  const stateCount = 36;
  const territoryInstanced = new THREE.InstancedMesh(pylonGeo, pylonMat, stateCount);
  territoryInstanced.castShadow = !isSoftwareGl;

  // Deterministic Pan-India geographic distribution across 36 states & UTs
  for (let i = 0; i < stateCount; i++) {
    const lat = 9.5 + ((i * 7.13) % 24.5);
    const lng = 70.2 + ((i * 11.47) % 23.8);
    const pos = projectIndiaGeoToDisc(lat, lng, 2.22);
    const h = 0.14 + ((i * 17) % 10) * 0.032;

    _vec3A.set(pos.x, 0.54, pos.z);
    _quat.identity();
    _scale.set(1 + ((i % 3) - 1) * 0.12, h, 1 + ((i % 3) - 1) * 0.12);
    _mat4.compose(_vec3A, _quat, _scale);
    territoryInstanced.setMatrixAt(i, _mat4);

    _color.setHex(i % 4 === 0 ? 0x10b981 : 0xffd60a);
    _color.offsetHSL(0, 0, ((i % 5) - 2) * 0.04);
    territoryInstanced.setColorAt(i, _color);
  }
  territoryInstanced.instanceMatrix.needsUpdate = true;
  if (territoryInstanced.instanceColor) territoryInstanced.instanceColor.needsUpdate = true;
  territoryInstanced.computeBoundingSphere();
  platterGroup.add(territoryInstanced);

  // Interactive 6 Major Metro Hub Beacons (Composite 3-part markers on platter)
  const interactables: THREE.Object3D[] = [];
  const hubGroups: Record<string, { group: THREE.Group; ring: THREE.Mesh; cap: THREE.Mesh }> = {};

  const hubBaseGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.07, 16));
  const hubMastGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.042, 0.44, 12));
  const hubCapGeo = trackGeo(new THREE.OctahedronGeometry(0.09, 0));
  const hubRingGeo = trackGeo(new THREE.RingGeometry(0.14, 0.19, 24));
  const hubProxyGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.65, 8));
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  materialsToDispose.push(proxyMat);

  TERRITORY_HUBS.forEach((hub) => {
    const pos = projectIndiaGeoToDisc(hub.lat, hub.lng, 2.2);
    const g = new THREE.Group();
    g.position.set(pos.x, 0.54, pos.z);

    const base = new THREE.Mesh(hubBaseGeo, matTitaniumTrim);
    base.position.y = 0.035;
    g.add(base);

    const mast = new THREE.Mesh(hubMastGeo, matMachinedMetal);
    mast.position.y = 0.26;
    g.add(mast);

    const capMat = new THREE.MeshStandardMaterial({
      color: 0xffd60a,
      emissive: new THREE.Color(0xffd60a),
      emissiveIntensity: 1.1,
      roughness: 0.22,
      metalness: 0.4,
    });
    materialsToDispose.push(capMat);
    const cap = new THREE.Mesh(hubCapGeo, capMat);
    cap.position.y = 0.55;
    g.add(cap);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd60a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    });
    materialsToDispose.push(ringMat);
    const ring = new THREE.Mesh(hubRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    g.add(ring);

    const proxy = new THREE.Mesh(hubProxyGeo, proxyMat);
    proxy.position.y = 0.32;
    proxy.userData = { kind: 'hub', id: hub.id };
    g.add(proxy);
    interactables.push(proxy);

    platterGroup.add(g);
    hubGroups[hub.id] = { group: g, ring, cap };
  });

  // =========================================================================
  // 7 COMPOSITE 4-PART MODULE SATELLITES + DATA TETHER ARCS
  // =========================================================================
  const satBodyShape = createPolygonShape(6, 0.34);
  const satBodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(satBodyShape, {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
  );
  satBodyGeo.rotateX(-Math.PI / 2);
  satBodyGeo.translate(0, -0.1, 0);

  const satCollarGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 6));
  const satLensGeo = trackGeo(new THREE.SphereGeometry(0.13, 16, 16));
  const satFinialGeo = trackGeo(new THREE.ConeGeometry(0.065, 0.22, 6));
  const satProxyGeo = trackGeo(new THREE.SphereGeometry(0.55, 8, 8));

  interface SatelliteEntry {
    id: string;
    index: number;
    group: THREE.Group;
    lensMat: THREE.MeshStandardMaterial;
    arcMesh: THREE.Mesh;
  }

  const satellites: SatelliteEntry[] = ECOSYSTEM_MODULES.map((mod, idx) => {
    const group = new THREE.Group();
    const initialPos = computeSatellitePosition(idx, ECOSYSTEM_MODULES.length, 0);
    group.position.set(initialPos.x, initialPos.y, initialPos.z);

    // Part 1: Beveled hexagonal anodized housing
    const body = new THREE.Mesh(satBodyGeo, matAnodizedHull);
    body.castShadow = true;
    group.add(body);

    // Part 2: Brushed gold equatorial collar
    const collar = new THREE.Mesh(satCollarGeo, matMachinedMetal);
    group.add(collar);

    // Part 3: Luminous optical status lens
    const lensMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(mod.accentHex),
      emissive: new THREE.Color(mod.accentHex),
      emissiveIntensity: 1.0,
      roughness: 0.16,
      metalness: 0.25,
    });
    materialsToDispose.push(lensMat);
    const lens = new THREE.Mesh(satLensGeo, lensMat);
    lens.position.y = 0.14;
    group.add(lens);

    // Part 4: Micro-antenna finial
    const finial = new THREE.Mesh(satFinialGeo, matTitaniumTrim);
    finial.position.y = 0.31;
    group.add(finial);

    // Invisible simplified raycast proxy
    const proxy = new THREE.Mesh(satProxyGeo, proxyMat);
    proxy.userData = { kind: 'module', id: mod.id };
    group.add(proxy);
    interactables.push(proxy);

    scene.add(group);

    // Curved tether arc from core to satellite
    const mid = new THREE.Vector3(initialPos.x * 0.55, initialPos.y + 0.45, initialPos.z * 0.55);
    const arcCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 2.15, 0),
      mid,
      new THREE.Vector3(initialPos.x, initialPos.y, initialPos.z),
    );
    const arcGeo = trackGeo(new THREE.TubeGeometry(arcCurve, 20, 0.015, 6, false));
    const arcMesh = new THREE.Mesh(arcGeo, matArcGold);
    scene.add(arcMesh);

    return { id: mod.id, index: idx, group, lensMat, arcMesh };
  });

  // Pre-warm shaders on GPU devices (skip on software WebGL per threejs skill)
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // =========================================================================
  // MUTABLE STATE & CAMERA TRANSITIONS
  // =========================================================================
  let targetExplode = 0;
  let currentExplode = 0;
  let activeModuleId = ECOSYSTEM_MODULES[0].id;
  let activeHubId = TERRITORY_HUBS[0].id;
  let hoveredKey: string | null = null;

  let cameraTransitionActive = false;
  const camTargetPos = new THREE.Vector3(
    initialPreset.position.x,
    initialPreset.position.y,
    initialPreset.position.z,
  );
  const camTargetLook = new THREE.Vector3(
    initialPreset.target.x,
    initialPreset.target.y,
    initialPreset.target.z,
  );

  // Cancel scripted transition immediately when user grabs OrbitControls
  const handleControlsStart = () => {
    cameraTransitionActive = false;
  };
  controls.addEventListener('start', handleControlsStart);

  // Throttled raycasting on click & hover
  const raycaster = new THREE.Raycaster();
  let lastHoverCheck = 0;
  let pointerDownX = 0;
  let pointerDownY = 0;

  const updatePointerNdc = (ev: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const handlePointerDown = (ev: PointerEvent) => {
    pointerDownX = ev.clientX;
    pointerDownY = ev.clientY;
  };

  const handlePointerUp = (ev: PointerEvent) => {
    if (Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY) > 6) return;
    updatePointerNdc(ev);
    raycaster.setFromCamera(_pointerNdc, camera);
    const hits = raycaster.intersectObjects(interactables, false);
    if (hits.length > 0) {
      const { kind, id } = hits[0].object.userData as { kind: 'module' | 'hub'; id: string };
      if (kind === 'module') {
        activeModuleId = id;
        callbacks.onSelectModule(id);
      } else if (kind === 'hub') {
        activeHubId = id;
        callbacks.onSelectHub(id);
      }
    }
  };

  const handlePointerMove = (ev: PointerEvent) => {
    const now = performance.now();
    if (now - lastHoverCheck < 75) return;
    lastHoverCheck = now;
    updatePointerNdc(ev);
    raycaster.setFromCamera(_pointerNdc, camera);
    const hits = raycaster.intersectObjects(interactables, false);
    if (hits.length > 0) {
      const { kind, id } = hits[0].object.userData as { kind: string; id: string };
      hoveredKey = `${kind}:${id}`;
      renderer.domElement.style.cursor = 'pointer';
    } else {
      hoveredKey = null;
      renderer.domElement.style.cursor = 'grab';
    }
  };

  renderer.domElement.addEventListener('pointerdown', handlePointerDown);
  renderer.domElement.addEventListener('pointerup', handlePointerUp);
  renderer.domElement.addEventListener('pointermove', handlePointerMove);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

  // Responsive resize observer
  const resizeObserver = new ResizeObserver(() => {
    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 320);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  resizeObserver.observe(container);

  // =========================================================================
  // RENDER LOOP (GPU rAF + Software-WebGL afterDraw pacing)
  // =========================================================================
  let disposed = false;
  let frameId = 0;
  let lastTime = performance.now();
  let elapsed = 0;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function stepScene(dt: number) {
    if (!prefersReducedMotion) {
      elapsed += dt;
    }

    // Smoothly damp exploded architecture separation
    currentExplode = dampValue(currentExplode, targetExplode, 6.5, dt);

    // Explode vertical tiers smoothly
    platterGroup.position.y = currentExplode * 0.22;
    columnGroup.position.y = currentExplode * 0.42;
    conduitGroup.position.y = currentExplode * 0.55;
    gimbalAssembly.position.y = 2.15 + currentExplode * 0.92;
    coreCrystalGroup.position.y =
      2.15 + currentExplode * 1.15 + (prefersReducedMotion ? 0 : Math.sin(elapsed * 1.6) * 0.06);
    crownGroup.position.y = 3.55 + currentExplode * 1.68;
    corePointLight.position.y = coreCrystalGroup.position.y;

    // Gentle mechanical gimbal & crystal rotation
    if (!prefersReducedMotion) {
      outerGimbal.rotation.y = elapsed * 0.28;
      outerGimbal.rotation.x = Math.sin(elapsed * 0.45) * 0.22;
      innerGimbal.rotation.z = -elapsed * 0.42;
      innerGimbal.rotation.x = elapsed * 0.24;
      coreCrystalGroup.rotation.y = -elapsed * 0.38;
      crownGroup.rotation.y = elapsed * 0.22;
    }

    // Position and animate the 7 composite module satellites
    const orbitPhase = prefersReducedMotion ? 0 : elapsed * 0.14;
    for (let i = 0; i < satellites.length; i++) {
      const sat = satellites[i];
      const p = computeSatellitePosition(sat.index, satellites.length, currentExplode, orbitPhase);
      const bob = prefersReducedMotion ? 0 : Math.sin(elapsed * 1.4 + i * 0.9) * 0.08;
      sat.group.position.set(p.x, p.y + bob, p.z);
      sat.group.lookAt(0, p.y, 0);

      const isSelected = sat.id === activeModuleId;
      const isHovered = hoveredKey === `module:${sat.id}`;
      const targetScale = isSelected ? 1.24 : isHovered ? 1.12 : 1.0;
      const nextScale = dampValue(sat.group.scale.x, targetScale, 8, dt);
      sat.group.scale.setScalar(nextScale);
      sat.lensMat.emissiveIntensity = isSelected ? 2.4 : isHovered ? 1.6 : 0.9;

      // Sync arc visual scale & rotation with orbital phase
      sat.arcMesh.rotation.y = orbitPhase;
      sat.arcMesh.scale.set(
        1 + currentExplode * 0.4,
        1 + currentExplode * 0.28,
        1 + currentExplode * 0.4,
      );
    }

    // Highlight active Indian Territory Hub beacon on the platter
    for (const hub of TERRITORY_HUBS) {
      const entry = hubGroups[hub.id];
      if (!entry) continue;
      const isSelected = hub.id === activeHubId;
      const isHovered = hoveredKey === `hub:${hub.id}`;
      const targetS = isSelected ? 1.45 : isHovered ? 1.2 : 1.0;
      const nextS = dampValue(entry.group.scale.y, targetS, 9, dt);
      entry.group.scale.set(1 + (nextS - 1) * 0.5, nextS, 1 + (nextS - 1) * 0.5);
      entry.cap.rotation.y = elapsed * (isSelected ? 1.8 : 0.6);
      (entry.ring.material as THREE.MeshBasicMaterial).opacity = isSelected ? 0.95 : 0.35;
    }

    // Smooth camera preset transition
    if (cameraTransitionActive) {
      const alpha = 1 - Math.exp(-5.5 * Math.min(dt, 0.1));
      camera.position.lerp(camTargetPos, alpha);
      controls.target.lerp(camTargetLook, alpha);
      if (
        camera.position.distanceTo(camTargetPos) < 0.03 &&
        controls.target.distanceTo(camTargetLook) < 0.03
      ) {
        camera.position.copy(camTargetPos);
        controls.target.copy(camTargetLook);
        cameraTransitionActive = false;
      }
    }

    controls.update();
  }

  function tick() {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    stepScene(dt);
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  // Kick off first render immediately
  tick();

  return {
    setExplodeFactor(value: number) {
      targetExplode = Math.max(0, Math.min(1, value));
    },
    setFinish(finish: FinishPresetId) {
      const palette = FINISH_PALETTES[finish];
      matAnodizedHull.color.setHex(palette.bodyColor);
      matMachinedMetal.color.setHex(palette.accentMetalColor);
      matCoreCrystal.color.setHex(palette.crystalColor);
      matEmissiveCore.emissive.setHex(palette.emissiveColor);
      rimLight.color.setHex(palette.rimLightColor);
      corePointLight.color.setHex(palette.emissiveColor);
      matArcGold.color.setHex(palette.accentMetalColor);
      matArcGold.emissive.setHex(palette.emissiveColor);
    },
    setCameraPreset(presetId: CameraPresetConfig['id']) {
      const preset = CAMERA_PRESETS[presetId];
      if (!preset) return;
      camTargetPos.set(preset.position.x, preset.position.y, preset.position.z);
      camTargetLook.set(preset.target.x, preset.target.y, preset.target.z);
      cameraTransitionActive = true;
    },
    setSelectedModule(moduleId: string) {
      activeModuleId = moduleId;
    },
    setSelectedHub(hubId: string) {
      activeHubId = hubId;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      textures.dispose();
      envTarget.dispose();
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
