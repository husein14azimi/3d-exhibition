import * as THREE from 'three';
import { BoothSpec, HALL_BOUNDS } from './expo-data';
import { CrowdAgentState } from './navigation';

export interface BuiltBooth {
  spec: BoothSpec;
  group: THREE.Group;
  sculptureGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  beaconRing: THREE.Mesh;
  spotMesh: THREE.Mesh;
  signMaterial: THREE.MeshStandardMaterial;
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

    // Subtle terrazzo-like architectural concrete specks
    for (let i = 0; i < 240; i++) {
      const rx = (Math.sin(i * 78.233) * 0.5 + 0.5) * size;
      const ry = (Math.cos(i * 45.164) * 0.5 + 0.5) * size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(148, 163, 184, 0.14)' : 'rgba(255, 255, 255, 0.32)';
      ctx.fillRect(rx, ry, 2, 2);
    }

    // Crisp architectural tile seams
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

function createBoothSignTexture(
  booth: BoothSpec,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, w, h);

    // Accent strip
    ctx.fillStyle = booth.accentHex;
    ctx.fillRect(0, 0, 22, h);
    ctx.fillRect(0, h - 8, w, 8);

    // Booth code badge area
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(42, 34, 88, 92);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 42px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(booth.code, 86, 82);

    // Booth name & zone
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 34px system-ui, -apple-system, sans-serif';
    ctx.fillText(booth.name, 152, 64, 336);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(booth.zone, 152, 108, 336);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createKeynoteScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Geometric low-poly motif on stage screen
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.moveTo(48, 200);
    ctx.lineTo(130, 62);
    ctx.lineTo(205, 200);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.beginPath();
    ctx.moveTo(130, 62);
    ctx.lineTo(235, 110);
    ctx.lineTo(205, 200);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 32px system-ui, -apple-system, sans-serif';
    ctx.fillText('FORMA EXPO 2026', 240, 104);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('Spatial Systems & Architecture', 240, 142);

    ctx.fillStyle = '#FDA4AF';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('KEYNOTE STAGE · LIVE SESSION', 240, 182);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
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

  // 2. Central promenade inlaid runner (offset Y +0.02 with polygonOffset)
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

  // 3. Perimeter architectural gallery balustrades (low 1.35m height so orbiting camera is never occluded)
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

  // Split South curb leaving an open central entrance promenade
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

  // 4. Overhead architectural skylight trusses (high 11.5m portal frames so view to stage stays clear)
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

  // 5. Open South Entrance Pylons (no overhead crossbar blocking camera)
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.3,
    metalness: 0.25,
    flatShading: true,
  });
  const archColGeo = new THREE.BoxGeometry(0.55, 3.6, 0.55);
  const pylonCapGeo = new THREE.BoxGeometry(0.65, 0.22, 0.65);
  const archLeft = new THREE.Mesh(archColGeo, trimMat);
  archLeft.position.set(-4.8, 1.8, 20.5);
  const archRight = new THREE.Mesh(archColGeo, trimMat);
  archRight.position.set(4.8, 1.8, 20.5);
  const capLeft = new THREE.Mesh(pylonCapGeo, pylonMat);
  capLeft.position.set(-4.8, 3.7, 20.5);
  const capRight = new THREE.Mesh(pylonCapGeo, pylonMat);
  capRight.position.set(4.8, 3.7, 20.5);
  group.add(archLeft, archRight, capLeft, capRight);
  disposables.push(archColGeo, pylonCapGeo, pylonMat);

  // 6. InstancedMesh low-poly architectural planters along promenade
  const planterLocations = [
    { x: -3.5, z: 15 },
    { x: 3.5, z: 15 },
    { x: -3.5, z: 9.5 },
    { x: 3.5, z: 9.5 },
    { x: -3.5, z: -2 },
    { x: 3.5, z: -2 },
    { x: -11, z: 16 },
    { x: 11, z: 16 },
    { x: -11, z: -15 },
    { x: 11, z: -15 },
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
  darkMat: THREE.MeshStandardMaterial,
  maxAnisotropy: number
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
      const turntable = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.22, 8), darkMat);
      turntable.position.y = 0.11;
      const car = new THREE.Group();
      car.position.y = 0.22;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.42, 2.3), accentMat);
      hull.position.y = 0.38;
      const cabin = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.68, 0.44, 4), darkMat);
      cabin.rotation.y = Math.PI / 4;
      cabin.scale.set(0.95, 1, 1.45);
      cabin.position.set(0, 0.76, -0.05);
      const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 6);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheelOffsets = [
        [-0.62, 0.24, 0.72],
        [0.62, 0.24, 0.72],
        [-0.62, 0.24, -0.72],
        [0.62, 0.24, -0.72],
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
        [-0.65, 1.85, 0],
        [0, 2.35, -0.25],
        [0.65, 1.65, 0.1],
      ];
      towerOffsets.forEach(([tx, th, tz], idx) => {
        const tower = new THREE.Mesh(
          new THREE.CylinderGeometry(0.36, 0.4, th, 6),
          idx === 1 ? darkMat : metalMat
        );
        tower.position.set(tx, th / 2, tz);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 6), accentMat);
        cap.position.set(tx, th + 0.07, tz);
        sc.add(tower, cap);
      });
      const floatPrism = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), accentMat);
      floatPrism.position.set(0, 2.85, -0.25);
      sc.userData.spinner = floatPrism;
      sc.add(floatPrism);
      break;
    }

    case 'acoustic_poly': {
      const stand = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.0, 6), darkMat);
      stand.position.y = 0.5;
      const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), accentMat);
      core.position.y = 1.55;
      const baffle = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.08, 4, 8), whiteMat);
      baffle.position.y = 1.55;
      sc.userData.spinner = core;
      sc.add(stand, core, baffle);
      break;
    }

    case 'design_totem': {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.95), darkMat);
      b1.position.y = 0.275;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), whiteMat);
      b2.position.y = 0.92;
      b2.rotation.y = Math.PI / 5;
      const b3 = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), accentMat);
      b3.position.y = 1.82;
      sc.userData.spinner = b3;
      sc.add(b1, b2, b3);
      break;
    }

    case 'keynote_stage': {
      // Panoramic stage screen with procedural graphic
      const screenTex = createKeynoteScreenTexture(maxAnisotropy);
      const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.2, 0.32), darkMat);
      screenFrame.position.set(0, 2.45, -1.35);
      const screenFace = new THREE.Mesh(
        new THREE.PlaneGeometry(7.1, 2.8),
        new THREE.MeshStandardMaterial({
          map: screenTex,
          color: 0xffffff,
          roughness: 0.35,
          emissive: 0x111827,
          emissiveIntensity: 0.35,
        })
      );
      screenFace.position.set(0, 2.45, -1.18);

      // Speaker lectern & holographic stage emblem
      const lectern = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.1, 6), whiteMat);
      lectern.position.set(-1.6, 0.75, 0.65);
      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), accentMat);
      emblem.position.set(1.8, 1.45, 0.45);
      sc.userData.spinner = emblem;

      // Overhead lighting truss bar
      const stageArch = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.28, 0.35), metalMat);
      stageArch.position.set(0, 4.35, -0.4);
      sc.add(screenFrame, screenFace, lectern, emblem, stageArch);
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

  const w = booth.size.width;
  const d = booth.size.depth;
  const isKeynote = booth.sculpture === 'keynote_stage';
  const canopyH = isKeynote ? 4.8 : 3.6;

  const accentColor = new THREE.Color(booth.accentHex);

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.82,
    metalness: 0.05,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.68,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.26,
    metalness: 0.22,
    flatShading: true,
  });

  // 1. Contact grounding shadow pad under booth
  const shadowGeo = new THREE.PlaneGeometry(w + 1.4, d + 1.4);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createRadialShadowTexture(),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const shadowPad = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPad.position.y = 0.014;
  group.add(shadowPad);

  // 2. Stepped architectural plinth base (grounded flush at y = 0)
  const baseHeight = 0.24;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w, baseHeight, d), plinthMat);
  plinth.position.y = baseHeight / 2;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // Accent perimeter reveal line around plinth
  const plinthBand = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.06, 0.07, d + 0.06),
    accentMat
  );
  plinthBand.position.y = baseHeight - 0.04;
  group.add(plinthBand);

  // 3. Structural rear backdrop wall & corner columns (except keynote has open side wings)
  const colGeo = new THREE.BoxGeometry(0.26, canopyH, 0.26);
  const colX = w / 2 - 0.32;
  const colZ = d / 2 - 0.32;
  const colPositions: Array<[number, number]> = [
    [-colX, -colZ],
    [colX, -colZ],
    [-colX, colZ],
    [colX, colZ],
  ];
  for (const [cx, cz] of colPositions) {
    const col = new THREE.Mesh(colGeo, trimMat);
    col.position.set(cx, canopyH / 2 + baseHeight, cz);
    col.castShadow = true;
    group.add(col);
  }

  if (!isKeynote) {
    const backPanel = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.9, canopyH * 0.72, 0.22),
      plinthMat
    );
    backPanel.position.set(0, (canopyH * 0.72) / 2 + baseHeight, -colZ);
    backPanel.castShadow = true;
    backPanel.receiveShadow = true;
    group.add(backPanel);

    // Reception desk positioned toward front edge
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.92, 0.58), trimMat);
    desk.position.set(-w * 0.22, baseHeight + 0.46, d * 0.28);
    desk.castShadow = true;
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 0.64), accentMat);
    deskTop.position.set(-w * 0.22, baseHeight + 0.95, d * 0.28);
    group.add(desk, deskTop);
  }

  // 4. Cantilevered canopy fascia + procedural legible signage banner
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.2, 0.56, d + 0.2),
    trimMat
  );
  canopy.position.y = canopyH + baseHeight + 0.28;
  canopy.castShadow = true;
  group.add(canopy);

  const signTex = createBoothSignTexture(booth, maxAnisotropy);
  const signMaterial = new THREE.MeshStandardMaterial({
    map: signTex,
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.1,
    emissive: 0x0f172a,
    emissiveIntensity: 0.18,
  });
  const signPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.4, 0.78),
    signMaterial
  );
  signPanel.position.set(0, canopyH + baseHeight + 0.28, d / 2 + 0.12);
  group.add(signPanel);

  // 5. Centerpiece sculpture inside booth
  const sculptureGroup = buildSculpture(
    booth,
    accentMat,
    trimMat,
    trimMat,
    maxAnisotropy
  );
  sculptureGroup.position.set(isKeynote ? 0 : 0.45, baseHeight, isKeynote ? 0 : -0.1);
  group.add(sculptureGroup);

  // 6. Demo spotlight orb above centerpiece
  const spotMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  const spotMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), spotMat);
  spotMesh.position.set(0, canopyH + baseHeight - 0.15, 0);
  group.add(spotMesh);

  // 7. Floor entrance beacon ring (at world entrance position, rendered flat on floor)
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
  // Position relative to booth center so it sits at booth.entrance
  const dx = booth.entrance.x - booth.position.x;
  const dz = booth.entrance.z - booth.position.z;
  const cos = Math.cos(-booth.facingAngle);
  const sin = Math.sin(-booth.facingAngle);
  beaconRing.position.set(dx * cos - dz * sin, 0.028, dx * sin + dz * cos);
  group.add(beaconRing);

  // 8. Invisible raycast hit proxy on Layer 1 for crisp mobile tap selection
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.6, canopyH + 1.2, d + 0.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = (canopyH + 1.2) / 2;
  hitProxy.layers.set(1);
  hitProxy.userData.boothId = booth.id;
  group.add(hitProxy);

  return {
    spec: booth,
    group,
    sculptureGroup,
    hitProxy,
    beaconRing,
    spotMesh,
    signMaterial,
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

  // Direction chevron ring on floor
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

  // Forward visor facing -Z (matching yaw = 0 looking down -Z)
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.16), visorMat);
  visor.position.set(0, 1.39, -0.18);

  // Forward heading pointer on floor ring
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

    // Highlight beacon & spotlight when selected or running demo
    const beaconMat = b.beaconRing.material as THREE.MeshBasicMaterial;
    beaconMat.opacity = isSelected || isDemo ? 0.85 : 0.35;
    const pulseScale = isSelected || isDemo ? 1.18 + Math.sin(elapsed * 4) * 0.08 : 1.0;
    b.beaconRing.scale.setScalar(pulseScale);

    const spotMat = b.spotMesh.material as THREE.MeshStandardMaterial;
    spotMat.emissiveIntensity = isDemo ? 1.6 : isSelected ? 0.9 : 0.35;
  }
}
