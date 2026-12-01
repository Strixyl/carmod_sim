import * as THREE from 'three';
import {
  AutomotivePaintTextures,
  CarbonTextureSet,
  createAutomotivePaintTextures,
  createBrakeRotorTextures,
  createCarbonTextures,
  createContactShadowTexture,
  createHeadlightCutoffTexture,
  createHoneycombGrilleTexture,
  createIntercoolerCoreTextures,
  createJapanesePlateTexture,
  createPlateTexture,
  createR35DashboardTexture,
  createTireSidewallTextures,
  createTireTreadTextures,
  LicensePlateStyle,
} from '../../engine/proceduralAssets';
import {
  CalloutAnchorSpec,
  CarInteractiveZone,
  DoorOpeningStyle,
  EngineLayout,
  IVehicleModel,
  PaintOption,
  TrimOption,
  VehicleViewMode,
  VehicleVisualUpdateOptions,
} from '../types';
import {
  buildSymmetricLoft,
  createAirfoilBladeGeometry,
  createHelicalSpringGeometry,
  createPanelShutlineMesh,
  createPipeMesh,
  createSculptedCaliperGeometry,
  createSculptedDoorGeometry,
  createTaperedSpokeGeometry,
  createTeardropMirrorGeometry,
  createTireGeometry,
  easeInOutCubic,
  ZStation,
} from './geometryUtils';

export interface SupercarLayoutConfig {
  doorStyle: DoorOpeningStyle;
  engineLayout: EngineLayout;
  isLhd: boolean;
  wheelSpecs: ReadonlyArray<{
    x: number;
    z: number;
    width: number;
    radius: number;
    camber: number;
    isFront: boolean;
    isLeft: boolean;
  }>;
  cockpitZOffset?: number;
  cockpitYOffset?: number;
  wingZ: number;
  wingY: number;
  wingSpan: number;
  exhaustPositions: ReadonlyArray<[number, number, number]>;
  headlightBeamZ: number;
  headlightBeamY: number;
  headlightBeamX: number;
  hoodHingePos: [number, number, number];
  hoodOpenAxisAngle: number; // negative opens front hood up; positive opens rear engine deck up
  doorHingePos: [number, number, number]; // positive X side (mirrored for -X)
  frontPlatePos?: [number, number, number];
  rearPlatePos: [number, number, number];
  defaultPlateHeader: string;
  defaultPlateCode: string;
  engineAccentHex?: number;
}

interface WheelAssembly {
  knuckle: THREE.Group;
  camberGroup: THREE.Group;
  spinGroup: THREE.Group;
  isFront: boolean;
  isLeft: boolean;
  radius: number;
  baseCamber: number;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
}

interface SuspensionVisualRig {
  side: number;
  springMesh: THREE.Mesh;
  springBaseY: number;
  armPivot: THREE.Group;
  uprightMesh: THREE.Mesh;
  uprightBaseY: number;
  tieRodPivot: THREE.Group;
}

interface ExplodeTarget {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  offset: THREE.Vector3;
}

type XRayCategory = 'ghost' | 'engine' | 'suspension' | 'drivetrain' | 'electrical' | 'keep';

interface TrackedMeshRecord {
  mesh: THREE.Mesh;
  originalMaterial: THREE.Material | THREE.Material[];
  xrayCategory: XRayCategory;
  cadLines?: THREE.LineSegments;
}

/**
 * Shared high-craft procedural supercar base class implementing the full IVehicleModel contract:
 * - Multi-layer metallic flake & clearcoat orange-peel PBR paint + 2x2 twill carbon fiber
 * - Showcase / CAD Wireframe / X-Ray Fresnel Telemetry inspection modes
 * - 2-second cubic-eased Exploded Blueprint View with 3D-projected callout anchors
 * - Conventional, Scissor (Lamborghini), and Dihedral (McLaren) door hinge kinematics
 * - Front Hood or Rear Engine Deck articulation revealing bespoke procedural engine bays
 * - AirRex pneumatic bag drop + negative stance camber + 4-corner articulated coilovers
 * - Live in-cockpit 3-pod digital cluster, volumetric headlights, exhaust flames & backfire road flash
 * - Direct 3D raycast zones, custom JDM/show license plates, and complete GPU disposal
 */
export abstract class ProceduralSupercarBase implements IVehicleModel {
  public readonly root = new THREE.Group();
  public readonly chassisGroup = new THREE.Group();

  public readonly bodyShellGroup = new THREE.Group();
  public readonly cockpitGroup = new THREE.Group();

  public readonly hoodAssemblyGroup = new THREE.Group();
  public readonly hoodPivot = new THREE.Group();
  public readonly frontFasciaGroup = new THREE.Group();
  public readonly roofGlassGroup = new THREE.Group();
  public readonly fendersLeftGroup = new THREE.Group();
  public readonly fendersRightGroup = new THREE.Group();
  public readonly rearWingAssemblyGroup = new THREE.Group();
  public readonly rearDiffuserGroup = new THREE.Group();
  public readonly doorAssemblyL = new THREE.Group();
  public readonly doorAssemblyR = new THREE.Group();
  public readonly doorPivotL = new THREE.Group();
  public readonly doorPivotR = new THREE.Group();

  public readonly chassisFrameGroup = new THREE.Group();
  public readonly engineGroup = new THREE.Group();
  public readonly drivetrainGroup = new THREE.Group();
  public readonly suspensionGroup = new THREE.Group();
  public readonly electricalGroup = new THREE.Group();

  // Shared PBR Materials
  protected paintTextures: AutomotivePaintTextures;
  protected carbonSet: CarbonTextureSet;
  protected paintMat: THREE.MeshPhysicalMaterial;
  protected roofMat: THREE.MeshPhysicalMaterial;
  protected carbonMat: THREE.MeshPhysicalMaterial;
  protected glassMat: THREE.MeshPhysicalMaterial;
  protected clearLensMat: THREE.MeshPhysicalMaterial;
  protected glossBlackMat: THREE.MeshPhysicalMaterial;
  protected chromeMat: THREE.MeshPhysicalMaterial;
  protected shutlineMat: THREE.MeshStandardMaterial;
  protected intercoolerMat: THREE.MeshStandardMaterial;
  protected darkTrimMat: THREE.MeshStandardMaterial;
  protected matteBlackMat: THREE.MeshStandardMaterial;
  protected honeycombMat: THREE.MeshStandardMaterial;
  protected wheelMat: THREE.MeshStandardMaterial;
  protected wheelLipMat: THREE.MeshStandardMaterial;
  protected caliperMat: THREE.MeshStandardMaterial;
  protected exhaustRingMat: THREE.MeshPhysicalMaterial;
  protected drlMat: THREE.MeshStandardMaterial;
  protected brakeLightMat: THREE.MeshStandardMaterial;
  protected brakeCoreMat: THREE.MeshStandardMaterial;
  protected projectorCoreMat: THREE.MeshStandardMaterial;
  protected frontRotorMat!: THREE.MeshStandardMaterial;
  protected rearRotorMat!: THREE.MeshStandardMaterial;

  protected castAlumMat: THREE.MeshStandardMaterial;
  protected polishedAlumMat: THREE.MeshStandardMaterial;
  protected engineAccentMat: THREE.MeshStandardMaterial;
  protected anodizedGoldMat: THREE.MeshStandardMaterial;
  protected titaniumMat: THREE.MeshStandardMaterial;
  protected steelMat: THREE.MeshStandardMaterial;

  // Inspection materials
  private wireframeHullMat: THREE.MeshStandardMaterial;
  private cadEdgeMat: THREE.LineBasicMaterial;
  private xrayGhostMat: THREE.ShaderMaterial;
  private xrayEngineMat: THREE.MeshStandardMaterial;
  private xraySuspensionMat: THREE.MeshStandardMaterial;
  private xrayDrivetrainMat: THREE.MeshStandardMaterial;
  private xrayElectricalMat: THREE.MeshStandardMaterial;

  private trackedMeshes: TrackedMeshRecord[] = [];
  private cadEdgesBuilt = false;
  protected explodeTargets: ExplodeTarget[] = [];
  protected calloutAnchors: CalloutAnchorSpec[] = [];

  // Dynamic assemblies
  protected wheels: WheelAssembly[] = [];
  protected suspensionRigs: SuspensionVisualRig[] = [];
  protected steerWheelGroup!: THREE.Group;
  private clusterCanvas!: HTMLCanvasElement;
  private clusterCtx!: CanvasRenderingContext2D;
  private clusterTex!: THREE.CanvasTexture;
  protected wingLowGroup = new THREE.Group();
  protected wingSwanGroup = new THREE.Group();
  protected wingDualGroup = new THREE.Group();
  protected rollCageGroup = new THREE.Group();
  protected centerLockMeshes: THREE.Mesh[] = [];
  protected lugNutGroups: THREE.Group[] = [];
  protected accentBladeMeshes: THREE.Mesh[] = [];
  protected flameMeshes: THREE.Mesh[] = [];
  private headlightBeamMeshes: THREE.Mesh[] = [];
  private headlightBeamMats: THREE.ShaderMaterial[] = [];
  private headSpotCenter?: THREE.SpotLight;
  private exhaustFlashLight?: THREE.PointLight;
  protected frontPlateMat?: THREE.MeshBasicMaterial;
  protected rearPlateMat?: THREE.MeshBasicMaterial;
  private contactShadowMesh?: THREE.Mesh;

  protected readonly layout: SupercarLayoutConfig;

  // Motion & inspection animation state
  private baseRideHeight = 0;
  private targetRideHeight = 0;
  private currentPaintColor = new THREE.Color('#EDF0F5');
  private targetPaintColor = new THREE.Color('#EDF0F5');
  private isRoofCarbon = false;
  private headlightsOn = true;
  private driveLightsActive = false;
  private headlightFlashTimer = 0;
  private currentBrakeIntensity = 0;
  private frontBrakeHeat = 0;
  private rearBrakeHeat = 0;
  private thermalColorTemp = new THREE.Color();

  private hoodOpen = false;
  private hoodAngle = 0;
  private doorsOpen = false;
  private doorAngle = 0;
  private airOut = false;
  private airOutProgress = 0;

  private explodedTarget = false;
  private explodeLinearT = 0;
  private explodeEased = 0;

  private targetViewMode: VehicleViewMode = 'showcase';
  private activeVisualMode: VehicleViewMode = 'showcase';
  private modeFadeAlpha = 1;

  constructor(
    layout: SupercarLayoutConfig,
    initialPaint: PaintOption,
    initialTrim: TrimOption
  ) {
    this.layout = layout;
    this.paintTextures = createAutomotivePaintTextures();
    this.carbonSet = createCarbonTextures(10, 10);

    const attachAutomotivePaintDepthShader = (mat: THREE.MeshPhysicalMaterial) => {
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
          // Underside crevice AO + clearcoat Fresnel color-flop for richer 3D bodywork depth
          vec3 paintWorldN = (vec4(geometryNormal, 0.0) * viewMatrix).xyz;
          paintWorldN /= max(length(paintWorldN), 0.0001);
          float undersideAO = mix(0.62, 1.0, smoothstep(-0.45, 0.28, paintWorldN.y));
          reflectedLight.indirectDiffuse *= undersideAO;
          reflectedLight.indirectSpecular *= mix(0.75, 1.0, smoothstep(-0.55, 0.15, paintWorldN.y));
          float ndotvPaint = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
          float fresnelFlop = pow(max(1.0 - ndotvPaint, 0.0001), 3.4);
          reflectedLight.indirectSpecular *= (1.0 + fresnelFlop * 0.10);
          reflectedLight.directDiffuse *= (0.94 + 0.06 * ndotvPaint);`
        );
      };
    };

    this.paintMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPaint.hex),
      metalness: initialPaint.metalness,
      roughness: initialPaint.roughness,
      roughnessMap: this.paintTextures.flakeRoughnessMap,
      normalMap: this.paintTextures.flakeNormalMap,
      normalScale: new THREE.Vector2(0.115, 0.115),
      clearcoat: initialPaint.clearcoat,
      clearcoatRoughness: Math.max(0.065, initialPaint.clearcoatRoughness),
      clearcoatNormalMap: this.paintTextures.clearcoatNormalMap,
      clearcoatNormalScale: new THREE.Vector2(0.028, 0.028),
      iridescence: initialPaint.iridescence ?? 0,
      iridescenceIOR: initialPaint.iridescenceIOR ?? 1.3,
      envMapIntensity: 1.22,
    });
    attachAutomotivePaintDepthShader(this.paintMat);
    this.roofMat = this.paintMat.clone();
    attachAutomotivePaintDepthShader(this.roofMat);

    this.carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: this.carbonSet.map,
      normalMap: this.carbonSet.normalMap,
      normalScale: new THREE.Vector2(0.88, 0.88),
      roughnessMap: this.carbonSet.roughnessMap,
      metalness: 0.24,
      roughness: 0.86,
      clearcoat: 0.98,
      clearcoatRoughness: 0.05,
      clearcoatNormalMap: this.paintTextures.clearcoatNormalMap,
      clearcoatNormalScale: new THREE.Vector2(0.022, 0.022),
      envMapIntensity: 1.38,
    });

    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x090e16,
      metalness: 0.12,
      roughness: 0.04,
      transparent: true,
      opacity: 0.72,
      clearcoat: 0.9,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.55,
    });

    // Ultra-glossy clear outer polycarbonate optical lens dome for headlights & taillights
    this.clearLensMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbe9ff,
      metalness: 0.05,
      roughness: 0.03,
      transparent: true,
      opacity: 0.26,
      clearcoat: 0.95,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.65,
      depthWrite: false,
    });

    this.glossBlackMat = new THREE.MeshPhysicalMaterial({
      color: 0x090b10,
      metalness: 0.34,
      roughness: 0.07,
      clearcoat: 1.0,
      clearcoatRoughness: 0.035,
      envMapIntensity: 1.6,
    });

    this.chromeMat = new THREE.MeshPhysicalMaterial({
      color: 0xdce4f0,
      metalness: 0.98,
      roughness: 0.06,
      clearcoat: 0.5,
      envMapIntensity: 2.1,
    });

    this.shutlineMat = new THREE.MeshStandardMaterial({
      color: 0x040508,
      metalness: 0.05,
      roughness: 0.95,
    });

    const icTex = createIntercoolerCoreTextures();
    this.intercoolerMat = new THREE.MeshStandardMaterial({
      map: icTex.map,
      bumpMap: icTex.bumpMap,
      bumpScale: 0.008,
      metalness: 0.86,
      roughness: 0.28,
      envMapIntensity: 1.4,
    });

    this.darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x161920,
      metalness: 0.34,
      roughness: 0.38,
      envMapIntensity: 1.1,
    });

    this.matteBlackMat = new THREE.MeshStandardMaterial({
      color: 0x080a0f,
      metalness: 0.12,
      roughness: 0.84,
    });

    const hcTex = createHoneycombGrilleTexture();
    this.honeycombMat = new THREE.MeshStandardMaterial({
      map: hcTex,
      color: 0x262d3a,
      alphaTest: 0.32,
      transparent: true,
      side: THREE.DoubleSide,
      metalness: 0.52,
      roughness: 0.44,
    });

    this.wheelMat = new THREE.MeshStandardMaterial({
      color: initialTrim.visual.wheelColor,
      metalness: 0.86,
      roughness: 0.24,
      envMapIntensity: 1.35,
    });
    this.wheelLipMat = new THREE.MeshStandardMaterial({
      color: initialTrim.visual.wheelLipColor,
      metalness: 0.92,
      roughness: 0.16,
      envMapIntensity: 1.5,
    });
    this.caliperMat = new THREE.MeshStandardMaterial({
      color: initialTrim.visual.caliperColor,
      metalness: 0.45,
      roughness: 0.24,
    });
    this.exhaustRingMat = new THREE.MeshPhysicalMaterial({
      color: 0xc0c8d2,
      metalness: 0.95,
      roughness: 0.16,
      iridescence: 0,
      iridescenceIOR: 1.45,
      envMapIntensity: 1.7,
    });

    this.drlMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe6f2ff,
      emissiveIntensity: 3.2,
      roughness: 0.1,
    });
    this.projectorCoreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xd4e8ff,
      emissiveIntensity: 3.0,
      roughness: 0.06,
    });
    this.brakeLightMat = new THREE.MeshStandardMaterial({
      color: 0x5c080c,
      emissive: 0xff1c24,
      emissiveIntensity: 2.0,
      roughness: 0.14,
    });
    this.brakeCoreMat = new THREE.MeshStandardMaterial({
      color: 0xff3b3b,
      emissive: 0xff4538,
      emissiveIntensity: 1.2,
      roughness: 0.1,
    });

    this.castAlumMat = new THREE.MeshStandardMaterial({
      color: 0x8f98a6,
      metalness: 0.78,
      roughness: 0.42,
    });
    this.polishedAlumMat = new THREE.MeshStandardMaterial({
      color: 0xd4dce6,
      metalness: 0.94,
      roughness: 0.16,
    });
    this.engineAccentMat = new THREE.MeshStandardMaterial({
      color: layout.engineAccentHex ?? 0xc91e28,
      metalness: 0.38,
      roughness: 0.36,
    });
    this.anodizedGoldMat = new THREE.MeshStandardMaterial({
      color: 0xd9a132,
      metalness: 0.85,
      roughness: 0.24,
    });
    this.titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4b4,
      metalness: 0.92,
      roughness: 0.22,
    });
    this.steelMat = new THREE.MeshStandardMaterial({
      color: 0x454d59,
      metalness: 0.86,
      roughness: 0.34,
    });

    // Inspection materials
    this.wireframeHullMat = new THREE.MeshStandardMaterial({
      color: 0x0b101b,
      roughness: 0.72,
      metalness: 0.18,
      transparent: true,
      opacity: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    this.cadEdgeMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.xrayGhostMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0x52c7ff) },
        uOpacity: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float ndotv = clamp(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.4);
          float alpha = (0.04 + fresnel * 0.56) * uOpacity;
          gl_FragColor = vec4(uColor * (0.65 + fresnel * 1.15), alpha);
        }
      `,
    });
    this.xrayEngineMat = new THREE.MeshStandardMaterial({
      color: 0xff7a1a,
      emissive: 0xff6200,
      emissiveIntensity: 1.55,
      roughness: 0.35,
      metalness: 0.5,
    });
    this.xraySuspensionMat = new THREE.MeshStandardMaterial({
      color: 0xf5b324,
      emissive: 0xe69500,
      emissiveIntensity: 1.45,
      roughness: 0.35,
      metalness: 0.6,
    });
    this.xrayDrivetrainMat = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x2563eb,
      emissiveIntensity: 1.2,
      roughness: 0.35,
      metalness: 0.65,
    });
    this.xrayElectricalMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.65,
      roughness: 0.3,
      metalness: 0.4,
    });

    // Scene hierarchy
    this.root.add(this.chassisGroup);
    this.chassisGroup.add(
      this.bodyShellGroup,
      this.cockpitGroup,
      this.chassisFrameGroup,
      this.engineGroup,
      this.drivetrainGroup,
      this.suspensionGroup,
      this.electricalGroup
    );
    this.bodyShellGroup.add(
      this.hoodAssemblyGroup,
      this.frontFasciaGroup,
      this.roofGlassGroup,
      this.fendersLeftGroup,
      this.fendersRightGroup,
      this.rearWingAssemblyGroup,
      this.rearDiffuserGroup,
      this.doorAssemblyL,
      this.doorAssemblyR
    );

    this.hoodPivot.position.set(...layout.hoodHingePos);
    this.hoodAssemblyGroup.add(this.hoodPivot);

    const [dx, dy, dz] = layout.doorHingePos;
    this.doorPivotL.position.set(dx, dy, dz);
    this.doorPivotR.position.set(-dx, dy, dz);
    this.doorAssemblyL.add(this.doorPivotL);
    this.doorAssemblyR.add(this.doorPivotR);

    // Build shared systems + car-specific abstract hooks
    this.buildContactShadow();
    this.buildChassisFrame();
    this.buildSuspensionCorners();
    this.buildWheelsAndBrakes();
    this.buildCockpitInterior();
    this.buildBodyAndExterior();
    this.buildWheelWellLiners();
    this.buildEngineBay();
    this.buildExhaustAndFlames();
    this.buildRearWings();
    this.buildLicensePlates();
    this.buildDriveHeadlightsAndBackfireLight();

    this.indexMeshesForInspection();
    this.registerExplodeTargetsAndCallouts();

    this.applyPaint(initialPaint, true);
    this.applyTrim(initialTrim);
  }

  /** Subclasses build their sculpted lofted body, fenders, doors, hood/deck, lights, grille, and aero. */
  protected abstract buildBodyAndExterior(): void;

  /** Subclasses build their bespoke procedural engine bay inside `this.engineGroup`. */
  protected abstract buildEngineBay(): void;

  /** Subclasses provide custom 3D callout metadata for Exploded Blueprint View. */
  protected abstract getCustomCalloutSpecs(): CalloutAnchorSpec[];

  /**
   * Adds dark matte curved wheel-well inner tubs behind every wheel so stance and wheel arches
   * always exhibit deep physical recess shadowing instead of exposed hull sides.
   */
  private buildWheelWellLiners() {
    const wellLinerMat = new THREE.MeshStandardMaterial({
      color: 0x06080c,
      roughness: 0.94,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    for (const spec of this.layout.wheelSpecs) {
      const side = spec.isLeft ? 1 : -1;
      const linerR = spec.radius + 0.026;
      const linerGeo = new THREE.CylinderGeometry(
        linerR,
        linerR,
        spec.width + 0.08,
        28,
        1,
        true,
        -0.08,
        Math.PI + 0.16
      );
      const liner = new THREE.Mesh(linerGeo, wellLinerMat);
      liner.rotation.z = Math.PI / 2;
      liner.position.set(side * (Math.abs(spec.x) - 0.06), spec.radius + 0.006, spec.z);
      liner.userData.skipCadEdges = true;
      this.bodyShellGroup.add(liner);

      // Deep inner wheel-house backing disc blocking any see-through light gaps
      const innerWall = new THREE.Mesh(new THREE.CircleGeometry(linerR * 0.98, 22), wellLinerMat);
      innerWall.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      innerWall.position.set(
        side * (Math.abs(spec.x) - spec.width * 0.5 - 0.06),
        spec.radius + 0.006,
        spec.z
      );
      innerWall.userData.skipCadEdges = true;
      this.bodyShellGroup.add(innerWall);
    }
  }

  /**
   * Builds a multi-layer recessed automotive air intake:
   * beveled carbon/gloss outer frame + deep dark duct recess + visible brushed-aluminum radiator/intercooler
   * behind see-through alpha-tested honeycomb mesh.
   */
  protected addRecessedIntake(
    parent: THREE.Object3D,
    opts: {
      width: number;
      height: number;
      depth?: number;
      position: [number, number, number];
      rotation?: [number, number, number];
      frameMat?: THREE.Material;
      showCore?: boolean;
      horizontalBlade?: boolean;
      bladeMat?: THREE.Material;
    }
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(...opts.position);
    if (opts.rotation) grp.rotation.set(...opts.rotation);

    const w = opts.width;
    const h = opts.height;
    const d = opts.depth ?? 0.12;
    const border = Math.min(0.024, Math.min(w, h) * 0.14);

    // Outer beveled intake surround bezel with true punched-out center opening
    const outer = new THREE.Shape();
    outer.moveTo(-w * 0.5, -h * 0.5);
    outer.lineTo(w * 0.5, -h * 0.5);
    outer.lineTo(w * 0.5, h * 0.5);
    outer.lineTo(-w * 0.5, h * 0.5);
    outer.closePath();

    const hole = new THREE.Path();
    hole.moveTo(-w * 0.5 + border, -h * 0.5 + border);
    hole.lineTo(w * 0.5 - border, -h * 0.5 + border);
    hole.lineTo(w * 0.5 - border, h * 0.5 - border);
    hole.lineTo(-w * 0.5 + border, h * 0.5 - border);
    hole.closePath();
    outer.holes.push(hole);

    const bezelGeo = new THREE.ExtrudeGeometry(outer, {
      depth: d * 0.45,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    bezelGeo.translate(0, 0, -d * 0.45);
    const bezel = new THREE.Mesh(bezelGeo, opts.frameMat ?? this.carbonMat);
    bezel.castShadow = true;
    grp.add(bezel);

    // Deep matte-black internal air duct recess cavity
    const cavity = new THREE.Mesh(
      new THREE.BoxGeometry(w - border * 1.4, h - border * 1.4, d),
      this.matteBlackMat
    );
    cavity.position.z = -d * 0.55;
    cavity.userData.skipCadEdges = true;
    grp.add(cavity);

    // Visible recessed brushed-aluminum bar-and-plate radiator / intercooler core
    if (opts.showCore !== false) {
      const core = new THREE.Mesh(
        new THREE.PlaneGeometry(w - border * 2.2, h - border * 2.2),
        this.intercoolerMat
      );
      core.position.z = -d * 0.36;
      core.userData.skipCadEdges = true;
      grp.add(core);
    }

    // See-through alpha-tested motorsport honeycomb grille sitting in front of the core
    const meshPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(w - border * 1.8, h - border * 1.8),
      this.honeycombMat
    );
    meshPlane.position.z = -0.006;
    meshPlane.userData.skipCadEdges = true;
    grp.add(meshPlane);

    // Optional horizontal aerodynamic splitter vane across the intake mouth
    if (opts.horizontalBlade) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(w - border, 0.018, d * 0.5),
        opts.bladeMat ?? this.paintMat
      );
      blade.position.z = -d * 0.14;
      grp.add(blade);
    }

    parent.add(grp);
    return grp;
  }

  /**
   * Builds a high-craft contoured door panel inside `doorPivotL` / `doorPivotR` with:
   * - Sculpted beveled outer painted skin + inner Alcantara door card + armrest
   * - Flush gloss-black exterior door handle + dark perimeter shutline trim
   * - Swept gloss-black aero mirror stalk + teardrop carbon/painted mirror cap + chrome mirror glass
   */
  protected addSculptedDoor(
    side: 1 | -1,
    opts: {
      length: number;
      height: number;
      bulge?: number;
      yOffset?: number;
      mirrorY?: number;
      mirrorZ?: number;
      mirrorPainted?: boolean;
      lowerAeroBlade?: boolean;
      bladeHeight?: number;
    }
  ) {
    const pivot = side > 0 ? this.doorPivotL : this.doorPivotR;
    const yOff = opts.yOffset ?? 0.02;

    const doorGeo = createSculptedDoorGeometry(opts.length, opts.height, side, opts.bulge ?? 0.048);
    const doorMesh = new THREE.Mesh(doorGeo, this.paintMat);
    doorMesh.position.set(0, yOff, 0);
    doorMesh.castShadow = true;
    doorMesh.receiveShadow = true;
    pivot.add(doorMesh);

    // Inner matte Alcantara door trim card + contoured armrest
    const innerCard = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, opts.height * 0.84, opts.length * 0.88),
      this.matteBlackMat
    );
    innerCard.position.set(-side * 0.11, yOff, -opts.length * 0.5);
    pivot.add(innerCard);

    const armrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.055, opts.length * 0.52),
      this.carbonMat
    );
    armrest.position.set(-side * 0.125, yOff - 0.02, -opts.length * 0.48);
    pivot.add(armrest);

    // Recessed gloss-black aero door handle + dark shutline contour along top/rear door edges
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.14), this.glossBlackMat);
    handle.position.set(side * 0.022, yOff + opts.height * 0.28, -opts.length * 0.78);
    pivot.add(handle);

    const rearShutline = createPanelShutlineMesh(
      [
        new THREE.Vector3(side * 0.015, yOff - opts.height * 0.48, -opts.length - 0.008),
        new THREE.Vector3(side * 0.036, yOff, -opts.length - 0.008),
        new THREE.Vector3(-side * 0.032, yOff + opts.height * 0.48, -opts.length - 0.008),
      ],
      this.shutlineMat,
      0.0045,
      10
    );
    pivot.add(rearShutline);

    if (opts.lowerAeroBlade) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.085, opts.bladeHeight ?? 0.09, opts.length * 0.84),
        this.carbonMat
      );
      blade.position.set(side * 0.042, yOff - opts.height * 0.34, -opts.length * 0.52);
      blade.castShadow = true;
      pivot.add(blade);
    }

    // Swept aerodynamic mirror stalk + LatheGeometry teardrop housing + chrome glass
    const mY = opts.mirrorY ?? yOff + opts.height * 0.52;
    const mZ = opts.mirrorZ ?? -0.18;
    const stalk = createPipeMesh(
      [
        new THREE.Vector3(-side * 0.02, mY - 0.03, mZ + 0.03),
        new THREE.Vector3(side * 0.055, mY + 0.015, mZ),
        new THREE.Vector3(side * 0.115, mY + 0.045, mZ - 0.02),
      ],
      0.015,
      this.glossBlackMat,
      10,
      8
    );
    pivot.add(stalk);

    const mirrorHousing = new THREE.Group();
    mirrorHousing.position.set(side * 0.135, mY + 0.055, mZ - 0.025);
    mirrorHousing.rotation.y = -side * 0.16;
    mirrorHousing.rotation.z = side * 0.06;

    const cap = new THREE.Mesh(
      createTeardropMirrorGeometry(),
      opts.mirrorPainted ? this.paintMat : this.carbonMat
    );
    cap.castShadow = true;
    mirrorHousing.add(cap);

    const mirrorGlass = new THREE.Mesh(new THREE.CircleGeometry(0.044, 18), this.chromeMat);
    mirrorGlass.scale.set(1.4, 0.76, 1);
    mirrorGlass.rotation.y = Math.PI;
    mirrorGlass.position.set(0, -0.002, -0.068);
    mirrorGlass.userData.skipCadEdges = true;
    mirrorHousing.add(mirrorGlass);
    pivot.add(mirrorHousing);
  }

  /**
   * Builds contoured greenhouse architectural framing inside `roofGlassGroup`:
   * sculpted curved lofted roof cap, gloss-black A-pillars, painted C-pillars, window moldings & wipers.
   */
  protected addGreenhouseDetails(opts: {
    roofStations: ZStation[];
    aPillar: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    cPillar: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    wiperY: number;
    wiperZ: number;
    cPillarPainted?: boolean;
  }) {
    const roofGeo = buildSymmetricLoft(opts.roofStations, 24);
    const roofMesh = new THREE.Mesh(roofGeo, this.roofMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    this.roofGlassGroup.add(roofMesh);

    for (const side of [-1, 1]) {
      const aPts = opts.aPillar.map((p) => new THREE.Vector3(p.x * side, p.y, p.z));
      const aPillar = createPipeMesh(aPts, 0.027, this.glossBlackMat, 14, 10);
      this.roofGlassGroup.add(aPillar);

      const cPts = opts.cPillar.map((p) => new THREE.Vector3(p.x * side, p.y, p.z));
      const cPillar = createPipeMesh(
        cPts,
        0.04,
        opts.cPillarPainted !== false ? this.paintMat : this.glossBlackMat,
        14,
        10
      );
      this.roofGlassGroup.add(cPillar);

      // Sleek black rubber side-window trim rail connecting A-pillar top to C-pillar top
      const rail = createPipeMesh(
        [
          aPts[2],
          new THREE.Vector3(
            (aPts[2].x + cPts[0].x) * 0.5,
            Math.max(aPts[2].y, cPts[0].y) + 0.02,
            (aPts[2].z + cPts[0].z) * 0.5
          ),
          cPts[0],
        ],
        0.014,
        this.glossBlackMat,
        10,
        8
      );
      this.roofGlassGroup.add(rail);
    }

    // Twin aerodynamic front windshield wipers resting at the base of the windshield
    const wipers = [
      { px: -0.05, tx: -0.5, pz: opts.wiperZ, tz: opts.wiperZ - 0.1 },
      { px: 0.42, tx: -0.02, pz: opts.wiperZ - 0.01, tz: opts.wiperZ - 0.11 },
    ];
    for (const w of wipers) {
      const arm = createPipeMesh(
        [
          new THREE.Vector3(w.px, opts.wiperY, w.pz),
          new THREE.Vector3((w.px + w.tx) * 0.5, opts.wiperY + 0.032, (w.pz + w.tz) * 0.5 + 0.015),
          new THREE.Vector3(w.tx, opts.wiperY + 0.055, w.tz),
        ],
        0.0055,
        this.glossBlackMat,
        8,
        6
      );
      arm.userData.skipCadEdges = true;
      this.roofGlassGroup.add(arm);
    }
  }

  private buildContactShadow() {
    const tex = createContactShadowTexture();
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 5.7), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0.008;
    plane.userData.skipInspection = true;
    this.contactShadowMesh = plane;
    this.root.add(plane);
  }

  private buildChassisFrame() {
    const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.045, 3.65), this.carbonMat);
    floorPan.position.set(0, 0.21, 0.02);
    floorPan.userData.xrayCategory = 'drivetrain';
    this.chassisFrameGroup.add(floorPan);

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 3.8), this.steelMat);
      rail.position.set(side * 0.62, 0.26, 0.02);
      rail.userData.xrayCategory = 'drivetrain';
      this.chassisFrameGroup.add(rail);
    }

    // Center driveshaft & cooling lines
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 2.35, 12),
      this.polishedAlumMat
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0.3, 0);
    shaft.userData.xrayCategory = 'drivetrain';
    this.drivetrainGroup.add(shaft);

    const trans = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.72), this.castAlumMat);
    trans.position.set(
      0,
      0.34,
      this.layout.engineLayout === 'front' ? -1.18 : this.layout.engineLayout === 'mid' ? -1.42 : -1.05
    );
    trans.userData.xrayCategory = 'drivetrain';
    this.drivetrainGroup.add(trans);

    // Front radiator & twin cooling hoses (Electrical/Cooling X-Ray category)
    const rad = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.38, 0.08), this.polishedAlumMat);
    rad.position.set(0, 0.42, 1.92);
    rad.userData.xrayCategory = 'electrical';
    this.electricalGroup.add(rad);

    for (const side of [-1, 1]) {
      const pipe = createPipeMesh(
        [
          new THREE.Vector3(side * 0.44, 0.44, 1.88),
          new THREE.Vector3(side * 0.56, 0.38, 1.1),
          new THREE.Vector3(side * 0.48, 0.38, 0.1),
          new THREE.Vector3(side * 0.42, 0.42, -0.9),
        ],
        0.024,
        this.titaniumMat,
        18,
        8
      );
      pipe.userData.xrayCategory = 'electrical';
      this.electricalGroup.add(pipe);
    }
  }

  private buildSuspensionCorners() {
    const springGeo = createHelicalSpringGeometry(0.044, 0.011, 0.3, 6.5);
    const damperGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.38, 10);
    const armGeo = new THREE.BoxGeometry(0.36, 0.032, 0.065);
    const tieGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8);
    tieGeo.rotateZ(Math.PI / 2);
    const uprightGeo = new THREE.BoxGeometry(0.08, 0.24, 0.12);

    for (const spec of this.layout.wheelSpecs) {
      const side = spec.isLeft ? 1 : -1;
      const corner = new THREE.Group();
      corner.position.set(side * (Math.abs(spec.x) - 0.18), spec.radius, spec.z);

      const springMesh = new THREE.Mesh(springGeo, this.anodizedGoldMat);
      springMesh.position.set(-side * 0.04, 0.18, 0);
      springMesh.rotation.z = side * 0.14;
      springMesh.userData.xrayCategory = 'suspension';
      corner.add(springMesh);

      const damper = new THREE.Mesh(damperGeo, this.polishedAlumMat);
      damper.position.copy(springMesh.position);
      damper.rotation.copy(springMesh.rotation);
      damper.userData.xrayCategory = 'suspension';
      corner.add(damper);

      const armPivot = new THREE.Group();
      armPivot.position.set(-side * 0.22, -0.06, 0);
      const arm = new THREE.Mesh(armGeo, this.castAlumMat);
      arm.position.set(side * 0.18, 0, 0);
      arm.userData.xrayCategory = 'suspension';
      armPivot.add(arm);
      corner.add(armPivot);

      const tieRodPivot = new THREE.Group();
      tieRodPivot.position.set(-side * 0.22, 0.02, 0.08);
      const tie = new THREE.Mesh(tieGeo, this.steelMat);
      tie.position.set(side * 0.17, 0, 0);
      tie.userData.xrayCategory = 'suspension';
      tieRodPivot.add(tie);
      corner.add(tieRodPivot);

      const uprightMesh = new THREE.Mesh(uprightGeo, this.castAlumMat);
      uprightMesh.position.set(side * 0.08, 0, 0);
      uprightMesh.userData.xrayCategory = 'suspension';
      corner.add(uprightMesh);

      this.suspensionGroup.add(corner);
      this.suspensionRigs.push({
        side,
        springMesh,
        springBaseY: springMesh.position.y,
        armPivot,
        uprightMesh,
        uprightBaseY: uprightMesh.position.y,
        tieRodPivot,
      });
    }
  }

  private buildWheelsAndBrakes() {
    const tireTreadTex = createTireTreadTextures();
    const tireSidewallTex = createTireSidewallTextures();
    const brakeRotorTex = createBrakeRotorTextures();

    const tireTreadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tireTreadTex.map,
      normalMap: tireTreadTex.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      bumpMap: tireTreadTex.bumpMap,
      bumpScale: 0.008,
      roughnessMap: tireTreadTex.roughnessMap,
      roughness: 0.96,
      metalness: 0.04,
      envMapIntensity: 0.75,
    });
    const sidewallMat = new THREE.MeshStandardMaterial({
      map: tireSidewallTex.map,
      roughnessMap: tireSidewallTex.roughnessMap,
      bumpMap: tireSidewallTex.bumpMap,
      bumpScale: 0.0035,
      roughness: 0.95,
      metalness: 0.04,
      envMapIntensity: 0.7,
    });

    this.frontRotorMat = new THREE.MeshStandardMaterial({
      map: brakeRotorTex.map,
      normalMap: brakeRotorTex.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: brakeRotorTex.roughnessMap,
      emissiveMap: brakeRotorTex.emissiveMap,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
      metalness: 0.88,
      roughness: 0.85,
      envMapIntensity: 1.35,
    });
    this.rearRotorMat = this.frontRotorMat.clone();

    const centerLockMat = new THREE.MeshStandardMaterial({
      color: 0xd91c28,
      metalness: 0.65,
      roughness: 0.22,
    });
    const lugNutMat = new THREE.MeshStandardMaterial({
      color: 0xcfd6e2,
      metalness: 0.94,
      roughness: 0.16,
    });

    for (const spec of this.layout.wheelSpecs) {
      const knuckle = new THREE.Group();
      knuckle.position.set(spec.x, spec.radius, spec.z);

      const camberGroup = new THREE.Group();
      camberGroup.rotation.z = spec.camber;
      knuckle.add(camberGroup);

      const spinGroup = new THREE.Group();
      camberGroup.add(spinGroup);

      const outDir = spec.isLeft ? 1 : -1;

      const tireMesh = new THREE.Mesh(createTireGeometry(spec.radius, spec.width), tireTreadMat);
      tireMesh.castShadow = true;
      tireMesh.receiveShadow = true;
      spinGroup.add(tireMesh);

      const sidewallDisc = new THREE.Mesh(
        new THREE.RingGeometry(spec.radius * 0.675, spec.radius * 0.96, 40),
        sidewallMat
      );
      sidewallDisc.userData.skipCadEdges = true;
      sidewallDisc.rotation.y = outDir > 0 ? Math.PI / 2 : -Math.PI / 2;
      sidewallDisc.position.x = outDir * (spec.width * 0.495);
      spinGroup.add(sidewallDisc);

      // Deep-dish concave forged barrel, stepped outer lip & dark inner drum
      const rimR = spec.radius * 0.695;
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR, rimR, spec.width * 0.88, 36, 1, true),
        this.wheelLipMat
      );
      barrel.rotation.z = Math.PI / 2;
      spinGroup.add(barrel);

      const innerBarrel = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR * 0.94, rimR * 0.94, spec.width * 0.82, 28, 1, true),
        this.matteBlackMat
      );
      innerBarrel.rotation.z = Math.PI / 2;
      innerBarrel.userData.skipCadEdges = true;
      spinGroup.add(innerBarrel);

      const outerLip = new THREE.Mesh(
        new THREE.TorusGeometry(rimR * 0.99, 0.016, 12, 40),
        this.wheelLipMat
      );
      outerLip.rotation.y = Math.PI / 2;
      outerLip.position.x = outDir * (spec.width * 0.44);
      spinGroup.add(outerLip);

      const stepLip = new THREE.Mesh(
        new THREE.TorusGeometry(rimR * 0.935, 0.01, 10, 36),
        this.wheelMat
      );
      stepLip.rotation.y = Math.PI / 2;
      stepLip.position.x = outDir * (spec.width * 0.37);
      spinGroup.add(stepLip);

      // Deep-Concave Sculpted Tapered 5-Y Split Forged Motorsport Spokes!
      const spokeCount = 5;
      const spokeLen = rimR * 0.78;
      const spokeGeo = createTaperedSpokeGeometry(spokeLen, 0.025, 0.015, 0.022);
      const hubX = outDir * (spec.width * 0.21);
      const outerX = outDir * (spec.width * 0.375);
      const dishAngle = Math.atan2(outerX - hubX, spokeLen);

      for (let s = 0; s < spokeCount; s++) {
        const baseA = (s / spokeCount) * Math.PI * 2;
        for (const spread of [-0.155, 0.155]) {
          const spokePivot = new THREE.Group();
          spokePivot.rotation.x = baseA + spread;
          const spoke = new THREE.Mesh(spokeGeo, this.wheelMat);
          spoke.position.set(hubX, 0.052, 0);
          // Dish each spoke outward from the deep-set center hub to the stepped barrel rim!
          spoke.rotation.z = -dishAngle;
          spoke.castShadow = true;
          spokePivot.add(spoke);
          spinGroup.add(spokePivot);
        }
      }

      // Recessed center hub + floating hardware ring + center-lock nut / 5 titanium lug nuts
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.082, 0.075, 24),
        this.wheelMat
      );
      hub.rotation.z = Math.PI / 2;
      hub.position.x = outDir * (spec.width * 0.22);
      spinGroup.add(hub);

      const clNut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.04, 0.036, 6),
        centerLockMat
      );
      clNut.rotation.z = Math.PI / 2;
      clNut.position.x = outDir * (spec.width * 0.295);
      spinGroup.add(clNut);
      this.centerLockMeshes.push(clNut);

      const lugGrp = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const la = (k / 5) * Math.PI * 2;
        const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.028, 6), lugNutMat);
        lug.rotation.z = Math.PI / 2;
        lug.position.set(outDir * (spec.width * 0.285), Math.cos(la) * 0.048, Math.sin(la) * 0.048);
        lugGrp.add(lug);
      }
      spinGroup.add(lugGrp);
      this.lugNutGroups.push(lugGrp);

      // Cross-drilled thermal brake rotor + billet rotor hat + curved 6-piston monoblock caliper!
      const rotorRadius = spec.isFront ? 0.198 : 0.184;
      const rotor = new THREE.Mesh(
        new THREE.CylinderGeometry(rotorRadius, rotorRadius, 0.028, 32),
        spec.isFront ? this.frontRotorMat : this.rearRotorMat
      );
      rotor.rotation.z = Math.PI / 2;
      rotor.position.x = outDir * 0.035;
      rotor.userData.xrayCategory = 'suspension';
      spinGroup.add(rotor);

      const rotorHat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.102, 0.044, 20),
        this.darkTrimMat
      );
      rotorHat.rotation.z = Math.PI / 2;
      rotorHat.position.x = outDir * 0.042;
      rotorHat.userData.xrayCategory = 'suspension';
      spinGroup.add(rotorHat);

      const caliperGeo = createSculptedCaliperGeometry(
        rotorRadius * 0.66,
        rotorRadius * 1.07,
        0.078,
        spec.isFront ? 0.94 : 0.8
      );
      const caliper = new THREE.Mesh(caliperGeo, this.caliperMat);
      caliper.userData.xrayCategory = 'suspension';
      caliper.position.set(outDir * 0.042, 0, 0);
      // Position front caliper trailing (rearward of axle) and rear caliper leading (forward of axle)
      caliper.rotation.x = spec.isFront ? Math.PI - 0.18 : 0.18;
      camberGroup.add(caliper);

      this.root.add(knuckle);
      this.wheels.push({
        knuckle,
        camberGroup,
        spinGroup,
        isFront: spec.isFront,
        isLeft: spec.isLeft,
        radius: spec.radius,
        baseCamber: spec.camber,
        basePos: knuckle.position.clone(),
        explodeOffset: new THREE.Vector3(outDir * 0.94, -0.02, spec.isFront ? 0.16 : -0.16),
      });
    }
  }

  private buildCockpitInterior() {
    const zOff = this.layout.cockpitZOffset ?? 0;
    const yOff = this.layout.cockpitYOffset ?? 0;
    const driverX = this.layout.isLhd ? 0.33 : -0.33;

    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x171a22,
      roughness: 0.56,
      metalness: 0.08,
    });
    const alcantaraMat = new THREE.MeshStandardMaterial({
      color: 0x11141a,
      roughness: 0.9,
      metalness: 0.04,
    });

    // 1. Sculpted Contoured Leather/Carbon Dashboard + Driver Binnacle Cowl
    const dashShape = new THREE.Shape();
    dashShape.moveTo(-0.22, -0.09);
    dashShape.lineTo(0.24, -0.09);
    dashShape.quadraticCurveTo(0.26, 0.08, 0.16, 0.13);
    dashShape.lineTo(-0.18, 0.11);
    dashShape.quadraticCurveTo(-0.25, 0.04, -0.22, -0.09);
    const dashGeo = new THREE.ExtrudeGeometry(dashShape, {
      depth: 1.32,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 3,
    });
    dashGeo.translate(0, 0, -0.66);
    dashGeo.rotateY(Math.PI / 2);
    const dash = new THREE.Mesh(dashGeo, leatherMat);
    dash.position.set(0, 0.77 + yOff, 0.54 + zOff);
    this.cockpitGroup.add(dash);

    const binnacle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.145, 0.32, 20, 1, true, 0, Math.PI),
      this.carbonMat
    );
    binnacle.rotation.z = Math.PI / 2;
    binnacle.position.set(driverX, 0.855 + yOff, 0.42 + zOff);
    this.cockpitGroup.add(binnacle);

    // Center console tunnel + carbon finisher + start button & vents
    const consoleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.24, 1.34), leatherMat);
    consoleMesh.position.set(0, 0.45 + yOff, 0.02 + zOff);
    this.cockpitGroup.add(consoleMesh);

    const consoleTop = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.025, 1.18), this.carbonMat);
    consoleTop.position.set(0, 0.578 + yOff, 0.02 + zOff);
    this.cockpitGroup.add(consoleTop);

    const startBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.008, 14),
      new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        emissive: 0xd91c28,
        emissiveIntensity: 1.4,
      })
    );
    startBtn.position.set(0, 0.594 + yOff, 0.18 + zOff);
    this.cockpitGroup.add(startBtn);

    for (const vx of [-0.52, -0.15, 0.15, 0.52]) {
      const vent = new THREE.Mesh(
        new THREE.TorusGeometry(0.03, 0.0055, 8, 18),
        this.polishedAlumMat
      );
      vent.position.set(vx, 0.81 + yOff, 0.34 + zOff);
      this.cockpitGroup.add(vent);
    }

    // Illuminated Live 3-Pod Digital Instrument Cluster (glows crisply in Night Drive Cockpit!)
    const clusterInit = createR35DashboardTexture('cluster');
    this.clusterCanvas = clusterInit.image as HTMLCanvasElement;
    this.clusterCtx = this.clusterCanvas.getContext('2d')!;
    this.clusterTex = clusterInit;

    const clusterScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.31, 0.115),
      new THREE.MeshStandardMaterial({
        map: this.clusterTex,
        emissiveMap: this.clusterTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 1.35,
        roughness: 0.14,
      })
    );
    clusterScreen.position.set(driverX, 0.855 + yOff, 0.44 + zOff);
    clusterScreen.rotation.order = 'YXZ';
    clusterScreen.rotation.y = Math.PI;
    clusterScreen.rotation.x = -0.18;
    clusterScreen.userData.keepInXRay = true;
    clusterScreen.userData.skipCadEdges = true;
    this.cockpitGroup.add(clusterScreen);

    // Center Telemetry MFD Screen
    const mfdTex = createR35DashboardTexture('mfd');
    const mfdBezel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.135, 0.028), this.carbonMat);
    mfdBezel.position.set(0, 0.825 + yOff, 0.43 + zOff);
    mfdBezel.rotation.x = 0.2;
    this.cockpitGroup.add(mfdBezel);

    const mfdScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.195, 0.11),
      new THREE.MeshStandardMaterial({
        map: mfdTex,
        emissiveMap: mfdTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 1.15,
        roughness: 0.14,
      })
    );
    mfdScreen.position.set(0, 0.825 + yOff, 0.412 + zOff);
    mfdScreen.rotation.order = 'YXZ';
    mfdScreen.rotation.y = Math.PI;
    mfdScreen.rotation.x = -0.2;
    mfdScreen.userData.keepInXRay = true;
    mfdScreen.userData.skipCadEdges = true;
    this.cockpitGroup.add(mfdScreen);

    // Flat-bottom motorsport steering wheel with aluminum spokes & fixed shift paddles
    const steerCol = new THREE.Group();
    steerCol.position.set(driverX, 0.8 + yOff, 0.26 + zOff);
    steerCol.rotation.x = 0.26;

    const steerGroup = new THREE.Group();
    steerCol.add(steerGroup);

    const rimPts: THREE.Vector3[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rx = Math.cos(a) * 0.15;
      let ry = Math.sin(a) * 0.15;
      if (ry < -0.122) ry = -0.122;
      rimPts.push(new THREE.Vector3(rx, ry, 0));
    }
    steerGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 36, 0.0165, 10, true),
        leatherMat
      )
    );
    const topMarker = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0045, 8, 12), this.caliperMat);
    topMarker.position.set(0, 0.15, 0);
    topMarker.rotation.y = Math.PI / 2;
    steerGroup.add(topMarker);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.04, 18), alcantaraMat);
    hub.rotation.x = Math.PI / 2;
    steerGroup.add(hub);

    for (const ang of [0, Math.PI, -Math.PI / 2]) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.022, 0.014), this.polishedAlumMat);
      sp.position.set(Math.cos(ang) * 0.075, Math.sin(ang) * 0.075, -0.004);
      sp.rotation.z = ang;
      steerGroup.add(sp);
    }
    for (const pSide of [-1, 1]) {
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.088, 0.008), this.polishedAlumMat);
      paddle.position.set(pSide * 0.085, 0.012, 0.04);
      steerCol.add(paddle);
    }
    this.steerWheelGroup = steerGroup;
    this.cockpitGroup.add(steerCol);

    // Twin Contoured Bolstered Carbon-Shell Racing Bucket Seats
    const bolsterShape = new THREE.Shape();
    bolsterShape.moveTo(0, 0);
    bolsterShape.lineTo(0.4, 0.03);
    bolsterShape.quadraticCurveTo(0.45, 0.06, 0.43, 0.11);
    bolsterShape.lineTo(0.11, 0.1);
    bolsterShape.lineTo(-0.08, 0.64);
    bolsterShape.quadraticCurveTo(-0.11, 0.72, -0.04, 0.74);
    bolsterShape.lineTo(0.04, 0.72);
    bolsterShape.lineTo(-0.14, 0.12);
    bolsterShape.quadraticCurveTo(-0.13, 0.02, 0, 0);
    const bolsterGeo = new THREE.ExtrudeGeometry(bolsterShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    bolsterGeo.rotateY(-Math.PI / 2);

    for (const side of [-1, 1]) {
      const seat = new THREE.Group();
      seat.position.set(side * 0.34, 0.34 + yOff, -0.26 + zOff);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.44), alcantaraMat);
      base.position.set(0, 0.06, 0.16);
      base.rotation.x = -0.08;
      seat.add(base);

      const backCenter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.58, 0.075), alcantaraMat);
      backCenter.position.set(0, 0.38, -0.1);
      backCenter.rotation.x = -0.24;
      seat.add(backCenter);

      const backShell = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.6, 0.024), this.carbonMat);
      backShell.position.set(0, 0.39, -0.142);
      backShell.rotation.x = -0.24;
      seat.add(backShell);

      for (const bSide of [-1, 1]) {
        const bolster = new THREE.Mesh(bolsterGeo, leatherMat);
        bolster.position.set(bSide * 0.16, 0, -0.04);
        seat.add(bolster);
      }

      const headrest = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.12, 0.14, 14),
        this.caliperMat
      );
      headrest.scale.set(1.12, 1.0, 0.5);
      headrest.position.set(0, 0.7, -0.185);
      seat.add(headrest);

      this.cockpitGroup.add(seat);
    }

    // Trim-selectable rear FIA roll cage
    const cageHoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.022, 10, 26, Math.PI),
      this.caliperMat
    );
    cageHoop.position.set(0, 0.66 + yOff, -0.62 + zOff);
    this.rollCageGroup.add(cageHoop);

    const diagBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.88, 10), this.caliperMat);
    diagBar.position.set(0, 0.85 + yOff, -0.62 + zOff);
    diagBar.rotation.z = 0.95;
    this.rollCageGroup.add(diagBar);
    this.cockpitGroup.add(this.rollCageGroup);
  }

  private buildExhaustAndFlames() {
    const tipGeo = new THREE.CylinderGeometry(0.052, 0.056, 0.18, 20, 1, true);
    tipGeo.rotateX(Math.PI / 2);
    const coreGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.16, 14);
    coreGeo.rotateX(Math.PI / 2);
    const flameGeo = new THREE.ConeGeometry(0.052, 0.52, 10);
    flameGeo.rotateX(-Math.PI / 2);

    for (const [ex, ey, ez] of this.layout.exhaustPositions) {
      const tip = new THREE.Mesh(tipGeo, this.exhaustRingMat);
      tip.position.set(ex, ey, ez);
      this.rearDiffuserGroup.add(tip);

      const core = new THREE.Mesh(coreGeo, this.matteBlackMat);
      core.position.set(ex, ey, ez + 0.02);
      this.rearDiffuserGroup.add(core);

      const flameMat = new THREE.MeshBasicMaterial({
        color: 0xff6b1a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(ex, ey, ez - 0.28);
      flame.visible = false;
      flame.userData.skipInspection = true;
      this.rearDiffuserGroup.add(flame);
      this.flameMeshes.push(flame);
    }
  }

  private buildRearWings() {
    const { wingZ, wingY, wingSpan } = this.layout;

    // 1. Low-mount GT wing
    const lowBlade = new THREE.Mesh(
      createAirfoilBladeGeometry(wingSpan * 0.92, 0.25, 0.04),
      this.carbonMat
    );
    lowBlade.position.set(0, wingY - 0.06, wingZ);
    lowBlade.castShadow = true;
    this.wingLowGroup.add(lowBlade);
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.18, 0.14), this.darkTrimMat);
      strut.position.set(side * 0.42, wingY - 0.15, wingZ + 0.04);
      this.wingLowGroup.add(strut);
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.34), this.carbonMat);
      endplate.position.set(side * (wingSpan * 0.46), wingY - 0.06, wingZ);
      this.wingLowGroup.add(endplate);
    }

    // 2. Swan-neck Track Carbon wing
    const swanBlade = new THREE.Mesh(
      createAirfoilBladeGeometry(wingSpan, 0.3, 0.046),
      this.carbonMat
    );
    swanBlade.position.set(0, wingY + 0.07, wingZ - 0.04);
    swanBlade.rotation.x = 0.06;
    swanBlade.castShadow = true;
    this.wingSwanGroup.add(swanBlade);
    for (const side of [-1, 1]) {
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.3, 0.16), this.darkTrimMat);
      neck.position.set(side * 0.38, wingY - 0.06, wingZ + 0.03);
      neck.rotation.x = -0.22;
      this.wingSwanGroup.add(neck);
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.24, 0.4), this.carbonMat);
      ep.position.set(side * (wingSpan * 0.5), wingY + 0.06, wingZ - 0.04);
      this.wingSwanGroup.add(ep);
    }

    // 3. Dual-plane Ultimate Race wing + crimson accent blade
    const mainDual = new THREE.Mesh(
      createAirfoilBladeGeometry(wingSpan * 1.05, 0.32, 0.048),
      this.carbonMat
    );
    mainDual.position.set(0, wingY + 0.1, wingZ - 0.06);
    mainDual.rotation.x = 0.08;
    mainDual.castShadow = true;
    this.wingDualGroup.add(mainDual);

    const upperFlap = new THREE.Mesh(
      createAirfoilBladeGeometry(wingSpan * 1.02, 0.15, 0.026),
      this.carbonMat
    );
    upperFlap.position.set(0, wingY + 0.2, wingZ - 0.14);
    upperFlap.rotation.x = 0.22;
    this.wingDualGroup.add(upperFlap);

    const accentStrip = new THREE.Mesh(
      new THREE.BoxGeometry(wingSpan * 1.02, 0.012, 0.02),
      this.caliperMat
    );
    accentStrip.position.set(0, wingY + 0.11, wingZ + 0.1);
    this.wingDualGroup.add(accentStrip);
    this.accentBladeMeshes.push(accentStrip);

    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.34, 0.18), this.darkTrimMat);
      pylon.position.set(side * 0.42, wingY - 0.05, wingZ + 0.02);
      pylon.rotation.x = -0.2;
      this.wingDualGroup.add(pylon);
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.46), this.carbonMat);
      ep.position.set(side * (wingSpan * 0.525), wingY + 0.12, wingZ - 0.08);
      this.wingDualGroup.add(ep);
    }

    this.rearWingAssemblyGroup.add(this.wingLowGroup, this.wingSwanGroup, this.wingDualGroup);
  }

  private buildLicensePlates() {
    if (this.layout.frontPlatePos) {
      const fTex = createPlateTexture(this.layout.defaultPlateCode, {
        bg: '#0c0e13',
        fg: '#F4F6FA',
        fontSize: 42,
        width: 512,
        height: 112,
        border: true,
      });
      this.frontPlateMat = new THREE.MeshBasicMaterial({ map: fTex });
      const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.072), this.frontPlateMat);
      frontPlate.position.set(...this.layout.frontPlatePos);
      frontPlate.userData.skipCadEdges = true;
      this.frontFasciaGroup.add(frontPlate);
    }

    const rTex = createPlateTexture(this.layout.defaultPlateCode, {
      bg: '#10131a',
      fg: '#F8FAFC',
      accent: '#C91E28',
      fontSize: 42,
      width: 512,
      height: 160,
      border: true,
    });
    this.rearPlateMat = new THREE.MeshBasicMaterial({ map: rTex });
    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.125), this.rearPlateMat);
    rearPlate.rotation.y = Math.PI;
    rearPlate.position.set(...this.layout.rearPlatePos);
    rearPlate.userData.skipCadEdges = true;
    this.rearDiffuserGroup.add(rearPlate);
  }

  private buildDriveHeadlightsAndBackfireLight() {
    const beamLength = 15.0;
    const beamGeo = new THREE.CylinderGeometry(0.11, 2.35, beamLength, 24, 1, true);

    const createBeamMat = () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uIntensity: { value: 0.0 } },
        vertexShader: /* glsl */ `
          varying float vDistT;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vDistT = clamp(0.5 - position.y / 15.0, 0.0, 1.0);
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPosition.xyz);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uIntensity;
          varying float vDistT;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            if (uIntensity <= 0.001) discard;
            float ndotv = clamp(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0001, 1.0);
            float fresnel = pow(ndotv, 2.2);
            float fade = smoothstep(0.0, 0.1, vDistT) * pow(max(1.0 - vDistT, 0.0001), 2.0);
            float alpha = clamp(fresnel * fade * uIntensity, 0.0, 1.0);
            gl_FragColor = vec4(vec3(0.84, 0.92, 1.0) * alpha, alpha);
          }
        `,
      });

    for (const side of [-1, 1]) {
      const mat = createBeamMat();
      const cone = new THREE.Mesh(beamGeo, mat);
      cone.userData.skipInspection = true;
      cone.visible = false;
      cone.rotation.x = -Math.PI / 2 + 0.015;
      cone.position.set(
        side * this.layout.headlightBeamX,
        this.layout.headlightBeamY - Math.sin(0.015) * (beamLength * 0.5),
        this.layout.headlightBeamZ + beamLength * 0.5
      );
      this.headlightBeamMeshes.push(cone);
      this.headlightBeamMats.push(mat);
      this.chassisGroup.add(cone);
    }

    const cutoffTex = createHeadlightCutoffTexture();
    const spotCenter = new THREE.SpotLight(0xeef6ff, 0, 96, Math.PI / 3.5, 0.58, 1.12);
    spotCenter.map = cutoffTex;
    spotCenter.castShadow = false;
    spotCenter.visible = false;
    spotCenter.position.set(0, this.layout.headlightBeamY + 0.06, this.layout.headlightBeamZ);
    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, -0.05, 34);
    this.chassisGroup.add(spotTarget);
    spotCenter.target = spotTarget;
    this.chassisGroup.add(spotCenter);
    this.headSpotCenter = spotCenter;

    const exPos = this.layout.exhaustPositions[0] ?? [0, 0.38, -2.5];
    const exhaustLight = new THREE.PointLight(0xff7426, 0, 7.5, 2.0);
    exhaustLight.castShadow = false;
    exhaustLight.visible = false;
    exhaustLight.position.set(0, exPos[1], exPos[2] - 0.25);
    this.chassisGroup.add(exhaustLight);
    this.exhaustFlashLight = exhaustLight;
  }

  private isDescendantOf(obj: THREE.Object3D, ancestor: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur === ancestor) return true;
      cur = cur.parent;
    }
    return false;
  }

  private indexMeshesForInspection() {
    this.trackedMeshes = [];
    this.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.userData.skipInspection) return;

      let category: XRayCategory = 'ghost';
      if (obj.userData.keepInXRay) {
        category = 'keep';
      } else if (obj.userData.xrayCategory) {
        category = obj.userData.xrayCategory as XRayCategory;
      } else if (this.isDescendantOf(obj, this.engineGroup)) {
        category = 'engine';
      } else if (this.isDescendantOf(obj, this.suspensionGroup)) {
        category = 'suspension';
      } else if (
        this.isDescendantOf(obj, this.drivetrainGroup) ||
        this.isDescendantOf(obj, this.chassisFrameGroup)
      ) {
        category = 'drivetrain';
      } else if (this.isDescendantOf(obj, this.electricalGroup)) {
        category = 'electrical';
      }

      this.trackedMeshes.push({
        mesh: obj,
        originalMaterial: obj.material,
        xrayCategory: category,
      });
    });
  }

  private ensureCadEdgesBuilt() {
    if (this.cadEdgesBuilt) return;
    this.cadEdgesBuilt = true;
    for (let i = 0; i < this.trackedMeshes.length; i++) {
      const rec = this.trackedMeshes[i];
      if (rec.mesh.userData.skipCadEdges) continue;
      const edgesGeo = new THREE.EdgesGeometry(rec.mesh.geometry, 18);
      const lines = new THREE.LineSegments(edgesGeo, this.cadEdgeMat);
      lines.visible = false;
      lines.raycast = () => {};
      rec.mesh.add(lines);
      rec.cadLines = lines;
    }
  }

  private registerExplodeTargetsAndCallouts() {
    const addTarget = (object: THREE.Object3D, ox: number, oy: number, oz: number) => {
      this.explodeTargets.push({
        object,
        basePos: object.position.clone(),
        offset: new THREE.Vector3(ox, oy, oz),
      });
    };

    const hoodZ = this.layout.engineLayout === 'front' ? 0.5 : -0.55;
    addTarget(this.hoodAssemblyGroup, 0, 0.92, hoodZ);
    addTarget(this.frontFasciaGroup, 0, 0.04, 0.78);
    addTarget(this.roofGlassGroup, 0, 0.78, -0.05);
    addTarget(this.fendersLeftGroup, 0.56, 0.1, 0);
    addTarget(this.fendersRightGroup, -0.56, 0.1, 0);
    addTarget(this.doorAssemblyL, 0.68, 0.06, 0);
    addTarget(this.doorAssemblyR, -0.68, 0.06, 0);
    addTarget(this.rearWingAssemblyGroup, 0, 0.62, -0.52);
    addTarget(this.rearDiffuserGroup, 0, -0.06, -0.78);
    addTarget(this.engineGroup, 0, 0.34, this.layout.engineLayout === 'front' ? 0.2 : -0.2);

    this.calloutAnchors = this.getCustomCalloutSpecs();
  }

  public getGtaoExcludedObjects(): THREE.Object3D[] {
    const excluded: THREE.Object3D[] = [];
    if (this.contactShadowMesh) excluded.push(this.contactShadowMesh);
    for (const m of this.headlightBeamMeshes) excluded.push(m);
    for (const f of this.flameMeshes) excluded.push(f);
    return excluded;
  }

  public getCalloutAnchors(): CalloutAnchorSpec[] {
    return this.calloutAnchors;
  }

  public getInteractiveZone(obj: THREE.Object3D): CarInteractiveZone | null {
    if (obj === this.contactShadowMesh) return null;
    for (let i = 0; i < this.headlightBeamMeshes.length; i++) {
      if (obj === this.headlightBeamMeshes[i]) return null;
    }

    let cur: THREE.Object3D | null = obj;
    while (cur) {
      const tagged = cur.userData?.interactiveZone as CarInteractiveZone | undefined;
      if (tagged) return tagged;
      if (cur === this.hoodAssemblyGroup) return 'hood';
      if (cur === this.doorAssemblyL || cur === this.doorAssemblyR) return 'doors';
      if (cur === this.engineGroup) return 'engine';
      if (cur === this.frontFasciaGroup) return 'front';
      for (let i = 0; i < this.wheels.length; i++) {
        if (cur === this.wheels[i].knuckle) return 'wheels';
      }
      cur = cur.parent;
    }
    return null;
  }

  private applyVisualModeMaterials(mode: VehicleViewMode) {
    this.activeVisualMode = mode;
    if (mode === 'wireframe') this.ensureCadEdgesBuilt();

    for (let i = 0; i < this.trackedMeshes.length; i++) {
      const rec = this.trackedMeshes[i];
      if (rec.cadLines) rec.cadLines.visible = mode === 'wireframe';

      if (mode === 'showcase') {
        rec.mesh.material = rec.originalMaterial;
      } else if (mode === 'wireframe') {
        rec.mesh.material = this.wireframeHullMat;
      } else {
        switch (rec.xrayCategory) {
          case 'engine':
            rec.mesh.material = this.xrayEngineMat;
            break;
          case 'suspension':
            rec.mesh.material = this.xraySuspensionMat;
            break;
          case 'drivetrain':
            rec.mesh.material = this.xrayDrivetrainMat;
            break;
          case 'electrical':
            rec.mesh.material = this.xrayElectricalMat;
            break;
          case 'keep':
            rec.mesh.material = rec.originalMaterial;
            break;
          default:
            rec.mesh.material = this.xrayGhostMat;
        }
      }
    }
  }

  public setViewMode(mode: VehicleViewMode) {
    if (this.targetViewMode === mode) return;
    this.targetViewMode = mode;
    if (mode === 'wireframe') this.ensureCadEdgesBuilt();
  }

  public getViewMode(): VehicleViewMode {
    return this.targetViewMode;
  }

  public setExploded(exploded: boolean) {
    this.explodedTarget = exploded;
  }

  public getExplodeProgress(): number {
    return this.explodeEased;
  }

  public setHoodOpen(open: boolean) {
    this.hoodOpen = open;
  }

  public getHoodOpen(): boolean {
    return this.hoodOpen;
  }

  public setDoorsOpen(open: boolean) {
    this.doorsOpen = open;
  }

  public getDoorsOpen(): boolean {
    return this.doorsOpen;
  }

  public setAirOut(enabled: boolean) {
    this.airOut = enabled;
  }

  public getAirOut(): boolean {
    return this.airOut;
  }

  public flashHeadlights() {
    this.headlightFlashTimer = 0.56;
  }

  public applyPaint(paint: PaintOption, immediate = false) {
    this.targetPaintColor.set(paint.hex);
    if (immediate) {
      this.currentPaintColor.copy(this.targetPaintColor);
      this.paintMat.color.copy(this.currentPaintColor);
    }
    this.paintMat.metalness = paint.metalness;
    this.paintMat.roughness = paint.roughness;
    this.paintMat.clearcoat = paint.clearcoat;
    this.paintMat.clearcoatRoughness = Math.max(0.065, paint.clearcoatRoughness);
    this.paintMat.iridescence = paint.iridescence ?? 0;
    this.paintMat.iridescenceIOR = paint.iridescenceIOR ?? 1.3;
    this.paintMat.needsUpdate = true;

    if (!this.isRoofCarbon) {
      this.syncRoofToPaint();
    }
  }

  private syncRoofToPaint() {
    this.roofMat.map = null;
    this.roofMat.normalMap = this.paintTextures.flakeNormalMap;
    this.roofMat.normalScale.set(0.115, 0.115);
    this.roofMat.roughnessMap = this.paintTextures.flakeRoughnessMap;
    this.roofMat.color.copy(this.currentPaintColor);
    this.roofMat.metalness = this.paintMat.metalness;
    this.roofMat.roughness = this.paintMat.roughness;
    this.roofMat.clearcoat = this.paintMat.clearcoat;
    this.roofMat.clearcoatRoughness = this.paintMat.clearcoatRoughness;
    this.roofMat.iridescence = this.paintMat.iridescence;
    this.roofMat.iridescenceIOR = this.paintMat.iridescenceIOR;
    this.roofMat.needsUpdate = true;
  }

  public applyTrim(trim: TrimOption) {
    const v = trim.visual;
    this.wingLowGroup.visible = v.wingStyle === 'low';
    this.wingSwanGroup.visible = v.wingStyle === 'swan';
    this.wingDualGroup.visible = v.wingStyle === 'dual';

    this.isRoofCarbon = v.carbonRoof;
    if (v.carbonRoof) {
      this.roofMat.map = this.carbonMat.map;
      this.roofMat.normalMap = this.carbonMat.normalMap;
      this.roofMat.normalScale.set(0.85, 0.85);
      this.roofMat.roughnessMap = this.carbonMat.roughnessMap;
      this.roofMat.color.set(0xffffff);
      this.roofMat.metalness = 0.22;
      this.roofMat.roughness = 0.88;
      this.roofMat.clearcoat = 0.96;
      this.roofMat.clearcoatRoughness = 0.055;
      this.roofMat.iridescence = 0;
      this.roofMat.needsUpdate = true;
    } else {
      this.syncRoofToPaint();
    }

    this.wheelMat.color.set(v.wheelColor);
    this.wheelLipMat.color.set(v.wheelLipColor);
    this.caliperMat.color.set(v.caliperColor);
    this.exhaustRingMat.color.set(v.exhaustBurntTip ? 0x8ea4d6 : 0xc0c8d2);
    this.exhaustRingMat.iridescence = v.exhaustBurntTip ? 1.0 : 0.0;
    this.exhaustRingMat.needsUpdate = true;

    this.rollCageGroup.visible = v.rollCage;
    for (const m of this.centerLockMeshes) m.visible = v.centerLock;
    for (const lg of this.lugNutGroups) lg.visible = !v.centerLock;
    for (const m of this.accentBladeMeshes) m.visible = v.accentBlade;

    this.targetRideHeight = v.rideHeightOffset;
  }

  public setLicensePlateText(
    region: string,
    code: string,
    style: LicensePlateStyle = 'jdm-white'
  ) {
    if (this.frontPlateMat) {
      const oldMap = this.frontPlateMat.map;
      this.frontPlateMat.map = createJapanesePlateTexture(region, code, style, {
        width: 512,
        height: 112,
      });
      this.frontPlateMat.needsUpdate = true;
      oldMap?.dispose();
    }
    if (this.rearPlateMat) {
      const oldMap = this.rearPlateMat.map;
      this.rearPlateMat.map = createJapanesePlateTexture(region, code, style, {
        width: 512,
        height: 160,
      });
      this.rearPlateMat.needsUpdate = true;
      oldMap?.dispose();
    }
  }

  public setDriveModeLights(active: boolean, headlightsOn = true) {
    this.driveLightsActive = active;
    this.headlightsOn = headlightsOn;
    const isOn = active && headlightsOn;
    for (let i = 0; i < this.headlightBeamMeshes.length; i++) {
      this.headlightBeamMeshes[i].visible = isOn;
    }
    for (let i = 0; i < this.headlightBeamMats.length; i++) {
      this.headlightBeamMats[i].uniforms.uIntensity.value = isOn ? 0.25 : 0;
    }
    if (this.headSpotCenter) {
      this.headSpotCenter.visible = isOn;
      this.headSpotCenter.intensity = isOn ? 88 : 0;
    }
    this.drlMat.emissiveIntensity = headlightsOn ? (active ? 4.4 : 3.2) : 0.4;
    this.projectorCoreMat.emissiveIntensity = headlightsOn ? 3.0 : 0.3;
  }

  public getHeadlightsOn(): boolean {
    return this.headlightsOn;
  }

  public setBrakeIntensity(amount: number) {
    const clamped = THREE.MathUtils.clamp(amount, 0, 1);
    this.currentBrakeIntensity = clamped;
    this.brakeLightMat.emissiveIntensity = 2.0 + clamped * 4.5;
    this.brakeCoreMat.emissiveIntensity = 1.2 + clamped * 3.8;
  }

  public resetBrakeHeat() {
    this.frontBrakeHeat = 0;
    this.rearBrakeHeat = 0;
    this.applyRotorThermalGlow(this.frontRotorMat, 0);
    this.applyRotorThermalGlow(this.rearRotorMat, 0);
  }

  private applyRotorThermalGlow(mat: THREE.MeshStandardMaterial, heat: number) {
    if (heat <= 0.02) {
      mat.emissive.setRGB(0, 0, 0);
      mat.emissiveIntensity = 0;
      return;
    }
    const t = THREE.MathUtils.clamp(heat, 0, 1);
    this.thermalColorTemp.setRGB(
      Math.min(1, 0.45 + t * 0.55),
      Math.max(0, (t - 0.18) * 0.58),
      Math.max(0, (t - 0.65) * 0.22)
    );
    mat.emissive.copy(this.thermalColorTemp);
    mat.emissiveIntensity = Math.pow(t, 1.55) * 3.4;
  }

  public setExhaustFlame(intensity: number, time: number) {
    const clamped = THREE.MathUtils.clamp(intensity, 0, 1);
    const showFlames = clamped > 0.01;
    for (let i = 0; i < this.flameMeshes.length; i++) {
      const m = this.flameMeshes[i];
      m.visible = showFlames;
      if (!showFlames) continue;
      const flicker = 0.72 + Math.sin(time * 62 + i * 1.9) * 0.28;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = clamped * flicker * 0.85;
      m.scale.set(0.75 + clamped * 0.45, 0.45 + clamped * flicker * 1.15, 0.75 + clamped * 0.45);
      mat.color.setHex(flicker > 0.88 ? 0x7dd3fc : 0xff6b1a);
    }
    if (this.exhaustFlashLight) {
      if (showFlames) {
        const flashFlicker = 0.72 + Math.sin(time * 58) * 0.28;
        this.exhaustFlashLight.visible = true;
        this.exhaustFlashLight.intensity = clamped * flashFlicker * 13.5;
        this.exhaustFlashLight.color.setHex(flashFlicker > 0.9 ? 0x9bd7ff : 0xff6b1a);
      } else {
        this.exhaustFlashLight.visible = false;
        this.exhaustFlashLight.intensity = 0;
      }
    }
  }

  public updateCockpitCluster(
    rpm: number,
    speedKmh: number,
    gear: number,
    boostPsi: number,
    speedUnit: 'kmh' | 'mph' = 'kmh'
  ) {
    const ctx = this.clusterCtx;
    const width = this.clusterCanvas.width;
    const height = this.clusterCanvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, width, height);

    const drawDial = (
      cx: number,
      cy: number,
      r: number,
      frac: number,
      redStart: number,
      label: string,
      val: string,
      isRedline = false
    ) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#0c1018';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = isRedline ? '#ef4444' : '#334155';
      ctx.stroke();

      const clampedF = Math.max(0, Math.min(1, frac));
      const needleA = Math.PI * 0.78 + clampedF * Math.PI * 1.44;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(needleA) * (r - 14), cy + Math.sin(needleA) * (r - 14));
      ctx.strokeStyle = isRedline || frac >= redStart ? '#ff2d46' : '#f43f5e';
      ctx.lineWidth = 3.6;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(val, cx, cy + 31);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 11px "Inter", sans-serif';
      ctx.fillText(label, cx, cy + 46);
    };

    const isMph = speedUnit === 'mph';
    const displaySpeed = isMph ? speedKmh * 0.621371 : speedKmh;
    drawDial(
      108,
      100,
      66,
      speedKmh / 360,
      0.88,
      isMph ? 'MPH' : 'KM/H',
      String(Math.round(displaySpeed)).padStart(3, '0')
    );
    drawDial(256, 98, 78, (rpm - 800) / 7800, 0.82, 'GEAR', gear === 0 ? 'R' : String(gear), rpm > 7400);
    drawDial(404, 100, 62, boostPsi / 25, 0.84, boostPsi > 0 ? 'PSI' : 'RPM', boostPsi > 0 ? boostPsi.toFixed(1) : String(Math.round(rpm / 100) / 10));
    this.clusterTex.needsUpdate = true;
  }

  public updateVisuals(dt: number, options?: VehicleVisualUpdateOptions) {
    if (!this.currentPaintColor.equals(this.targetPaintColor)) {
      this.currentPaintColor.lerp(this.targetPaintColor, Math.min(1, dt * 8));
      this.paintMat.color.copy(this.currentPaintColor);
      if (!this.isRoofCarbon) this.roofMat.color.copy(this.currentPaintColor);
    }

    // View mode transition
    const fadeSpeed = 5.0;
    if (this.activeVisualMode !== this.targetViewMode) {
      this.modeFadeAlpha = Math.max(0, this.modeFadeAlpha - dt * fadeSpeed);
      if (this.modeFadeAlpha <= 0.01) this.applyVisualModeMaterials(this.targetViewMode);
    } else if (this.modeFadeAlpha < 1) {
      this.modeFadeAlpha = Math.min(1, this.modeFadeAlpha + dt * fadeSpeed);
    }

    const smoothA = this.modeFadeAlpha * this.modeFadeAlpha * (3 - 2 * this.modeFadeAlpha);
    if (this.activeVisualMode === 'wireframe') {
      this.cadEdgeMat.opacity = 0.88 * smoothA;
      this.wireframeHullMat.opacity = 0.94 * smoothA;
    } else if (this.activeVisualMode === 'xray') {
      this.xrayGhostMat.uniforms.uOpacity.value = smoothA;
      this.xrayEngineMat.emissiveIntensity = 1.55 * smoothA;
      this.xraySuspensionMat.emissiveIntensity = 1.45 * smoothA;
      this.xrayDrivetrainMat.emissiveIntensity = 1.2 * smoothA;
      this.xrayElectricalMat.emissiveIntensity = 1.65 * smoothA;
    }

    // Exploded View animation
    const targetExp = this.explodedTarget ? 1 : 0;
    if (this.explodeLinearT !== targetExp) {
      const dir = targetExp > this.explodeLinearT ? 1 : -1;
      this.explodeLinearT = THREE.MathUtils.clamp(this.explodeLinearT + dir * (dt / 2.0), 0, 1);
      this.explodeEased = easeInOutCubic(this.explodeLinearT);

      for (const item of this.explodeTargets) {
        item.object.position.set(
          item.basePos.x + item.offset.x * this.explodeEased,
          item.basePos.y + item.offset.y * this.explodeEased,
          item.basePos.z + item.offset.z * this.explodeEased
        );
      }
      for (const w of this.wheels) {
        w.knuckle.position.set(
          w.basePos.x + w.explodeOffset.x * this.explodeEased,
          w.basePos.y + w.explodeOffset.y * this.explodeEased,
          w.basePos.z + w.explodeOffset.z * this.explodeEased
        );
      }
    }

    // Double high-beam headlight flash
    if (this.headlightFlashTimer > 0) {
      this.headlightFlashTimer = Math.max(0, this.headlightFlashTimer - dt);
      const t = 0.56 - this.headlightFlashTimer;
      const pulseA = t >= 0 && t < 0.14 ? Math.sin((t / 0.14) * Math.PI) : 0;
      const pulseB = t >= 0.24 && t < 0.46 ? Math.sin(((t - 0.24) / 0.22) * Math.PI) : 0;
      const flash = Math.max(pulseA, pulseB);
      this.drlMat.emissiveIntensity = (this.headlightsOn ? 3.2 : 0.4) + flash * 6.5;
      this.projectorCoreMat.emissiveIntensity = (this.headlightsOn ? 3.0 : 0.3) + flash * 10.0;
      if (!this.driveLightsActive) {
        for (let i = 0; i < this.headlightBeamMeshes.length; i++) {
          this.headlightBeamMeshes[i].visible = flash > 0.05;
          this.headlightBeamMats[i].uniforms.uIntensity.value = flash * 0.22;
        }
      }
    }

    // Hood / Rear Engine Deck articulation
    const targetHood = this.hoodOpen ? this.layout.hoodOpenAxisAngle : 0;
    this.hoodAngle = THREE.MathUtils.lerp(this.hoodAngle, targetHood, Math.min(1, dt * 6.5));
    this.hoodPivot.rotation.x = this.hoodAngle;

    // Car-authentic Door Kinematics: Conventional, Scissor (Lamborghini), or Dihedral (McLaren)!
    const targetDoor = this.doorsOpen ? 1 : 0;
    this.doorAngle = THREE.MathUtils.lerp(this.doorAngle, targetDoor, Math.min(1, dt * 6.0));
    if (this.layout.doorStyle === 'scissor') {
      // Scissor doors pivot straight upward around X!
      this.doorPivotL.rotation.set(-this.doorAngle * 1.12, -this.doorAngle * 0.08, 0);
      this.doorPivotR.rotation.set(-this.doorAngle * 1.12, this.doorAngle * 0.08, 0);
    } else if (this.layout.doorStyle === 'dihedral') {
      // Dihedral butterfly doors swing simultaneously upward & outward!
      this.doorPivotL.rotation.set(-this.doorAngle * 0.72, -this.doorAngle * 0.56, -this.doorAngle * 0.38);
      this.doorPivotR.rotation.set(-this.doorAngle * 0.72, this.doorAngle * 0.56, this.doorAngle * 0.38);
    } else {
      this.doorPivotL.rotation.set(0, -this.doorAngle * 0.92, 0);
      this.doorPivotR.rotation.set(0, this.doorAngle * 0.92, 0);
    }

    // AirRex pneumatic bag drop + chassis pose
    this.airOutProgress = THREE.MathUtils.lerp(
      this.airOutProgress,
      this.airOut ? 1 : 0,
      Math.min(1, dt * (this.airOut ? 4.4 : 3.2))
    );
    const airDropOffset = -0.054 * this.airOutProgress;

    this.baseRideHeight = THREE.MathUtils.lerp(
      this.baseRideHeight,
      this.targetRideHeight,
      Math.min(1, dt * 7)
    );
    const targetPitch = options?.pitch ?? 0;
    const targetRoll = options?.roll ?? 0;
    const targetHeave = options?.heave ?? 0;

    if (options?.directPhysicsPose) {
      this.chassisGroup.position.y = this.baseRideHeight + targetHeave;
      this.chassisGroup.rotation.x = targetPitch;
      this.chassisGroup.rotation.z = targetRoll;
    } else {
      this.chassisGroup.position.y = THREE.MathUtils.lerp(
        this.chassisGroup.position.y,
        this.baseRideHeight + airDropOffset + targetHeave,
        Math.min(1, dt * 10)
      );
      this.chassisGroup.rotation.x = THREE.MathUtils.lerp(
        this.chassisGroup.rotation.x,
        targetPitch,
        Math.min(1, dt * 9)
      );
      this.chassisGroup.rotation.z = THREE.MathUtils.lerp(
        this.chassisGroup.rotation.z,
        targetRoll,
        Math.min(1, dt * 9)
      );
    }

    const steer = options?.steerAngle ?? 0;
    if (this.steerWheelGroup) {
      this.steerWheelGroup.rotation.z = THREE.MathUtils.lerp(
        this.steerWheelGroup.rotation.z,
        -steer * 3.4,
        Math.min(1, dt * 16)
      );
    }

    const speed = options?.linearSpeed ?? 0;
    const omegas = options?.wheelSpinOmegas;
    const suspComps = options?.wheelSuspCompressions;
    const groundOffsets = options?.wheelGroundOffsets;

    for (let i = 0; i < this.wheels.length; i++) {
      const w = this.wheels[i];
      if (w.isFront) {
        const ackermann = steer * (w.isLeft ? (steer > 0 ? 1.07 : 0.94) : (steer < 0 ? 1.07 : 0.94));
        w.knuckle.rotation.y = THREE.MathUtils.lerp(
          w.knuckle.rotation.y,
          ackermann,
          Math.min(1, dt * 16)
        );
      }

      if (omegas) w.spinGroup.rotation.x += omegas[i] * dt;
      else if (Math.abs(speed) > 0.01) w.spinGroup.rotation.x += (speed * dt) / w.radius;

      const extraCamber = (w.isLeft ? -1 : 1) * (w.isFront ? 0.05 : 0.068) * this.airOutProgress;
      w.camberGroup.rotation.z = w.baseCamber + extraCamber;

      const compDelta = suspComps
        ? THREE.MathUtils.clamp(suspComps[i], -0.075, 0.095)
        : this.airOutProgress * 0.054;
      if (this.explodeEased < 0.01) {
        const cornerY = targetHeave - w.basePos.z * targetPitch + w.basePos.x * targetRoll;
        if (groundOffsets) {
          w.knuckle.position.y = w.basePos.y + Math.max(groundOffsets[i], cornerY - 0.088);
        } else {
          w.knuckle.position.y =
            w.basePos.y + THREE.MathUtils.clamp(cornerY + (suspComps ? compDelta : 0), -0.06, 0.11);
        }
      }

      const rig = this.suspensionRigs[i];
      if (rig) {
        const springScale = THREE.MathUtils.clamp(1.0 - compDelta * 3.4, 0.66, 1.26);
        rig.springMesh.scale.y = springScale;
        rig.springMesh.position.y = rig.springBaseY + (1 - springScale) * 0.11;
        const armAngle = Math.atan2(compDelta, 0.36);
        rig.armPivot.rotation.z = rig.side * armAngle;
        rig.tieRodPivot.rotation.z = rig.side * armAngle * 1.15;
        rig.uprightMesh.position.y = rig.uprightBaseY + compDelta;
      }
    }

    // Brake rotor thermal glow
    const absSpeed = Math.abs(speed);
    const brakingLoad = this.currentBrakeIntensity * THREE.MathUtils.clamp((absSpeed - 4) / 48, 0, 1.35);
    if (brakingLoad > 0.02) {
      this.frontBrakeHeat = Math.min(1, this.frontBrakeHeat + brakingLoad * dt * 0.95);
      this.rearBrakeHeat = Math.min(0.88, this.rearBrakeHeat + brakingLoad * dt * 0.68);
    } else {
      const coolRate = 0.14 + Math.min(1, absSpeed / 65) * 0.18;
      this.frontBrakeHeat = Math.max(0, this.frontBrakeHeat - dt * coolRate);
      this.rearBrakeHeat = Math.max(0, this.rearBrakeHeat - dt * coolRate * 1.1);
    }
    this.applyRotorThermalGlow(this.frontRotorMat, this.frontBrakeHeat);
    this.applyRotorThermalGlow(this.rearRotorMat, this.rearBrakeHeat);

    if (this.contactShadowMesh) {
      const shadowMat = this.contactShadowMesh.material as THREE.MeshBasicMaterial;
      const shadowScale = options?.contactShadowScale ?? 1.0;
      const targetOp =
        (this.activeVisualMode === 'showcase' ? 0.92 * (1 - this.explodeEased * 0.55) : 0.25) *
        shadowScale;
      shadowMat.opacity = THREE.MathUtils.lerp(shadowMat.opacity, targetOp, Math.min(1, dt * 8));
      this.contactShadowMesh.visible = shadowMat.opacity > 0.02;
    }
  }

  public dispose() {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTexs = new Set<THREE.Texture>();

    const disposeMat = (m: THREE.Material) => {
      if (disposedMats.has(m)) return;
      disposedMats.add(m);
      const anyMat = m as unknown as Record<string, unknown>;
      for (const key of [
        'map',
        'normalMap',
        'roughnessMap',
        'bumpMap',
        'clearcoatNormalMap',
        'emissiveMap',
        'alphaMap',
      ]) {
        const val = anyMat[key];
        if (val instanceof THREE.Texture && !disposedTexs.has(val)) {
          disposedTexs.add(val);
          val.dispose();
        }
      }
      m.dispose();
    };

    for (const rec of this.trackedMeshes) {
      if (Array.isArray(rec.originalMaterial)) rec.originalMaterial.forEach(disposeMat);
      else disposeMat(rec.originalMaterial);
      rec.cadLines?.geometry.dispose();
    }

    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        if (!disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) obj.material.forEach(disposeMat);
        else disposeMat(obj.material);
      }
    });

    disposeMat(this.wireframeHullMat);
    disposeMat(this.cadEdgeMat);
    disposeMat(this.xrayGhostMat);
    disposeMat(this.xrayEngineMat);
    disposeMat(this.xraySuspensionMat);
    disposeMat(this.xrayDrivetrainMat);
    disposeMat(this.xrayElectricalMat);

    this.paintTextures.flakeNormalMap.dispose();
    this.paintTextures.flakeRoughnessMap.dispose();
    this.paintTextures.clearcoatNormalMap.dispose();
  }
}
