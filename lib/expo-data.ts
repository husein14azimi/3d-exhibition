export type ExpoZone =
  | 'Hardware & Robotics'
  | 'Climate & Mobility'
  | 'Spatial & Cloud'
  | 'Keynote & Media';

export type SculptureType =
  | 'robot_arm'
  | 'solar_turbine'
  | 'geodesic_prism'
  | 'bio_helix'
  | 'concept_vehicle'
  | 'server_monolith'
  | 'acoustic_poly'
  | 'design_totem'
  | 'keynote_stage';

export type BoothArchitectureStyle =
  | 'keynote_arena'
  | 'pavilion_multi'
  | 'l_wing'
  | 'obsidian_pod'
  | 'brand_wrapped'
  | 'open_island'
  | 'compact_kiosk'
  | 'gallery_step';

export type BannerKind =
  | 'fascia'
  | 'backwall_full'
  | 'backwall_center'
  | 'standee'
  | 'hanging_flag'
  | 'video_wall'
  | 'counter_monitor';

export interface BoothBannerSlot {
  id: string;
  kind: BannerKind;
  mediaType: 'image' | 'video';
  src: string;
  fallbackSrc?: string;
  width: number;
  height: number;
  /** Local offset relative to booth group origin (y=0 at floor) */
  offset: [number, number, number];
  rotationY?: number;
  label: string;
}

export interface SubBoothSpec {
  id: string;
  code: string;
  name: string;
  specialty: string;
  accentHex: string;
  /** Local offset inside parent booth plinth */
  offset: [number, number];
  size: { width: number; depth: number };
  bannerSrc: string;
}

export interface BoothSession {
  id: string;
  time: string;
  title: string;
  speaker: string;
  isLive?: boolean;
}

export interface BoothSpec {
  id: string;
  code: string;
  name: string;
  tagline: string;
  zone: ExpoZone;
  accentHex: string;
  /** Optional full-booth brand cladding color (for brand-colored booths) */
  brandWallHex?: string;
  brandPlinthHex?: string;
  architectureStyle: BoothArchitectureStyle;
  canopyHeight: number;
  hasBackWall: boolean;
  position: { x: number; z: number };
  size: { width: number; depth: number };
  entrance: { x: number; z: number };
  facingAngle: number; // Radians around Y axis
  sculpture: SculptureType;
  demoLabel: string;
  description: string;
  highlights: string[];
  baseCrowd: number;
  specSummary: string;
  sessions: BoothSession[];
  banners: BoothBannerSlot[];
  subBooths?: SubBoothSpec[];
}

export function assetUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
  if (!path.startsWith('/')) return `${base}/${path}`;
  return `${base}${path}`;
}

export const HALL_BOUNDS = {
  minX: -26,
  maxX: 26,
  minZ: -22,
  maxZ: 22,
} as const;

export const ATTENDEE_SPAWN = {
  x: 0,
  z: 17,
  yaw: 0, // Facing -Z toward the central promenade and Keynote Stage
};

export const EXPO_ZONES: ExpoZone[] = [
  'Hardware & Robotics',
  'Climate & Mobility',
  'Spatial & Cloud',
  'Keynote & Media',
];

export const BOOTH_SPECS: BoothSpec[] = [
  {
    id: 'k1-keynote',
    code: 'K1',
    name: 'Main Keynote Amphitheater',
    tagline: 'Plenary Stage & Live Broadcast Arena',
    zone: 'Keynote & Media',
    accentHex: '#E11D48',
    brandWallHex: '#1E293B',
    architectureStyle: 'keynote_arena',
    canopyHeight: 5.2,
    hasBackWall: true,
    position: { x: 0, z: -14.5 },
    size: { width: 12, depth: 6.5 },
    entrance: { x: 0, z: -9.2 },
    facingAngle: 0,
    sculpture: 'keynote_stage',
    demoLabel: 'Spotlight Stage Rig',
    description:
      'Central architectural keynote amphitheater hosting opening addresses, live hardware teardowns, and spatial computing panels.',
    highlights: [
      '420-seat stepped low-poly amphitheater',
      'Full-wall looping keynote broadcast LED display',
      'Dual flanking exhibition standee banners',
    ],
    baseCrowd: 48,
    specSummary:
      'Main Stage Program · Hall A North · Looping 16:9 LED backdrop + flanking wayfinding standees.',
    sessions: [
      {
        id: 's-k1-1',
        time: '10:00 – 10:45',
        title: 'Designing Low-Latency Spatial Worlds for Mobile',
        speaker: 'Elena Vance, Principal Architect',
        isLive: true,
      },
      {
        id: 's-k1-2',
        time: '13:30 – 14:15',
        title: 'Autonomous Systems in Dense Urban Corridors',
        speaker: 'Marcus Chen, VP Hardware',
      },
    ],
    banners: [
      {
        id: 'k1-fascia',
        kind: 'fascia',
        mediaType: 'image',
        src: '/booths/k1-keynote/fascia.png',
        width: 11.4,
        height: 0.9,
        offset: [0, 5.72, 3.36],
        label: 'Stage Canopy Header',
      },
      {
        id: 'k1-video-wall',
        kind: 'video_wall',
        mediaType: 'video',
        src: '/booths/k1-keynote/monitor.mp4',
        fallbackSrc: '/booths/k1-keynote/backwall.jpg',
        width: 7.4,
        height: 3.1,
        offset: [0, 2.55, -1.25],
        label: 'Main Stage Video Wall (Repeat)',
      },
      {
        id: 'k1-standee-l',
        kind: 'standee',
        mediaType: 'image',
        src: '/booths/k1-keynote/standee.jpg',
        width: 0.9,
        height: 2.15,
        offset: [-5.1, 1.32, 2.55],
        rotationY: 0.22,
        label: 'West Entrance Standee',
      },
      {
        id: 'k1-standee-r',
        kind: 'standee',
        mediaType: 'image',
        src: '/booths/k1-keynote/standee.jpg',
        width: 0.9,
        height: 2.15,
        offset: [5.1, 1.32, 2.55],
        rotationY: -0.22,
        label: 'East Entrance Standee',
      },
    ],
  },
  {
    id: 'a1-apex',
    code: 'A1',
    name: 'Apex Robotics Pavilion',
    tagline: '6-Axis Actuators & 3 Partner Demo Cells',
    zone: 'Hardware & Robotics',
    accentHex: '#0284C7',
    architectureStyle: 'pavilion_multi',
    canopyHeight: 4.3,
    hasBackWall: true,
    position: { x: -16.5, z: 11.5 },
    size: { width: 8.5, depth: 6.5 },
    entrance: { x: -10.5, z: 11.5 },
    facingAngle: Math.PI / 2,
    sculpture: 'robot_arm',
    demoLabel: 'Cycle Robotic Arm',
    description:
      'Multi-booth robotics pavilion housing three independent partner workcells under a shared gantry truss: Actuator Lab, Vision Cell, and Gripper Demo.',
    highlights: [
      '3 dedicated sub-booths inside one 8.5m × 6.5m pavilion',
      '0.02mm repeatability harmonic direct-drive joints',
      'Roll-up technical specification standee at entrance',
    ],
    baseCrowd: 24,
    specSummary:
      'Apex Series-6 Pavilion · 3 Sub-Booths (A1a, A1b, A1c) · Payload 12kg · 48V DC.',
    sessions: [
      {
        id: 's-a1-1',
        time: '11:00 – 11:30',
        title: 'Live Calibration: Sub-Millimeter Pick & Place',
        speaker: 'Dr. Kenji Sato',
        isLive: true,
      },
      {
        id: 's-a1-2',
        time: '15:00 – 15:30',
        title: 'Force-Torque Feedback Without External Sensors',
        speaker: 'Nadia Al-Mansoor',
      },
    ],
    banners: [
      {
        id: 'a1-fascia',
        kind: 'fascia',
        mediaType: 'image',
        src: '/booths/a1-apex/fascia.png',
        width: 8.0,
        height: 0.85,
        offset: [0, 4.82, 3.36],
        label: 'Pavilion Fascia Banner',
      },
      {
        id: 'a1-backwall',
        kind: 'backwall_center',
        mediaType: 'image',
        src: '/booths/a1-apex/backwall.png',
        width: 5.2,
        height: 2.5,
        offset: [0, 2.35, -2.76],
        label: 'Center Backwall Graphic',
      },
      {
        id: 'a1-standee',
        kind: 'standee',
        mediaType: 'image',
        src: '/booths/a1-apex/standee.jpg',
        width: 0.92,
        height: 2.1,
        offset: [3.4, 1.32, 2.55],
        rotationY: -0.25,
        label: 'Series-600 Standee',
      },
    ],
    subBooths: [
      {
        id: 'a1-sub-a',
        code: 'A1a',
        name: 'Actuator Lab',
        specialty: 'Zero-backlash harmonic drives',
        accentHex: '#0284C7',
        offset: [-2.4, -0.55],
        size: { width: 2.1, depth: 1.6 },
        bannerSrc: '/booths/a1-apex/sub-actuators.png',
      },
      {
        id: 'a1-sub-b',
        code: 'A1b',
        name: 'Vision Cell',
        specialty: 'High-speed optical alignment',
        accentHex: '#0EA5E9',
        offset: [0.1, -1.2],
        size: { width: 2.1, depth: 1.5 },
        bannerSrc: '/booths/a1-apex/sub-vision.png',
      },
      {
        id: 'a1-sub-c',
        code: 'A1c',
        name: 'Gripper Demo',
        specialty: 'Tactile force-control fingers',
        accentHex: '#0369A1',
        offset: [2.4, -0.35],
        size: { width: 2.1, depth: 1.6 },
        bannerSrc: '/booths/a1-apex/sub-gripper.png',
      },
    ],
  },
  {
    id: 'a2-solis',
    code: 'A2',
    name: 'Solis Energy',
    tagline: 'Modular Microgrid & Wind Arrays',
    zone: 'Climate & Mobility',
    accentHex: '#059669',
    brandWallHex: '#ECFDF5',
    architectureStyle: 'l_wing',
    canopyHeight: 3.7,
    hasBackWall: true,
    position: { x: -16.5, z: 1.0 },
    size: { width: 6.5, depth: 5.2 },
    entrance: { x: -11.4, z: 1.0 },
    facingAngle: Math.PI / 2,
    sculpture: 'solar_turbine',
    demoLabel: 'Spin Turbine Array',
    description:
      'Vertical-axis urban wind turbines paired with bifacial architectural solar canopies and a full-wall illustrated microgrid mural.',
    highlights: [
      'Full-width panoramic backwall mural',
      'Silent 28 dBA helical blade profile',
      'L-wing eco-pergola canopy with standee display',
    ],
    baseCrowd: 14,
    specSummary: 'Solis Helix-V4 · Peak Output 18kW · Cut-in Wind Speed 1.8 m/s.',
    sessions: [
      {
        id: 's-a2-1',
        time: '11:45 – 12:15',
        title: 'Balancing Solar Canopy Yield in Northern Latitudes',
        speaker: 'Soren Lindqvist',
      },
      {
        id: 's-a2-2',
        time: '14:30 – 15:00',
        title: 'Peer-to-Peer Campus Microgrid Dispatch',
        speaker: 'Priya Nair',
        isLive: true,
      },
    ],
    banners: [
      {
        id: 'a2-fascia',
        kind: 'fascia',
        mediaType: 'image',
        src: '/booths/a2-solis/fascia.png',
        width: 6.1,
        height: 0.78,
        offset: [0, 4.18, 2.7],
        label: 'Fascia Header',
      },
      {
        id: 'a2-backwall-full',
        kind: 'backwall_full',
        mediaType: 'image',
        src: '/booths/a2-solis/backwall.jpg',
        width: 5.7,
        height: 3.05,
        offset: [0, 1.92, -2.14],
        label: 'Full Backwall Mural',
      },
      {
        id: 'a2-standee',
        kind: 'standee',
        mediaType: 'image',
        src: '/booths/a2-solis/standee.png',
        width: 0.85,
        height: 1.95,
        offset: [-2.4, 1.22, 2.05],
        rotationY: 0.28,
        label: 'Microgrid Standee',
      },
    ],
  },
  {
    id: 'b1-kinetix',
    code: 'B1',
    name: 'Kinetix Spatial',
    tagline: 'Volumetric Geodesic Optics',
    zone: 'Spatial & Cloud',
    accentHex: '#D97706',
    brandWallHex: '#1E293B',
    brandPlinthHex: '#0F172A',
    architectureStyle: 'obsidian_pod',
    canopyHeight: 3.9,
    hasBackWall: true,
    position: { x: -16.5, z: -9.5 },
    size: { width: 7.2, depth: 5.6 },
    entrance: { x: -11.0, z: -9.5 },
    facingAngle: Math.PI / 2,
    sculpture: 'geodesic_prism',
    demoLabel: 'Rotate Prism Core',
    description:
      'Dark-clad spatial optics studio featuring a full-wall looping calibration video display, overhead hanging flag, and live counter monitor.',
    highlights: [
      'Full-wall looping LED video backdrop',
      'Suspended vertical aisle flag banner',
      'Countertop telemetry monitor in repeat mode',
    ],
    baseCrowd: 22,
    specSummary: 'Kinetix Prism SDK v3 · 120Hz Optical Tracking · 42g Frame Weight.',
    sessions: [
      {
        id: 's-b1-1',
        time: '10:30 – 11:00',
        title: 'Zero-Jitter Anchors on Mobile Web Browsers',
        speaker: 'Clara Moreau',
        isLive: true,
      },
      {
        id: 's-b1-2',
        time: '16:00 – 16:30',
        title: 'Low-Poly Shading Pipelines for 60fps Mobile XR',
        speaker: 'Tomasz Kowalski',
      },
    ],
    banners: [
      {
        id: 'b1-fascia',
        kind: 'fascia',
        mediaType: 'image',
        src: '/booths/b1-kinetix/fascia.png',
        width: 6.8,
        height: 0.8,
        offset: [0, 4.4, 2.9],
        label: 'Fascia Header',
      },
      {
        id: 'b1-video-wall',
        kind: 'video_wall',
        mediaType: 'video',
        src: '/booths/b1-kinetix/monitor.mp4',
        fallbackSrc: '/booths/b1-kinetix/backwall.jpg',
        width: 6.1,
        height: 3.15,
        offset: [0, 2.02, -2.32],
        label: 'Full Backwall Video Screen (Repeat)',
      },
      {
        id: 'b1-flag',
        kind: 'hanging_flag',
        mediaType: 'image',
        src: '/booths/b1-kinetix/flag.png',
        width: 0.95,
        height: 1.45,
        offset: [2.75, 2.95, 2.45],
        rotationY: -0.35,
        label: 'Hanging Optical Flag',
      },
      {
        id: 'b1-counter-mon',
        kind: 'counter_monitor',
        mediaType: 'video',
        src: '/booths/b1-kinetix/monitor.mp4',
        fallbackSrc: '/booths/b1-kinetix/backwall.jpg',
        width: 0.92,
        height: 0.54,
        offset: [-1.55, 1.56, 1.55],
        rotationY: 0.25,
        label: 'Countertop Monitor (Repeat)',
      },
    ],
  },
  {
    id: 'b2-aether',
    code: 'B2',
    name: 'Aether BioLabs',
    tagline: 'Automated Microfluidic Synthesis',
    zone: 'Hardware & Robotics',
    accentHex: '#DB2777',
    brandWallHex: '#9D174D',
    brandPlinthHex: '#FCE7F3',
    architectureStyle: 'brand_wrapped',
    canopyHeight: 3.9,
    hasBackWall: true,
    position: { x: 16.5, z: 11.5 },
    size: { width: 8.2, depth: 6.0 },
    entrance: { x: 10.6, z: 11.5 },
    facingAngle: -Math.PI / 2,
    sculpture: 'bio_helix',
    demoLabel: 'Pulse Helix Reactor',
    description:
      'Signature full-brand magenta pavilion clad in Aether’s rose-crimson architectural panels from floor plinth to canopy, paired with a looping counter assay monitor.',
    highlights: [
      'Full brand-color wall & column cladding throughout booth',
      'Clean architectural wall without wall banner clutter',
      'Countertop looping synthesis video monitor',
    ],
    baseCrowd: 16,
    specSummary: 'Aether Flow-96 · Sample Volume 40µL · Thermal Accuracy ±0.05°C.',
    sessions: [
      {
        id: 's-b2-1',
        time: '12:00 – 12:45',
        title: 'Rapid Assay Iteration with Microfluidic Cartridges',
        speaker: 'Dr. Maya Lin',
      },
      {
        id: 's-b2-2',
        time: '15:15 – 15:45',
        title: 'Optical Readout Calibration at Nanoliter Scale',
        speaker: 'Henrik Solberg',
      },
    ],
    banners: [
      {
        id: 'b2-fascia',
        kind: 'fascia',
        mediaType: 'image',
        src: '/booths/b2-aether/fascia.png',
        width: 7.7,
        height: 0.82,
        offset: [0, 4.4, 3.1],
        label: 'Fascia Header',
      },
      {
        id: 'b2-counter-mon',
        kind: 'counter_monitor',
        mediaType: 'video',
        src: '/booths/b2-aether/monitor.mp4',
        width: 1.05,
        height: 0.6,
        offset: [-1.75, 1.58, 1.65],
        rotationY: 0.22,
        label: 'Assay Counter Monitor (Repeat)',
      },
    ],
  },
  {
    id: 'c1-veloce',
    code: 'C1',
    name: 'Veloce Mobility',
    tagline: 'Aerodynamic Urban EV Platform',
    zone: 'Climate & Mobility',
    accentHex: '#4F46E5',
    brandPlinthHex: '#EEF2FF',
    architectureStyle: 'open_island',
    canopyHeight: 4.1,
    hasBackWall: false,
    position: { x: 16.5, z: 1.0 },
    size: { width: 8.0, depth: 5.8 },
    entrance: { x: 10.7, z: 1.0 },
    facingAngle: -Math.PI / 2,
    sculpture: 'concept_vehicle',
    demoLabel: 'Rotate Turntable',
    description:
      'Open 360-degree vehicle turntable island with no rear wall, cantilevered indigo arch fascia, suspended wing banner, and entrance standee.',
    highlights: [
      'Open-island 360° walk-around layout (no back wall)',
      'Suspended double-sided hanging banner',
      '0.19 drag coefficient faceted autonomous pod',
    ],
    baseCrowd: 27,
    specSummary: 'Veloce Pod M2 · Range 340km · Curb Weight 780kg · Top Speed 90km/h.',
    sessions: [
      {
        id: 's-c1-1',
        time: '11:15 – 11:45',
        title: 'Faceted Aero Shells: Reducing Tooling Cost by 60%',
        speaker: 'Marco Bellini',
        isLive: true,
      },
      {
        id: 's-c1-2',
        time: '14:00 – 14:45',
        title: 'Hub-Motor Thermal Management in Stop-Go Traffic',
        speaker: 'Aisha Okafor',
      },
    ],
    banners: [
      {
        id: 'c1-fascia',
        kind: 'fascia',
        mediaType: 'image',
        src: '/booths/c1-veloce/fascia.png',
        width: 7.4,
        height: 0.82,
        offset: [0, 4.6, 3.0],
        label: 'Arch Fascia Banner',
      },
      {
        id: 'c1-flag',
        kind: 'hanging_flag',
        mediaType: 'image',
        src: '/booths/c1-veloce/flag.png',
        width: 1.05,
        height: 1.55,
        offset: [2.85, 3.15, -1.6],
        rotationY: -0.45,
        label: 'Suspended Brand Flag',
      },
      {
        id: 'c1-standee',
        kind: 'standee',
        mediaType: 'image',
        src: '/booths/c1-veloce/standee.png',
        width: 0.88,
        height: 2.0,
        offset: [-3.1, 1.24, 2.2],
        rotationY: 0.3,
        label: 'Vehicle Spec Standee',
      },
    ],
  },
  {
    id: 'c2-nimbus',
    code: 'C2',
    name: 'Nimbus Cloud Hub',
    tagline: 'Liquid-Cooled Edge Compute Pods',
    zone: 'Spatial & Cloud',
    accentHex: '#0D9488',
    brandWallHex: '#134E4A',
    architectureStyle: 'pavilion_multi',
    canopyHeight: 4.1,
    hasBackWall: true,
    position: { x: 16.5, z: -9.5 },
    size: { width: 7.6, depth: 6.0 },
    entrance: { x: 10.9, z: -9.5 },
    facingAngle: -Math.PI / 2,
    sculpture: 'server_monolith',
    demoLabel: 'Cycle Cooling Towers',
    description:
      'Teal-clad multi-pod cloud pavilion featuring two dedicated partner micro-booths (Edge Node and Coolant Loop) framed by a full-width data center backdrop.',
    highlights: [
      '2 interactive sub-booths inside the Nimbus Hub',
      'Full-width edge computing wall banner',
      'PUE 1.04 closed dielectric immersion loop',
    ],
    baseCrowd: 18,
    specSummary:
      'Nimbus HexRack-8 · 2 Sub-Booths (C2a, C2b) · 140kW per Pod · 2.4ms Edge Latency.',
    sessions: [
      {
        id: 's-c2-1',
        time: '13:00 – 13:30',
        title: 'Streaming 3D Twins from Regional Edge Racks',
        speaker: 'Devon Brooks',
      },
      {
        id: 's-c2-2',
        time: '16:15 – 16:45',
        title: 'Dielectric Cooling Without Evaporative Water Loss',
        speaker: 'Mei-Ling Zhou',
      },
    ],
    banners: [
      {
        id: 'c2-fascia',
        kind: 'fascia',
        mediaType: 'image',
        src: '/booths/c2-nimbus/fascia.png',
        width: 7.2,
        height: 0.82,
        offset: [0, 4.6, 3.1],
        label: 'Hub Fascia Banner',
      },
      {
        id: 'c2-backwall-full',
        kind: 'backwall_full',
        mediaType: 'image',
        src: '/booths/c2-nimbus/backwall.jpg',
        width: 6.8,
        height: 3.35,
        offset: [0, 2.02, -2.52],
        label: 'Full Pavilion Backwall Banner',
      },
    ],
    subBooths: [
      {
        id: 'c2-sub-a',
        code: 'C2a',
        name: 'Edge Node',
        specialty: 'Regional WebGL twin streaming',
        accentHex: '#0D9488',
        offset: [-2.0, -0.5],
        size: { width: 2.3, depth: 1.7 },
        bannerSrc: '/booths/c2-nimbus/sub-edge.png',
      },
      {
        id: 'c2-sub-b',
        code: 'C2b',
        name: 'Coolant Loop',
        specialty: 'Zero-water dielectric rack cooling',
        accentHex: '#14B8A6',
        offset: [2.0, -0.5],
        size: { width: 2.3, depth: 1.7 },
        bannerSrc: '/booths/c2-nimbus/sub-cooling.png',
      },
    ],
  },
  {
    id: 'd1-lumen',
    code: 'D1',
    name: 'Lumen Acoustics',
    tagline: 'Architectural Spatial Sound Arrays',
    zone: 'Keynote & Media',
    accentHex: '#EA580C',
    architectureStyle: 'compact_kiosk',
    canopyHeight: 3.15,
    hasBackWall: true,
    position: { x: -6.8, z: 4.5 },
    size: { width: 4.4, depth: 4.4 },
    entrance: { x: -3.2, z: 4.5 },
    facingAngle: Math.PI / 2,
    sculpture: 'acoustic_poly',
    demoLabel: 'Resonate Sound Core',
    description:
      'Minimalist compact acoustic kiosk along the central promenade—featuring an unadorned architectural rear wall and focused header sign so the speaker array stays centerpiece.',
    highlights: [
      'Compact 4.4m × 4.4m open-front kiosk',
      'Clean bare architectural back wall (fascia sign only)',
      '18-element dodecahedral beam-forming speaker array',
    ],
    baseCrowd: 19,
    specSummary: 'Lumen Poly-18 · Dispersion ±12° Focused Beam · Latency 1.1ms.',
    sessions: [
      {
        id: 's-d1-1',
        time: '12:30 – 13:00',
        title: 'Creating Quiet Booths in Reverberant Expo Halls',
        speaker: 'Lucas Meyer',
        isLive: true,
      },
    ],
    banners: [
      {
        id: 'd1-fascia',
        kind: 'fascia',
        mediaType: 'image',
        src: '/booths/d1-lumen/fascia.png',
        width: 4.1,
        height: 0.72,
        offset: [0, 3.62, 2.28],
        label: 'Compact Kiosk Header',
      },
    ],
  },
  {
    id: 'd2-foundry',
    code: 'D2',
    name: 'Foundry Material Lab',
    tagline: 'Recycled Composite Fabrication',
    zone: 'Hardware & Robotics',
    accentHex: '#7C3AED',
    brandWallHex: '#F5F3FF',
    architectureStyle: 'gallery_step',
    canopyHeight: 3.45,
    hasBackWall: true,
    position: { x: 6.8, z: 4.5 },
    size: { width: 5.4, depth: 4.6 },
    entrance: { x: 2.8, z: 4.5 },
    facingAngle: -Math.PI / 2,
    sculpture: 'design_totem',
    demoLabel: 'Assemble Totem Stack',
    description:
      'Stepped gallery-style fabrication booth with bare violet-tinted rear wall, standalone roll-up standee, and a looping fabrication reel on the counter monitor.',
    highlights: [
      'Stepped plinths & bare violet architectural rear wall',
      'Countertop looping extrusion monitor',
      'Entrance standee detailing circular regrind workflow',
    ],
    baseCrowd: 15,
    specSummary: 'Foundry ReForm · Density 0.94 g/cm³ · Class-A Fire Rated.',
    sessions: [
      {
        id: 's-d2-1',
        time: '14:45 – 15:15',
        title: 'Circular Architecture for Touring Exhibitions',
        speaker: 'Hannah Abbott',
      },
    ],
    banners: [
      {
        id: 'd2-fascia',
        kind: 'fascia',
        mediaType: 'image',
        src: '/booths/d2-foundry/fascia.png',
        width: 5.1,
        height: 0.75,
        offset: [0, 3.92, 2.38],
        label: 'Gallery Fascia Header',
      },
      {
        id: 'd2-standee',
        kind: 'standee',
        mediaType: 'image',
        src: '/booths/d2-foundry/standee.png',
        width: 0.82,
        height: 1.9,
        offset: [1.95, 1.18, 1.85],
        rotationY: -0.28,
        label: 'Composite Spec Standee',
      },
      {
        id: 'd2-counter-mon',
        kind: 'counter_monitor',
        mediaType: 'video',
        src: '/booths/d2-foundry/monitor.mp4',
        width: 0.88,
        height: 0.5,
        offset: [-1.1, 1.54, 1.25],
        rotationY: 0.25,
        label: 'Countertop Extrusion Reel (Repeat)',
      },
    ],
  },
];
