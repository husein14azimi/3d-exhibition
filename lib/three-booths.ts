import * as THREE from 'three';
import {
  assetUrl,
  BoothBannerSlot,
  BoothSpec,
  HALL_BOUNDS,
  SubBoothSpec,
} from './expo-data';
import { CrowdAgentState } from './navigation';

export interface BuiltBooth {
  spec: BoothSpec;
  group: THREE.Group;
  sculptureGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  beaconRing: THREE.Mesh;
  spotMesh: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
  videoElements: HTMLVideoElement[];
}

export interface BuiltHall {
  group: THREE.Group;
  floorMesh: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function createRadialShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.08,
      size / 2,
      size / 2,
      size * 0.48
    );
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#E8ECF1';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 240; i++) {
      const rx = (Math.sin(i * 78.233) * 0.5 + 0.5) * size;
      const ry = (Math.cos(i * 45.164) * 0.5 + 0.5) * size;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(148, 163, 184, 0.14)' : 'rgba(255, 255, 255, 0.32)';
      ctx.fillRect(rx, ry, 2, 2);
    }

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 2;
    const step = size / 4;
    for (let p = 0; p <= size; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 12);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function loadImageTexture(
  src: string,
  maxAnisotropy: number,
  onLoaded: (tex: THREE.Texture) => void,
  disposables: Array<{ dispose: () => void }>
) {
  const loader = new THREE.TextureLoader();
  loader.load(assetUrl(src), (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    disposables.push(tex);
    onLoaded(tex);
  });
}

function buildBannerMesh(
  slot: BoothBannerSlot,
  accentHex: string,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
  videoElements: HTMLVideoElement[]
): THREE.Group {
  const bannerGroup = new THREE.Group();
  bannerGroup.position.set(slot.offset[0], slot.offset[1], slot.offset[2]);
  if (slot.rotationY) {
    bannerGroup.rotation.y = slot.rotationY;
  }

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.6,
    flatShading: true,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.72,
    flatShading: true,
  });
  disposables.push(frameMat, silverMat);

  const screenGeo = new THREE.PlaneGeometry(slot.width, slot.height);
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.05,
    emissive: 0x0f172a,
    emissiveIntensity: slot.mediaType === 'video' ? 0.22 : 0.08,
  });
  disposables.push(screenGeo, screenMat);

  if (slot.mediaType === 'video') {
    // Load optional fallback image first so monitor never renders blank while video buffers
    if (slot.fallbackSrc) {
      loadImageTexture(
        slot.fallbackSrc,
        maxAnisotropy,
        (tex) => {
          if (!screenMat.map) {
            screenMat.map = tex;
            screenMat.color.setHex(0xffffff);
            screenMat.needsUpdate = true;
          }
        },
        disposables
      );
    }

    const video = document.createElement('video');
    video.src = assetUrl(slot.src);
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';
    videoElements.push(video);

    const activateVideoTex = () => {
      const vTex = new THREE.VideoTexture(video);
      vTex.colorSpace = THREE.SRGBColorSpace;
      vTex.minFilter = THREE.LinearFilter;
      vTex.magFilter = THREE.LinearFilter;
      disposables.push(vTex);
      screenMat.map = vTex;
      screenMat.color.setHex(0xffffff);
      screenMat.emissiveIntensity = 0.28;
      screenMat.needsUpdate = true;
    };

    video.addEventListener('loadeddata', activateVideoTex, { once: true });
    video.play().catch(() => {
      // Retried automatically on first user gesture
    });
  } else {
    loadImageTexture(
      slot.src,
      maxAnisotropy,
      (tex) => {
        screenMat.map = tex;
        screenMat.color.setHex(0xffffff);
        screenMat.needsUpdate = true;
      },
      disposables
    );
  }

  const face = new THREE.Mesh(screenGeo, screenMat);

  if (slot.kind === 'standee') {
    // Physical roll-up cassette base + rear support pole + graphic sheet
    const baseGeo = new THREE.BoxGeometry(slot.width + 0.14, 0.1, 0.26);
    const baseMesh = new THREE.Mesh(baseGeo, silverMat);
    baseMesh.position.set(0, -slot.height / 2 - 0.05, 0);
    baseMesh.castShadow = true;

    const poleGeo = new THREE.CylinderGeometry(0.025, 0.025, slot.height + 0.06, 6);
    const poleMesh = new THREE.Mesh(poleGeo, silverMat);
    poleMesh.position.set(0, 0, -0.04);

    const topBarGeo = new THREE.BoxGeometry(slot.width + 0.06, 0.05, 0.05);
    const topBar = new THREE.Mesh(topBarGeo, frameMat);
    topBar.position.set(0, slot.height / 2 + 0.025, 0);

    const backGeo = new THREE.PlaneGeometry(slot.width, slot.height);
    const backPlane = new THREE.Mesh(backGeo, silverMat);
    backPlane.rotation.y = Math.PI;
    backPlane.position.z = -0.01;

    disposables.push(baseGeo, poleGeo, topBarGeo, backGeo);
    bannerGroup.add(baseMesh, poleMesh, topBar, face, backPlane);
  } else if (slot.kind === 'hanging_flag') {
    // Double-sided suspended banner with top & bottom weighted rods
    const rodGeo = new THREE.CylinderGeometry(0.03, 0.03, slot.width + 0.16, 6);
    rodGeo.rotateZ(Math.PI / 2);
    const topRod = new THREE.Mesh(rodGeo, frameMat);
    topRod.position.y = slot.height / 2 + 0.03;
    const botRod = new THREE.Mesh(rodGeo, frameMat);
    botRod.position.y = -slot.height / 2 - 0.03;

    const cableGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.9, 4);
    const c1 = new THREE.Mesh(cableGeo, silverMat);
    c1.position.set(-slot.width * 0.35, slot.height / 2 + 0.45, 0);
    const c2 = new THREE.Mesh(cableGeo, silverMat);
    c2.position.set(slot.width * 0.35, slot.height / 2 + 0.45, 0);

    const backFace = new THREE.Mesh(screenGeo, screenMat);
    backFace.rotation.y = Math.PI;
    backFace.position.z = -0.012;
    face.position.z = 0.012;

    disposables.push(rodGeo, cableGeo);
    bannerGroup.add(topRod, botRod, c1, c2, face, backFace);
  } else if (slot.kind === 'video_wall' || slot.kind === 'counter_monitor') {
    // Sleek bezel chassis + stand arm for counter monitor
    const bezelDepth = slot.kind === 'video_wall' ? 0.16 : 0.07;
    const bezelPad = slot.kind === 'video_wall' ? 0.24 : 0.09;
    const chassisGeo = new THREE.BoxGeometry(
      slot.width + bezelPad,
      slot.height + bezelPad,
      bezelDepth
    );
    const chassis = new THREE.Mesh(chassisGeo, frameMat);
    chassis.position.z = -bezelDepth / 2 - 0.01;
    chassis.castShadow = true;
    disposables.push(chassisGeo);

    if (slot.kind === 'counter_monitor') {
      const standGeo = new THREE.BoxGeometry(0.1, 0.28, 0.1);
      const stand = new THREE.Mesh(standGeo, silverMat);
      stand.position.set(0, -slot.height / 2 - 0.14, -0.05);
      const footGeo = new THREE.BoxGeometry(0.32, 0.03, 0.24);
      const foot = new THREE.Mesh(footGeo, frameMat);
      foot.position.set(0, -slot.height / 2 - 0.28, -0.02);
      disposables.push(standGeo, footGeo);
      bannerGroup.add(stand, foot);
    }

    // Subtle accent status strip on monitor bezel bottom
    const stripGeo = new THREE.BoxGeometry(slot.width * 0.3, 0.025, 0.02);
    const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(accentHex) });
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.set(0, -slot.height / 2 - bezelPad * 0.35, 0.01);
    disposables.push(stripGeo, stripMat);

    bannerGroup.add(chassis, face, strip);
  } else {
    // Fascia, backwall_full, backwall_center
    if (slot.kind === 'backwall_center' || slot.kind === 'backwall_full') {
      const backingGeo = new THREE.BoxGeometry(slot.width + 0.12, slot.height + 0.12, 0.05);
      const backing = new THREE.Mesh(backingGeo, frameMat);
      backing.position.z = -0.03;
      disposables.push(backingGeo);
      bannerGroup.add(backing);
    }
    bannerGroup.add(face);
  }

  return bannerGroup;
}

function buildSubBooth(
  sub: SubBoothSpec,
  baseHeight: number,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(sub.offset[0], baseHeight, sub.offset[1]);

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(sub.accentHex),
    roughness: 0.32,
    metalness: 0.2,
    flatShading: true,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.72,
    metalness: 0.06,
    flatShading: true,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.55,
    flatShading: true,
  });
  disposables.push(accentMat, bodyMat, darkMat);

  // Inner sub-booth carpet tile
  const padGeo = new THREE.BoxGeometry(sub.size.width, 0.06, sub.size.depth);
  const pad = new THREE.Mesh(padGeo, accentMat);
  pad.position.y = 0.03;
  g.add(pad);

  // Rear partition + side mini-poles
  const wallH = 2.05;
  const wallGeo = new THREE.BoxGeometry(sub.size.width - 0.12, wallH, 0.1);
  const wall = new THREE.Mesh(wallGeo, bodyMat);
  wall.position.set(0, wallH / 2 + 0.06, -sub.size.depth / 2 + 0.08);
  g.add(wall);

  // Mini fascia overhead header with sub-booth owner image
  const signGeo = new THREE.PlaneGeometry(sub.size.width - 0.16, 0.42);
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    emissive: 0x0f172a,
    emissiveIntensity: 0.1,
  });
  loadImageTexture(
    sub.bannerSrc,
    maxAnisotropy,
    (tex) => {
      signMat.map = tex;
      signMat.color.setHex(0xffffff);
      signMat.needsUpdate = true;
    },
    disposables
  );
  const sign = new THREE.Mesh(signGeo, signMat);
  sign.position.set(0, wallH + 0.22, -sub.size.depth / 2 + 0.14);
  g.add(sign);

  // Mini demo counter + miniature geometric prop
  const counterGeo = new THREE.BoxGeometry(0.95, 0.72, 0.42);
  const counter = new THREE.Mesh(counterGeo, darkMat);
  counter.position.set(0, 0.42, 0.25);
  const propGeo = new THREE.OctahedronGeometry(0.18, 0);
  const prop = new THREE.Mesh(propGeo, accentMat);
  prop.position.set(0, 0.96, 0.25);
  g.add(counter, prop);

  disposables.push(padGeo, wallGeo, signGeo, signMat, counterGeo, propGeo);
  return g;
}

export function buildExhibitionHall(maxAnisotropy: number): BuiltHall {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const hallW = HALL_BOUNDS.maxX - HALL_BOUNDS.minX + 6;
  const hallD = HALL_BOUNDS.maxZ - HALL_BOUNDS.minZ + 6;

  // 1. Primary concrete-terrazzo exhibition floor
  const floorTex = createFloorGridTexture(maxAnisotropy);
  disposables.push(floorTex);
  const floorGeo = new THREE.PlaneGeometry(hallW, hallD, 1, 1);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.05,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.receiveShadow = true;
  floorMesh.name = 'expo-floor';
  group.add(floorMesh);
  disposables.push(floorGeo, floorMat);

  // 2. Central promenade inlaid runner
  const runnerGeo = new THREE.PlaneGeometry(5.6, 30, 1, 1);
  runnerGeo.rotateX(-Math.PI / 2);
  const runnerMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ec,
    roughness: 0.72,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const runner = new THREE.Mesh(runnerGeo, runnerMat);
  runner.position.set(0, 0.02, 4.5);
  runner.receiveShadow = true;
  group.add(runner);
  disposables.push(runnerGeo, runnerMat);

  // 3. Perimeter architectural gallery balustrades
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.82,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.65,
  });
  disposables.push(wallMat, trimMat);

  const curbH = 1.25;
  const northWallGeo = new THREE.BoxGeometry(hallW, curbH, 0.55);
  const northWall = new THREE.Mesh(northWallGeo, wallMat);
  northWall.position.set(0, curbH / 2, HALL_BOUNDS.minZ - 2.2);
  northWall.receiveShadow = true;
  group.add(northWall);

  const southWingW = (hallW - 10) / 2;
  const southWingGeo = new THREE.BoxGeometry(southWingW, curbH, 0.55);
  const southLeft = new THREE.Mesh(southWingGeo, wallMat);
  southLeft.position.set(-(hallW / 2 - southWingW / 2), curbH / 2, HALL_BOUNDS.maxZ + 2.2);
  const southRight = new THREE.Mesh(southWingGeo, wallMat);
  southRight.position.set(hallW / 2 - southWingW / 2, curbH / 2, HALL_BOUNDS.maxZ + 2.2);
  group.add(southLeft, southRight);

  const sideWallGeo = new THREE.BoxGeometry(0.55, curbH, hallD);
  const westWall = new THREE.Mesh(sideWallGeo, wallMat);
  westWall.position.set(HALL_BOUNDS.minX - 2.2, curbH / 2, 0);
  const eastWall = new THREE.Mesh(sideWallGeo, wallMat);
  eastWall.position.set(HALL_BOUNDS.maxX + 2.2, curbH / 2, 0);
  group.add(westWall, eastWall);
  disposables.push(northWallGeo, southWingGeo, sideWallGeo);

  // 4. Overhead architectural skylight trusses
  const trussColGeo = new THREE.BoxGeometry(0.5, 11.5, 0.5);
  const trussBeamGeo = new THREE.BoxGeometry(hallW - 2, 0.42, 0.5);
  disposables.push(trussColGeo, trussBeamGeo);

  const trussZPositions = [-15, -5, 5, 15];
  for (const tz of trussZPositions) {
    const leftCol = new THREE.Mesh(trussColGeo, trimMat);
    leftCol.position.set(HALL_BOUNDS.minX - 1.6, 5.75, tz);
    const rightCol = new THREE.Mesh(trussColGeo, trimMat);
    rightCol.position.set(HALL_BOUNDS.maxX + 1.6, 5.75, tz);
    const topBeam = new THREE.Mesh(trussBeamGeo, trimMat);
    topBeam.position.set(0, 11.5, tz);
    group.add(leftCol, rightCol, topBeam);
  }

  // 5. Open South Entrance Pylons
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.3,
    metalness: 0.25,
    flatShading: true,
  });
  const archColGeo = new THREE.BoxGeometry(0.55, 3.6, 0.55);
  const pylonCapGeo = new THREE.BoxGeometry(0.65, 0.22, 0.65);
  const archLeft = new THREE.Mesh(archColGeo, trimMat);
  archLeft.position.set(-4.8, 1.8, 21.0);
  const archRight = new THREE.Mesh(archColGeo, trimMat);
  archRight.position.set(4.8, 1.8, 21.0);
  const capLeft = new THREE.Mesh(pylonCapGeo, pylonMat);
  capLeft.position.set(-4.8, 3.7, 21.0);
  const capRight = new THREE.Mesh(pylonCapGeo, pylonMat);
  capRight.position.set(4.8, 3.7, 21.0);
  group.add(archLeft, archRight, capLeft, capRight);
  disposables.push(archColGeo, pylonCapGeo, pylonMat);

  // 6. InstancedMesh low-poly architectural planters along promenade
  const planterLocations = [
    { x: -3.6, z: 15.5 },
    { x: 3.6, z: 15.5 },
    { x: -3.6, z: 10.0 },
    { x: 3.6, z: 10.0 },
    { x: -3.6, z: -2.0 },
    { x: 3.6, z: -2.0 },
    { x: -10.5, z: 17.0 },
    { x: 10.5, z: 17.0 },
    { x: -10.5, z: -15.5 },
    { x: 10.5, z: -15.5 },
  ];

  const potGeo = new THREE.CylinderGeometry(0.55, 0.42, 0.7, 6);
  potGeo.translate(0, 0.35, 0);
  const potMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.78,
    metalness: 0.1,
    flatShading: true,
  });
  const potInstanced = new THREE.InstancedMesh(
    potGeo,
    potMat,
    planterLocations.length
  );
  potInstanced.castShadow = true;
  potInstanced.receiveShadow = true;

  const treeGeo = new THREE.IcosahedronGeometry(0.75, 0);
  treeGeo.translate(0, 1.35, 0);
  const treeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });
  const treeInstanced = new THREE.InstancedMesh(
    treeGeo,
    treeMat,
    planterLocations.length
  );
  treeInstanced.castShadow = true;

  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.14, 0.65, 5);
  trunkGeo.translate(0, 0.9, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x78553a,
    roughness: 0.9,
    flatShading: true,
  });
  const trunkInstanced = new THREE.InstancedMesh(
    trunkGeo,
    trunkMat,
    planterLocations.length
  );

  planterLocations.forEach((loc, i) => {
    const scaleVar = 0.9 + (i % 3) * 0.1;
    _dummy.position.set(loc.x, 0, loc.z);
    _dummy.rotation.set(0, i * 0.7, 0);
    _dummy.scale.setScalar(scaleVar);
    _dummy.updateMatrix();
    potInstanced.setMatrixAt(i, _dummy.matrix);
    trunkInstanced.setMatrixAt(i, _dummy.matrix);
    treeInstanced.setMatrixAt(i, _dummy.matrix);

    _color.setHex(i % 2 === 0 ? 0x3b8a63 : 0x4ca676);
    treeInstanced.setColorAt(i, _color);
  });

  potInstanced.instanceMatrix.needsUpdate = true;
  trunkInstanced.instanceMatrix.needsUpdate = true;
  treeInstanced.instanceMatrix.needsUpdate = true;
  if (treeInstanced.instanceColor) treeInstanced.instanceColor.needsUpdate = true;
  potInstanced.computeBoundingSphere();
  trunkInstanced.computeBoundingSphere();
  treeInstanced.computeBoundingSphere();

  group.add(potInstanced, trunkInstanced, treeInstanced);
  disposables.push(potGeo, potMat, treeGeo, treeMat, trunkGeo, trunkMat);

  return { group, floorMesh, disposables };
}

function buildSculpture(
  booth: BoothSpec,
  accentMat: THREE.MeshStandardMaterial,
  metalMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial
): THREE.Group {
  const sc = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.3,
    metalness: 0.1,
    flatShading: true,
  });

  switch (booth.sculpture) {
    case 'robot_arm': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 0.4, 6), darkMat);
      base.position.y = 0.2;
      const shoulder = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), accentMat);
      shoulder.position.y = 0.55;
      const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 0.24), whiteMat);
      lowerArm.position.set(0, 1.1, 0);
      lowerArm.rotation.z = 0.25;
      const elbow = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), accentMat);
      elbow.position.set(-0.16, 1.65, 0);
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.95, 0.2), metalMat);
      upperArm.position.set(0.18, 2.0, 0);
      upperArm.rotation.z = -0.65;
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 4), accentMat);
      claw.position.set(0.58, 2.3, 0);
      claw.rotation.z = -Math.PI / 2;
      sc.add(base, shoulder, lowerArm, elbow, upperArm, claw);
      break;
    }

    case 'solar_turbine': {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 2.3, 6), metalMat);
      mast.position.y = 1.15;
      const hub = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), darkMat);
      hub.position.y = 2.35;
      const blades = new THREE.Group();
      blades.position.y = 2.35;
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.22), accentMat);
        const angle = (i * Math.PI * 2) / 3;
        blade.position.set(Math.cos(angle) * 0.55, 0, Math.sin(angle) * 0.55);
        blade.rotation.y = -angle;
        blade.rotation.z = 0.2;
        blades.add(blade);
      }
      sc.userData.spinner = blades;
      const solarWing = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.9), darkMat);
      solarWing.position.set(0, 0.85, 0.75);
      solarWing.rotation.x = 0.45;
      sc.add(mast, hub, blades, solarWing);
      break;
    }

    case 'geodesic_prism': {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.35, 6), darkMat);
      plinth.position.y = 0.175;
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 0), accentMat);
      core.position.y = 1.45;
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 4, 6), metalMat);
      ring1.position.y = 1.45;
      ring1.rotation.x = Math.PI / 3;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.04, 4, 6), whiteMat);
      ring2.position.y = 1.45;
      ring2.rotation.y = Math.PI / 4;
      sc.userData.spinner = core;
      sc.userData.ring = ring1;
      sc.add(plinth, core, ring1, ring2);
      break;
    }

    case 'bio_helix': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.3, 8), darkMat);
      base.position.y = 0.15;
      const helixGroup = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const y = 0.55 + i * 0.34;
        const a = i * 0.85;
        const s1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), accentMat);
        s1.position.set(Math.cos(a) * 0.42, y, Math.sin(a) * 0.42);
        const s2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), whiteMat);
        s2.position.set(Math.cos(a + Math.PI) * 0.42, y, Math.sin(a + Math.PI) * 0.42);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.84, 4), metalMat);
        bar.position.set(0, y, 0);
        bar.rotation.z = Math.PI / 2;
        bar.rotation.y = -a;
        helixGroup.add(s1, s2, bar);
      }
      sc.userData.spinner = helixGroup;
      sc.add(base, helixGroup);
      break;
    }

    case 'concept_vehicle': {
      const turntable = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.22, 8), darkMat);
      turntable.position.y = 0.11;
      const car = new THREE.Group();
      car.position.y = 0.22;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.44, 2.5), accentMat);
      hull.position.y = 0.38;
      const cabin = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.72, 0.46, 4), darkMat);
      cabin.rotation.y = Math.PI / 4;
      cabin.scale.set(0.95, 1, 1.45);
      cabin.position.set(0, 0.78, -0.05);
      const wheelGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.18, 6);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheelOffsets = [
        [-0.68, 0.25, 0.78],
        [0.68, 0.25, 0.78],
        [-0.68, 0.25, -0.78],
        [0.68, 0.25, -0.78],
      ];
      for (const [wx, wy, wz] of wheelOffsets) {
        const w = new THREE.Mesh(wheelGeo, metalMat);
        w.position.set(wx, wy, wz);
        car.add(w);
      }
      car.add(hull, cabin);
      sc.userData.spinner = car;
      sc.add(turntable, car);
      break;
    }

    case 'server_monolith': {
      const towerOffsets = [
        [-0.65, 1.85, 0.55],
        [0, 2.35, 0.3],
        [0.65, 1.65, 0.65],
      ];
      towerOffsets.forEach(([tx, th, tz], idx) => {
        const tower = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.36, th, 6),
          idx === 1 ? darkMat : metalMat
        );
        tower.position.set(tx, th / 2, tz);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.14, 6), accentMat);
        cap.position.set(tx, th + 0.07, tz);
        sc.add(tower, cap);
      });
      const floatPrism = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), accentMat);
      floatPrism.position.set(0, 2.85, 0.3);
      sc.userData.spinner = floatPrism;
      sc.add(floatPrism);
      break;
    }

    case 'acoustic_poly': {
      const stand = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 6), darkMat);
      stand.position.y = 0.475;
      const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), accentMat);
      core.position.y = 1.45;
      const baffle = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.07, 4, 8), whiteMat);
      baffle.position.y = 1.45;
      sc.userData.spinner = core;
      sc.add(stand, core, baffle);
      break;
    }

    case 'design_totem': {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.52, 0.9), darkMat);
      b1.position.y = 0.26;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), whiteMat);
      b2.position.y = 0.88;
      b2.rotation.y = Math.PI / 5;
      const b3 = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), accentMat);
      b3.position.y = 1.72;
      sc.userData.spinner = b3;
      sc.add(b1, b2, b3);
      break;
    }

    case 'keynote_stage': {
      // Stepped stage seating tiers on flanks + speaker lectern + floating emblem + stage arch
      const tierMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.7,
        flatShading: true,
      });
      for (let t = 0; t < 2; t++) {
        const tierL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3 + t * 0.25, 3.0), tierMat);
        tierL.position.set(-4.6 + t * 0.4, 0.15 + t * 0.125, 0.6);
        const tierR = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3 + t * 0.25, 3.0), tierMat);
        tierR.position.set(4.6 - t * 0.4, 0.15 + t * 0.125, 0.6);
        sc.add(tierL, tierR);
      }
      const lectern = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.1, 6), whiteMat);
      lectern.position.set(-1.6, 0.75, 0.85);
      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), accentMat);
      emblem.position.set(1.8, 1.45, 0.65);
      sc.userData.spinner = emblem;
      const stageArch = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.28, 0.35), metalMat);
      stageArch.position.set(0, 4.55, -0.4);
      sc.add(lectern, emblem, stageArch);
      break;
    }
  }

  return sc;
}

export function buildBoothMesh(
  booth: BoothSpec,
  maxAnisotropy: number
): BuiltBooth {
  const group = new THREE.Group();
  group.position.set(booth.position.x, 0, booth.position.z);
  group.rotation.y = booth.facingAngle;

  const disposables: Array<{ dispose: () => void }> = [];
  const videoElements: HTMLVideoElement[] = [];

  const w = booth.size.width;
  const d = booth.size.depth;
  const canopyH = booth.canopyHeight;
  const style = booth.architectureStyle;

  const accentColor = new THREE.Color(booth.accentHex);

  const plinthMat = new THREE.MeshStandardMaterial({
    color: booth.brandPlinthHex ? new THREE.Color(booth.brandPlinthHex) : 0xf8fafc,
    roughness: 0.8,
    metalness: 0.05,
    flatShading: true,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: booth.brandWallHex ? new THREE.Color(booth.brandWallHex) : 0xf1f5f9,
    roughness: 0.72,
    metalness: 0.06,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: style === 'brand_wrapped' ? accentColor.clone().multiplyScalar(0.55) : 0x1e293b,
    roughness: 0.36,
    metalness: 0.62,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.26,
    metalness: 0.22,
    flatShading: true,
  });
  disposables.push(plinthMat, wallMat, trimMat, accentMat);

  // 1. Contact grounding shadow pad
  const shadowGeo = new THREE.PlaneGeometry(w + 1.4, d + 1.4);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowTex = createRadialShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const shadowPad = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPad.position.y = 0.014;
  group.add(shadowPad);
  disposables.push(shadowGeo, shadowTex, shadowMat);

  // 2. Stepped plinth (different heights/shapes per style)
  const baseHeight = style === 'open_island' ? 0.14 : style === 'keynote_arena' ? 0.34 : 0.24;
  const plinthGeo = new THREE.BoxGeometry(w, baseHeight, d);
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = baseHeight / 2;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);
  disposables.push(plinthGeo);

  const plinthBandGeo = new THREE.BoxGeometry(w + 0.06, 0.07, d + 0.06);
  const plinthBand = new THREE.Mesh(plinthBandGeo, accentMat);
  plinthBand.position.y = baseHeight - 0.035;
  group.add(plinthBand);
  disposables.push(plinthBandGeo);

  // 3. Columns & architectural framing tailored to booth style
  const colX = w / 2 - 0.32;
  const colZ = d / 2 - 0.32;
  const colMat = style === 'brand_wrapped' ? accentMat : trimMat;
  const colGeo = new THREE.BoxGeometry(0.26, canopyH, 0.26);
  disposables.push(colGeo);

  if (style === 'open_island') {
    // Open island: only 2 sleek arch pillars supporting overhead beam (no rear wall)
    for (const cx of [-colX, colX]) {
      const col = new THREE.Mesh(colGeo, accentMat);
      col.position.set(cx, canopyH / 2 + baseHeight, 0.3);
      col.castShadow = true;
      group.add(col);
    }
    const archBeamGeo = new THREE.BoxGeometry(w + 0.2, 0.56, 1.4);
    const archBeam = new THREE.Mesh(archBeamGeo, trimMat);
    archBeam.position.set(0, canopyH + baseHeight + 0.28, 1.6);
    archBeam.castShadow = true;
    group.add(archBeam);
    disposables.push(archBeamGeo);
  } else {
    const colPositions: Array<[number, number]> =
      style === 'compact_kiosk'
        ? [
            [-colX, -colZ],
            [colX, -colZ],
          ]
        : [
            [-colX, -colZ],
            [colX, -colZ],
            [-colX, colZ],
            [colX, colZ],
          ];

    for (const [cx, cz] of colPositions) {
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(cx, canopyH / 2 + baseHeight, cz);
      col.castShadow = true;
      group.add(col);
    }

    // Canopy roof (open pergola slats for L-wing, sleek overhang for others)
    const canopyGeo = new THREE.BoxGeometry(
      w + 0.2,
      0.56,
      style === 'compact_kiosk' ? d * 0.68 : d + 0.2
    );
    const canopy = new THREE.Mesh(
      canopyGeo,
      style === 'brand_wrapped' ? accentMat : trimMat
    );
    canopy.position.set(
      0,
      canopyH + baseHeight + 0.28,
      style === 'compact_kiosk' ? 0.55 : 0
    );
    canopy.castShadow = true;
    group.add(canopy);
    disposables.push(canopyGeo);
  }

  // 4. Rear wall & distinctive side wings / brand finishes
  if (booth.hasBackWall && style !== 'keynote_arena') {
    const wallH = style === 'brand_wrapped' ? canopyH : canopyH * 0.84;
    const backWallGeo = new THREE.BoxGeometry(w - 0.72, wallH, 0.22);
    const backPanel = new THREE.Mesh(backWallGeo, wallMat);
    backPanel.position.set(0, wallH / 2 + baseHeight, -colZ);
    backPanel.castShadow = true;
    backPanel.receiveShadow = true;
    group.add(backPanel);
    disposables.push(backWallGeo);

    // Architectural side wing walls for L-wing, obsidian_pod, brand_wrapped, and gallery_step
    if (style === 'l_wing' || style === 'brand_wrapped' || style === 'obsidian_pod') {
      const sideW = style === 'brand_wrapped' ? d * 0.56 : d * 0.42;
      const sideGeo = new THREE.BoxGeometry(0.2, wallH * 0.92, sideW);
      const sideLeft = new THREE.Mesh(sideGeo, wallMat);
      sideLeft.position.set(-colX, (wallH * 0.92) / 2 + baseHeight, -colZ + sideW / 2);
      group.add(sideLeft);
      if (style === 'brand_wrapped') {
        const sideRight = new THREE.Mesh(sideGeo, wallMat);
        sideRight.position.set(colX, (wallH * 0.92) / 2 + baseHeight, -colZ + sideW / 2);
        group.add(sideRight);
      }
      disposables.push(sideGeo);
    }

    if (style === 'gallery_step') {
      // Stepped architectural fin & display cubes along the booth
      const finGeo = new THREE.BoxGeometry(0.22, wallH * 0.82, 1.5);
      const fin = new THREE.Mesh(finGeo, accentMat);
      fin.position.set(colX, (wallH * 0.82) / 2 + baseHeight, -colZ + 0.75);
      group.add(fin);
      disposables.push(finGeo);
    }
  } else if (style === 'keynote_arena') {
    const stageWallGeo = new THREE.BoxGeometry(w - 1.2, canopyH * 0.78, 0.26);
    const stageWall = new THREE.Mesh(stageWallGeo, wallMat);
    stageWall.position.set(0, (canopyH * 0.78) / 2 + baseHeight, -1.5);
    group.add(stageWall);
    disposables.push(stageWallGeo);
  }

  // 5. Reception Desk (omitted in keynote arena & pavilion_multi where sub-booths have their own desks)
  if (style !== 'keynote_arena' && style !== 'pavilion_multi') {
    const deskW = style === 'compact_kiosk' ? 1.25 : 1.75;
    const deskX = style === 'compact_kiosk' ? 0 : -w * 0.22;
    const deskZ = style === 'compact_kiosk' ? d * 0.34 : d * 0.28;
    const deskGeo = new THREE.BoxGeometry(deskW, 0.92, 0.58);
    const desk = new THREE.Mesh(
      deskGeo,
      style === 'brand_wrapped' ? wallMat : trimMat
    );
    desk.position.set(deskX, baseHeight + 0.46, deskZ);
    desk.castShadow = true;
    const deskTopGeo = new THREE.BoxGeometry(deskW + 0.08, 0.08, 0.64);
    const deskTop = new THREE.Mesh(deskTopGeo, accentMat);
    deskTop.position.set(deskX, baseHeight + 0.95, deskZ);
    group.add(desk, deskTop);
    disposables.push(deskGeo, deskTopGeo);
  }

  // 6. Owner-Provided Image Banners, Standees, Flags & Looping Video Monitors
  for (const slot of booth.banners) {
    const bannerObj = buildBannerMesh(
      slot,
      booth.accentHex,
      maxAnisotropy,
      disposables,
      videoElements
    );
    group.add(bannerObj);
  }

  // 7. Inner Sub-Booths ("booths inside a booth" for exhibition-within-exhibition pavilions)
  if (booth.subBooths && booth.subBooths.length > 0) {
    for (const sub of booth.subBooths) {
      const subObj = buildSubBooth(sub, baseHeight, maxAnisotropy, disposables);
      group.add(subObj);
    }
  }

  // 8. Centerpiece Sculpture
  const sculptureGroup = buildSculpture(booth, accentMat, trimMat, trimMat);
  const scX =
    style === 'pavilion_multi'
      ? 0
      : style === 'keynote_arena' || style === 'open_island' || style === 'compact_kiosk'
        ? 0
        : 0.55;
  const scZ = style === 'pavilion_multi' ? 1.45 : style === 'compact_kiosk' ? -0.35 : -0.1;
  sculptureGroup.position.set(scX, baseHeight, scZ);
  group.add(sculptureGroup);

  // 9. Demo Spotlight Orb
  const spotMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  const spotGeo = new THREE.OctahedronGeometry(0.24, 0);
  const spotMesh = new THREE.Mesh(spotGeo, spotMat);
  spotMesh.position.set(0, canopyH + baseHeight - 0.15, 0);
  group.add(spotMesh);
  disposables.push(spotGeo, spotMat);

  // 10. Floor entrance beacon ring
  const beaconGeo = new THREE.RingGeometry(0.65, 0.92, 8);
  beaconGeo.rotateX(-Math.PI / 2);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beaconRing = new THREE.Mesh(beaconGeo, beaconMat);
  const dx = booth.entrance.x - booth.position.x;
  const dz = booth.entrance.z - booth.position.z;
  const cos = Math.cos(-booth.facingAngle);
  const sin = Math.sin(-booth.facingAngle);
  beaconRing.position.set(dx * cos - dz * sin, 0.028, dx * sin + dz * cos);
  group.add(beaconRing);
  disposables.push(beaconGeo, beaconMat);

  // 11. Invisible Raycast Hit Proxy on Layer 1
  const hitGeo = new THREE.BoxGeometry(w + 0.6, canopyH + 1.2, d + 0.6);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitProxy = new THREE.Mesh(hitGeo, hitMat);
  hitProxy.position.y = (canopyH + 1.2) / 2;
  hitProxy.layers.set(1);
  hitProxy.userData.boothId = booth.id;
  group.add(hitProxy);
  disposables.push(hitGeo, hitMat);

  return {
    spec: booth,
    group,
    sculptureGroup,
    hitProxy,
    beaconRing,
    spotMesh,
    disposables,
    videoElements,
  };
}

export function buildAttendeeAvatar(): THREE.Group {
  const avatar = new THREE.Group();

  const shadowTex = createRadialShadowTexture();
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.65, 16),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.018;

  const navRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.6, 12),
    new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  navRing.rotation.x = -Math.PI / 2;
  navRing.position.y = 0.025;

  const bodyGroup = new THREE.Group();
  const torsoMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.35,
    metalness: 0.18,
    flatShading: true,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
    metalness: 0.1,
    flatShading: true,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
    metalness: 0.7,
    flatShading: true,
  });

  const basePedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.25, 6),
    visorMat
  );
  basePedestal.position.y = 0.15;
  basePedestal.castShadow = true;

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.32, 0.85, 6),
    torsoMat
  );
  torso.position.y = 0.72;
  torso.castShadow = true;

  const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 0), headMat);
  head.position.y = 1.38;
  head.castShadow = true;

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.16), visorMat);
  visor.position.set(0, 1.39, -0.18);

  const pointer = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.28, 3),
    new THREE.MeshBasicMaterial({ color: 0x0284c7 })
  );
  pointer.rotation.x = -Math.PI / 2;
  pointer.position.set(0, 0.03, -0.68);

  bodyGroup.add(basePedestal, torso, head, visor);
  avatar.userData.bodyGroup = bodyGroup;
  avatar.add(shadowDisc, navRing, pointer, bodyGroup);

  return avatar;
}

export function buildCrowdInstancedMesh(count: number): THREE.InstancedMesh {
  const geo = new THREE.CylinderGeometry(0.18, 0.26, 1.25, 6);
  geo.translate(0, 0.625, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.1,
    flatShading: true,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const palette = [0x64748b, 0x475569, 0x0ea5e9, 0x10b981, 0xf59e0b];
  for (let i = 0; i < count; i++) {
    _color.setHex(palette[i % palette.length]);
    mesh.setColorAt(i, _color);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  return mesh;
}

export function updateCrowdInstancedMesh(
  mesh: THREE.InstancedMesh,
  agents: CrowdAgentState[],
  elapsed: number
): void {
  for (let i = 0; i < agents.length && i < mesh.count; i++) {
    const a = agents[i];
    const bob = Math.abs(Math.sin(elapsed * 4.5 + i)) * 0.05;
    _dummy.position.set(a.x, bob, a.z);
    _dummy.rotation.set(0, a.yaw, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

export function animateBooths(
  builtBooths: BuiltBooth[],
  elapsed: number,
  activeDemoBoothId: string | null,
  selectedBoothId: string | null
): void {
  for (const b of builtBooths) {
    const isDemo = b.spec.id === activeDemoBoothId;
    const isSelected = b.spec.id === selectedBoothId;
    const spinner = b.sculptureGroup.userData.spinner as THREE.Object3D | undefined;
    const ring = b.sculptureGroup.userData.ring as THREE.Object3D | undefined;

    if (spinner) {
      const speed = isDemo ? 2.8 : 0.45;
      spinner.rotation.y = elapsed * speed;
      if (isDemo) {
        spinner.position.y = Math.sin(elapsed * 5) * 0.12;
      } else {
        spinner.position.y = 0;
      }
    }
    if (ring) {
      ring.rotation.z = elapsed * (isDemo ? 2.2 : 0.3);
    }

    const beaconMat = b.beaconRing.material as THREE.MeshBasicMaterial;
    beaconMat.opacity = isSelected || isDemo ? 0.85 : 0.35;
    const pulseScale =
      isSelected || isDemo ? 1.18 + Math.sin(elapsed * 4) * 0.08 : 1.0;
    b.beaconRing.scale.setScalar(pulseScale);

    const spotMat = b.spotMesh.material as THREE.MeshStandardMaterial;
    spotMat.emissiveIntensity = isDemo ? 1.6 : isSelected ? 0.9 : 0.35;
  }
}
