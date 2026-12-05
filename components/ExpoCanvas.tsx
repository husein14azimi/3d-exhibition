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
  HALL_BOUNDS,
} from '@/lib/expo-data';
import {
  computePathLength,
  computeViewRelativeMove,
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

export type CameraMode = 'first-person' | 'overview';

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

const EYE_HEIGHT = 1.68;
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _planeHit = new THREE.Vector3();
const _camForward = new THREE.Vector3();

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

    const simRef = useRef({
      pos: { x: ATTENDEE_SPAWN.x, z: ATTENDEE_SPAWN.z },
      yaw: ATTENDEE_SPAWN.yaw,
      lookYaw: ATTENDEE_SPAWN.yaw,
      lookPitch: -0.04,
      targetLookYaw: ATTENDEE_SPAWN.yaw,
      targetLookPitch: -0.04,
      isDraggingLook: false,
      path: [] as Vec2[],
      pathIndex: 1,
      targetBoothId: null as string | null,
      overviewPresetActive: false,
      presetTarget: new THREE.Vector3(0, 0, -1),
      presetCamPos: new THREE.Vector3(0, 34, 28),
      updatePathVisuals: (_pts: Vec2[]) => {},
    });

    useEffect(() => {
      const sim = simRef.current;
      if (cameraMode === 'overview') {
        sim.overviewPresetActive = true;
        sim.presetTarget.set(0, 0, -1);
        sim.presetCamPos.set(0, 34, 28);
      } else {
        sim.overviewPresetActive = false;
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
        const facingYaw = Math.atan2(
          -(booth.position.x - sim.pos.x),
          -(booth.position.z - sim.pos.z)
        );
        sim.yaw = facingYaw;
        sim.lookYaw = facingYaw;
        sim.targetLookYaw = facingYaw;
        sim.lookPitch = -0.02;
        sim.targetLookPitch = -0.02;
        sim.path = [];
        sim.pathIndex = 0;
        sim.targetBoothId = null;
        sim.updatePathVisuals([]);
        if (cameraModeRef.current === 'overview') {
          sim.overviewPresetActive = true;
          sim.presetTarget.set(sim.pos.x, 1.0, sim.pos.z);
          sim.presetCamPos.set(
            sim.pos.x + Math.sin(facingYaw) * 10,
            8.2,
            sim.pos.z + Math.cos(facingYaw) * 10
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
        if (cameraModeRef.current === 'first-person') {
          sim.targetLookPitch = -0.04;
          sim.targetLookYaw = ATTENDEE_SPAWN.yaw;
        } else {
          sim.overviewPresetActive = true;
          sim.presetTarget.set(sim.pos.x, 1.0, sim.pos.z);
          sim.presetCamPos.set(sim.pos.x, 11.5, sim.pos.z + 13.5);
        }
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

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      scene.environment = pmremGenerator.fromScene(
        new RoomEnvironment(),
        0.04
      ).texture;
      pmremGenerator.dispose();

      // First-Person wide FOV on portrait mobile, balanced FOV on desktop
      const initialAspect = width / height;
      const camera = new THREE.PerspectiveCamera(
        initialAspect < 0.85 ? 68 : 56,
        initialAspect,
        0.15,
        160
      );
      camera.rotation.order = 'YXZ';
      camera.position.set(ATTENDEE_SPAWN.x, EYE_HEIGHT, ATTENDEE_SPAWN.z);
      camera.rotation.set(simRef.current.lookPitch, simRef.current.lookYaw, 0);

      // OrbitControls used strictly in Overview mode
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enabled = cameraModeRef.current === 'overview';
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.minDistance = 5.5;
      controls.maxDistance = 60;
      controls.minPolarAngle = 0.24;
      controls.maxPolarAngle = Math.PI / 2.18;
      controls.enablePan = true;
      controls.target.set(0, 0, -1);

      controls.addEventListener('start', () => {
        simRef.current.overviewPresetActive = false;
      });

      // Warm/Cool Studio Lighting Rig
      const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xcbd5e1, 0.74);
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

      // Build Exhibition Hall & Varied Booths
      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const hall = buildExhibitionHall(maxAnisotropy);
      scene.add(hall.group);

      const builtBooths: BuiltBooth[] = BOOTH_SPECS.map((b) => {
        const built = buildBoothMesh(b, maxAnisotropy);
        scene.add(built.group);
        return built;
      });
      const allVideos = builtBooths.flatMap((b) => b.videoElements);

      const hitProxies = builtBooths.map((b) => b.hitProxy);
      _raycaster.layers.set(1);

      // Attendee Avatar (hidden in first-person, visible in overview)
      const avatar = buildAttendeeAvatar();
      avatar.position.set(ATTENDEE_SPAWN.x, 0, ATTENDEE_SPAWN.z);
      avatar.visible = cameraModeRef.current === 'overview';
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

      // First-Person Drag-to-Look + Tap Raycasting
      let activePointerId: number | null = null;
      let downX = 0;
      let downY = 0;
      let lastX = 0;
      let lastY = 0;

      const onPointerDown = (e: PointerEvent) => {
        // Kick any paused looping booth videos on user interaction
        for (const vid of allVideos) {
          if (vid.paused) {
            vid.play().catch(() => {});
          }
        }

        if (activePointerId !== null) return;
        activePointerId = e.pointerId;
        downX = e.clientX;
        downY = e.clientY;
        lastX = e.clientX;
        lastY = e.clientY;

        if (cameraModeRef.current === 'first-person') {
          simRef.current.isDraggingLook = true;
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (activePointerId !== e.pointerId) return;
        if (cameraModeRef.current !== 'first-person') return;

        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;

        // Touch/drag look sensitivity tuned for mobile & desktop
        const yawSens = 0.0046;
        const pitchSens = 0.0036;
        const sim = simRef.current;
        sim.targetLookYaw += dx * yawSens;
        sim.targetLookPitch = THREE.MathUtils.clamp(
          sim.targetLookPitch + dy * pitchSens,
          -0.42,
          0.52
        );
      };

      const onPointerUp = (e: PointerEvent) => {
        if (activePointerId === e.pointerId) {
          activePointerId = null;
          simRef.current.isDraggingLook = false;
        }

        const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (moved > 8) return; // User was rotating view or orbiting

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

        // Floor tap-to-walk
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

      const onPointerCancel = (e: PointerEvent) => {
        if (activePointerId === e.pointerId) {
          activePointerId = null;
          simRef.current.isDraggingLook = false;
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);

      // Resize Handling
      const onResize = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const aspect = w / h;
        camera.aspect = aspect;
        camera.fov = aspect < 0.85 ? 68 : 56;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderer.render(scene, camera);
      };
      window.addEventListener('resize', onResize);

      // Animation Loop with Software WebGL afterDraw Pacing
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
          const state = sync
            ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
            : gl.SIGNALED;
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
        const mode = cameraModeRef.current;

        // Toggle OrbitControls & Avatar visibility per mode
        const isOverview = mode === 'overview';
        controls.enabled = isOverview;
        avatar.visible = isOverview;

        // Determine active camera horizontal facing yaw for view-relative controls
        let viewYaw = sim.lookYaw;
        if (isOverview) {
          camera.getWorldDirection(_camForward);
          if (Math.hypot(_camForward.x, _camForward.z) > 0.01) {
            viewYaw = Math.atan2(-_camForward.x, -_camForward.z);
          }
        }

        const prevX = sim.pos.x;
        const prevZ = sim.pos.z;

        // 1. Check manual keyboard or virtual Walk Pad input
        let inputX = joystickRef.current.x;
        let inputZ = joystickRef.current.z;
        if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) inputX -= 1;
        if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) inputX += 1;
        if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) inputZ -= 1;
        if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) inputZ += 1;

        const inputMag = Math.hypot(inputX, inputZ);
        let isWalking = false;

        if (inputMag > 0.08) {
          if (sim.path.length > 0) {
            sim.path = [];
            sim.targetBoothId = null;
            sim.updatePathVisuals([]);
          }
          // View-relative movement: Left/Right/Forward/Back always match current camera POV
          const worldMove = computeViewRelativeMove(
            { x: inputX, z: inputZ },
            viewYaw
          );
          const walkSpeed = 6.2;
          const nextPos = resolveCollision(
            {
              x: sim.pos.x + worldMove.x * walkSpeed * dt,
              z: sim.pos.z + worldMove.z * walkSpeed * dt,
            },
            0.7,
            BOOTH_SPECS
          );
          sim.pos = nextPos;
          const moveDx = nextPos.x - prevX;
          const moveDz = nextPos.z - prevZ;
          if (Math.hypot(moveDx, moveDz) > 0.002) {
            if (isOverview) {
              const targetYaw = Math.atan2(-moveDx, -moveDz);
              sim.yaw += shortestAngleDiff(sim.yaw, targetYaw) * Math.min(1, dt * 12);
            } else {
              sim.yaw = sim.lookYaw;
            }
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
                  const faceYaw = Math.atan2(
                    -(boothSpec.position.x - sim.pos.x),
                    -(boothSpec.position.z - sim.pos.z)
                  );
                  sim.yaw = faceYaw;
                  sim.targetLookYaw = faceYaw;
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
            if (!sim.isDraggingLook) {
              sim.targetLookYaw +=
                shortestAngleDiff(sim.targetLookYaw, targetYaw) * Math.min(1, dt * 5);
            }
            isWalking = true;

            sim.path[0] = { x: sim.pos.x, z: sim.pos.z };
            const remaining = [sim.pos, ...sim.path.slice(sim.pathIndex)];
            sim.updatePathVisuals(remaining);
          }
        }

        // Smoothly damp first-person look angles
        const lookFactor = isSoftwareGl ? 1 : 1 - Math.exp(-16 * dt);
        sim.lookYaw += shortestAngleDiff(sim.lookYaw, sim.targetLookYaw) * lookFactor;
        sim.lookPitch += (sim.targetLookPitch - sim.lookPitch) * lookFactor;

        // Update avatar transform (for Overview mode)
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

        // 2. Camera transform: First-Person vs Overview
        if (!isOverview) {
          const walkBob = isWalking ? Math.abs(Math.sin(elapsed * 10)) * 0.045 : 0;
          camera.position.set(sim.pos.x, EYE_HEIGHT + walkBob, sim.pos.z);
          camera.rotation.order = 'YXZ';
          camera.rotation.set(sim.lookPitch, sim.lookYaw, 0);
        } else {
          if (sim.overviewPresetActive) {
            const factor = isSoftwareGl ? 1 : 1 - Math.exp(-6.5 * dt);
            controls.target.lerp(sim.presetTarget, factor);
            camera.position.lerp(sim.presetCamPos, factor);
            if (
              controls.target.distanceTo(sim.presetTarget) < 0.08 &&
              camera.position.distanceTo(sim.presetCamPos) < 0.12
            ) {
              sim.overviewPresetActive = false;
            }
          }
          controls.update();
        }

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
          const headingYaw = isOverview ? sim.yaw : sim.lookYaw;
          callbacksRef.current.onTelemetry({
            attendee: { x: sim.pos.x, z: sim.pos.z, yaw: headingYaw },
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
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener(
          'webglcontextrestored',
          handleContextRestored
        );
        controls.dispose();
        hall.disposables.forEach((d) => d.dispose());
        builtBooths.forEach((b) => {
          b.disposables.forEach((d) => d.dispose());
          b.videoElements.forEach((v) => {
            v.pause();
            v.removeAttribute('src');
            v.load();
          });
        });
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
