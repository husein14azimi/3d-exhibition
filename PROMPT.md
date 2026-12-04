# 3D Exhibition — AI Coder Build Prompt

Copy and paste everything below the divider into a new chat with an AI coding assistant to reproduce this project with the exact same architecture, low-poly 3D aesthetic, mobile-first UX, live navigation system, and GitHub Pages deployment setup.

---

Build a mobile-first, production-grade 3D conference exhibition web application named **3D Exhibition** (`Forma Expo 2026` event theme) using **Next.js 15+ (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Three.js**, and **lucide-react**. The application must run 100% client-side with zero external network assets or 404 dependencies, render smoothly on mobile browsers with low-poly geometry, and build as a static export ready for **GitHub Pages** via GitHub Actions.

## 1. Visual Aesthetic, Typography & Mobile-First Ergonomics
- **Aesthetic Direction**: Bright, daylight architectural exhibition pavilion (`#EEF1F5` soft sky-slate background and matching linear `THREE.Fog`, crisp white `#FFFFFF` UI surfaces, `#0F172A` slate-900 primary text, `#0284C7` sky-600 primary navigation accent, and distinct booth accent colors).
- **Typography**: Load `Outfit` (display headings), `Plus Jakarta Sans` (UI/body), and `JetBrains Mono` (tabular numerals for booth codes, distances, walk ETAs, and session times). Use `tabular-nums` on all numeric metrics.
- **Anti-Clutter UI Discipline**:
  - Keep the central 3D viewport unobstructed (`100dvh`, `overflow-hidden`, `overscroll-behavior: none`).
  - Do not use CSS `backdrop-filter` / `backdrop-blur` over the WebGL canvas; use crisp `bg-white/95` with hairline `border-slate-200` borders and soft elevation.
  - Render static metadata as clean unboxed inline text with `·` separators (no pill badge clutter, no pulsating dots, no side panels permanently covering the 3D scene).
  - Ensure all interactive buttons and tabs have minimum `42px–44px` touch targets on mobile.
  - Keep aggregate fixed header + bottom dock height compact (`<= 15%` of mobile viewport height).

## 2. File Architecture
Organize the codebase cleanly into focused modules:
- `lib/expo-data.ts`: Hall bounds (`X: -25..25`, `Z: -21..21`), attendee spawn (`x: 0, z: 17, yaw: 0`), 4 conference zones, and 9 interactive booth definitions with coordinates, bounding footprints, open-aisle entrance anchors, facing angles, sculpture types, descriptions, highlights, crowd counts, spec summaries, and session schedules.
- `lib/navigation.ts`: Pure TypeScript spatial navigation & simulation module (no React or Three.js imports) containing:
  - Grid-based A* pathfinding (`2m` grid resolution, 8-directional movement with diagonal corner-cutting prevention, nearest walkable cell fallback, and line-of-sight string-pull path smoothing).
  - Circle-vs-AABB sliding collision resolution (`resolveCollision`) against all booths and hall bounds.
  - Nearest booth proximity detection (`findNearestBooth`), path length calculation (`computePathLength`), distance/ETA formatting (`formatDistanceAndEta`), and deterministic virtual crowd simulation (`simulateCrowdPositions` for 24 roaming & browsing attendees).
- `lib/navigation.test.ts`: Unit tests using `node:test` and `node:assert/strict` (run via `npx --yes tsx --test lib/navigation.test.ts`) verifying spawn/entrance walkability, collision-free A* routing to all 9 booths, sliding collision clamping, distance/ETA formatting, and crowd bounds.
- `lib/three-booths.ts`: Procedural low-poly 3D builders (`flatShading: true`, low segment counts, grounded bottom-center pivots, `CanvasTexture` signage with `SRGBColorSpace` + max anisotropy, `InstancedMesh` for repeated elements, and invisible raycast hit proxies on Layer 1):
  - `buildExhibitionHall`: Terrazzo-grid `CanvasTexture` floor, raised central promenade runner (`y = 0.02` with `polygonOffset`), low `1.25m` architectural perimeter gallery curbs (never tall opaque walls that occlude orbiting cameras), open South entrance pylons (no crossbar blocking the initial camera vista), high `11.5m` overhead skylight trusses, and 10 `InstancedMesh` low-poly geometric planters.
  - `buildBoothMesh`: Multi-part `THREE.Group` per booth with radial contact shadow pad, stepped plinth with accent perimeter reveal, corner columns, rear backdrop wall + reception desk (open wings for keynote), cantilevered canopy with crisp procedural `CanvasTexture` banner displaying booth code, name, and zone, pulsing floor entrance beacon ring, overhead spotlight orb, invisible Layer 1 raycast proxy box, and 9 distinct low-poly procedural centerpiece sculptures (`robot_arm`, `solar_turbine`, `geodesic_prism`, `bio_helix`, `concept_vehicle`, `server_monolith`, `acoustic_poly`, `design_totem`, `keynote_stage` with procedural panoramic screen).
  - `buildAttendeeAvatar`: Low-poly explorer avatar with radial contact shadow, directional floor chevron ring, faceted torso/head/visor, and subtle walking bob.
  - `buildCrowdInstancedMesh` & `updateCrowdInstancedMesh`: Single `InstancedMesh` (`frustumCulled = false`) rendering 24 color-tinted low-poly virtual attendees moving smoothly along aisles and booth entrances.
- `components/ExpoCanvas.tsx`: Isolated `<div ref={mountRef} />` WebGL lifecycle mounted once (`useEffect(..., [])`), using `useRef` for mutable callbacks/props so UI state never resets the scene or attendee position:
  - Software WebGL detection (`SwiftShader|llvmpipe|softpipe|Software|Basic Render`) adjusting pixel ratio, antialias, shadow map, `preserveDrawingBuffer`, and `afterDraw()` loop pacing without changing scene geometry or lighting.
  - Procedural `RoomEnvironment` via `PMREMGenerator` for PBR reflections, warm directional key light (`1024x1024` tight shadow frustum on GPU), cool `HemisphereLight`, and rim directional light.
  - Responsive `PerspectiveCamera` FOV (`64°` on portrait mobile aspect `< 0.85`, `50°` on landscape/desktop) so flanking booths remain visible on narrow phones.
  - `OrbitControls` supporting `'follow'` mode (tracks attendee displacement without fighting manual 360° orbit) and `'overview'` mode (elevated architectural view with smooth exponential damping).
  - Tap vs. drag detection (`pointerdown` to `pointerup` distance `< 8px`) for clicking booths directly in 3D or tapping any open floor tile to A*-walk there, rendering a live 3D waypoint path line and rotating destination octahedron marker on the floor.
  - `WASD` + Arrow keys + virtual joystick input with collision-safe walking, plus `webglcontextlost` fallback UI.
  - Throttled telemetry updates (`~8Hz`) back to React (`attendee`, `remainingDistance`, `activePath`, `crowd`).
- `components/LiveNavMap.tsx`: Dual-mode live navigation map:
  - Collapsed compact Live Radar card in bottom-right showing live route distance/ETA, real-time attendee position + heading cone, 24 crowd dots, and all 9 booths.
  - Expanded interactive SVG Floor Plan dialog with zone filter tabs (`All Zones` + 4 conference zones), clickable booth footprints, clickable open floor to tap-to-walk, legend (`You`, `Attendees`, `Visited`), and quick `Walk Here` / `Teleport` actions.
- `components/BoothDrawer.tsx`: Mobile-first slide-up bottom sheet (anchored bottom-left dialog on desktop) with:
  - Header showing booth color swatch, code, zone, live crowd count, name, and tagline.
  - Action strip: `Walk Here`, `Teleport`, and `Check In` / `Visited` toggle.
  - Segmented tabs: `Overview` (description, interactive `Trigger 3D Demo` button that physically animates the booth's 3D sculpture & spotlight, highlights), `Schedule` (session cards with live indicator and `Bookmark Session` toggle), and `Connect` (expandable `Technical Spec Sheet` preview + `Leave Digital Business Card` form with explicit name and email validation and confirmed submission state).
- `components/DirectoryModal.tsx`: Searchable exhibitor directory & saved itinerary modal with search input, `All`, `Saved`, and zone filters, live distance from attendee (`X m away`), visited status, `Details`, and `Walk Here` buttons.
- `components/ExpoShell.tsx` & `app/page.tsx`: Coordinates top bar (`3D Exhibition` / `Forma Expo 2026`, visited & saved session counters, `Directory` button), proximity prompt banner when standing near a booth entrance, toggleable mobile thumb Walk D-Pad, compact Live Radar, collapsible bottom dock (`Walk` / `Overview` toggle, `Live Map`, `Walk Pad`, `Recenter`, plus `Hide Controls` / `H` shortcut and `M` shortcut for map).

## 3. Exhibition Floor Plan Data (9 Booths)
Lay out booths symmetrically around a wide `8m` central promenade (`X: -4..+4`) leading from the South entrance spawn `(0, 17)` to the North Keynote Stage:
1. `K1` — **Main Keynote Amphitheater** (`Keynote & Media`, `#E11D48`) at `(0, -14)`, size `11 x 6`, entrance `(0, -9)`.
2. `A1` — **Apex Robotics** (`Hardware & Robotics`, `#0284C7`) at `(-16, 11)`, size `7 x 5.5`, entrance `(-10.5, 11)`.
3. `A2` — **Solis Energy** (`Climate & Mobility`, `#059669`) at `(-16, 1)`, size `7 x 5.5`, entrance `(-10.5, 1)`.
4. `B1` — **Kinetix Spatial** (`Spatial & Cloud`, `#D97706`) at `(-16, -9)`, size `7 x 5.5`, entrance `(-10.5, -9)`.
5. `B2` — **Aether BioLabs** (`Hardware & Robotics`, `#DB2777`) at `(16, 11)`, size `7 x 5.5`, entrance `(10.5, 11)`.
6. `C1` — **Veloce Mobility** (`Climate & Mobility`, `#4F46E5`) at `(16, 1)`, size `7 x 5.5`, entrance `(10.5, 1)`.
7. `C2` — **Nimbus Cloud** (`Spatial & Cloud`, `#0D9488`) at `(16, -9)`, size `7 x 5.5`, entrance `(10.5, -9)`.
8. `D1` — **Lumen Acoustics** (`Keynote & Media`, `#EA580C`) at `(-6.5, 4.5)`, size `5 x 5`, entrance `(-2.5, 4.5)`.
9. `D2` — **Foundry Material Lab** (`Hardware & Robotics`, `#7C3AED`) at `(6.5, 4.5)`, size `5 x 5`, entrance `(2.5, 4.5)`.

## 4. GitHub Pages Static Export & Actions Deployment
- In `next.config.ts`:
  - Configure `output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }`, and dynamic `basePath` read from `process.env.NEXT_PUBLIC_BASE_PATH || ''`.
- In `.gitignore`: include `out/`.
- Create `.github/workflows/deploy.yml`:
  - Trigger on `push` to `main` / `master` and `workflow_dispatch`.
  - Grant `contents: read`, `pages: write`, `id-token: write` permissions.
  - Setup Node.js 20, compute `NEXT_PUBLIC_BASE_PATH` automatically from `GITHUB_REPOSITORY` (empty for `<owner>.github.io`, `/<repo>` otherwise), run `npm install` and `npm run build`, create `out/.nojekyll`, upload `./out` via `actions/upload-pages-artifact@v3`, and deploy via `actions/deploy-pages@v4`.
  - The repository owner only needs to enable **Settings -> Pages -> Source: GitHub Actions**.

## 5. Verification Requirements
- Run `npx --yes tsx --test lib/navigation.test.ts` and ensure all pathfinding, collision, and simulation tests pass.
- Run `npm run lint` and `npm run build` and verify the static export generates `out/index.html` cleanly with zero TypeScript or ESLint errors.
- Verify the rendered 3D scene and interactive flows in both desktop (`1440x900`) and mobile (`390x844`) viewports.
