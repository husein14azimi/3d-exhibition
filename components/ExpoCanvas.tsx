'use client';

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ATTENDEE_SPAWN,
  BOOTH_SPECS,
  BoothSpec,
  HALL_BOUNDS,
} from '@/lib/expo-data';
import {
  computePathLength,
  CrowdAgentState,
  findPath,
  resolveCollision,
  simulateCrowdPositions,
  Vec2,
} from '@/lib/navigation';
import {
  animateBooths,
  buildAttendeeAvatar,
  buildBoothMesh,
  buildCrowdInstancedMesh,
  buildExhibitionHall,
  BuiltBooth,
  updateCrowdInstancedMesh,
} from '@/lib/three-booths';

export type CameraMode = 'follow' | 'overview';

export interface LiveTelemetry {
  attendee: { x: number; z: number; yaw: number };
  remainingDistance: number;
  activePath: Vec2[];
  crowd: CrowdAgentState[];
}

export interface ExpoCanvasHandle {
  walkToBooth: (boothId: string) => void;
  teleportToBooth: (boothId: string) => void;
  walkToPoint: (x: number, z: number) => void;
  resetCameraToAttendee: () => void;
}

interface ExpoCanvasProps {
  cameraMode: CameraMode;
  selectedBoothId: string | null;
  activeDemoBoothId: string | null;
  joystickVector: Vec2;
  onSelectBooth: (boothId: string) => void;
  onArriveAtBooth: (boothId: string) => void;
  onTelemetry: (data: LiveTelemetry) => void;
}

const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _planeHit = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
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

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export const ExpoCanvas = forwardRef<ExpoCanvasHandle, ExpoCanvasProps>(
  function ExpoCanvas(
    {
      cameraMode,
      selectedBoothId,
      activeDemoBoothId,
      joystickVector,
      onSelectBooth,
      onArriveAtBooth,
      onTelemetry,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [webglUnavailable, setWebglUnavailable] = useState(false);

    // Keep latest props in refs so WebGL lifecycle never tears down
    const cameraModeRef = useRef<CameraMode>(cameraMode);
    const selectedBoothRef = useRef<string | null>(selectedBoothId);
    const activeDemoRef = useRef<string | null>(activeDemoBoothId);
    const joystickRef = useRef<Vec2>(joystickVector);
    const callbacksRef = useRef({
      onSelectBooth,
      onArriveAtBooth,
      onTelemetry,
    });

    cameraModeRef.current = cameraMode;
    selectedBoothRef.current = selectedBoothId;
    activeDemoRef.current = activeDemoBoothId;
    joystickRef.current = joystickVector;
    callbacksRef.current = { onSelectBooth, onArriveAtBooth, onTelemetry };

    // Mutable simulation state accessed by imperative handle and loop
    const simRef = useRef({
      pos: { x: ATTENDEE_SPAWN.x, z: ATTENDEE_SPAWN.z },
      yaw: ATTENDEE_SPAWN.yaw,
      path: [] as Vec2[],
      pathIndex: 1,
      targetBoothId: null as string | null,
      cameraPresetActive: false,
      presetTarget: new THREE.Vector3(ATTENDEE_SPAWN.x, 1.0, ATTENDEE_SPAWN.z),
      presetCamPos: new THREE.Vector3(0, 7.5, 27),
      updatePathVisuals: (_pts: Vec2[]) => {},
    });

    useEffect(() => {
      // Trigger smooth preset transition when cameraMode prop changes
      const sim = simRef.current;
      sim.cameraPresetActive = true;
      if (cameraMode === 'overview') {
        sim.presetTarget.set(0, 0, -1);
        sim.presetCamPos.set(0, 34, 28);
      } else {
        sim.presetTarget.set(sim.pos.x, 1.0, sim.pos.z - 4.0);
        sim.presetCamPos.set(sim.pos.x, 9.4, sim.pos.z + 10.5);
      }
    }, [cameraMode]);

    useImperativeHandle(ref, () => ({
      walkToBooth(boothId: string) {
        const booth = BOOTH_SPECS.find((b) => b.id === boothId);
        if (!booth) return;
        const sim = simRef.current;
        const path = findPath(sim.pos, booth.entrance, BOOTH_SPECS);
        sim.path = path;
        sim.pathIndex = 1;
        sim.targetBoothId = booth.id;
        sim.updatePathVisuals(path);
      },
      teleportToBooth(boothId: string) {
        const booth = BOOTH_SPECS.find((b) => b.id === boothId);
        if (!booth) return;
        const sim = simRef.current;
        sim.pos = { x: booth.entrance.x, z: booth.entrance.z };
        sim.yaw = Math.atan2(
          -(booth.position.x - sim.pos.x),
          -(booth.position.z - sim.pos.z)
        );
        sim.path = [];
        sim.pathIndex = 0;
        sim.targetBoothId = null;
        sim.updatePathVisuals([]);
        sim.cameraPresetActive = true;
        if (cameraModeRef.current === 'follow') {
          sim.presetTarget.set(sim.pos.x, 1.0, sim.pos.z);
          sim.presetCamPos.set(
            sim.pos.x + Math.sin(sim.yaw) * 9.5,
            7.2,
            sim.pos.z + Math.cos(sim.yaw) * 9.5
          );
        }
        callbacksRef.current.onSelectBooth(booth.id);
      },
      walkToPoint(x: number, z: number) {
        const sim = simRef.current;
        const path = findPath(sim.pos, { x, z }, BOOTH_SPECS);
        sim.path = path;
        sim.pathIndex = 1;
        sim.targetBoothId = null;
        sim.updatePathVisuals(path);
      },
      resetCameraToAttendee() {
        const sim = simRef.current;
        sim.cameraPresetActive = true;
        sim.presetTarget.set(sim.pos.x, 1.0, sim.pos.z);
        sim.presetCamPos.set(sim.pos.x, 7.8, sim.pos.z + 10.5);
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: isSoftwareGl,
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
      );
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setWebglUnavailable(true);
      };
      const handleContextRestored = () => {
        setWebglUnavailable(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener(
        'webglcontextrestored',
        handleContextRestored
      );

      // Scene & Sky/Fog Continuity
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xeef1f5);
      scene.fog = new THREE.Fog(0xeef1f5, 42, 95);

      // Mandatory Studio IBL Environment
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      scene.environment = pmremGenerator.fromScene(
        new RoomEnvironment(),
        0.04
      ).texture;
      pmremGenerator.dispose();

      // Camera & Controls (wider vertical FOV on narrow mobile portrait screens)
      const initialAspect = width / height;
      const camera = new THREE.PerspectiveCamera(
        initialAspect < 0.85 ? 64 : 50,
        initialAspect,
        0.25,
        160
      );
      camera.position.set(ATTENDEE_SPAWN.x, 9.4, ATTENDEE_SPAWN.z + 10.5);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.minDistance = 4.5;
      controls.maxDistance = 58;
      controls.minPolarAngle = 0.24;
      controls.maxPolarAngle = Math.PI / 2.18;
      controls.enablePan = true;
      controls.target.set(ATTENDEE_SPAWN.x, 1.0, ATTENDEE_SPAWN.z - 4.0);
      controls.update();

      controls.addEventListener('start', () => {
        simRef.current.cameraPresetActive = false;
      });

      // Warm/Cool Studio Lighting Rig (1 shadow caster)
      const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xcbd5e1, 0.72);
      hemiLight.position.set(0, 35, 0);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.55);
      keyLight.position.set(18, 32, 22);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 4;
      keyLight.shadow.camera.far = 85;
      keyLight.shadow.camera.left = -28;
      keyLight.shadow.camera.right = 28;
      keyLight.shadow.camera.top = 26;
      keyLight.shadow.camera.bottom = -26;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.48);
      rimLight.position.set(-22, 16, -24);
      scene.add(rimLight);

      // Build Exhibition Hall & Booths
      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const hall = buildExhibitionHall(maxAnisotropy);
      scene.add(hall.group);

      const builtBooths: BuiltBooth[] = BOOTH_SPECS.map((b) => {
        const built = buildBoothMesh(b, maxAnisotropy);
        scene.add(built.group);
        return built;
      });

      const hitProxies = builtBooths.map((b) => b.hitProxy);
      _raycaster.layers.set(1);

      // Floor raycast plane on layer 1 for tap-to-walk
      const floorHitGeo = new THREE.PlaneGeometry(
        HALL_BOUNDS.maxX - HALL_BOUNDS.minX,
        HALL_BOUNDS.maxZ - HALL_BOUNDS.minZ
      );
      floorHitGeo.rotateX(-Math.PI / 2);
      const floorHitMesh = new THREE.Mesh(
        floorHitGeo,
        new THREE.MeshBasicMaterial({ visible: false })
      );
      floorHitMesh.position.y = 0.01;
      floorHitMesh.layers.set(1);
      floorHitMesh.userData.isFloor = true;
      scene.add(floorHitMesh);

      // Attendee Avatar & Ambient Crowd
      const avatar = buildAttendeeAvatar();
      avatar.position.set(ATTENDEE_SPAWN.x, 0, ATTENDEE_SPAWN.z);
      scene.add(avatar);

      const crowdCount = 24;
      const crowdMesh = buildCrowdInstancedMesh(crowdCount);
      scene.add(crowdMesh);

      // Active 3D Navigation Waypoint Ribbon + Markers
      const maxPathVerts = 64;
      const pathLinePositions = new Float32Array(maxPathVerts * 3);
      const pathLineGeo = new THREE.BufferGeometry();
      pathLineGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(pathLinePositions, 3)
      );
      pathLineGeo.setDrawRange(0, 0);
      const pathLineMat = new THREE.LineBasicMaterial({
        color: 0x0284c7,
        linewidth: 2,
      });
      const pathLine = new THREE.Line(pathLineGeo, pathLineMat);
      pathLine.frustumCulled = false;
      scene.add(pathLine);

      const destMarker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          emissive: 0x0284c7,
          emissiveIntensity: 0.75,
          roughness: 0.2,
          flatShading: true,
        })
      );
      destMarker.visible = false;
      scene.add(destMarker);

      simRef.current.updatePathVisuals = (pts: Vec2[]) => {
        if (pts.length < 2) {
          pathLineGeo.setDrawRange(0, 0);
          destMarker.visible = false;
          return;
        }
        const count = Math.min(pts.length, maxPathVerts);
        for (let i = 0; i < count; i++) {
          pathLinePositions[i * 3] = pts[i].x;
          pathLinePositions[i * 3 + 1] = 0.06;
          pathLinePositions[i * 3 + 2] = pts[i].z;
        }
        pathLineGeo.attributes.position.needsUpdate = true;
        pathLineGeo.setDrawRange(0, count);

        const last = pts[pts.length - 1];
        destMarker.position.set(last.x, 0.75, last.z);
        destMarker.visible = true;
      };

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Keyboard state (WASD + Arrows)
      const keysPressed = new Set<string>();
      const onKeyDown = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (
          [
            'KeyW',
            'KeyA',
            'KeyS',
            'KeyD',
            'ArrowUp',
            'ArrowDown',
            'ArrowLeft',
            'ArrowRight',
          ].includes(e.code)
        ) {
          keysPressed.add(e.code);
        }
      };
      const onKeyUp = (e: KeyboardEvent) => {
        keysPressed.delete(e.code);
      };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      // Tap / Click Raycasting (distinguish drag from tap)
      let downX = 0;
      let downY = 0;
      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };
      const onPointerUp = (e: PointerEvent) => {
        const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (moved > 8) return; // User was orbiting/panning

        const rect = renderer.domElement.getBoundingClientRect();
        _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        _raycaster.setFromCamera(_pointer, camera);
        const boothHits = _raycaster.intersectObjects(hitProxies, false);
        if (boothHits.length > 0) {
          const boothId = boothHits[0].object.userData.boothId as string;
          if (boothId) {
            callbacksRef.current.onSelectBooth(boothId);
            return;
          }
        }

        // Check floor tap-to-walk
        if (_raycaster.ray.intersectPlane(_groundPlane, _planeHit)) {
          if (
            _planeHit.x >= HALL_BOUNDS.minX &&
            _planeHit.x <= HALL_BOUNDS.maxX &&
            _planeHit.z >= HALL_BOUNDS.minZ &&
            _planeHit.z <= HALL_BOUNDS.maxZ
          ) {
            const path = findPath(
              simRef.current.pos,
              { x: _planeHit.x, z: _planeHit.z },
              BOOTH_SPECS
            );
            simRef.current.path = path;
            simRef.current.pathIndex = 1;
            simRef.current.targetBoothId = null;
            simRef.current.updatePathVisuals(path);
          }
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      // Resize Handling
      const onResize = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const aspect = w / h;
        camera.aspect = aspect;
        camera.fov = aspect < 0.85 ? 64 : 50;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderer.render(scene, camera);
      };
      window.addEventListener('resize', onResize);

      // Animation Loop with Software WebGL afterDraw Pacing (using performance.now)
      const startPerfMs = performance.now();
      let prevPerfMs = startPerfMs;
      let frameId = 0;
      let disposed = false;
      let lastTelemetryMs = 0;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const tick = () => {
        if (disposed) return;

        const nowPerfMs = performance.now();
        const rawDelta = (nowPerfMs - prevPerfMs) / 1000;
        prevPerfMs = nowPerfMs;
        const dt = Math.min(Math.max(rawDelta, 0.001), 0.12);
        const elapsed = (nowPerfMs - startPerfMs) / 1000;
        const sim = simRef.current;

        const prevX = sim.pos.x;
        const prevZ = sim.pos.z;

        // 1. Check manual keyboard or virtual joystick movement
        let inputX = joystickRef.current.x;
        let inputZ = joystickRef.current.z;
        if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) inputX -= 1;
        if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) inputX += 1;
        if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) inputZ -= 1;
        if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) inputZ += 1;

        const inputMag = Math.hypot(inputX, inputZ);
        let isWalking = false;

        if (inputMag > 0.08) {
          // Cancel automated route when attendee takes manual control
          if (sim.path.length > 0) {
            sim.path = [];
            sim.targetBoothId = null;
            sim.updatePathVisuals([]);
          }
          const normX = inputX / Math.max(1, inputMag);
          const normZ = inputZ / Math.max(1, inputMag);
          const walkSpeed = 6.2;
          const nextPos = resolveCollision(
            {
              x: sim.pos.x + normX * walkSpeed * dt,
              z: sim.pos.z + normZ * walkSpeed * dt,
            },
            0.7,
            BOOTH_SPECS
          );
          sim.pos = nextPos;
          const moveDx = nextPos.x - prevX;
          const moveDz = nextPos.z - prevZ;
          if (Math.hypot(moveDx, moveDz) > 0.002) {
            const targetYaw = Math.atan2(-moveDx, -moveDz);
            sim.yaw += shortestAngleDiff(sim.yaw, targetYaw) * Math.min(1, dt * 12);
            isWalking = true;
          }
        } else if (sim.path.length > 1 && sim.pathIndex < sim.path.length) {
          // Follow A* waypoints smoothly
          const wp = sim.path[sim.pathIndex];
          const dx = wp.x - sim.pos.x;
          const dz = wp.z - sim.pos.z;
          const dist = Math.hypot(dx, dz);
          const walkSpeed = 6.5;
          const step = walkSpeed * dt;

          if (dist <= step + 0.12) {
            sim.pos = { x: wp.x, z: wp.z };
            sim.pathIndex += 1;
            if (sim.pathIndex >= sim.path.length) {
              const arrivedBooth = sim.targetBoothId;
              sim.path = [];
              sim.targetBoothId = null;
              sim.updatePathVisuals([]);
              if (arrivedBooth) {
                const boothSpec = BOOTH_SPECS.find((b) => b.id === arrivedBooth);
                if (boothSpec) {
                  sim.yaw = Math.atan2(
                    -(boothSpec.position.x - sim.pos.x),
                    -(boothSpec.position.z - sim.pos.z)
                  );
                }
                callbacksRef.current.onArriveAtBooth(arrivedBooth);
              }
            }
          } else {
            sim.pos = {
              x: sim.pos.x + (dx / dist) * step,
              z: sim.pos.z + (dz / dist) * step,
            };
            const targetYaw = Math.atan2(-dx, -dz);
            sim.yaw += shortestAngleDiff(sim.yaw, targetYaw) * Math.min(1, dt * 12);
            isWalking = true;

            // Update first path vertex to stay attached to avatar
            sim.path[0] = { x: sim.pos.x, z: sim.pos.z };
            const remaining = [sim.pos, ...sim.path.slice(sim.pathIndex)];
            sim.updatePathVisuals(remaining);
          }
        }

        // Update avatar transform & subtle walk bob
        avatar.position.set(sim.pos.x, 0, sim.pos.z);
        avatar.rotation.y = sim.yaw;
        const bodyGroup = avatar.userData.bodyGroup as THREE.Group | undefined;
        if (bodyGroup) {
          bodyGroup.position.y = isWalking
            ? Math.abs(Math.sin(elapsed * 11)) * 0.11
            : Math.sin(elapsed * 2.2) * 0.025;
        }

        if (destMarker.visible) {
          destMarker.rotation.y = elapsed * 2.4;
          destMarker.position.y = 0.72 + Math.sin(elapsed * 4.5) * 0.14;
        }

        // 2. Camera movement (follow displacement or one-shot preset damping)
        const moveDeltaX = sim.pos.x - prevX;
        const moveDeltaZ = sim.pos.z - prevZ;

        if (sim.cameraPresetActive) {
          const factor = 1 - Math.exp(-6.5 * dt);
          controls.target.lerp(sim.presetTarget, factor);
          camera.position.lerp(sim.presetCamPos, factor);
          if (
            controls.target.distanceTo(sim.presetTarget) < 0.08 &&
            camera.position.distanceTo(sim.presetCamPos) < 0.12
          ) {
            sim.cameraPresetActive = false;
          }
        } else if (cameraModeRef.current === 'follow') {
          controls.target.x += moveDeltaX;
          controls.target.z += moveDeltaZ;
          camera.position.x += moveDeltaX;
          camera.position.z += moveDeltaZ;
        }

        controls.update();

        // 3. Animate booths & deterministic virtual crowd
        animateBooths(
          builtBooths,
          elapsed,
          activeDemoRef.current,
          selectedBoothRef.current
        );
        const crowdAgents = simulateCrowdPositions(
          elapsed,
          BOOTH_SPECS,
          crowdCount
        );
        updateCrowdInstancedMesh(crowdMesh, crowdAgents, elapsed);

        // 4. Render frame
        renderer.render(scene, camera);

        // 5. Throttled telemetry to React (~8Hz max)
        const nowMs = performance.now();
        if (nowMs - lastTelemetryMs > 125) {
          lastTelemetryMs = nowMs;
          const activePath =
            sim.path.length > 1 && sim.pathIndex < sim.path.length
              ? [sim.pos, ...sim.path.slice(sim.pathIndex)]
              : [];
          callbacksRef.current.onTelemetry({
            attendee: { x: sim.pos.x, z: sim.pos.z, yaw: sim.yaw },
            remainingDistance: computePathLength(activePath),
            activePath,
            crowd: crowdAgents,
          });
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      if (isSoftwareGl) {
        // Render initial frame immediately then pace via afterDraw
        tick();
      } else {
        frameId = requestAnimationFrame(tick);
      }

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('resize', onResize);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener(
          'webglcontextlost',
          handleContextLost
        );
        renderer.domElement.removeEventListener(
          'webglcontextrestored',
          handleContextRestored
        );
        controls.dispose();
        hall.disposables.forEach((d) => d.dispose());
        floorHitGeo.dispose();
        pathLineGeo.dispose();
        pathLineMat.dispose();
        renderer.dispose();
      };
    }, []);

    return (
      <div className="relative w-full h-full bg-[#EEF1F5]">
        <div
          ref={mountRef}
          data-testid="expo-canvas-container"
          className="w-full h-full"
        />
        {webglUnavailable && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#EEF1F5] p-6 text-center">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              3D Viewport Paused
            </h2>
            <p className="mt-2 max-w-md text-sm text-slate-600">
              WebGL rendering is temporarily unavailable on this device. Use the
              Live Map and Directory below to browse all 9 conference booths and
              session schedules.
            </p>
          </div>
        )}
      </div>
    );
  }
);
