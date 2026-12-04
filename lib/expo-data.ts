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
}

export const HALL_BOUNDS = {
  minX: -25,
  maxX: 25,
  minZ: -21,
  maxZ: 21,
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
    position: { x: 0, z: -14 },
    size: { width: 11, depth: 6 },
    entrance: { x: 0, z: -9 },
    facingAngle: 0,
    sculpture: 'keynote_stage',
    demoLabel: 'Spotlight Stage Rig',
    description:
      'Central architectural keynote amphitheater hosting opening addresses, live hardware teardowns, and architectural spatial computing panels.',
    highlights: [
      '420-seat stepped low-poly amphitheater',
      'Dual panoramic stage displays',
      'Real-time Q&A stage lighting sync',
    ],
    baseCrowd: 48,
    specSummary: 'Main Stage Program · Hall A North · Simultaneous captions available on all channels.',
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
  },
  {
    id: 'a1-apex',
    code: 'A1',
    name: 'Apex Robotics',
    tagline: '6-Axis Precision Micro-Actuators',
    zone: 'Hardware & Robotics',
    accentHex: '#0284C7',
    position: { x: -16, z: 11 },
    size: { width: 7, depth: 5.5 },
    entrance: { x: -10.5, z: 11 },
    facingAngle: Math.PI / 2,
    sculpture: 'robot_arm',
    demoLabel: 'Cycle Robotic Arm',
    description:
      'Modular low-mass robotic manipulators engineered for sterile assembly cells and rapid benchtop prototyping.',
    highlights: [
      '0.02mm repeatability at 1.4m reach',
      'Brushless direct-drive harmonic joints',
      'Zero-backlash optical encoders',
    ],
    baseCrowd: 18,
    specSummary: 'Apex Series-6 Arm · Payload 12kg · Power 48V DC · IP65 Sealed Housing.',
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
  },
  {
    id: 'a2-solis',
    code: 'A2',
    name: 'Solis Energy',
    tagline: 'Modular Microgrid & Wind Arrays',
    zone: 'Climate & Mobility',
    accentHex: '#059669',
    position: { x: -16, z: 1 },
    size: { width: 7, depth: 5.5 },
    entrance: { x: -10.5, z: 1 },
    facingAngle: Math.PI / 2,
    sculpture: 'solar_turbine',
    demoLabel: 'Spin Turbine Array',
    description:
      'Vertical-axis urban wind turbines paired with bifacial architectural solar canopies for resilient campus microgrids.',
    highlights: [
      'Silent 28 dBA helical blade profile',
      'Solid-state LFP buffer integration',
      'Autonomous storm-feathering pitch control',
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
  },
  {
    id: 'b1-kinetix',
    code: 'B1',
    name: 'Kinetix Spatial',
    tagline: 'Volumetric Geodesic Optics',
    zone: 'Spatial & Cloud',
    accentHex: '#D97706',
    position: { x: -16, z: -9 },
    size: { width: 7, depth: 5.5 },
    entrance: { x: -10.5, z: -9 },
    facingAngle: Math.PI / 2,
    sculpture: 'geodesic_prism',
    demoLabel: 'Rotate Prism Core',
    description:
      'Lightweight waveguide optics and spatial tracking beacons enabling multi-user shared 3D overlays across mobile and headset views.',
    highlights: [
      '62-degree diagonal field of view',
      'Sub-4ms optical inertial fusion',
      'Cross-device WebGL anchor sync',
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
  },
  {
    id: 'b2-aether',
    code: 'B2',
    name: 'Aether BioLabs',
    tagline: 'Automated Microfluidic Synthesis',
    zone: 'Hardware & Robotics',
    accentHex: '#DB2777',
    position: { x: 16, z: 11 },
    size: { width: 7, depth: 5.5 },
    entrance: { x: 10.5, z: 11 },
    facingAngle: -Math.PI / 2,
    sculpture: 'bio_helix',
    demoLabel: 'Pulse Helix Reactor',
    description:
      'Benchtop microfluidic cartridges and optical assay readers accelerating protein folding validation and Point-of-Care diagnostics.',
    highlights: [
      '96 parallel nanoliter reaction chambers',
      'Integrated UV-Vis spectral array',
      'Closed-loop thermal gradient control',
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
  },
  {
    id: 'c1-veloce',
    code: 'C1',
    name: 'Veloce Mobility',
    tagline: 'Aerodynamic Urban EV Platform',
    zone: 'Climate & Mobility',
    accentHex: '#4F46E5',
    position: { x: 16, z: 1 },
    size: { width: 7, depth: 5.5 },
    entrance: { x: 10.5, z: 1 },
    facingAngle: -Math.PI / 2,
    sculpture: 'concept_vehicle',
    demoLabel: 'Rotate Turntable',
    description:
      'Ultra-lightweight aluminum spaceframe transit pod designed for shared autonomous municipal shuttles and rapid battery swap.',
    highlights: [
      '0.19 drag coefficient faceted shell',
      '90-second automated pack swap',
      'Dual-steer four-wheel hub motors',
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
  },
  {
    id: 'c2-nimbus',
    code: 'C2',
    name: 'Nimbus Cloud',
    tagline: 'Liquid-Cooled Edge Compute Pods',
    zone: 'Spatial & Cloud',
    accentHex: '#0D9488',
    position: { x: 16, z: -9 },
    size: { width: 7, depth: 5.5 },
    entrance: { x: 10.5, z: -9 },
    facingAngle: -Math.PI / 2,
    sculpture: 'server_monolith',
    demoLabel: 'Cycle Cooling Towers',
    description:
      'Zero-water closed-loop immersion compute racks delivering high-density spatial streaming and low-latency edge inference.',
    highlights: [
      'PUE 1.04 closed dielectric loop',
      'Hot-swappable compute blades',
      'Waste-heat district recovery port',
    ],
    baseCrowd: 12,
    specSummary: 'Nimbus HexRack-8 · 140kW per Pod · 2.4ms Edge Round-Trip.',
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
  },
  {
    id: 'd1-lumen',
    code: 'D1',
    name: 'Lumen Acoustics',
    tagline: 'Architectural Spatial Sound Arrays',
    zone: 'Keynote & Media',
    accentHex: '#EA580C',
    position: { x: -6.5, z: 4.5 },
    size: { width: 5, depth: 5 },
    entrance: { x: -2.5, z: 4.5 },
    facingAngle: Math.PI / 2,
    sculpture: 'acoustic_poly',
    demoLabel: 'Resonate Sound Core',
    description:
      'Beam-forming geometric speaker arrays that sculpt focused acoustic zones inside open-plan conference halls without physical walls.',
    highlights: [
      '18-element dodecahedral transducer',
      'Active ambient noise cancellation',
      'Real-time room impulse adaptation',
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
  },
  {
    id: 'd2-foundry',
    code: 'D2',
    name: 'Foundry Material Lab',
    tagline: 'Recycled Composite Fabrication',
    zone: 'Hardware & Robotics',
    accentHex: '#7C3AED',
    position: { x: 6.5, z: 4.5 },
    size: { width: 5, depth: 5 },
    entrance: { x: 2.5, z: 4.5 },
    facingAngle: -Math.PI / 2,
    sculpture: 'design_totem',
    demoLabel: 'Assemble Totem Stack',
    description:
      'Robotic pellet extrusion and bio-resin acoustic panels crafted from 100% post-industrial exhibition waste.',
    highlights: [
      'Zero-VOC bio-derived polymer matrix',
      'Snap-fit modular booth joinery',
      'Closed-loop post-event regrind',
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
  },
];
