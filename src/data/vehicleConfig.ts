export type PaintId =
  | 'pearl-white'
  | 'bayside-blue'
  | 'crimson-track'
  | 'stealth-gunmetal'
  | 'midnight-purple';

export type TrimId = 'street' | 'track' | 'ultimate';

export interface PaintOption {
  id: PaintId;
  name: string;
  finish: string;
  hex: string;
  swatchHighlight: string;
  swatchShadow: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  iridescence?: number;
  iridescenceIOR?: number;
}

export interface VehicleSpec {
  id: 'power' | 'accel' | 'torque' | 'topSpeed';
  label: string;
  value: number;
  decimals: number;
  unit: string;
  suffix?: string;
}

export interface TrimVisualConfig {
  wingStyle: 'low' | 'swan' | 'dual';
  carbonRoof: boolean;
  wheelColor: string;
  wheelLipColor: string;
  caliperColor: string;
  exhaustBurntTip: boolean;
  rideHeightOffset: number;
  accentBlade: boolean;
  rollCage: boolean;
  centerLock: boolean;
}

export interface TrimPhysicsConfig {
  maxSpeedKmh: number;
  accelForce: number;
  boostMultiplier: number;
  grip: number;
}

export interface TrimOption {
  id: TrimId;
  name: string;
  shortName: string;
  price: number;
  tagline: string;
  specs: VehicleSpec[];
  visual: TrimVisualConfig;
  physics: TrimPhysicsConfig;
}

export const VEHICLE_IDENTITY = {
  brand: 'NISSAN',
  model: 'GT-R R35',
  edition: 'LB★WORKS',
  subtitle:
    'Widebody dry-carbon craft wrapped around a hand-built 3.8L twin-turbo V6.',
  chassisCode: 'R35 · VR38DETT · ATTESA E-TS AWD',
  dimensions: {
    lengthMm: 4780,
    widthMm: 2085,
    heightMm: 1140,
    weightKg: 1740,
  },
} as const;

export const PAINT_OPTIONS: PaintOption[] = [
  {
    id: 'pearl-white',
    name: 'Pearl Glacier White',
    finish: 'Tri-Coat Pearl',
    hex: '#EDF0F5',
    swatchHighlight: '#FFFFFF',
    swatchShadow: '#B9C2CE',
    metalness: 0.22,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  },
  {
    id: 'bayside-blue',
    name: 'Bayside Blue',
    finish: 'Heritage Metallic',
    hex: '#1046A8',
    swatchHighlight: '#4E8DF5',
    swatchShadow: '#071F52',
    metalness: 0.72,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  },
  {
    id: 'crimson-track',
    name: 'Crimson Track Red',
    finish: 'Liquid Metallic',
    hex: '#B81422',
    swatchHighlight: '#F24D5A',
    swatchShadow: '#58060D',
    metalness: 0.62,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  },
  {
    id: 'stealth-gunmetal',
    name: 'Stealth Titanium',
    finish: 'Satin Metallic',
    hex: '#4A525E',
    swatchHighlight: '#8894A6',
    swatchShadow: '#1E232B',
    metalness: 0.82,
    roughness: 0.26,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
  },
  {
    id: 'midnight-purple',
    name: 'Midnight Purple III',
    finish: 'ChromaFlair Pearl',
    hex: '#3E1D6B',
    swatchHighlight: '#8B5CF6',
    swatchShadow: '#160829',
    metalness: 0.78,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 0.85,
    iridescenceIOR: 1.6,
  },
];

export const TRIM_OPTIONS: TrimOption[] = [
  {
    id: 'street',
    name: 'LB-WORKS Street',
    shortName: 'Street',
    price: 168500,
    tagline: 'Carbon vented hood · Low-mount GT wing · 20" forged rims',
    specs: [
      { id: 'power', label: 'Power Output', value: 650, decimals: 0, unit: 'HP' },
      { id: 'accel', label: '0–100 km/h', value: 2.7, decimals: 1, unit: 'SEC' },
      { id: 'torque', label: 'Peak Torque', value: 760, decimals: 0, unit: 'NM' },
      { id: 'topSpeed', label: 'Top Speed', value: 330, decimals: 0, unit: 'KM/H', suffix: '+' },
    ],
    visual: {
      wingStyle: 'low',
      carbonRoof: false,
      wheelColor: '#181B22',
      wheelLipColor: '#363C47',
      caliperColor: '#C91E28',
      exhaustBurntTip: false,
      rideHeightOffset: 0,
      accentBlade: false,
      rollCage: false,
      centerLock: false,
    },
    physics: {
      maxSpeedKmh: 332,
      accelForce: 29,
      boostMultiplier: 1.22,
      grip: 1.0,
    },
  },
  {
    id: 'track',
    name: 'Track Carbon',
    shortName: 'Track Carbon',
    price: 198000,
    tagline: 'Dry-carbon roof · Swan-neck aero wing · Ceramic gold calipers',
    specs: [
      { id: 'power', label: 'Power Output', value: 720, decimals: 0, unit: 'HP' },
      { id: 'accel', label: '0–100 km/h', value: 2.5, decimals: 1, unit: 'SEC' },
      { id: 'torque', label: 'Peak Torque', value: 840, decimals: 0, unit: 'NM' },
      { id: 'topSpeed', label: 'Top Speed', value: 342, decimals: 0, unit: 'KM/H' },
    ],
    visual: {
      wingStyle: 'swan',
      carbonRoof: true,
      wheelColor: '#252220',
      wheelLipColor: '#A98B56',
      caliperColor: '#D6A127',
      exhaustBurntTip: true,
      rideHeightOffset: -0.012,
      accentBlade: false,
      rollCage: true,
      centerLock: false,
    },
    physics: {
      maxSpeedKmh: 344,
      accelForce: 33.5,
      boostMultiplier: 1.26,
      grip: 1.12,
    },
  },
  {
    id: 'ultimate',
    name: 'Ultimate Spec',
    shortName: 'Ultimate',
    price: 235000,
    tagline: 'Dual-plane race wing · Titanium burnt quad exhaust · Center-lock rims',
    specs: [
      { id: 'power', label: 'Power Output', value: 800, decimals: 0, unit: 'HP' },
      { id: 'accel', label: '0–100 km/h', value: 2.3, decimals: 1, unit: 'SEC' },
      { id: 'torque', label: 'Peak Torque', value: 920, decimals: 0, unit: 'NM' },
      { id: 'topSpeed', label: 'Top Speed', value: 355, decimals: 0, unit: 'KM/H' },
    ],
    visual: {
      wingStyle: 'dual',
      carbonRoof: true,
      wheelColor: '#13161B',
      wheelLipColor: '#C91E28',
      caliperColor: '#E11D2E',
      exhaustBurntTip: true,
      rideHeightOffset: -0.02,
      accentBlade: true,
      rollCage: true,
      centerLock: true,
    },
    physics: {
      maxSpeedKmh: 356,
      accelForce: 38.5,
      boostMultiplier: 1.32,
      grip: 1.22,
    },
  },
];

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}
