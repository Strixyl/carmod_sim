import * as THREE from 'three';

export type VehicleId =
  | 'gtr-r35-lbworks'
  | 'porsche-911-gt2rs'
  | 'lamborghini-aventador'
  | 'lexus-rcf'
  | 'mclaren-765lt'
  | 'ferrari-488-pista'
  | (string & {});

export type DrivetrainType = 'awd' | 'rwd' | 'fwd';
export type EngineLayout = 'front' | 'mid' | 'rear';
export type DoorOpeningStyle = 'conventional' | 'scissor' | 'dihedral';
export type VehicleViewMode = 'showcase' | 'wireframe' | 'xray';
export type CarInteractiveZone = 'hood' | 'doors' | 'engine' | 'wheels' | 'front';

export type PaintId = string;
export type TrimId = string;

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

export interface VehicleIdentity {
  brand: string;
  model: string;
  edition: string;
  category: string;
  subtitle: string;
  chassisCode: string;
  engineLabel: string;
  drivetrainLabel: string;
  engineLayout: EngineLayout;
  doorStyle: DoorOpeningStyle;
  hoodLabel: string;
  blueprintUrl?: string;
  dimensions: {
    lengthMm: number;
    widthMm: number;
    heightMm: number;
    weightKg: number;
  };
}

export interface VehiclePhysicsProfile {
  massKg: number;
  drivetrain: DrivetrainType;
  baseFrontSplit: number;
  maxFrontSplit: number;
  wheelLocalX: readonly [number, number, number, number];
  wheelLocalZ: readonly [number, number, number, number];
  wheelRadii: readonly [number, number, number, number];
  wheelWidths: readonly [number, number, number, number];
  gearRatios: readonly number[]; // index 0 = Reverse, 1..N = forward gears
  finalDrive: number;
  idleRpm: number;
  redlineRpm: number;
  shiftUpRpm: number;
  shiftDownRpm: number;
  launchRpm: number;
  torquePlateauStartRpm: number;
  torquePlateauEndRpm: number;
  cockpitEyeLocal: readonly [number, number, number];
  interiorCamLocal: readonly [number, number, number];
}

export interface VehicleAudioProfile {
  /** 4-stroke firing divisor: RPM / firingDivisor = Hz (20=V6/Flat-6, 15=V8, 12=V10, 10=V12) */
  firingDivisor: number;
  bankDetuneRatio: number;
  harmonic15Gain: number;
  harmonic20Gain: number;
  cabinDroneHz: readonly [number, number];
  titaniumPipeHz: readonly [number, number];
  hasTurbo: boolean;
  maxBoostPsi: number;
  shiftCutStyle: 'dct' | 'isr' | 'manual';
}

export interface VehicleDefinition {
  id: VehicleId;
  status: 'ready' | 'coming-soon';
  previewAccentHex: string;
  identity: VehicleIdentity;
  paints: PaintOption[];
  trims: TrimOption[];
  physics: VehiclePhysicsProfile;
  audio: VehicleAudioProfile;
}

export interface CalloutAnchorSpec {
  id: string;
  label: string;
  detail: string;
  object: THREE.Object3D;
  localOffset: THREE.Vector3;
}

export interface VehicleVisualUpdateOptions {
  steerAngle?: number;
  linearSpeed?: number;
  pitch?: number;
  roll?: number;
  heave?: number;
  wheelSpinOmegas?: readonly [number, number, number, number];
  wheelSuspCompressions?: readonly [number, number, number, number];
  wheelGroundOffsets?: readonly [number, number, number, number];
  directPhysicsPose?: boolean;
  contactShadowScale?: number;
}

export interface IVehicleModel {
  readonly root: THREE.Group;
  readonly chassisGroup: THREE.Group;

  getGtaoExcludedObjects(): THREE.Object3D[];
  getCalloutAnchors(): CalloutAnchorSpec[];
  getInteractiveZone(obj: THREE.Object3D): CarInteractiveZone | null;

  setViewMode(mode: VehicleViewMode): void;
  getViewMode(): VehicleViewMode;
  setExploded(exploded: boolean): void;
  getExplodeProgress(): number;

  setHoodOpen(open: boolean): void;
  getHoodOpen(): boolean;
  setDoorsOpen(open: boolean): void;
  getDoorsOpen(): boolean;
  setAirOut(enabled: boolean): void;
  getAirOut(): boolean;
  flashHeadlights(): void;

  applyPaint(paint: PaintOption, immediate?: boolean): void;
  applyTrim(trim: TrimOption): void;
  setLicensePlateText?(
    region: string,
    code: string,
    style?: 'jdm-white' | 'show-dark'
  ): void;

  setDriveModeLights(active: boolean, headlightsOn?: boolean): void;
  getHeadlightsOn(): boolean;
  setBrakeIntensity(amount: number): void;
  resetBrakeHeat(): void;
  setExhaustFlame(intensity: number, time: number): void;

  updateCockpitCluster(
    rpm: number,
    speedKmh: number,
    gear: number,
    boostPsi: number,
    speedUnit?: 'kmh' | 'mph'
  ): void;

  updateVisuals(dt: number, options?: VehicleVisualUpdateOptions): void;
  dispose(): void;
}

export interface VehicleModule {
  createVehicleModel: (initialPaint: PaintOption, initialTrim: TrimOption) => IVehicleModel;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}
