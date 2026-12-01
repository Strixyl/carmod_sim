import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ProjectedCallout } from '../components/ExplodedCallouts';
import { PaintOption, TrimOption } from '../data/vehicleConfig';
import { EngineAudio, EngineAudioFrame } from './AudioEngine';
import { GtrCarModel, VehicleViewMode } from './CarModel';
import { DriveMapId, DriveWorld, SurfaceSample, SurfaceType } from './DriveWorld';
import {
  createDriveEnvironment,
  createSnowDriveEnvironment,
  createStudioEnvironment,
  createStudioFloorTextures,
  StudioEnvironmentId,
  StudioFloorTextures,
} from './proceduralAssets';

export type { DriveMapId, StudioEnvironmentId, SurfaceType, VehicleViewMode };
export type AppMode = 'showroom' | 'drive';
export type DriveCameraMode = 'chase' | 'cockpit' | 'hood' | 'cinematic';
export type DriveHandlingMode = 'track' | 'drift';
export type GraphicsQuality = 'high' | 'performance';
export type SpeedUnit = 'kmh' | 'mph';
export type ShowroomPresetKey = 'hero' | 'front' | 'side' | 'rear' | 'interior';

export interface DriveTelemetry {
  speedKmh: number;
  rpm: number;
  gear: number;
  boostPsi: number;
  isBoosting: boolean;
  isDrifting: boolean;
  isRevLimiting: boolean;
  awdFrontPct: number;
  handlingMode: DriveHandlingMode;
  driveMap: DriveMapId;
  surfaceType: SurfaceType;
  cameraMode: DriveCameraMode;
  headlightsOn: boolean;
  topSpeedKmh: number;
  distanceKm: number;
}

export interface ShowroomCameraPreset {
  azimuth: number;
  polar: number;
  distance: number;
  targetY: number;
}

export const SHOWROOM_PRESETS: Record<Exclude<ShowroomPresetKey, 'interior'>, ShowroomCameraPreset> = {
  hero: { azimuth: 0.64, polar: 1.33, distance: 6.15, targetY: 0.56 },
  front: { azimuth: 0.14, polar: 1.4, distance: 5.55, targetY: 0.52 },
  side: { azimuth: 1.54, polar: 1.42, distance: 6.35, targetY: 0.55 },
  rear: { azimuth: 2.52, polar: 1.32, distance: 5.95, targetY: 0.62 },
};

interface StudioLookConfig {
  bgColor: number;
  fogColor: number;
  fogDensity: number;
  exposure: number;
  keyColor: number;
  keyIntensity: number;
  rimColor: number;
  rimIntensity: number;
  fillColor: number;
  fillIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  floorColor: number;
  floorOpacity: number;
  floorRoughness: number;
  floorMetalness: number;
  floorClearcoat: number;
  reflectTint: number;
  reflectStrength: number;
  reflectBlur: number;
  ringColor: number;
  ringOpacity: number;
  outerRingColor: number;
  outerRingOpacity: number;
  softboxColor: THREE.Color;
  gtaoIntensity: number;
}

const STUDIO_LOOKS: Record<StudioEnvironmentId, StudioLookConfig> = {
  obsidian: {
    bgColor: 0x080a0f,
    fogColor: 0x080a0f,
    fogDensity: 0.026,
    exposure: 1.08,
    keyColor: 0xfff8f0,
    keyIntensity: 2.45,
    rimColor: 0x9ec4ff,
    rimIntensity: 1.6,
    fillColor: 0xe6ecf5,
    fillIntensity: 0.65,
    hemiSky: 0xdce6f7,
    hemiGround: 0x0e121a,
    hemiIntensity: 0.52,
    floorColor: 0x161a24,
    floorOpacity: 0.72,
    floorRoughness: 0.34,
    floorMetalness: 0.18,
    floorClearcoat: 0.58,
    reflectTint: 0x9aa8bf,
    reflectStrength: 0.68,
    reflectBlur: 1.15,
    ringColor: 0x94a3b8,
    ringOpacity: 0.28,
    outerRingColor: 0x475569,
    outerRingOpacity: 0.15,
    softboxColor: new THREE.Color(1.22, 1.25, 1.32),
    gtaoIntensity: 0.64,
  },
  cyclorama: {
    bgColor: 0xd5dce6,
    fogColor: 0xd5dce6,
    fogDensity: 0.022,
    exposure: 0.94,
    keyColor: 0xffffff,
    keyIntensity: 2.15,
    rimColor: 0xd8e8ff,
    rimIntensity: 1.15,
    fillColor: 0xf4f7fb,
    fillIntensity: 0.9,
    hemiSky: 0xf4f7fb,
    hemiGround: 0xbac3d1,
    hemiIntensity: 0.95,
    floorColor: 0xd6dde7,
    floorOpacity: 0.78,
    floorRoughness: 0.26,
    floorMetalness: 0.06,
    floorClearcoat: 0.42,
    reflectTint: 0xd2dae6,
    reflectStrength: 0.42,
    reflectBlur: 1.45,
    ringColor: 0x475569,
    ringOpacity: 0.22,
    outerRingColor: 0x64748b,
    outerRingOpacity: 0.12,
    softboxColor: new THREE.Color(0.95, 0.97, 1.0),
    gtaoIntensity: 0.58,
  },
  tokyo: {
    bgColor: 0x050812,
    fogColor: 0x060a16,
    fogDensity: 0.029,
    exposure: 1.12,
    keyColor: 0xffd09b,
    keyIntensity: 2.25,
    rimColor: 0x5cc4ff,
    rimIntensity: 1.95,
    fillColor: 0xc24878,
    fillIntensity: 0.78,
    hemiSky: 0x6ba6e8,
    hemiGround: 0x0b0f1b,
    hemiIntensity: 0.56,
    floorColor: 0x101521,
    floorOpacity: 0.54,
    floorRoughness: 0.16,
    floorMetalness: 0.24,
    floorClearcoat: 0.88,
    reflectTint: 0x8aa8d6,
    reflectStrength: 0.92,
    reflectBlur: 0.58,
    ringColor: 0x38bdf8,
    ringOpacity: 0.34,
    outerRingColor: 0xf59e0b,
    outerRingOpacity: 0.16,
    softboxColor: new THREE.Color(1.55, 1.12, 0.72),
    gtaoIntensity: 0.68,
  },
};

const SOFT_AUTOMOTIVE_REFLECTOR_SHADER = {
  name: 'SoftAutomotiveReflectorShader',
  uniforms: {
    color: { value: new THREE.Color(0x9aa8bf) },
    tDiffuse: { value: null },
    textureMatrix: { value: new THREE.Matrix4() },
    uFloorColor: { value: new THREE.Color(0x080a0f) },
    uReflectStrength: { value: 0.68 },
    uBlurScale: { value: 1.15 },
    uFadeInner: { value: 2.6 },
    uFadeOuter: { value: 13.5 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorldPos;

    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 worldPosition = modelMatrix * vec4(position, 1.0);
      vWorldPos = worldPosition.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPosition;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform vec3 uFloorColor;
    uniform float uReflectStrength;
    uniform float uBlurScale;
    uniform float uFadeInner;
    uniform float uFadeOuter;
    varying vec4 vUv;
    varying vec3 vWorldPos;

    vec3 sampleProj(vec2 offset) {
      vec4 uv = vUv;
      uv.xy += offset * uv.w;
      return texture2DProj(tDiffuse, uv).rgb;
    }

    void main() {
      float radialDist = length(vWorldPos.xz);
      float distFade = 1.0 - smoothstep(uFadeInner, uFadeOuter, radialDist);

      float blur = (0.0018 + smoothstep(0.5, 9.0, radialDist) * 0.0046) * uBlurScale;

      vec3 refl = sampleProj(vec2(0.0, 0.0)) * 0.24;
      refl += sampleProj(vec2(blur, 0.0)) * 0.11;
      refl += sampleProj(vec2(-blur, 0.0)) * 0.11;
      refl += sampleProj(vec2(0.0, blur)) * 0.11;
      refl += sampleProj(vec2(0.0, -blur)) * 0.11;
      refl += sampleProj(vec2(blur * 0.72, blur * 0.72)) * 0.08;
      refl += sampleProj(vec2(-blur * 0.72, blur * 0.72)) * 0.08;
      refl += sampleProj(vec2(blur * 0.72, -blur * 0.72)) * 0.08;
      refl += sampleProj(vec2(-blur * 0.72, -blur * 0.72)) * 0.08;

      refl = clamp(refl, vec3(0.0), vec3(2.4));

      vec3 tinted = refl * color * uReflectStrength;
      vec3 finalColor = max(mix(uFloorColor, tinted, distFade), vec3(0.0));

      gl_FragColor = vec4(finalColor, 1.0);
    }
  `,
};

export class ShowroomEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  private composer: EffectComposer;
  private renderPass: RenderPass;
  private gtaoPass: GTAOPass;
  private bloomPass: UnrealBloomPass;
  private outputPass: OutputPass;

  private studioEnvs = new Map<StudioEnvironmentId, THREE.Texture>();
  private driveEnv: THREE.Texture;
  private snowDriveEnv: THREE.Texture | null = null;

  private studioGroup = new THREE.Group();
  private floorTextures: StudioFloorTextures;
  private reflector!: Reflector;
  private reflectorMaterial!: THREE.ShaderMaterial;
  private floorOverlayMesh!: THREE.Mesh;
  private floorOverlayMat!: THREE.MeshPhysicalMaterial;
  private studioRingGlow!: THREE.Mesh;
  private studioOuterRing!: THREE.Mesh;
  private softboxDiffuserMat!: THREE.MeshBasicMaterial;
  private studioDisposables: Array<{ dispose: () => void }> = [];
  private gtaoExcludedObjects: THREE.Object3D[] = [];
  private gtaoSavedVisibility: boolean[] = [];

  private driveWorld: DriveWorld;
  private car: GtrCarModel;
  private audio = new EngineAudio();

  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  // State
  private mode: AppMode = 'showroom';
  private graphicsQuality: GraphicsQuality = 'high';
  private studioEnvId: StudioEnvironmentId = 'obsidian';
  private viewMode: VehicleViewMode = 'showcase';
  private activePreset: ShowroomPresetKey = 'hero';
  private isExploded = false;
  private currentTrim: TrimOption;
  private autoRotate = true;
  private reducedMotion = false;
  private animFrameId = 0;
  private lastTime = 0;
  private elapsedTime = 0;
  private telemetryTimer = 0;

  // Showroom Rev Engine animation sequence
  private revActive = false;
  private revTimer = 0;
  private revBovTriggered = false;
  private readonly audioFrame: EngineAudioFrame = {
    rpm: 1050,
    throttle: 0,
    boostPsi: 0,
    gear: 1,
    speedKmh: 0,
    slipIntensity: 0,
    surfaceType: 'asphalt',
    isRevLimiting: false,
    dt: 0.016,
  };

  // Reusable colors & scratch vectors (zero per-frame allocations!)
  private targetBgColor = new THREE.Color(STUDIO_LOOKS.obsidian.bgColor);
  private targetFogColor = new THREE.Color(STUDIO_LOOKS.obsidian.fogColor);
  private targetKeyColor = new THREE.Color(STUDIO_LOOKS.obsidian.keyColor);
  private targetRimColor = new THREE.Color(STUDIO_LOOKS.obsidian.rimColor);
  private targetFillColor = new THREE.Color(STUDIO_LOOKS.obsidian.fillColor);
  private targetHemiSky = new THREE.Color(STUDIO_LOOKS.obsidian.hemiSky);
  private targetHemiGround = new THREE.Color(STUDIO_LOOKS.obsidian.hemiGround);
  private targetFloorColor = new THREE.Color(STUDIO_LOOKS.obsidian.floorColor);
  private targetReflectTint = new THREE.Color(STUDIO_LOOKS.obsidian.reflectTint);
  private targetRingColor = new THREE.Color(STUDIO_LOOKS.obsidian.ringColor);
  private targetOuterRingColor = new THREE.Color(STUDIO_LOOKS.obsidian.outerRingColor);

  private scratchVec1 = new THREE.Vector3();
  private scratchVec2 = new THREE.Vector3();
  private scratchCamPos = new THREE.Vector3();
  private scratchCamLook = new THREE.Vector3();
  private currentCamLook = new THREE.Vector3(0, 0.48, 0.08);
  private projectedCalloutPool: ProjectedCallout[] = [];

  // Showroom spherical orbit + RHD Interior cockpit look state
  private orbitAzimuth = SHOWROOM_PRESETS.hero.azimuth;
  private orbitPolar = SHOWROOM_PRESETS.hero.polar;
  private orbitDistance = SHOWROOM_PRESETS.hero.distance;
  private orbitTargetY = SHOWROOM_PRESETS.hero.targetY;

  private targetAzimuth = SHOWROOM_PRESETS.hero.azimuth;
  private targetPolar = SHOWROOM_PRESETS.hero.polar;
  private targetDistance = SHOWROOM_PRESETS.hero.distance;
  private targetLookY = SHOWROOM_PRESETS.hero.targetY;

  private interiorYaw = 0.08;
  private interiorPitch = -0.11;
  private targetInteriorYaw = 0.08;
  private targetInteriorPitch = -0.11;

  private isPointerDown = false;
  private pointerLastX = 0;
  private pointerLastY = 0;
  private userIdleTimer = 0;

  // 120Hz 4-Wheel Vehicle Dynamics State (Spring-Damper + Pacejka + ATTESA E-TS AWD + 6-Speed DCT)
  private readonly FIXED_DT = 1 / 120;
  private physicsAccumulator = 0;
  private handlingMode: DriveHandlingMode = 'track';
  private driveMap: DriveMapId = 'wangan';
  private speedUnit: SpeedUnit = 'kmh';

  private carPos = new THREE.Vector3();
  private carVel = new THREE.Vector3();
  private carYaw = 0;
  private carYawRate = 0;
  private steerAngle = 0;

  // Chassis 3-DOF vertical/pitch/roll dynamics driven by 4-corner spring-damper forces over 3D terrain
  private avgGroundY = 0;
  private avgSurfaceNormal = new THREE.Vector3(0, 1, 0);
  private chassisHeave = 0; // True world Y height of chassis CG reference
  private chassisHeaveVel = 0;
  private chassisPitch = 0;
  private chassisPitchVel = 0;
  private chassisRoll = 0;
  private chassisRollVel = 0;
  private lastLongAccel = 0;
  private lastLatAccel = 0;
  private bumpShake = 0;
  private sparkCooldown = 0;
  private kerbPulseDist = 0;
  private decelPopTimer = 0;
  private readonly prevWheelComp: [number, number, number, number] = [0.082, 0.082, 0.081, 0.081];

  // Per-wheel states: [0: FL, 1: FR, 2: RL, 3: RR]
  private readonly wheelLocalX = [0.865, -0.865, 0.875, -0.875] as const;
  private readonly wheelLocalZ = [1.41, 1.41, -1.37, -1.37] as const;
  private readonly wheelRadii = [0.345, 0.345, 0.352, 0.352] as const;
  private readonly wheelWidths = [0.295, 0.295, 0.325, 0.325] as const;
  private readonly restComp = [0.082, 0.082, 0.081, 0.081] as const;
  private readonly prevSpringLen: [number, number, number, number] = [0.158, 0.158, 0.159, 0.159];
  private readonly wheelComp: [number, number, number, number] = [0.082, 0.082, 0.081, 0.081];
  private readonly wheelCompDelta: [number, number, number, number] = [0, 0, 0, 0];
  private readonly wheelGroundY: [number, number, number, number] = [0, 0, 0, 0];
  private readonly wheelGroundOffsets: [number, number, number, number] = [0, 0, 0, 0];
  private readonly wheelNormalLoad: [number, number, number, number] = [4600, 4600, 3920, 3920];
  private readonly wheelOmega: [number, number, number, number] = [0, 0, 0, 0];
  private readonly wheelSlipRatio: [number, number, number, number] = [0, 0, 0, 0];
  private readonly wheelSlipAngle: [number, number, number, number] = [0, 0, 0, 0];
  private readonly wheelCombinedSlip: [number, number, number, number] = [0, 0, 0, 0];
  private readonly wheelSurfaceTypes: [SurfaceType, SurfaceType, SurfaceType, SurfaceType] = [
    'asphalt',
    'asphalt',
    'asphalt',
    'asphalt',
  ];
  private readonly wheelOnKerb: [boolean, boolean, boolean, boolean] = [false, false, false, false];
  private readonly wheelWorldPos: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  private readonly wheelWorldNormals: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 1, 0),
  ];
  private readonly surfaceSample: SurfaceSample = {
    height: 0,
    normal: new THREE.Vector3(0, 1, 0),
    gripMultiplier: 1,
    surfaceType: 'asphalt',
    onKerb: false,
  };

  // GR6 6-Speed DCT & VR38DETT Engine / ATTESA E-TS AWD State
  private readonly gearRatios = [-3.2, 4.056, 2.301, 1.595, 1.248, 1.001, 0.796] as const;
  private readonly finalDrive = 3.7;
  private currentGear = 1;
  private dctShiftTimer = 0;
  private engineRpm = 1050;
  private revLimiterTimer = 0;
  private isRevLimiting = false;
  private awdFrontSplit = 0.1; // Nissan ATTESA E-TS: 10/90 base -> up to 50/50 under rear wheelspin!
  private currentSlipIntensity = 0;
  private currentIsBraking = false;
  private currentIsBoosting = false;

  private boostPsi = 0;
  private flameBurstTimer = 0;
  private topSpeedReached = 0;
  private totalDistanceM = 0;
  private smokeTimer = 0;
  private driveCameraMode: DriveCameraMode = 'chase';
  private chaseCamPos = new THREE.Vector3();
  private chaseCamLook = new THREE.Vector3();
  private cockpitLocalEye = new THREE.Vector3();
  private cockpitLocalLook = new THREE.Vector3();

  private input = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    drift: false,
    boost: false,
  };

  private onTelemetry?: (data: DriveTelemetry) => void;
  private onExitDriveRequest?: () => void;
  private onCalloutsFrame?: (
    points: ProjectedCallout[],
    progress: number,
    vw: number,
    vh: number
  ) => void;
  private onRevStateChange?: (revving: boolean) => void;

  constructor(
    container: HTMLElement,
    initialPaint: PaintOption,
    initialTrim: TrimOption,
    callbacks?: {
      onTelemetry?: (data: DriveTelemetry) => void;
      onExitDriveRequest?: () => void;
      onCalloutsFrame?: (
        points: ProjectedCallout[],
        progress: number,
        vw: number,
        vh: number
      ) => void;
      onRevStateChange?: (revving: boolean) => void;
    }
  ) {
    this.container = container;
    this.currentTrim = initialTrim;
    this.onTelemetry = callbacks?.onTelemetry;
    this.onExitDriveRequest = callbacks?.onExitDriveRequest;
    this.onCalloutsFrame = callbacks?.onCalloutsFrame;
    this.onRevStateChange = callbacks?.onRevStateChange;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (this.reducedMotion) {
      this.autoRotate = false;
    }

    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    const dpr = this.getEffectiveDpr();

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(initW, initH);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = STUDIO_LOOKS.obsidian.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(STUDIO_LOOKS.obsidian.bgColor);
    this.scene.fog = new THREE.FogExp2(
      STUDIO_LOOKS.obsidian.fogColor,
      STUDIO_LOOKS.obsidian.fogDensity
    );

    this.camera = new THREE.PerspectiveCamera(36, initW / initH, 0.08, 120);

    this.scene.environment = this.getOrCreateStudioEnv('obsidian');
    this.driveEnv = createDriveEnvironment(this.renderer);

    const look = STUDIO_LOOKS.obsidian;
    this.hemiLight = new THREE.HemisphereLight(look.hemiSky, look.hemiGround, look.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(look.keyColor, look.keyIntensity);
    this.keyLight.position.set(5.5, 9.5, 6.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 28;
    this.keyLight.shadow.camera.left = -5.5;
    this.keyLight.shadow.camera.right = 5.5;
    this.keyLight.shadow.camera.top = 5.5;
    this.keyLight.shadow.camera.bottom = -5.5;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(look.rimColor, look.rimIntensity);
    this.rimLight.position.set(-7.5, 4.4, -6.2);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(look.fillColor, look.fillIntensity);
    this.fillLight.position.set(-6.0, 3.2, 7.0);
    this.scene.add(this.fillLight);

    this.floorTextures = createStudioFloorTextures();
    this.buildStudioStage(initW, initH);
    this.scene.add(this.studioGroup);

    this.driveWorld = new DriveWorld();
    this.scene.add(this.driveWorld.group);

    this.car = new GtrCarModel(initialPaint, initialTrim);
    this.scene.add(this.car.root);

    // Collect transparent & helper meshes excluded from GTAOPass so they never rasterize as solid black boxes
    this.gtaoExcludedObjects = [
      ...this.car.getGtaoExcludedObjects(),
      this.floorOverlayMesh,
      this.studioRingGlow,
      this.studioOuterRing,
    ];
    this.gtaoSavedVisibility = new Array(this.gtaoExcludedObjects.length).fill(true);

    // Pre-allocate callout projection pool once (zero per-frame object allocations!)
    this.projectedCalloutPool = this.car.getCalloutAnchors().map((a) => ({
      id: a.id,
      label: a.label,
      detail: a.detail,
      x: 0,
      y: 0,
      visible: false,
    }));

    // Post-processing pipeline (4x MSAA HalfFloat EffectComposer capped at DPR <= 1.5)
    const composerRT = new THREE.WebGLRenderTarget(
      Math.floor(initW * dpr),
      Math.floor(initH * dpr),
      {
        type: THREE.HalfFloatType,
        samples: 4,
      }
    );
    this.composer = new EffectComposer(this.renderer, composerRT);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(initW, initH);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.gtaoPass = new GTAOPass(this.scene, this.camera, initW, initH);
    this.gtaoPass.output = GTAOPass.OUTPUT.Default;
    this.gtaoPass.blendIntensity = look.gtaoIntensity;
    this.gtaoPass.updateGtaoMaterial({
      radius: 0.34,
      distanceExponent: 1.65,
      thickness: 0.72,
      distanceFallOff: 0.85,
      scale: 1.05,
      samples: 12,
      screenSpaceRadius: false,
    });
    this.gtaoPass.updatePdMaterial({
      lumaPhi: 8,
      depthPhi: 2,
      normalPhi: 3,
      radius: 5,
      radiusExponent: 2,
      rings: 2,
      samples: 8,
    });
    this.gtaoPass.setSceneClipBox(
      new THREE.Box3(new THREE.Vector3(-4.6, -0.2, -4.6), new THREE.Vector3(4.6, 3.2, 4.6))
    );

    // Hide transparent/helper meshes exclusively during GTAOPass depth/normal rendering!
    const origGtaoRender = this.gtaoPass.render.bind(this.gtaoPass);
    this.gtaoPass.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
      for (let i = 0; i < this.gtaoExcludedObjects.length; i++) {
        this.gtaoSavedVisibility[i] = this.gtaoExcludedObjects[i].visible;
        this.gtaoExcludedObjects[i].visible = false;
      }
      origGtaoRender(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
      for (let i = 0; i < this.gtaoExcludedObjects.length; i++) {
        this.gtaoExcludedObjects[i].visible = this.gtaoSavedVisibility[i];
      }
    };
    this.composer.addPass(this.gtaoPass);

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.38, 0.45, 1.05);
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.syncShowroomCamera(1);
    this.bindEvents();

    this.lastTime = performance.now();
    this.animate(this.lastTime);
  }

  public getCalloutMetadata(): Array<{ id: string; label: string; detail: string }> {
    return this.car.getCalloutAnchors().map((a) => ({
      id: a.id,
      label: a.label,
      detail: a.detail,
    }));
  }

  private getOrCreateStudioEnv(id: StudioEnvironmentId): THREE.Texture {
    const existing = this.studioEnvs.get(id);
    if (existing) return existing;
    const tex = createStudioEnvironment(this.renderer, id);
    this.studioEnvs.set(id, tex);
    return tex;
  }

  private getOrCreateSnowDriveEnv(): THREE.Texture {
    if (!this.snowDriveEnv) {
      this.snowDriveEnv = createSnowDriveEnvironment(this.renderer);
    }
    return this.snowDriveEnv;
  }

  private applyDriveEnvironmentLook(mapId: DriveMapId) {
    const fog = this.scene.fog as THREE.FogExp2;
    if (mapId === 'hakone') {
      this.scene.environment = this.getOrCreateSnowDriveEnv();
      (this.scene.background as THREE.Color).setHex(0x95b2d4);
      fog.color.setHex(0xa8c0dc);
      fog.density = 0.0021;

      this.bloomPass.strength = 0.34;
      this.renderer.toneMappingExposure = 0.94;
      this.keyLight.color.setHex(0xfff1e4);
      this.keyLight.intensity = 2.15;
      this.rimLight.color.setHex(0x8ec5ff);
      this.rimLight.intensity = 1.25;
      this.fillLight.color.setHex(0xc4daf4);
      this.fillLight.intensity = 0.72;
      this.hemiLight.color.setHex(0xd6e6fa);
      this.hemiLight.groundColor.setHex(0x95aec8);
      this.hemiLight.intensity = 0.85;
    } else {
      this.scene.environment = this.driveEnv;
      (this.scene.background as THREE.Color).setHex(0x0b1020);
      fog.color.setHex(0x111728);
      fog.density = 0.0020;

      this.bloomPass.strength = 0.42;
      this.renderer.toneMappingExposure = 1.08;
      this.keyLight.color.setHex(0xffdfc2);
      this.keyLight.intensity = 2.05;
      this.rimLight.color.setHex(0x88b4ff);
      this.rimLight.intensity = 1.15;
      this.fillLight.color.setHex(0x6c88b8);
      this.fillLight.intensity = 0.5;
      this.hemiLight.color.setHex(0x88a8dc);
      this.hemiLight.groundColor.setHex(0x0c111d);
      this.hemiLight.intensity = 0.55;
    }
  }

  private snapChaseCameraBehindCar() {
    this.scratchVec1.set(Math.sin(this.carYaw), 0, Math.cos(this.carYaw));
    this.chaseCamPos
      .copy(this.carPos)
      .addScaledVector(this.scratchVec1, -7.2)
      .add(this.scratchVec2.set(0, 2.35, 0));
    this.chaseCamLook
      .copy(this.carPos)
      .addScaledVector(this.scratchVec1, 4.0)
      .add(this.scratchVec2.set(0, 0.9, 0));
  }

  private getEffectiveDpr(): number {
    if (this.graphicsQuality === 'performance') return 1;
    return Math.min(window.devicePixelRatio || 1, 1.5);
  }

  private syncPostProcessingState() {
    if (this.graphicsQuality === 'performance') {
      this.gtaoPass.enabled = false;
      this.bloomPass.enabled = false;
      return;
    }
    this.bloomPass.enabled = true;
    this.gtaoPass.enabled =
      this.mode === 'showroom' && this.viewMode === 'showcase' && this.activePreset !== 'interior';
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    if (this.graphicsQuality === quality) return;
    this.graphicsQuality = quality;
    this.syncPostProcessingState();
    this.resize();
  }

  public getGraphicsQuality(): GraphicsQuality {
    return this.graphicsQuality;
  }

  private computeReflectorResolution(width: number, height: number): number {
    if (this.graphicsQuality === 'performance') return 384;
    const target = Math.min(width, height) * Math.min(window.devicePixelRatio || 1, 1.5);
    if (target >= 900) return 1024;
    if (target >= 580) return 768;
    return 512;
  }

  private buildStudioStage(viewWidth: number, viewHeight: number) {
    const look = STUDIO_LOOKS.obsidian;
    const reflSize = this.computeReflectorResolution(viewWidth, viewHeight);

    const reflectorGeo = new THREE.CircleGeometry(22, 64);
    this.reflector = new Reflector(reflectorGeo, {
      clipBias: 0.003,
      textureWidth: reflSize,
      textureHeight: reflSize,
      color: look.reflectTint,
      multisample: 4,
      shader: SOFT_AUTOMOTIVE_REFLECTOR_SHADER,
    });
    this.reflector.rotation.x = -Math.PI / 2;
    this.reflector.position.y = -0.003;
    this.reflectorMaterial = this.reflector.material as THREE.ShaderMaterial;
    this.reflectorMaterial.uniforms.uFloorColor.value.setHex(look.bgColor);
    this.reflectorMaterial.uniforms.uReflectStrength.value = look.reflectStrength;
    this.reflectorMaterial.uniforms.uBlurScale.value = look.reflectBlur;

    const originalOnBeforeRender = this.reflector.onBeforeRender;
    this.reflector.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
      if (scene.overrideMaterial !== null) return;
      const overlayWasVisible = this.floorOverlayMesh.visible;
      const ringWasVisible = this.studioRingGlow.visible;
      const outerWasVisible = this.studioOuterRing.visible;
      this.floorOverlayMesh.visible = false;
      this.studioRingGlow.visible = false;
      this.studioOuterRing.visible = false;
      originalOnBeforeRender.call(
        this.reflector,
        renderer,
        scene,
        camera,
        geometry,
        material,
        group
      );
      this.floorOverlayMesh.visible = overlayWasVisible;
      this.studioRingGlow.visible = ringWasVisible;
      this.studioOuterRing.visible = outerWasVisible;
    };
    this.studioGroup.add(this.reflector);

    const floorOverlayGeo = new THREE.CircleGeometry(46, 72);
    this.floorOverlayMat = new THREE.MeshPhysicalMaterial({
      color: look.floorColor,
      map: this.floorTextures.basaltMap,
      roughnessMap: this.floorTextures.basaltRoughness,
      alphaMap: this.floorTextures.radialReflectionMask,
      transparent: true,
      opacity: look.floorOpacity,
      depthWrite: false,
      roughness: look.floorRoughness,
      metalness: look.floorMetalness,
      clearcoat: look.floorClearcoat,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.85,
    });
    this.floorOverlayMesh = new THREE.Mesh(floorOverlayGeo, this.floorOverlayMat);
    this.floorOverlayMesh.rotation.x = -Math.PI / 2;
    this.floorOverlayMesh.position.y = 0.001;
    this.floorOverlayMesh.receiveShadow = true;
    this.studioDisposables.push(floorOverlayGeo, this.floorOverlayMat);
    this.studioGroup.add(this.floorOverlayMesh);

    const ringGeo = new THREE.RingGeometry(3.22, 3.255, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: look.ringColor,
      transparent: true,
      opacity: look.ringOpacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.studioRingGlow = new THREE.Mesh(ringGeo, ringMat);
    this.studioRingGlow.rotation.x = -Math.PI / 2;
    this.studioRingGlow.position.y = 0.004;
    this.studioDisposables.push(ringGeo, ringMat);
    this.studioGroup.add(this.studioRingGlow);

    const outerRingGeo = new THREE.RingGeometry(4.96, 4.985, 96);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: look.outerRingColor,
      transparent: true,
      opacity: look.outerRingOpacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.studioOuterRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    this.studioOuterRing.rotation.x = -Math.PI / 2;
    this.studioOuterRing.position.y = 0.003;
    this.studioDisposables.push(outerRingGeo, outerRingMat);
    this.studioGroup.add(this.studioOuterRing);

    const housingGeo = new THREE.BoxGeometry(2.5, 0.08, 6.4);
    const housingMat = new THREE.MeshStandardMaterial({
      color: 0x0b0d12,
      roughness: 0.55,
      metalness: 0.5,
    });
    const housing = new THREE.Mesh(housingGeo, housingMat);
    housing.position.set(0, 4.95, 0);
    this.studioDisposables.push(housingGeo, housingMat);
    this.studioGroup.add(housing);

    const diffuserGeo = new THREE.PlaneGeometry(2.24, 6.12);
    this.softboxDiffuserMat = new THREE.MeshBasicMaterial({
      color: look.softboxColor.clone(),
    });
    const diffuser = new THREE.Mesh(diffuserGeo, this.softboxDiffuserMat);
    diffuser.rotation.x = Math.PI / 2;
    diffuser.position.set(0, 4.904, 0);
    this.studioDisposables.push(diffuserGeo, this.softboxDiffuserMat);
    this.studioGroup.add(diffuser);
  }

  public setStudioEnvironment(envId: StudioEnvironmentId) {
    if (this.studioEnvId === envId) return;
    this.studioEnvId = envId;

    const look = STUDIO_LOOKS[envId];
    this.targetBgColor.setHex(look.bgColor);
    this.targetFogColor.setHex(look.fogColor);
    this.targetKeyColor.setHex(look.keyColor);
    this.targetRimColor.setHex(look.rimColor);
    this.targetFillColor.setHex(look.fillColor);
    this.targetHemiSky.setHex(look.hemiSky);
    this.targetHemiGround.setHex(look.hemiGround);
    this.targetFloorColor.setHex(look.floorColor);
    this.targetReflectTint.setHex(look.reflectTint);
    this.targetRingColor.setHex(look.ringColor);
    this.targetOuterRingColor.setHex(look.outerRingColor);

    if (envId === 'tokyo') {
      this.floorOverlayMat.map = this.floorTextures.wetAsphaltMap;
      this.floorOverlayMat.roughnessMap = this.floorTextures.wetAsphaltRoughness;
    } else if (envId === 'cyclorama') {
      this.floorOverlayMat.map = this.floorTextures.cycloramaMap;
      this.floorOverlayMat.roughnessMap = null;
    } else {
      this.floorOverlayMat.map = this.floorTextures.basaltMap;
      this.floorOverlayMat.roughnessMap = this.floorTextures.basaltRoughness;
    }
    this.floorOverlayMat.needsUpdate = true;

    if (this.mode === 'showroom') {
      this.scene.environment = this.getOrCreateStudioEnv(envId);
    }
  }

  public setViewMode(nextViewMode: VehicleViewMode) {
    if (this.viewMode === nextViewMode) return;
    this.viewMode = nextViewMode;
    this.car.setViewMode(nextViewMode);

    // Disable screen-space GTAO in Wireframe/X-Ray so translucent Fresnel & CAD contours stay crystal clean
    if (this.mode === 'showroom') {
      this.syncPostProcessingState();
      this.bloomPass.strength = nextViewMode === 'showcase' ? 0.38 : 0.48;
    }
  }

  public setExploded(exploded: boolean) {
    this.isExploded = exploded;
    this.car.setExploded(exploded);

    if (this.mode === 'showroom') {
      if (exploded) {
        if (this.activePreset === 'interior') {
          this.activePreset = 'hero';
        }
        this.targetDistance = Math.max(this.targetDistance, 8.2);
        this.targetPolar = 1.24;
        this.targetLookY = 0.72;
      } else if (this.activePreset !== 'interior') {
        const preset = SHOWROOM_PRESETS[this.activePreset];
        this.targetDistance = preset.distance;
        this.targetPolar = preset.polar;
        this.targetLookY = preset.targetY;
      }
    }
  }

  public setHoodOpen(open: boolean) {
    this.car.setHoodOpen(open);
    if (open && this.mode === 'showroom' && this.activePreset === 'rear') {
      this.setShowroomPreset('hero');
    }
  }

  public setDoorsOpen(open: boolean) {
    this.car.setDoorsOpen(open);
  }

  /**
   * Triggers a thrilling VR38DETT twin-turbo showroom engine rev with Web Audio,
   * blow-off valve chirp, titanium exhaust flames, and subtle V6 torque shudder.
   */
  public revEngine() {
    if (this.mode !== 'showroom') return;
    this.revActive = true;
    this.revTimer = 0;
    this.revBovTriggered = false;
    this.audio.start();
    this.onRevStateChange?.(true);
  }

  private applyStudioLookImmediate(envId: StudioEnvironmentId) {
    const look = STUDIO_LOOKS[envId];
    (this.scene.background as THREE.Color).setHex(look.bgColor);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(look.fogColor);
    fog.density = look.fogDensity;

    this.renderer.toneMappingExposure = look.exposure;
    this.keyLight.color.setHex(look.keyColor);
    this.keyLight.intensity = look.keyIntensity;
    this.rimLight.color.setHex(look.rimColor);
    this.rimLight.intensity = look.rimIntensity;
    this.fillLight.color.setHex(look.fillColor);
    this.fillLight.intensity = look.fillIntensity;
    this.hemiLight.color.setHex(look.hemiSky);
    this.hemiLight.groundColor.setHex(look.hemiGround);
    this.hemiLight.intensity = look.hemiIntensity;

    this.floorOverlayMat.color.setHex(look.floorColor);
    this.floorOverlayMat.opacity = look.floorOpacity;
    this.floorOverlayMat.roughness = look.floorRoughness;
    this.floorOverlayMat.metalness = look.floorMetalness;
    this.floorOverlayMat.clearcoat = look.floorClearcoat;

    this.reflectorMaterial.uniforms.color.value.setHex(look.reflectTint);
    this.reflectorMaterial.uniforms.uFloorColor.value.setHex(look.bgColor);
    this.reflectorMaterial.uniforms.uReflectStrength.value = look.reflectStrength;
    this.reflectorMaterial.uniforms.uBlurScale.value = look.reflectBlur;

    const ringMat = this.studioRingGlow.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(look.ringColor);
    ringMat.opacity = look.ringOpacity;

    const outerMat = this.studioOuterRing.material as THREE.MeshBasicMaterial;
    outerMat.color.setHex(look.outerRingColor);
    outerMat.opacity = look.outerRingOpacity;

    this.softboxDiffuserMat.color.copy(look.softboxColor);
    this.gtaoPass.blendIntensity = look.gtaoIntensity;
  }

  private lerpStudioLook(dt: number) {
    const look = STUDIO_LOOKS[this.studioEnvId];
    const alpha = Math.min(1, dt * 5.5);

    const bg = this.scene.background as THREE.Color;
    bg.lerp(this.targetBgColor, alpha);

    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.lerp(this.targetFogColor, alpha);
    fog.density = THREE.MathUtils.lerp(fog.density, look.fogDensity, alpha);

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
      this.renderer.toneMappingExposure,
      look.exposure,
      alpha
    );

    this.keyLight.color.lerp(this.targetKeyColor, alpha);
    this.keyLight.intensity = THREE.MathUtils.lerp(
      this.keyLight.intensity,
      look.keyIntensity,
      alpha
    );
    this.rimLight.color.lerp(this.targetRimColor, alpha);
    this.rimLight.intensity = THREE.MathUtils.lerp(
      this.rimLight.intensity,
      look.rimIntensity,
      alpha
    );
    this.fillLight.color.lerp(this.targetFillColor, alpha);
    this.fillLight.intensity = THREE.MathUtils.lerp(
      this.fillLight.intensity,
      look.fillIntensity,
      alpha
    );
    this.hemiLight.color.lerp(this.targetHemiSky, alpha);
    this.hemiLight.groundColor.lerp(this.targetHemiGround, alpha);
    this.hemiLight.intensity = THREE.MathUtils.lerp(
      this.hemiLight.intensity,
      look.hemiIntensity,
      alpha
    );

    this.floorOverlayMat.color.lerp(this.targetFloorColor, alpha);
    this.floorOverlayMat.opacity = THREE.MathUtils.lerp(
      this.floorOverlayMat.opacity,
      look.floorOpacity,
      alpha
    );
    this.floorOverlayMat.roughness = THREE.MathUtils.lerp(
      this.floorOverlayMat.roughness,
      look.floorRoughness,
      alpha
    );
    this.floorOverlayMat.metalness = THREE.MathUtils.lerp(
      this.floorOverlayMat.metalness,
      look.floorMetalness,
      alpha
    );
    this.floorOverlayMat.clearcoat = THREE.MathUtils.lerp(
      this.floorOverlayMat.clearcoat,
      look.floorClearcoat,
      alpha
    );

    const rUniforms = this.reflectorMaterial.uniforms;
    (rUniforms.color.value as THREE.Color).lerp(this.targetReflectTint, alpha);
    (rUniforms.uFloorColor.value as THREE.Color).lerp(this.targetBgColor, alpha);
    rUniforms.uReflectStrength.value = THREE.MathUtils.lerp(
      rUniforms.uReflectStrength.value as number,
      look.reflectStrength,
      alpha
    );
    rUniforms.uBlurScale.value = THREE.MathUtils.lerp(
      rUniforms.uBlurScale.value as number,
      look.reflectBlur,
      alpha
    );

    const ringMat = this.studioRingGlow.material as THREE.MeshBasicMaterial;
    ringMat.color.lerp(this.targetRingColor, alpha);
    const pulse = Math.sin(this.elapsedTime * 1.4) * 0.04;
    ringMat.opacity = THREE.MathUtils.lerp(ringMat.opacity, look.ringOpacity + pulse, alpha);

    const outerMat = this.studioOuterRing.material as THREE.MeshBasicMaterial;
    outerMat.color.lerp(this.targetOuterRingColor, alpha);
    outerMat.opacity = THREE.MathUtils.lerp(outerMat.opacity, look.outerRingOpacity, alpha);

    this.softboxDiffuserMat.color.lerp(look.softboxColor, alpha);
    this.gtaoPass.blendIntensity = THREE.MathUtils.lerp(
      this.gtaoPass.blendIntensity,
      look.gtaoIntensity,
      alpha
    );
  }

  public setPaint(paint: PaintOption) {
    this.car.applyPaint(paint, false);
  }

  public setTrim(trim: TrimOption) {
    this.currentTrim = trim;
    this.car.applyTrim(trim);
  }

  public setAutoRotate(enabled: boolean) {
    this.autoRotate = enabled;
  }

  public setShowroomPreset(presetKey: ShowroomPresetKey) {
    this.activePreset = presetKey;
    this.userIdleTimer = 0;

    if (presetKey === 'interior') {
      this.targetInteriorYaw = 0.06;
      this.targetInteriorPitch = -0.11;
      if (this.mode === 'showroom') {
        this.syncPostProcessingState();
      }
      return;
    }

    const p = SHOWROOM_PRESETS[presetKey];
    if (!p) return;
    this.targetAzimuth = p.azimuth;
    this.targetPolar = this.isExploded ? 1.24 : p.polar;
    this.targetDistance = this.isExploded ? Math.max(8.2, p.distance) : p.distance;
    this.targetLookY = this.isExploded ? 0.72 : p.targetY;

    if (this.mode === 'showroom') {
      this.syncPostProcessingState();
    }
  }

  public setMode(nextMode: AppMode) {
    if (this.mode === nextMode) return;
    this.mode = nextMode;

    if (nextMode === 'drive') {
      // Cleanly exit any showroom inspection modes before launching onto the expressway
      this.revActive = false;
      this.onRevStateChange?.(false);
      this.viewMode = 'showcase';
      this.isExploded = false;
      this.activePreset = 'hero';
      this.car.setViewMode('showcase');
      this.car.setExploded(false);
      this.car.setHoodOpen(false);
      this.car.setDoorsOpen(false);
      this.onCalloutsFrame?.(this.projectedCalloutPool, 0, this.container.clientWidth, this.container.clientHeight);

      this.studioGroup.visible = false;
      this.driveWorld.group.visible = true;
      this.driveWorld.setMap(this.driveMap);
      this.syncPostProcessingState();
      this.applyDriveEnvironmentLook(this.driveMap);

      // Expand directional shadow frustum cleanly for Drive Mode 3D hills & high-speed visibility
      this.keyLight.shadow.camera.far = 48;
      this.keyLight.shadow.camera.left = -9;
      this.keyLight.shadow.camera.right = 9;
      this.keyLight.shadow.camera.top = 9;
      this.keyLight.shadow.camera.bottom = -9;
      this.keyLight.shadow.camera.updateProjectionMatrix();

      const start = this.driveWorld.getStartPose();
      this.resetDrivePhysicsState(start.position, start.yaw);
      this.topSpeedReached = 0;
      this.totalDistanceM = 0;
      this.driveCameraMode = 'chase';

      this.car.root.position.set(this.carPos.x, this.avgGroundY, this.carPos.z);
      this.car.root.rotation.set(0, this.carYaw, 0);
      this.keyLight.position.set(this.carPos.x + 12, this.avgGroundY + 18, this.carPos.z + 10);
      this.keyLight.target.position.set(this.carPos.x, this.avgGroundY, this.carPos.z);
      this.keyLight.target.updateMatrixWorld();

      this.car.setDriveModeLights(true, true);
      this.snapChaseCameraBehindCar();

      this.camera.fov = 56;
      this.camera.far = 1400;
      this.camera.updateProjectionMatrix();

      this.audio.start();
    } else {
      this.audio.stop();
      this.clearInputs();

      this.studioGroup.visible = true;
      this.driveWorld.group.visible = false;
      this.scene.environment = this.getOrCreateStudioEnv(this.studioEnvId);

      this.syncPostProcessingState();
      this.bloomPass.strength = 0.38;

      this.car.root.position.set(0, 0, 0);
      this.car.root.rotation.set(0, 0, 0);
      this.car.setDriveModeLights(false, true);
      this.car.setBrakeIntensity(0);
      this.car.resetBrakeHeat();
      this.car.setExhaustFlame(0, 0);
      this.car.updateVisuals(1, {
        steerAngle: 0,
        linearSpeed: 0,
        pitch: 0,
        roll: 0,
        contactShadowScale: 1.0,
      });

      // Restore tight, crisp Showroom shadow frustum
      this.keyLight.shadow.camera.far = 28;
      this.keyLight.shadow.camera.left = -5.5;
      this.keyLight.shadow.camera.right = 5.5;
      this.keyLight.shadow.camera.top = 5.5;
      this.keyLight.shadow.camera.bottom = -5.5;
      this.keyLight.shadow.camera.updateProjectionMatrix();

      this.keyLight.position.set(5.5, 9.5, 6.5);
      this.keyLight.target.position.set(0, 0, 0);
      this.keyLight.target.updateMatrixWorld();
      this.applyStudioLookImmediate(this.studioEnvId);

      this.camera.fov = 36;
      this.camera.far = 120;
      this.camera.updateProjectionMatrix();
      this.setShowroomPreset('hero');
    }
  }

  public resize(width?: number, height?: number) {
    const w = Math.max(1, width ?? this.container.clientWidth);
    const h = Math.max(1, height ?? this.container.clientHeight);
    const dpr = this.getEffectiveDpr();

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);

    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);

    const reflSize = this.computeReflectorResolution(w, h);
    const reflRT = this.reflector.getRenderTarget();
    if (reflRT.width !== reflSize || reflRT.height !== reflSize) {
      reflRT.setSize(reflSize, reflSize);
    }
  }

  public cycleDriveCamera(): DriveCameraMode {
    const order: DriveCameraMode[] = ['chase', 'cockpit', 'hood', 'cinematic'];
    const idx = order.indexOf(this.driveCameraMode);
    this.driveCameraMode = order[(idx + 1) % order.length];
    return this.driveCameraMode;
  }

  public setHandlingMode(mode: DriveHandlingMode) {
    this.handlingMode = mode;
  }

  public getHandlingMode(): DriveHandlingMode {
    return this.handlingMode;
  }

  public setDriveMap(mapId: DriveMapId) {
    if (this.driveMap === mapId) return;
    this.driveMap = mapId;
    this.driveWorld.setMap(mapId);

    if (this.mode === 'drive') {
      this.applyDriveEnvironmentLook(mapId);
      const start = this.driveWorld.getStartPose();
      this.resetDrivePhysicsState(start.position, start.yaw);
      this.car.resetBrakeHeat();
      this.car.root.position.set(this.carPos.x, this.avgGroundY, this.carPos.z);
      this.car.root.rotation.set(0, this.carYaw, 0);
      this.keyLight.position.set(this.carPos.x + 12, this.avgGroundY + 18, this.carPos.z + 10);
      this.keyLight.target.position.set(this.carPos.x, this.avgGroundY, this.carPos.z);
      this.keyLight.target.updateMatrixWorld();
      this.snapChaseCameraBehindCar();
    }
  }

  public getDriveMap(): DriveMapId {
    return this.driveMap;
  }

  public setSpeedUnit(unit: SpeedUnit) {
    this.speedUnit = unit;
  }

  public toggleHeadlights(): boolean {
    const next = !this.car.getHeadlightsOn();
    this.car.setDriveModeLights(this.mode === 'drive', next);
    return next;
  }

  private resetDrivePhysicsState(position: THREE.Vector3, yaw: number) {
    this.carPos.copy(position);
    this.carYaw = yaw;
    this.carVel.set(0, 0, 0);
    this.carYawRate = 0;
    this.steerAngle = 0;
    this.physicsAccumulator = 0;

    // Sample all 4 wheel heights at starting pose so chassis spawns flush with 3D hills/banking
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    let sumY = 0;
    for (let i = 0; i < 4; i++) {
      const wx = position.x + cosY * this.wheelLocalX[i] + sinY * this.wheelLocalZ[i];
      const wz = position.z - sinY * this.wheelLocalX[i] + cosY * this.wheelLocalZ[i];
      this.driveWorld.sampleSurface(wx, wz, this.surfaceSample);
      this.wheelGroundY[i] = this.surfaceSample.height;
      this.wheelSurfaceTypes[i] = this.surfaceSample.surfaceType;
      this.wheelOnKerb[i] = this.surfaceSample.onKerb;
      this.wheelWorldPos[i].set(wx, this.surfaceSample.height, wz);
      this.wheelWorldNormals[i].copy(this.surfaceSample.normal);
      sumY += this.surfaceSample.height;
    }

    this.avgGroundY = sumY * 0.25;
    this.carPos.y = this.avgGroundY;
    this.avgSurfaceNormal.set(0, 1, 0);
    this.chassisHeave = this.avgGroundY;
    this.chassisHeaveVel = 0;

    const frontY = (this.wheelGroundY[0] + this.wheelGroundY[1]) * 0.5;
    const rearY = (this.wheelGroundY[2] + this.wheelGroundY[3]) * 0.5;
    const leftY = (this.wheelGroundY[0] + this.wheelGroundY[2]) * 0.5;
    const rightY = (this.wheelGroundY[1] + this.wheelGroundY[3]) * 0.5;
    this.chassisPitch = -Math.atan2(frontY - rearY, 2.78);
    this.chassisPitchVel = 0;
    this.chassisRoll = Math.atan2(leftY - rightY, 1.74);
    this.chassisRollVel = 0;

    this.lastLongAccel = 0;
    this.lastLatAccel = 0;
    this.bumpShake = 0;
    this.sparkCooldown = 0;
    this.kerbPulseDist = 0;
    this.decelPopTimer = 0;

    for (let i = 0; i < 4; i++) {
      this.wheelGroundOffsets[i] = this.wheelGroundY[i] - this.avgGroundY;
      this.wheelComp[i] = this.restComp[i];
      this.prevWheelComp[i] = this.restComp[i];
      this.prevSpringLen[i] = 0.24 - this.restComp[i];
      this.wheelCompDelta[i] = 0;
      this.wheelNormalLoad[i] = i < 2 ? 4609 : 3926;
      this.wheelOmega[i] = 0;
      this.wheelSlipRatio[i] = 0;
      this.wheelSlipAngle[i] = 0;
      this.wheelCombinedSlip[i] = 0;
    }

    this.currentGear = 1;
    this.dctShiftTimer = 0;
    this.engineRpm = 1050;
    this.revLimiterTimer = 0;
    this.isRevLimiting = false;
    this.awdFrontSplit = this.handlingMode === 'drift' ? 0.05 : 0.1;
    this.boostPsi = 0;
    this.flameBurstTimer = 0;
    this.currentSlipIntensity = 0;
    this.currentIsBraking = false;
    this.currentIsBoosting = false;
    this.driveWorld.clearEffects();
  }

  public resetCarPosition() {
    if (this.mode !== 'drive') return;
    const start = this.driveWorld.getStartPose();
    this.resetDrivePhysicsState(start.position, start.yaw);
    this.car.resetBrakeHeat();
    this.snapChaseCameraBehindCar();
  }

  public setAudioMuted(muted: boolean) {
    this.audio.setMuted(muted);
  }

  public setVirtualInput(key: keyof ShowroomEngine['input'], active: boolean) {
    this.input[key] = active;
  }

  private clearInputs() {
    this.input.forward = false;
    this.input.backward = false;
    this.input.left = false;
    this.input.right = false;
    this.input.drift = false;
    this.input.boost = false;
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (this.mode !== 'showroom') return;
      this.isPointerDown = true;
      this.pointerLastX = e.clientX;
      this.pointerLastY = e.clientY;
      this.userIdleTimer = 0;
      dom.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.isPointerDown || this.mode !== 'showroom') return;
      const dx = e.clientX - this.pointerLastX;
      const dy = e.clientY - this.pointerLastY;
      this.pointerLastX = e.clientX;
      this.pointerLastY = e.clientY;

      if (this.activePreset === 'interior') {
        this.targetInteriorYaw = THREE.MathUtils.clamp(
          this.targetInteriorYaw - dx * 0.0045,
          -0.95,
          0.95
        );
        this.targetInteriorPitch = THREE.MathUtils.clamp(
          this.targetInteriorPitch - dy * 0.0035,
          -0.45,
          0.32
        );
      } else {
        this.targetAzimuth -= dx * 0.0068;
        this.targetPolar = THREE.MathUtils.clamp(this.targetPolar - dy * 0.0046, 0.72, 1.49);
      }
      this.userIdleTimer = 0;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.isPointerDown) return;
      this.isPointerDown = false;
      if (dom.hasPointerCapture(e.pointerId)) {
        dom.releasePointerCapture(e.pointerId);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (this.mode !== 'showroom' || this.activePreset === 'interior') return;
      e.preventDefault();
      this.targetDistance = THREE.MathUtils.clamp(
        this.targetDistance + e.deltaY * 0.0032,
        4.4,
        11.2
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (this.mode !== 'drive') return;
      const code = e.code;
      if (code === 'ArrowUp' || code === 'KeyW') this.input.forward = true;
      if (code === 'ArrowDown' || code === 'KeyS') this.input.backward = true;
      if (code === 'ArrowLeft' || code === 'KeyA') this.input.left = true;
      if (code === 'ArrowRight' || code === 'KeyD') this.input.right = true;
      if (code === 'Space') {
        e.preventDefault();
        this.input.drift = true;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.boost = true;
      if (code === 'KeyC' && !e.repeat) this.cycleDriveCamera();
      if (code === 'KeyH' && !e.repeat) this.toggleHeadlights();
      if (code === 'KeyR' && !e.repeat) this.resetCarPosition();
      if (code === 'KeyM' && !e.repeat) {
        this.handlingMode = this.handlingMode === 'track' ? 'drift' : 'track';
      }
      if (code === 'Escape' && !e.repeat) {
        this.onExitDriveRequest?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'ArrowUp' || code === 'KeyW') this.input.forward = false;
      if (code === 'ArrowDown' || code === 'KeyS') this.input.backward = false;
      if (code === 'ArrowLeft' || code === 'KeyA') this.input.left = false;
      if (code === 'ArrowRight' || code === 'KeyD') this.input.right = false;
      if (code === 'Space') this.input.drift = false;
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.boost = false;
    };

    const onResize = () => this.resize();
    const onBlur = () => this.clearInputs();

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);
    window.addEventListener('blur', onBlur);

    this.cleanupListeners = () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onBlur);
    };
  }

  private cleanupListeners: () => void = () => {};

  private syncShowroomCamera(lerpAlpha: number) {
    if (this.activePreset === 'interior') {
      // Smooth glide right into the RHD GT-R driver cockpit seat!
      this.interiorYaw = THREE.MathUtils.lerp(this.interiorYaw, this.targetInteriorYaw, lerpAlpha);
      this.interiorPitch = THREE.MathUtils.lerp(
        this.interiorPitch,
        this.targetInteriorPitch,
        lerpAlpha
      );

      this.scratchCamPos.set(-0.33, 1.01, -0.22);
      const lookDist = 1.25;
      const cosP = Math.cos(this.interiorPitch);
      this.scratchCamLook.set(
        -0.33 + Math.sin(this.interiorYaw) * cosP * lookDist,
        1.01 + Math.sin(this.interiorPitch) * lookDist,
        -0.22 + Math.cos(this.interiorYaw) * cosP * lookDist
      );

      this.camera.position.lerp(this.scratchCamPos, lerpAlpha);
      this.currentCamLook.lerp(this.scratchCamLook, lerpAlpha);
      this.camera.lookAt(this.currentCamLook);

      if (Math.abs(this.camera.fov - 56) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 56, lerpAlpha);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    // Standard orbital showroom camera
    this.orbitAzimuth = THREE.MathUtils.lerp(this.orbitAzimuth, this.targetAzimuth, lerpAlpha);
    this.orbitPolar = THREE.MathUtils.lerp(this.orbitPolar, this.targetPolar, lerpAlpha);
    this.orbitDistance = THREE.MathUtils.lerp(this.orbitDistance, this.targetDistance, lerpAlpha);
    this.orbitTargetY = THREE.MathUtils.lerp(this.orbitTargetY, this.targetLookY, lerpAlpha);

    const isNarrow = this.container.clientWidth < 960;
    const distBoost = isNarrow ? 1.28 : 1.0;
    const dist = this.orbitDistance * distBoost;

    const sinP = Math.sin(this.orbitPolar);
    this.scratchCamPos.set(
      Math.sin(this.orbitAzimuth) * sinP * dist,
      Math.max(0.28, Math.cos(this.orbitPolar) * dist + this.orbitTargetY),
      Math.cos(this.orbitAzimuth) * sinP * dist
    );
    this.scratchCamLook.set(0, this.orbitTargetY - (isNarrow ? 0.14 : 0.08), 0.08);

    this.camera.position.lerp(this.scratchCamPos, lerpAlpha);
    this.currentCamLook.lerp(this.scratchCamLook, lerpAlpha);
    this.camera.lookAt(this.currentCamLook);

    if (Math.abs(this.camera.fov - 36) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 36, lerpAlpha);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateExplodedCalloutProjections() {
    if (!this.onCalloutsFrame) return;
    const progress = this.car.getExplodeProgress();
    const vw = this.container.clientWidth;
    const vh = this.container.clientHeight;

    if (progress <= 0.02 || this.activePreset === 'interior') {
      this.onCalloutsFrame(this.projectedCalloutPool, 0, vw, vh);
      return;
    }

    const anchors = this.car.getCalloutAnchors();
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const out = this.projectedCalloutPool[i];
      this.scratchVec1.copy(a.localOffset);
      a.object.localToWorld(this.scratchVec1);
      this.scratchVec1.project(this.camera);

      const inFront = this.scratchVec1.z >= -1 && this.scratchVec1.z <= 1;
      out.visible = inFront;
      out.x = (this.scratchVec1.x * 0.5 + 0.5) * vw;
      out.y = (-this.scratchVec1.y * 0.5 + 0.5) * vh;
    }

    this.onCalloutsFrame(this.projectedCalloutPool, progress, vw, vh);
  }

  private updateShowroomRev(dt: number): number {
    if (!this.revActive) return 0;

    this.revTimer += dt;
    const t = this.revTimer;
    let rpm = 1050;
    let throttle = 0;
    let boost = 0;
    let flame = 0;
    let torqueRoll = 0;

    if (t < 0.68) {
      // Aggressive twin-turbo climb to 7,680 RPM! (Opens >4,000 RPM induction roar & twin-turbo spool)
      const p = t / 0.68;
      const eased = 1 - Math.pow(1 - p, 2.2);
      rpm = 1050 + eased * 6630;
      throttle = 1;
      boost = eased * 22.8;
      torqueRoll = Math.sin(p * Math.PI) * 0.018 + Math.sin(t * 52) * 0.003;
    } else if (t < 1.28) {
      // Lift-off compressor surge flutter ("stututu") + gentle titanium exhaust decel crackle cascade!
      if (!this.revBovTriggered) {
        this.revBovTriggered = true;
        this.audio.triggerShowroomRevDecel(22.8);
      }
      const p = (t - 0.68) / 0.60;
      rpm = 7680 - p * 4650;
      throttle = 0.04;
      boost = Math.max(0, 22.8 * (1 - p * 2.4));
      // Flicker exhaust flames in sync with the 4-pop decel crackle cascade
      const cracklePulse = Math.max(0, Math.sin((t - 0.68) * 32.0));
      flame = Math.max(0, (1 - p * 1.35) * (0.45 + cracklePulse * 0.55));
      torqueRoll = Math.sin(t * 42) * 0.004 * (1 - p);
    } else if (t < 2.35) {
      // Smooth idle settle
      const p = (t - 1.28) / 1.07;
      rpm = 3030 - p * 1980;
      throttle = 0;
      boost = 0;
      flame = 0;
    } else {
      this.revActive = false;
      this.car.setExhaustFlame(0, this.elapsedTime);
      this.audio.stop();
      this.onRevStateChange?.(false);
      return 0;
    }

    this.audioFrame.rpm = rpm;
    this.audioFrame.throttle = throttle;
    this.audioFrame.boostPsi = boost;
    this.audioFrame.gear = 2;
    this.audioFrame.speedKmh = 0;
    this.audioFrame.slipIntensity = 0;
    this.audioFrame.surfaceType = 'asphalt';
    this.audioFrame.isRevLimiting = false;
    this.audioFrame.dt = dt;
    this.audio.update(this.audioFrame);

    this.car.setExhaustFlame(flame, this.elapsedTime);
    return torqueRoll;
  }

  private updateShowroom(dt: number) {
    if (!this.isPointerDown && this.activePreset !== 'interior') {
      this.userIdleTimer += dt;
      if (this.autoRotate && this.userIdleTimer > 1.2) {
        this.targetAzimuth += dt * 0.14;
      }
    }

    const revRoll = this.updateShowroomRev(dt);

    this.lerpStudioLook(dt);
    this.syncShowroomCamera(Math.min(1, dt * 6.5));
    this.car.updateVisuals(dt, {
      steerAngle: this.isExploded ? 0 : 0.12,
      linearSpeed: 0,
      pitch: 0,
      roll: revRoll,
    });

    this.updateExplodedCalloutProjections();
  }

  /**
   * Pacejka Magic Formula normalized tire force curve:
   * D * sin(C * atan(B * x - E * (B * x - atan(B * x))))
   */
  private pacejka(x: number, B: number, C: number, E: number): number {
    const bx = B * x;
    return Math.sin(C * Math.atan(bx - E * (bx - Math.atan(bx))));
  }

  /**
   * Hand-built VR38DETT 3.8L Twin-Turbo V6 torque curve by RPM (Nm).
   */
  private sampleVr38TorqueNm(rpm: number, peakTorqueNm: number, boostMul: number): number {
    if (rpm < 900) return peakTorqueNm * 0.35;
    let curve = 1.0;
    if (rpm < 2800) {
      const t = (rpm - 900) / 1900;
      curve = 0.46 + 0.54 * (t * t * (3 - 2 * t));
    } else if (rpm <= 6300) {
      // Iconic flat twin-turbo mid-range plateau
      curve = 1.0;
    } else if (rpm < 7780) {
      const t = (rpm - 6300) / 1480;
      curve = 1.0 - t * 0.16;
    } else {
      curve = 0.0;
    }
    return peakTorqueNm * curve * boostMul;
  }

  /**
   * Single fixed 120Hz (dt = 1/120s) 4-wheel vehicle dynamics integration sub-step:
   * - Independent 4-corner heightfield spring-damper + anti-roll bar suspension
   * - Real dynamic weight transfer (squat, nose-dive, body roll, trail-braking front bite)
   * - Pacejka combined-slip tire model with dynamic per-wheel normal load Fz
   * - Nissan ATTESA E-TS dynamic AWD torque split (10/90 -> up to 50/50 on rear slip)
   * - 6-speed GR6 DCT gear ratios, clutch torque coupling, and 7,800 RPM rev-limiter bounce
   */
  private stepVehiclePhysics(dt: number) {
    const M = 1740;
    const G = 9.81;
    const I_PITCH = 2650;
    const I_ROLL = 680;
    const I_YAW = 2850;
    const H_CG = 0.44;
    const I_WHEEL = 1.65;

    const phys = this.currentTrim.physics;
    const peakTorqueNm = this.currentTrim.specs[2]?.value ?? 760;
    const isDriftSpec = this.handlingMode === 'drift';

    const cosY = Math.cos(this.carYaw);
    const sinY = Math.sin(this.carYaw);

    // Local basis: fwd = (sinY, 0, cosY), carLeft = (cosY, 0, -sinY)
    const fwdX = sinY;
    const fwdZ = cosY;
    const leftX = cosY;
    const leftZ = -sinY;

    const vLongCar = this.carVel.x * fwdX + this.carVel.z * fwdZ;
    const vLatCar = this.carVel.x * leftX + this.carVel.z * leftZ;
    const absSpeed = Math.abs(vLongCar);
    const speedKmh = absSpeed * 3.6;

    // 1. Speed-sensitive driver steering input (wider lock in Drift Spec for counter-steer!)
    const steerInput = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
    const speedNorm = Math.min(1, absSpeed / 76);
    const maxSteer = isDriftSpec
      ? THREE.MathUtils.lerp(0.56, 0.25, speedNorm)
      : THREE.MathUtils.lerp(0.46, 0.20, speedNorm);
    this.steerAngle = THREE.MathUtils.lerp(
      this.steerAngle,
      steerInput * maxSteer,
      Math.min(1, dt * 12)
    );

    // 2. INDEPENDENT 4-CORNER SPRING-DAMPER + ANTI-ROLL BAR SUSPENSION
    const kFront = isDriftSpec ? 52000 : 58000;
    const kRear = isDriftSpec ? 46000 : 50000;
    const cFront = 5600;
    const cRear = 5000;
    const arbFrontK = 19000;
    const arbRearK = isDriftSpec ? 23500 : 16500;

    let sumFz = 0;
    let sumPitchTorque = 0;
    let sumRollTorque = 0;
    let sumGroundY = 0;
    let sumNx = 0;
    let sumNy = 0;
    let sumNz = 0;
    const wheelGripMul: [number, number, number, number] = [1, 1, 1, 1];
    let slopePushX = 0;
    let slopePushZ = 0;
    let bumpExcitation = 0;

    // Pass A: sample 3D terrain / banked road heightfield & compute per-wheel spring compression
    for (let i = 0; i < 4; i++) {
      const lx = this.wheelLocalX[i];
      const lz = this.wheelLocalZ[i];
      const wx = this.carPos.x + leftX * lx + fwdX * lz;
      const wz = this.carPos.z + leftZ * lx + fwdZ * lz;

      this.driveWorld.sampleSurface(wx, wz, this.surfaceSample);
      wheelGripMul[i] = this.surfaceSample.gripMultiplier;
      this.wheelGroundY[i] = this.surfaceSample.height;
      this.wheelSurfaceTypes[i] = this.surfaceSample.surfaceType;
      this.wheelOnKerb[i] = this.surfaceSample.onKerb;
      this.wheelWorldPos[i].set(wx, this.surfaceSample.height, wz);
      this.wheelWorldNormals[i].copy(this.surfaceSample.normal);

      sumGroundY += this.surfaceSample.height;
      sumNx += this.surfaceSample.normal.x;
      sumNy += this.surfaceSample.normal.y;
      sumNz += this.surfaceSample.normal.z;

      // Chassis corner height in world Y from heave + pitch (+pitch = nose down at +Z) + roll (+roll = +X up)
      const cornerY = this.chassisHeave - lz * this.chassisPitch + lx * this.chassisRoll;
      const rawComp = this.restComp[i] + (this.surfaceSample.height - cornerY);
      const comp = THREE.MathUtils.clamp(rawComp, 0, 0.195);
      this.wheelComp[i] = comp;
      this.wheelCompDelta[i] = comp - this.restComp[i];

      // Tactile kerb rumble impulse + lateral wedge kick
      if (this.surfaceSample.onKerb) {
        slopePushX += this.surfaceSample.normal.x * 1650;
        slopePushZ += this.surfaceSample.normal.z * 1650;
        if (absSpeed > 3.5) {
          bumpExcitation = Math.max(bumpExcitation, 0.28 + speedNorm * 0.72);
        }
      }
    }

    this.avgGroundY = sumGroundY * 0.25;
    this.avgSurfaceNormal.set(sumNx, sumNy, sumNz).normalize();
    for (let i = 0; i < 4; i++) {
      this.wheelGroundOffsets[i] = this.wheelGroundY[i] - this.avgGroundY;
    }

    // Realistic slope & banked-corner gravity force along terrain surface normal
    const slopeGravityScale = 0.76;
    slopePushX += M * G * this.avgSurfaceNormal.x * slopeGravityScale;
    slopePushZ += M * G * this.avgSurfaceNormal.z * slopeGravityScale;

    // Anti-roll bar coupling between left & right wheels on each axle
    const arbF = arbFrontK * (this.wheelComp[0] - this.wheelComp[1]);
    const arbR = arbRearK * (this.wheelComp[2] - this.wheelComp[3]);

    // Pass B: Spring-damper normal force F = k * compression - c * springLengthVelocity + ARB
    let anyWheelOnKerb = false;
    let peakLandingImpact = 0;

    for (let i = 0; i < 4; i++) {
      const isFront = i < 2;
      const k = isFront ? kFront : kRear;
      const c = isFront ? cFront : cRear;
      const comp = this.wheelComp[i];
      const springLen = 0.24 - comp;
      const springVel = (springLen - this.prevSpringLen[i]) / dt;
      this.prevSpringLen[i] = springLen;

      if (this.wheelOnKerb[i]) anyWheelOnKerb = true;

      // Detect airborne touchdown or heavy suspension compression hit for low-frequency chassis thump!
      const landedFromAir = this.prevWheelComp[i] <= 0.002 && comp > 0.012;
      if (landedFromAir || (springVel < -0.92 && absSpeed > 6)) {
        const hitStrength = landedFromAir
          ? 0.72 + speedNorm * 0.28
          : Math.min(1, (-springVel - 0.85) / 1.85);
        if (hitStrength > peakLandingImpact) peakLandingImpact = hitStrength;
      }
      this.prevWheelComp[i] = comp;

      // Suspension jolt camera feedback over snow moguls, crests & expansion joints
      const absSuspVel = Math.abs(springVel);
      if (absSuspVel > 0.34 && absSpeed > 4.5) {
        const jolt = Math.min(1, (absSuspVel - 0.34) * 0.42) * (0.3 + speedNorm * 0.7);
        if (jolt > bumpExcitation) bumpExcitation = jolt;
      }

      // Progressive hydraulic bump-stop near full compression
      const bumpStop = comp > 0.145 ? (comp - 0.145) * 145000 : 0;
      const arbTerm =
        i === 0 ? arbF : i === 1 ? -arbF : i === 2 ? arbR : -arbR;

      const fSusp = Math.max(0, k * comp - c * springVel + arbTerm + bumpStop);
      this.wheelNormalLoad[i] = fSusp;

      sumFz += fSusp;
      sumPitchTorque += -this.wheelLocalZ[i] * fSusp;
      sumRollTorque += this.wheelLocalX[i] * fSusp;
    }

    // Rhythmic kerb rumble thump synced to the 1.31m serrated kerb wavelength + bump landing thumps!
    if (anyWheelOnKerb && absSpeed > 3.5) {
      this.kerbPulseDist += absSpeed * dt;
      if (this.kerbPulseDist >= 1.31) {
        this.kerbPulseDist %= 1.31;
        this.audio.triggerSuspensionThump(0.32 + speedNorm * 0.58, true);
      }
    } else {
      this.kerbPulseDist = 0.8;
    }
    if (peakLandingImpact > 0.18) {
      this.audio.triggerSuspensionThump(peakLandingImpact, false);
    }

    // Smooth camera bump-shake envelope
    if (bumpExcitation > this.bumpShake) {
      this.bumpShake = THREE.MathUtils.lerp(this.bumpShake, bumpExcitation, Math.min(1, dt * 26));
    } else {
      this.bumpShake = Math.max(0, this.bumpShake - dt * 4.8);
    }

    // Dynamic inertia weight-transfer moments from longitudinal & lateral acceleration
    const pitchInertiaTorque = -M * this.lastLongAccel * H_CG;
    const rollInertiaTorque = M * this.lastLatAccel * H_CG;

    // Integrate chassis world heave (clamped relative to 3D terrain elevation!), pitch, and roll
    const heaveAcc = (sumFz - M * G) / M;
    this.chassisHeaveVel = (this.chassisHeaveVel + heaveAcc * dt) * (1 - 2.8 * dt);
    const nextRelHeave = THREE.MathUtils.clamp(
      this.chassisHeave + this.chassisHeaveVel * dt - this.avgGroundY,
      -0.095,
      0.28
    );
    this.chassisHeave = this.avgGroundY + nextRelHeave;

    const pitchAcc = (sumPitchTorque + pitchInertiaTorque - this.chassisPitchVel * 480) / I_PITCH;
    this.chassisPitchVel += pitchAcc * dt;
    this.chassisPitch = THREE.MathUtils.clamp(
      this.chassisPitch + this.chassisPitchVel * dt,
      -0.32,
      0.32
    );

    const rollAcc = (sumRollTorque + rollInertiaTorque - this.chassisRollVel * 240) / I_ROLL;
    this.chassisRollVel += rollAcc * dt;
    this.chassisRoll = THREE.MathUtils.clamp(
      this.chassisRoll + this.chassisRollVel * dt,
      -0.32,
      0.32
    );

    // 3. 6-SPEED GR6 DCT, THROTTLE, BRAKE, REV-LIMITER BOUNCE & ATTESA E-TS AWD SPLIT
    const throttleIn = this.input.forward ? 1 : 0;
    const brakeIn = this.input.backward ? 1 : 0;
    const handbrake = this.input.drift;
    const isReversing = this.currentGear === 0;

    let throttle = 0;
    let serviceBrake = 0;

    if (!isReversing) {
      throttle = throttleIn;
      if (brakeIn > 0) {
        if (vLongCar > 1.2) {
          serviceBrake = 1;
        } else {
          // Engage reverse gear cleanly when nearly stopped
          this.currentGear = 0;
          this.dctShiftTimer = 0.08;
        }
      }
    } else {
      if (throttleIn > 0) {
        if (vLongCar < -1.0) {
          serviceBrake = 1;
        } else {
          this.currentGear = 1;
          this.dctShiftTimer = 0.08;
        }
      } else if (brakeIn > 0) {
        throttle = 0.65; // Reverse throttle via S/Down
      }
    }

    const isBoosting = this.input.boost && throttle > 0.5 && !isReversing && vLongCar > 3.5;
    this.currentIsBoosting = isBoosting;
    this.currentIsBraking = serviceBrake > 0 || (handbrake && absSpeed > 4);

    // 6-Speed Dual-Clutch Auto-Shift Logic (with ignition-cut DCT "brap" + synced flames!)
    if (this.dctShiftTimer > 0) {
      this.dctShiftTimer = Math.max(0, this.dctShiftTimer - dt);
    } else if (!isReversing) {
      if (this.currentGear < 6 && this.engineRpm > 7250 && throttle > 0.25 && speedKmh > 40) {
        this.currentGear++;
        this.dctShiftTimer = 0.065;
        this.flameBurstTimer = Math.max(this.flameBurstTimer, 0.22);
        this.audio.triggerDctShift('up', this.engineRpm, this.boostPsi);
      } else if (this.currentGear > 1 && this.engineRpm < 3100) {
        this.currentGear--;
        this.dctShiftTimer = 0.06;
        if (speedKmh > 45) {
          this.flameBurstTimer = Math.max(this.flameBurstTimer, 0.18);
          this.audio.triggerDctShift('down', this.engineRpm, this.boostPsi);
        }
      }
    }

    // Engine RPM coupled through gear ratio + clutch slip on launch
    const gearRatio = this.gearRatios[this.currentGear];
    const absGearMul = Math.abs(gearRatio) * this.finalDrive;
    const frontAvgOmega = (this.wheelOmega[0] + this.wheelOmega[1]) * 0.5;
    const rearAvgOmega = (this.wheelOmega[2] + this.wheelOmega[3]) * 0.5;
    const coupledOmega =
      rearAvgOmega * (1 - this.awdFrontSplit) + frontAvgOmega * this.awdFrontSplit;
    const targetWheelRpm = Math.abs(coupledOmega) * absGearMul * (60 / (Math.PI * 2));

    // Launch clutch engagement allows crisp 3,400 RPM twin-turbo spool off the line
    const launchSlipRpm =
      this.currentGear === 1 && absSpeed < 10 && throttle > 0.1 ? 1200 + throttle * 2600 : 1020;
    const desiredRpm = Math.max(1020, targetWheelRpm, launchSlipRpm);

    // Rev-limiter bounce at 7,780 RPM (crisp fuel cut oscillation + exhaust pops!)
    if (this.revLimiterTimer > 0) {
      this.revLimiterTimer = Math.max(0, this.revLimiterTimer - dt);
      this.isRevLimiting = true;
      this.engineRpm = THREE.MathUtils.lerp(this.engineRpm, 7420, Math.min(1, dt * 28));
    } else {
      this.isRevLimiting = false;
      this.engineRpm = THREE.MathUtils.lerp(
        this.engineRpm,
        Math.min(7850, desiredRpm),
        Math.min(1, dt * (this.dctShiftTimer > 0 ? 18 : 14))
      );
      if (this.engineRpm >= 7780 && throttle > 0.2) {
        this.revLimiterTimer = 0.058;
        this.isRevLimiting = true;
        this.flameBurstTimer = Math.max(this.flameBurstTimer, 0.14);
        this.audio.triggerExhaustPop(0.74, 1);
      }
    }

    // High-RPM off-throttle overrun exhaust crackle & pops (synced directly to exhaust flame flashes!)
    this.decelPopTimer = Math.max(0, this.decelPopTimer - dt);
    if (
      throttle < 0.05 &&
      !isReversing &&
      this.engineRpm > 4100 &&
      speedKmh > 45 &&
      this.decelPopTimer <= 0
    ) {
      const decelStrength = THREE.MathUtils.clamp((this.engineRpm - 4000) / 3600, 0.25, 1.0);
      const burstCount = decelStrength > 0.65 && Math.random() > 0.45 ? 2 : 1;
      this.audio.triggerExhaustPop(0.45 + decelStrength * 0.48, burstCount, 0.078);
      this.flameBurstTimer = Math.max(this.flameBurstTimer, 0.11 + burstCount * 0.04);
      this.decelPopTimer = 0.18 + Math.random() * 0.34;
    }

    // Nissan ATTESA E-TS Dynamic AWD Torque Split:
    // Rear-biased (10/90 normal), routing up to 50% to front axle when rear wheelspin is detected!
    const rearSlipMax = Math.max(
      Math.abs(this.wheelSlipRatio[2]),
      Math.abs(this.wheelSlipRatio[3])
    );
    let targetFrontSplit: number;
    if (handbrake) {
      targetFrontSplit = 0.0; // Center clutch decouples cleanly on handbrake pull!
    } else if (isDriftSpec) {
      targetFrontSplit = THREE.MathUtils.clamp(0.05 + Math.max(0, rearSlipMax - 0.18) * 0.35, 0.05, 0.18);
    } else {
      // Track AWD: 10% front base -> smoothly up to 50% front under rear slip / hard launch
      targetFrontSplit = THREE.MathUtils.clamp(
        0.10 + Math.max(0, rearSlipMax - 0.06) * 1.9 + (isBoosting ? 0.12 : 0),
        0.10,
        0.50
      );
    }
    this.awdFrontSplit = THREE.MathUtils.lerp(
      this.awdFrontSplit,
      targetFrontSplit,
      Math.min(1, dt * 10)
    );

    // Compute engine torque -> wheel axle torques
    const boostMul = isBoosting ? phys.boostMultiplier : 1.0;
    const rawEngineTorque =
      this.dctShiftTimer > 0 || this.isRevLimiting
        ? 0
        : this.sampleVr38TorqueNm(this.engineRpm, peakTorqueNm, boostMul) * throttle;
    const maxSpeedMs = (phys.maxSpeedKmh / 3.6) * (isBoosting ? 1.07 : 1.0);
    const topSpeedCap = !isReversing && vLongCar > maxSpeedMs ? 0 : 1;
    const totalWheelTorque = rawEngineTorque * gearRatio * this.finalDrive * 0.86 * topSpeedCap;

    const frontWheelDriveT = (totalWheelTorque * this.awdFrontSplit) * 0.5;
    const rearWheelDriveT = (totalWheelTorque * (1 - this.awdFrontSplit)) * 0.5;

    // 4. PACEJKA TIRE FORCES & COMBINED SLIP PER WHEEL
    let totalCarFx = 0; // car-local left (+X)
    let totalCarFz = 0; // car-local forward (+Z)
    let totalYawTorque = 0;

    // Tire grip & Pacejka shaping tuned per handling mode + selected trim grip
    const trimGripScale = 0.96 + (phys.grip - 1.0) * 0.45;
    const muFront = (isDriftSpec ? 1.24 : 1.40) * trimGripScale;
    const muRear = (isDriftSpec ? 0.90 : 1.38) * trimGripScale;
    const bLatFront = isDriftSpec ? 8.8 : 10.2;
    const bLatRear = isDriftSpec ? 6.4 : 9.8;

    let maxTireSlip = 0;

    for (let i = 0; i < 4; i++) {
      const isFront = i < 2;
      const lx = this.wheelLocalX[i];
      const lz = this.wheelLocalZ[i];
      const R = this.wheelRadii[i];
      const Fz = Math.max(0, this.wheelNormalLoad[i]);

      // Velocity of wheel contact patch in car-local space (v + omega x r)
      const vPatchLat = vLatCar + this.carYawRate * lz;
      const vPatchLong = vLongCar - this.carYawRate * lx;

      // Ackermann steer angle for front wheels
      const delta = isFront
        ? this.steerAngle *
          (i === 0
            ? this.steerAngle > 0
              ? 1.07
              : 0.94
            : this.steerAngle < 0
              ? 1.07
              : 0.94)
        : 0;
      const cosD = Math.cos(delta);
      const sinD = Math.sin(delta);

      // Transform patch velocity into wheel frame
      const vWheelLong = vPatchLong * cosD + vPatchLat * sinD;
      const vWheelLat = -vPatchLong * sinD + vPatchLat * cosD;
      const patchSpeed = Math.hypot(vWheelLong, vWheelLat);

      // Longitudinal slip ratio & lateral slip angle
      const kappa = THREE.MathUtils.clamp(
        (this.wheelOmega[i] * R - vWheelLong) / Math.max(3.2, Math.abs(vWheelLong)),
        -1.5,
        1.5
      );
      const alpha = Math.atan2(-vWheelLat, Math.max(2.4, Math.abs(vWheelLong)));
      this.wheelSlipRatio[i] = kappa;
      this.wheelSlipAngle[i] = alpha;

      // Smooth low-speed velocity ramp eliminates static micro-oscillation when parked
      const lowSpeedLatFade = Math.min(1, patchSpeed / 1.4);

      const muBase = (isFront ? muFront : muRear) * wheelGripMul[i];
      // Slight tire load sensitivity (real tires lose slight mu at extreme vertical load)
      const loadFactor = THREE.MathUtils.clamp(1.06 - (Fz / 9500) * 0.14, 0.84, 1.08);
      const mu = muBase * loadFactor;

      const fMaxLong = Fz * mu * 1.06;
      const fMaxLat = Fz * mu * (handbrake && !isFront ? 0.24 : 1.0);

      let fWheelLong = fMaxLong * this.pacejka(kappa, 11.2, 1.55, -0.45);
      let fWheelLat =
        fMaxLat * this.pacejka(alpha, isFront ? bLatFront : bLatRear, 1.48, -0.25) * lowSpeedLatFade;

      // Combined slip friction ellipse: heavy braking + steering shares finite tire grip!
      const normLong = fMaxLong > 1 ? fWheelLong / fMaxLong : 0;
      const normLat = fMaxLat > 1 ? fWheelLat / fMaxLat : 0;
      const ellipseMag = Math.hypot(normLong, normLat);
      if (ellipseMag > 1.0) {
        const inv = 1.0 / ellipseMag;
        fWheelLong *= inv;
        fWheelLat *= inv;
      }

      // Track per-wheel & peak slip intensity for skidmarks, smoke/snow spray & audio
      const combinedSlip =
        patchSpeed > 2.2 ? Math.hypot(Math.abs(kappa) * 0.85, Math.abs(alpha) * 1.4) : 0;
      this.wheelCombinedSlip[i] = combinedSlip;
      if (patchSpeed > 7 && combinedSlip > maxTireSlip) {
        maxTireSlip = combinedSlip;
      }

      // Rotate wheel forces back into car-local frame
      const fxCar = fWheelLong * sinD + fWheelLat * cosD;
      const fzCar = fWheelLong * cosD - fWheelLat * sinD;

      totalCarFx += fxCar;
      totalCarFz += fzCar;
      totalYawTorque += lz * fxCar - lx * fzCar;

      // Integrate wheel angular velocity (drive torque - road traction - 65/35 brake bias)
      const driveT = isFront ? frontWheelDriveT : rearWheelDriveT;
      const serviceBrakeT = serviceBrake * (isFront ? 4400 : 2400);
      const handbrakeT = handbrake && !isFront ? 5800 : 0;
      const totalBrakeT = serviceBrakeT + handbrakeT;

      const omega = this.wheelOmega[i];
      const rollingResistT = omega * 4.5;
      const netDriveT = driveT - fWheelLong * R - rollingResistT;
      let nextOmega = omega + (netDriveT / I_WHEEL) * dt;

      if (totalBrakeT > 0) {
        const brakeDelta = (totalBrakeT / I_WHEEL) * dt;
        if (Math.abs(nextOmega) <= brakeDelta) {
          nextOmega = 0;
        } else {
          nextOmega -= Math.sign(nextOmega) * brakeDelta;
        }
      }
      this.wheelOmega[i] = THREE.MathUtils.clamp(nextOmega, -85, 340);
    }

    // 5. AERODYNAMIC DRAG, DOWNFORCE & RIGID-BODY HORIZONTAL INTEGRATION
    // High-speed carbon GT-R aero drag & stability damping
    const aeroDrag = 0.42 * vLongCar * Math.abs(vLongCar) + 185 * vLongCar;
    totalCarFz -= aeroDrag;

    // Gentle yaw-rate aero/chassis damping (keeps 330 km/h high-speed blasts composed!)
    const yawDamp = isDriftSpec ? 420 : 950 + speedNorm * 1400;
    totalYawTorque -= this.carYawRate * yawDamp;

    const aLong = totalCarFz / M;
    const aLat = totalCarFx / M;
    this.lastLongAccel = THREE.MathUtils.lerp(this.lastLongAccel, aLong, Math.min(1, dt * 18));
    this.lastLatAccel = THREE.MathUtils.lerp(this.lastLatAccel, aLat, Math.min(1, dt * 18));

    // Convert car-local acceleration back to world XZ velocity
    const worldAx = fwdX * aLong + leftX * aLat + slopePushX / M;
    const worldAz = fwdZ * aLong + leftZ * aLat + slopePushZ / M;

    this.carVel.x += worldAx * dt;
    this.carVel.z += worldAz * dt;

    // Clean full-stop parking brake deadband on hills & slopes when braking to rest
    if (serviceBrake > 0 && throttle === 0 && this.carVel.lengthSq() < 0.08) {
      this.carVel.set(0, 0, 0);
      this.carYawRate *= 0.85;
    }

    this.carYawRate += (totalYawTorque / I_YAW) * dt;
    this.carYawRate = THREE.MathUtils.clamp(this.carYawRate, -3.2, 3.2);
    this.carYaw += this.carYawRate * dt;

    const stepX = this.carVel.x * dt;
    const stepZ = this.carVel.z * dt;
    this.carPos.x += stepX;
    this.carPos.z += stepZ;
    this.carPos.y = this.avgGroundY;
    this.totalDistanceM += Math.hypot(stepX, stepZ);

    // Track barrier guardrail containment + W-beam metallic scrape sparks!
    this.sparkCooldown = Math.max(0, this.sparkCooldown - dt);
    const col = this.driveWorld.constrainToTrack(this.carPos);
    if (col.hitWall) {
      this.carPos.x = col.clampedPos.x;
      this.carPos.z = col.clampedPos.z;
      const vn = this.carVel.dot(col.wallNormal);
      if (vn < 0) {
        this.carVel.addScaledVector(col.wallNormal, -vn * 1.12);
        this.carVel.multiplyScalar(0.94);
        this.carYawRate *= 0.65;
      }
      if (this.driveMap === 'wangan' && speedKmh > 18 && this.sparkCooldown <= 0) {
        this.driveWorld.spawnScrapeSparks(col.contactPoint, this.carVel, col.wallNormal);
        this.sparkCooldown = 0.042;
        this.bumpShake = Math.min(1, this.bumpShake + 0.42);
      }
    }

    // Twin-turbo boost PSI spool model
    const rpmSpool = THREE.MathUtils.clamp((this.engineRpm - 1800) / 4200, 0, 1);
    const targetBoost =
      throttle > 0.1 && !this.isRevLimiting
        ? (isBoosting ? 24.5 : 16.5) * (0.25 + rpmSpool * 0.75) * throttle
        : 0;
    this.boostPsi = THREE.MathUtils.lerp(this.boostPsi, targetBoost, Math.min(1, dt * 8));

    this.currentSlipIntensity = THREE.MathUtils.clamp((maxTireSlip - 0.24) / 0.85, 0, 1);
  }

  private updateDriveMode(dt: number) {
    // Fixed 120Hz physics accumulator for rock-solid spring-damper & Pacejka stability
    this.physicsAccumulator = Math.min(this.physicsAccumulator + dt, 0.06);
    while (this.physicsAccumulator >= this.FIXED_DT) {
      this.stepVehiclePhysics(this.FIXED_DT);
      this.physicsAccumulator -= this.FIXED_DT;
    }

    const nextFwd = this.scratchVec1.set(Math.sin(this.carYaw), 0, Math.cos(this.carYaw));
    const nextRight = this.scratchVec2.set(Math.cos(this.carYaw), 0, -Math.sin(this.carYaw));
    const forwardSpeed = this.carVel.dot(nextFwd);
    const speedKmh = Math.abs(forwardSpeed) * 3.6;
    if (speedKmh > this.topSpeedReached) this.topSpeedReached = speedKmh;

    // Apply car 3D world transform & moving directional shadow target
    this.carPos.y = this.avgGroundY;
    this.car.root.position.set(this.carPos.x, this.avgGroundY, this.carPos.z);
    this.car.root.rotation.set(0, this.carYaw, 0);

    this.keyLight.position.set(this.carPos.x + 12, this.avgGroundY + 18, this.carPos.z + 10);
    this.keyLight.target.position.set(this.carPos.x, this.avgGroundY, this.carPos.z);
    this.keyLight.target.updateMatrixWorld();

    this.car.setBrakeIntensity(this.currentIsBraking ? 1 : 0);

    // Feed real 4-corner suspension heave/pitch/roll, 3D wheel ground offsets & Pacejka wheel spin to CarModel!
    this.car.updateVisuals(dt, {
      steerAngle: this.steerAngle,
      linearSpeed: forwardSpeed,
      heave: this.chassisHeave - this.avgGroundY,
      pitch: this.chassisPitch,
      roll: this.chassisRoll,
      wheelSpinOmegas: this.wheelOmega,
      wheelSuspCompressions: this.wheelCompDelta,
      wheelGroundOffsets: this.wheelGroundOffsets,
      directPhysicsPose: true,
      contactShadowScale: this.driveMap === 'hakone' ? 0.22 : 0.42,
    });

    // Exhaust flames on twin-turbo boost, DCT upshifts, or rev-limiter bounce
    this.flameBurstTimer = Math.max(0, this.flameBurstTimer - dt);
    const flameLevel = this.currentIsBoosting
      ? 0.92
      : this.flameBurstTimer > 0
        ? 0.82
        : 0;
    this.car.setExhaustFlame(flameLevel, this.elapsedTime);

    // Persistent 4-wheel ribbon skidmarks (rubber marks on Wangan asphalt / carved twin tracks on Hakone snow)
    for (let i = 0; i < 4; i++) {
      const wSurf = this.wheelSurfaceTypes[i];
      const wSlip = this.wheelCombinedSlip[i];
      const isGrounded = this.wheelComp[i] > 0.005;
      let skidActive = false;
      let skidAlpha = 0;

      if (wSurf === 'snow') {
        skidActive = isGrounded && speedKmh > 5;
        skidAlpha = Math.min(1, 0.56 + wSlip * 0.45);
      } else {
        skidActive =
          isGrounded &&
          (wSlip > 0.28 || (this.currentIsBraking && speedKmh > 40 && wSlip > 0.14));
        skidAlpha = THREE.MathUtils.clamp((wSlip - 0.2) * 1.4, 0.22, 1);
      }

      this.driveWorld.updateWheelSkidmark(
        i,
        this.wheelWorldPos[i],
        nextRight,
        this.wheelWorldNormals[i],
        this.wheelWidths[i],
        skidAlpha,
        skidActive
      );
    }

    // Billboarded billowing tire smoke (asphalt/wet) & sparkling snow roost spray (Hakone snow)
    const isDrifting = this.currentSlipIntensity > 0.24 && speedKmh > 25;
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      if (this.driveMap === 'hakone' && speedKmh > 14) {
        this.smokeTimer = 0.03;
        const speedRoost = Math.min(1, (speedKmh - 14) / 110);
        // Kick up snow roost from rear drive tires (and front tires under slip/high speed)
        for (let i = 0; i < 4; i++) {
          if (i >= 2 || speedKmh > 48 || this.wheelCombinedSlip[i] > 0.25) {
            const sprayInt = Math.min(1, speedRoost * 0.65 + this.wheelCombinedSlip[i] * 0.6);
            this.driveWorld.spawnTireParticle(
              this.wheelWorldPos[i],
              this.carVel,
              sprayInt,
              'snow'
            );
          }
        }
      } else if (isDrifting || (speedKmh > 18 && this.currentSlipIntensity > 0.34)) {
        this.smokeTimer = 0.028;
        for (let i = 0; i < 4; i++) {
          if (this.wheelCombinedSlip[i] > 0.28 || (i >= 2 && isDrifting)) {
            this.driveWorld.spawnTireParticle(
              this.wheelWorldPos[i],
              this.carVel,
              Math.max(this.currentSlipIntensity, this.wheelCombinedSlip[i] * 0.8),
              this.wheelSurfaceTypes[i]
            );
          }
        }
      }
    }
    this.driveWorld.updateEffects(dt);

    let dominantSurface: SurfaceType = this.driveMap === 'hakone' ? 'snow' : 'asphalt';
    if (this.wheelOnKerb[0] || this.wheelOnKerb[1] || this.wheelOnKerb[2] || this.wheelOnKerb[3]) {
      dominantSurface = 'kerb';
    } else if (this.driveMap === 'wangan') {
      let wetCount = 0;
      for (let i = 0; i < 4; i++) {
        if (this.wheelSurfaceTypes[i] === 'wet') wetCount++;
      }
      if (wetCount >= 2) dominantSurface = 'wet';
    }

    const throttleForAudio = this.input.forward && !this.isRevLimiting ? 1 : 0;
    this.audioFrame.rpm = this.engineRpm;
    this.audioFrame.throttle = throttleForAudio;
    this.audioFrame.boostPsi = this.boostPsi;
    this.audioFrame.gear = this.currentGear;
    this.audioFrame.speedKmh = speedKmh;
    this.audioFrame.slipIntensity =
      isDrifting || (dominantSurface === 'snow' && speedKmh > 12) ? this.currentSlipIntensity : 0;
    this.audioFrame.surfaceType = dominantSurface;
    this.audioFrame.isRevLimiting = this.isRevLimiting;
    this.audioFrame.dt = dt;
    this.audio.update(this.audioFrame);

    this.updateDriveCamera(dt, nextFwd, nextRight, speedKmh, this.currentIsBoosting);

    // Emit smooth HUD telemetry (~24 Hz) & live-update in-car R35 dashboard cluster in Cockpit mode!
    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.042) {
      this.telemetryTimer = 0;

      if (this.driveCameraMode === 'cockpit') {
        this.car.updateCockpitCluster(
          Math.round(this.engineRpm),
          speedKmh,
          this.currentGear,
          this.boostPsi,
          this.speedUnit
        );
      }

      if (this.onTelemetry) {
        this.onTelemetry({
          speedKmh: Math.round(speedKmh),
          rpm: Math.round(this.engineRpm),
          gear: this.currentGear,
          boostPsi: Number(this.boostPsi.toFixed(1)),
          isBoosting: this.currentIsBoosting,
          isDrifting,
          isRevLimiting: this.isRevLimiting,
          awdFrontPct: Math.round(this.awdFrontSplit * 100),
          handlingMode: this.handlingMode,
          driveMap: this.driveMap,
          surfaceType: dominantSurface,
          cameraMode: this.driveCameraMode,
          headlightsOn: this.car.getHeadlightsOn(),
          topSpeedKmh: Math.round(this.topSpeedReached),
          distanceKm: Number((this.totalDistanceM / 1000).toFixed(2)),
        });
      }
    }
  }

  private updateDriveCamera(
    dt: number,
    fwd: THREE.Vector3,
    right: THREE.Vector3,
    speedKmh: number,
    isBoosting: boolean
  ) {
    const speedFrac = Math.min(1, speedKmh / 330);
    const relHeave = this.chassisHeave - this.avgGroundY;

    // Subtle speed-dependent camera vibration over rumble kerbs & snow moguls
    const shakeAmp = this.bumpShake * (0.4 + speedFrac * 0.6);
    const shakeScale =
      this.driveCameraMode === 'cockpit' ? 0.011 : this.driveCameraMode === 'hood' ? 0.016 : 0.032;
    const vibX = shakeAmp > 0.004 ? Math.sin(this.elapsedTime * 54) * shakeAmp * shakeScale : 0;
    const vibY =
      shakeAmp > 0.004 ? Math.cos(this.elapsedTime * 68) * shakeAmp * shakeScale * 1.25 : 0;

    if (this.driveCameraMode === 'cockpit') {
      // RHD GT-R Cockpit Driver Camera mounted to chassisGroup so you feel heave, pitch & roll!
      const headSwayX = THREE.MathUtils.clamp(-this.lastLatAccel * 0.0032, -0.04, 0.04);
      const headSwayZ = THREE.MathUtils.clamp(-this.lastLongAccel * 0.0025, -0.035, 0.035);

      this.car.chassisGroup.updateWorldMatrix(true, false);
      this.cockpitLocalEye.set(-0.33 + headSwayX + vibX, 0.985 + vibY, -0.16 + headSwayZ);
      this.cockpitLocalLook.set(
        -0.31 + this.steerAngle * 0.35 + vibX * 0.5,
        0.88 - this.chassisPitch * 0.4 + vibY * 0.5,
        1.95
      );
      this.car.chassisGroup.localToWorld(this.cockpitLocalEye);
      this.car.chassisGroup.localToWorld(this.cockpitLocalLook);

      this.camera.position.copy(this.cockpitLocalEye);
      this.camera.lookAt(this.cockpitLocalLook);
    } else if (this.driveCameraMode === 'hood') {
      this.scratchCamPos.copy(this.carPos).addScaledVector(fwd, 0.55);
      this.scratchCamPos.y += 1.32 + relHeave;
      this.scratchCamLook.copy(this.carPos).addScaledVector(fwd, 28);
      this.scratchCamLook.y += 1.05 - this.chassisPitch * 14;

      this.camera.position.lerp(this.scratchCamPos, Math.min(1, dt * 22));
      this.chaseCamLook.lerp(this.scratchCamLook, Math.min(1, dt * 20));
      this.camera.position.addScaledVector(right, vibX);
      this.camera.position.y += vibY;
      this.camera.lookAt(this.chaseCamLook);
    } else if (this.driveCameraMode === 'cinematic') {
      const swing = Math.sin(this.elapsedTime * 0.45) * 1.9;
      this.scratchCamPos
        .copy(this.carPos)
        .addScaledVector(fwd, -5.8 - speedFrac * 1.1)
        .addScaledVector(right, swing);
      this.scratchCamPos.y += 1.65;
      this.scratchCamLook.copy(this.carPos).addScaledVector(fwd, 3.2);
      this.scratchCamLook.y += 0.72;

      this.chaseCamPos.lerp(this.scratchCamPos, Math.min(1, dt * 5.2));
      if (this.driveMap === 'hakone') {
        this.driveWorld.sampleSurface(this.chaseCamPos.x, this.chaseCamPos.z, this.surfaceSample);
        this.chaseCamPos.y = Math.max(this.chaseCamPos.y, this.surfaceSample.height + 0.9);
      }
      this.chaseCamLook.lerp(this.scratchCamLook, Math.min(1, dt * 9));
      this.camera.position.copy(this.chaseCamPos);
      this.camera.lookAt(this.chaseCamLook);
    } else {
      const followDist = 6.2 + speedFrac * 1.35 + (isBoosting ? 0.55 : 0);
      const followHeight = 2.08 + speedFrac * 0.25;
      this.scratchCamPos
        .copy(this.carPos)
        .addScaledVector(fwd, -followDist)
        .addScaledVector(right, -this.carYawRate * 0.42);
      this.scratchCamPos.y += followHeight;
      this.scratchCamLook.copy(this.carPos).addScaledVector(fwd, 5.5);
      this.scratchCamLook.y += 0.82 - this.chassisPitch * 2.2;

      this.chaseCamPos.lerp(this.scratchCamPos, Math.min(1, dt * 7.8));
      if (this.driveMap === 'hakone') {
        this.driveWorld.sampleSurface(this.chaseCamPos.x, this.chaseCamPos.z, this.surfaceSample);
        this.chaseCamPos.y = Math.max(this.chaseCamPos.y, this.surfaceSample.height + 0.95);
      }
      this.chaseCamLook.lerp(this.scratchCamLook, Math.min(1, dt * 12));
      this.camera.position.copy(this.chaseCamPos).addScaledVector(right, vibX);
      this.camera.position.y += vibY;
      this.camera.lookAt(this.chaseCamLook);
    }

    const baseFov =
      this.driveCameraMode === 'cockpit'
        ? 62
        : this.driveCameraMode === 'hood'
          ? 66
          : 56;
    const targetFov = baseFov + speedFrac * 14 + (isBoosting ? 5.0 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 5));
      this.camera.updateProjectionMatrix();
    }
  }

  private animate = (now: number) => {
    this.animFrameId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsedTime += dt;

    if (this.mode === 'showroom') {
      this.updateShowroom(dt);
    } else {
      this.updateDriveMode(dt);
    }

    if (this.graphicsQuality === 'performance') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render(dt);
    }
  };

  public dispose() {
    cancelAnimationFrame(this.animFrameId);
    this.cleanupListeners();
    this.audio.dispose();

    this.renderPass.dispose();
    this.gtaoPass.dispose();
    this.bloomPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();

    this.reflector.dispose();
    this.reflector.geometry.dispose();

    for (const item of this.studioDisposables) {
      item.dispose();
    }
    this.studioDisposables = [];

    this.floorTextures.basaltMap.dispose();
    this.floorTextures.basaltRoughness.dispose();
    this.floorTextures.wetAsphaltMap.dispose();
    this.floorTextures.wetAsphaltRoughness.dispose();
    this.floorTextures.cycloramaMap.dispose();
    this.floorTextures.radialReflectionMask.dispose();

    for (const envTex of this.studioEnvs.values()) {
      envTex.dispose();
    }
    this.studioEnvs.clear();
    this.driveEnv.dispose();
    this.snowDriveEnv?.dispose();
    this.driveWorld.dispose();

    this.car.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
