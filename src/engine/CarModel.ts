import * as THREE from 'three';
import { PaintOption, TrimOption } from '../data/vehicleConfig';
import {
  AutomotivePaintTextures,
  CarbonTextureSet,
  createAutomotivePaintTextures,
  createBrakeRotorTextures,
  createCarbonTextures,
  createContactShadowTexture,
  createGtrBadgeTexture,
  createHoneycombGrilleTexture,
  createIntercoolerCoreTextures,
  createLiveryDecalTexture,
  createPlateTexture,
  createR35DashboardTexture,
  createRearDefrosterTexture,
  createTireSidewallTextures,
  createTireTreadTextures,
} from './proceduralAssets';

export type VehicleViewMode = 'showcase' | 'wireframe' | 'xray';

export interface CalloutAnchorSpec {
  id: string;
  label: string;
  detail: string;
  object: THREE.Object3D;
  localOffset: THREE.Vector3;
}

interface ZStation {
  z: number;
  profile: Array<[number, number]>; // [x >= 0, y] from bottom-center to top-center
}

interface WheelAssembly {
  knuckle: THREE.Group;
  camberGroup: THREE.Group;
  spinGroup: THREE.Group;
  isFront: boolean;
  isLeft: boolean;
  radius: number;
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
 * Builds a smooth symmetrical automotive body mesh by Catmull-Rom interpolating
 * cross-section stations along Z and mirroring across X = 0.
 */
function buildSymmetricLoft(
  stations: ZStation[],
  zSamples = 56,
  options?: { capRear?: boolean; capFront?: boolean }
): THREE.BufferGeometry {
  const capRear = options?.capRear ?? true;
  const capFront = options?.capFront ?? true;
  const numPts = stations[0].profile.length;
  const curves: THREE.CatmullRomCurve3[] = [];

  for (let p = 0; p < numPts; p++) {
    const ctrlPts = stations.map((s) => new THREE.Vector3(s.profile[p][0], s.profile[p][1], s.z));
    curves.push(new THREE.CatmullRomCurve3(ctrlPts, false, 'centripetal', 0.45));
  }

  const sampleRing = (t: number): Array<[number, number, number]> => {
    const rightPts: Array<[number, number, number]> = [];
    for (let p = 0; p < numPts; p++) {
      const v = curves[p].getPoint(t);
      rightPts.push([Math.max(0, v.x), v.y, v.z]);
    }
    const ring: Array<[number, number, number]> = [];
    for (let p = 0; p < numPts; p++) {
      ring.push(rightPts[p]);
    }
    for (let p = numPts - 2; p >= 0; p--) {
      ring.push([-rightPts[p][0], rightPts[p][1], rightPts[p][2]]);
    }
    return ring;
  };

  const rings: Array<Array<[number, number, number]>> = [];
  for (let i = 0; i <= zSamples; i++) {
    rings.push(sampleRing(i / zSamples));
  }

  const ringLen = rings[0].length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= zSamples; i++) {
    const vCoord = i / zSamples;
    for (let j = 0; j < ringLen; j++) {
      const [x, y, z] = rings[i][j];
      positions.push(x, y, z);
      uvs.push(j / (ringLen - 1), vCoord);
    }
  }

  for (let i = 0; i < zSamples; i++) {
    for (let j = 0; j < ringLen - 1; j++) {
      const a = i * ringLen + j;
      const b = (i + 1) * ringLen + j;
      const c = (i + 1) * ringLen + (j + 1);
      const d = i * ringLen + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const addCap = (ringIndex: number, flip: boolean) => {
    const ring = rings[ringIndex];
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const [x, y, z] of ring) {
      cx += x;
      cy += y;
      cz += z;
    }
    cx /= ring.length;
    cy /= ring.length;
    cz /= ring.length;

    const centerIdx = positions.length / 3;
    positions.push(cx, cy, cz);
    uvs.push(0.5, 0.5);

    const baseOffset = ringIndex * ringLen;
    for (let j = 0; j < ringLen - 1; j++) {
      const a = baseOffset + j;
      const b = baseOffset + j + 1;
      if (flip) {
        indices.push(centerIdx, b, a);
      } else {
        indices.push(centerIdx, a, b);
      }
    }
  };

  if (capRear) addCap(0, true);
  if (capFront) addCap(zSamples, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a Liberty Walk widebody overfender flare arch with smooth outer taper.
 */
function createOverfenderGeometry(
  innerR: number,
  outerR: number,
  depth: number,
  startAngle: number,
  endAngle: number,
  segments = 34
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const a = startAngle + (i / segments) * (endAngle - startAngle);
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segments; i >= 0; i--) {
    const a = startAngle + (i / segments) * (endAngle - startAngle);
    shape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.028,
    bevelSegments: 4,
    curveSegments: 24,
  });
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a true inverted-camber motorsport airfoil wing blade via ExtrudeGeometry.
 */
function createAirfoilBladeGeometry(
  span: number,
  chord: number,
  thickness: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const halfC = chord / 2;
  shape.moveTo(halfC, 0.0);
  shape.bezierCurveTo(
    halfC * 0.85,
    thickness * 0.58,
    -halfC * 0.15,
    thickness * 0.52,
    -halfC,
    thickness * 0.42
  );
  shape.lineTo(-halfC, thickness * 0.16);
  shape.bezierCurveTo(
    -halfC * 0.25,
    -thickness * 0.36,
    halfC * 0.62,
    -thickness * 0.65,
    halfC,
    0.0
  );

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.translate(0, 0, -span / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sleek rounded-shoulder tire profile using LatheGeometry.
 */
function createTireGeometry(radius: number, width: number): THREE.BufferGeometry {
  const halfW = width / 2;
  const innerR = radius * 0.68;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -halfW * 0.92),
    new THREE.Vector2(radius * 0.93, -halfW),
    new THREE.Vector2(radius * 0.985, -halfW * 0.88),
    new THREE.Vector2(radius, -halfW * 0.62),
    new THREE.Vector2(radius, halfW * 0.62),
    new THREE.Vector2(radius * 0.985, halfW * 0.88),
    new THREE.Vector2(radius * 0.93, halfW),
    new THREE.Vector2(innerR, halfW * 0.92),
  ];
  const geo = new THREE.LatheGeometry(pts, 44);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a helical coilover spring TubeGeometry.
 */
function createHelicalSpringGeometry(
  coilRadius: number,
  wireRadius: number,
  height: number,
  turns = 6.5
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const steps = Math.round(turns * 16);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    pts.push(
      new THREE.Vector3(
        Math.cos(angle) * coilRadius,
        -height / 2 + t * height,
        Math.sin(angle) * coilRadius
      )
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, steps, wireRadius, 8, false);
}

/**
 * Helper to create a smooth bent metallic pipe or wiring loom along 3D control points.
 */
function createPipeMesh(
  points: THREE.Vector3[],
  radius: number,
  material: THREE.Material,
  tubularSegments = 24,
  radialSegments = 10
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Cubic ease-in-out curve for the 2-second Exploded View assembly choreography.
 */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class GtrCarModel {
  public readonly root = new THREE.Group();
  public readonly chassisGroup = new THREE.Group();

  // Top-level exterior & interior groups
  public readonly bodyShellGroup = new THREE.Group();
  public readonly cockpitGroup = new THREE.Group();

  // Named explodable & articulated sub-assemblies under bodyShellGroup
  public readonly hoodAssemblyGroup = new THREE.Group();
  public readonly hoodPivot = new THREE.Group();
  public readonly frontFasciaGroup = new THREE.Group();
  public readonly roofGlassGroup = new THREE.Group();
  public readonly fendersLeftGroup = new THREE.Group();
  public readonly fendersRightGroup = new THREE.Group();
  public readonly skirtsLeftGroup = new THREE.Group();
  public readonly skirtsRightGroup = new THREE.Group();
  public readonly rearWingAssemblyGroup = new THREE.Group();
  public readonly rearDiffuserGroup = new THREE.Group();
  public readonly doorAssemblyL = new THREE.Group();
  public readonly doorAssemblyR = new THREE.Group();
  public readonly doorPivotL = new THREE.Group();
  public readonly doorPivotR = new THREE.Group();

  // 5 Named Top-Level Internal Mechanical Groups
  public readonly chassisFrameGroup = new THREE.Group();
  public readonly engineGroup = new THREE.Group();
  public readonly drivetrainGroup = new THREE.Group();
  public readonly suspensionGroup = new THREE.Group();
  public readonly electricalGroup = new THREE.Group();

  // Dynamic PBR materials
  private paintTextures: AutomotivePaintTextures;
  private paintMat: THREE.MeshPhysicalMaterial;
  private roofMat: THREE.MeshPhysicalMaterial;
  private carbonMat: THREE.MeshPhysicalMaterial;
  private glossBlackMat: THREE.MeshPhysicalMaterial;
  private matteBlackMat: THREE.MeshStandardMaterial;
  private glassMat: THREE.MeshPhysicalMaterial;
  private wheelMat: THREE.MeshStandardMaterial;
  private wheelLipMat: THREE.MeshStandardMaterial;
  private caliperMat: THREE.MeshStandardMaterial;
  private frontRotorMat!: THREE.MeshStandardMaterial;
  private rearRotorMat!: THREE.MeshStandardMaterial;
  private exhaustRingMat: THREE.MeshPhysicalMaterial;
  private brakeLightMat: THREE.MeshStandardMaterial;
  private brakeCoreMat: THREE.MeshStandardMaterial;
  private drlMat: THREE.MeshStandardMaterial;
  private accentBladeMat: THREE.MeshStandardMaterial;

  // Shared mechanical PBR materials
  private castAlumMat: THREE.MeshStandardMaterial;
  private polishedAlumMat: THREE.MeshStandardMaterial;
  private crimsonWrinkleMat: THREE.MeshStandardMaterial;
  private anodizedGoldMat: THREE.MeshStandardMaterial;
  private titaniumMat: THREE.MeshStandardMaterial;
  private steelMat: THREE.MeshStandardMaterial;

  // Inspection mode materials (CAD Wireframe + X-Ray Fresnel + 4 color-coded mechanical glows)
  private wireframeHullMat: THREE.MeshStandardMaterial;
  private cadEdgeMat: THREE.LineBasicMaterial;
  private xrayGhostMat: THREE.ShaderMaterial;
  private xrayEngineMat: THREE.MeshStandardMaterial;
  private xraySuspensionMat: THREE.MeshStandardMaterial;
  private xrayDrivetrainMat: THREE.MeshStandardMaterial;
  private xrayElectricalMat: THREE.MeshStandardMaterial;

  private trackedMeshes: TrackedMeshRecord[] = [];
  private cadEdgesBuilt = false;
  private explodeTargets: ExplodeTarget[] = [];
  private calloutAnchors: CalloutAnchorSpec[] = [];

  // Blueprint livery decal textures & materials
  private bodyDecalMats: Array<{
    mat: THREE.MeshStandardMaterial;
    darkTex: THREE.CanvasTexture;
    lightTex: THREE.CanvasTexture;
  }> = [];

  // Dynamic meshes / sub-groups
  private wheels: WheelAssembly[] = [];
  private suspensionRigs: SuspensionVisualRig[] = [];
  private steerWheelGroup!: THREE.Group;
  private clusterCanvas!: HTMLCanvasElement;
  private clusterCtx!: CanvasRenderingContext2D;
  private clusterTex!: THREE.CanvasTexture;
  private wingLowGroup = new THREE.Group();
  private wingSwanGroup = new THREE.Group();
  private wingDualGroup = new THREE.Group();
  private rollCageGroup = new THREE.Group();
  private centerLockMeshes: THREE.Mesh[] = [];
  private lugNutGroups: THREE.Group[] = [];
  private accentBladeMeshes: THREE.Mesh[] = [];
  private flameMeshes: THREE.Mesh[] = [];
  private headlightBeamMeshes: THREE.Mesh[] = [];
  private headlightBeamMats: THREE.ShaderMaterial[] = [];
  private headSpotCenter?: THREE.SpotLight;
  private contactShadowMesh?: THREE.Mesh;

  // Motion & inspection animation state
  private baseRideHeight = 0;
  private targetRideHeight = 0;
  private currentPaintColor = new THREE.Color('#EDF0F5');
  private targetPaintColor = new THREE.Color('#EDF0F5');
  private isRoofCarbon = false;
  private headlightsOn = true;
  private currentBrakeIntensity = 0;
  private frontBrakeHeat = 0;
  private rearBrakeHeat = 0;
  private thermalColorTemp = new THREE.Color();

  // Interactive Showroom toggles (Hood, Doors, Exploded View, View Mode)
  private hoodOpen = false;
  private hoodAngle = 0;
  private doorsOpen = false;
  private doorAngle = 0;

  private explodedTarget = false;
  private explodeLinearT = 0; // 0 -> 1 over 2.0 seconds
  private explodeEased = 0;

  private targetViewMode: VehicleViewMode = 'showcase';
  private activeVisualMode: VehicleViewMode = 'showcase';
  private modeFadeAlpha = 1; // 1 = fully settled, dips smoothly to 0 during 400ms transition

  constructor(initialPaint: PaintOption, initialTrim: TrimOption) {
    this.root.name = 'gtrR35Root';
    this.chassisGroup.name = 'chassisGroup';
    this.bodyShellGroup.name = 'bodyShellGroup';
    this.cockpitGroup.name = 'cockpitGroup';
    this.hoodAssemblyGroup.name = 'hoodAssemblyGroup';
    this.frontFasciaGroup.name = 'frontFasciaGroup';
    this.roofGlassGroup.name = 'roofGlassGroup';
    this.fendersLeftGroup.name = 'fendersLeftGroup';
    this.fendersRightGroup.name = 'fendersRightGroup';
    this.skirtsLeftGroup.name = 'skirtsLeftGroup';
    this.skirtsRightGroup.name = 'skirtsRightGroup';
    this.rearWingAssemblyGroup.name = 'rearWingAssemblyGroup';
    this.rearDiffuserGroup.name = 'rearDiffuserGroup';
    this.doorAssemblyL.name = 'doorAssemblyL';
    this.doorAssemblyR.name = 'doorAssemblyR';
    this.chassisFrameGroup.name = 'chassisFrameGroup';
    this.engineGroup.name = 'engineGroup';
    this.drivetrainGroup.name = 'drivetrainGroup';
    this.suspensionGroup.name = 'suspensionGroup';
    this.electricalGroup.name = 'electricalGroup';

    this.paintTextures = createAutomotivePaintTextures();
    const carbonTex = createCarbonTextures(6, 6);
    const carbonFineTex = createCarbonTextures(9, 6);

    this.currentPaintColor.set(initialPaint.hex);
    this.targetPaintColor.set(initialPaint.hex);

    this.paintMat = new THREE.MeshPhysicalMaterial({
      color: this.currentPaintColor.clone(),
      metalness: initialPaint.metalness,
      roughness: initialPaint.roughness,
      roughnessMap: this.paintTextures.flakeRoughnessMap,
      normalMap: this.paintTextures.flakeNormalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      clearcoat: initialPaint.clearcoat,
      clearcoatRoughness: initialPaint.clearcoatRoughness,
      clearcoatNormalMap: this.paintTextures.clearcoatNormalMap,
      clearcoatNormalScale: new THREE.Vector2(0.032, 0.032),
      iridescence: initialPaint.iridescence ?? 0,
      iridescenceIOR: initialPaint.iridescenceIOR ?? 1.3,
      envMapIntensity: 1.42,
    });

    this.roofMat = this.paintMat.clone();

    this.carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: carbonTex.map,
      normalMap: carbonTex.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: carbonTex.roughnessMap,
      metalness: 0.22,
      roughness: 0.9,
      clearcoat: 0.96,
      clearcoatRoughness: 0.06,
      clearcoatNormalMap: this.paintTextures.clearcoatNormalMap,
      clearcoatNormalScale: new THREE.Vector2(0.02, 0.02),
      envMapIntensity: 1.35,
    });

    this.glossBlackMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b0d11,
      metalness: 0.3,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.4,
    });

    this.matteBlackMat = new THREE.MeshStandardMaterial({
      color: 0x101216,
      metalness: 0.15,
      roughness: 0.82,
    });

    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b1018,
      metalness: 0.14,
      roughness: 0.03,
      transparent: true,
      opacity: 0.72,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.0,
    });

    this.wheelMat = new THREE.MeshStandardMaterial({
      color: initialTrim.visual.wheelColor,
      metalness: 0.74,
      roughness: 0.26,
      envMapIntensity: 1.25,
    });

    this.wheelLipMat = new THREE.MeshStandardMaterial({
      color: initialTrim.visual.wheelLipColor,
      metalness: 0.9,
      roughness: 0.16,
      envMapIntensity: 1.45,
    });

    this.caliperMat = new THREE.MeshStandardMaterial({
      color: initialTrim.visual.caliperColor,
      metalness: 0.45,
      roughness: 0.24,
    });

    this.exhaustRingMat = new THREE.MeshPhysicalMaterial({
      color: 0xbac2cc,
      metalness: 0.95,
      roughness: 0.14,
      iridescence: 0,
      iridescenceIOR: 1.8,
      envMapIntensity: 1.6,
    });

    this.brakeLightMat = new THREE.MeshStandardMaterial({
      color: 0xff1d25,
      emissive: 0xff1620,
      emissiveIntensity: 2.2,
      roughness: 0.12,
    });

    this.brakeCoreMat = new THREE.MeshStandardMaterial({
      color: 0xff5a45,
      emissive: 0xff2c1a,
      emissiveIntensity: 1.3,
      roughness: 0.2,
    });

    this.drlMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xeef5ff,
      emissiveIntensity: 3.4,
      roughness: 0.05,
    });

    this.accentBladeMat = new THREE.MeshStandardMaterial({
      color: 0xd91c28,
      emissive: 0x6b0810,
      emissiveIntensity: 0.35,
      metalness: 0.4,
      roughness: 0.25,
    });

    // Shared mechanical PBR materials
    this.castAlumMat = new THREE.MeshStandardMaterial({
      color: 0x9ca4b0,
      metalness: 0.78,
      roughness: 0.42,
      envMapIntensity: 1.15,
    });
    this.polishedAlumMat = new THREE.MeshStandardMaterial({
      color: 0xd9e0ea,
      metalness: 0.95,
      roughness: 0.14,
      envMapIntensity: 1.5,
    });
    this.crimsonWrinkleMat = new THREE.MeshStandardMaterial({
      color: 0xb41923,
      metalness: 0.22,
      roughness: 0.64,
    });
    this.anodizedGoldMat = new THREE.MeshStandardMaterial({
      color: 0xd4a12c,
      metalness: 0.84,
      roughness: 0.24,
    });
    this.titaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0xaab4c4,
      metalness: 0.92,
      roughness: 0.22,
      iridescence: 0.45,
      iridescenceIOR: 1.6,
    });
    this.steelMat = new THREE.MeshStandardMaterial({
      color: 0x454c57,
      metalness: 0.82,
      roughness: 0.36,
    });

    // === Inspection Mode Materials ===
    // 1. CAD Blueprint Wireframe Mode (deep matte dark-blue ghost hull + luminous cyan-blue EdgesGeometry)
    this.wireframeHullMat = new THREE.MeshStandardMaterial({
      color: 0x071226,
      emissive: 0x040b18,
      emissiveIntensity: 0.45,
      roughness: 0.94,
      metalness: 0.08,
      transparent: true,
      opacity: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });

    this.cadEdgeMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(0.32, 1.38, 1.95), // Crisp HDR cyan-blue blueprint contour lines!
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });

    // 2. X-Ray Translucent Fresnel Ghost Shader for Exterior Panels & Glass
    this.xrayGhostMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {
        uColor: { value: new THREE.Color(0x52c4ff) },
        uOpacity: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vec3 nTmp = normalMatrix * normal;
          vNormalView = nTmp / max(length(nTmp), 0.0001);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vec3 vTmp = -mvPosition.xyz;
          vViewDir = vTmp / max(length(vTmp), 0.0001);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vec3 nView = vNormalView / max(length(vNormalView), 0.0001);
          vec3 vDir = vViewDir / max(length(vViewDir), 0.0001);
          float ndotv = clamp(abs(dot(nView, vDir)), 0.0, 1.0);
          float fresnel = pow(max(1.0 - ndotv, 0.0001), 2.35);
          float alpha = clamp((0.045 + fresnel * 0.44) * uOpacity, 0.0, 1.0);
          vec3 col = max(uColor * (0.55 + fresnel * 1.45), vec3(0.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    // 3. Color-Coded Glowing X-Ray Internal Mechanical Materials
    this.xrayEngineMat = new THREE.MeshStandardMaterial({
      color: 0xff8a2b,
      emissive: 0xff5a0a,
      emissiveIntensity: 1.55,
      roughness: 0.35,
      metalness: 0.35,
    });
    this.xraySuspensionMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xe59600,
      emissiveIntensity: 1.45,
      roughness: 0.32,
      metalness: 0.45,
    });
    this.xrayDrivetrainMat = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x3b82f6,
      emissiveIntensity: 1.2,
      roughness: 0.38,
      metalness: 0.45,
    });
    this.xrayElectricalMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.65,
      roughness: 0.3,
      metalness: 0.3,
    });

    // Attach structured sub-groups under chassisGroup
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
      this.skirtsLeftGroup,
      this.skirtsRightGroup,
      this.rearWingAssemblyGroup,
      this.rearDiffuserGroup,
      this.doorAssemblyL,
      this.doorAssemblyR
    );

    // Build all exterior, interior, and internal mechanical assemblies
    this.buildContactShadow();
    this.buildMainBodyAndHingedHood(carbonFineTex);
    this.buildGreenhouseAndHingedDoors();
    this.buildCockpitInterior();
    this.buildWidebodyFendersAndAero();
    this.buildFrontFasciaAndHeadlights();
    this.buildRearFasciaAndTailLights();
    this.buildRearWings();
    this.buildBlueprintLiveryDecals();

    // Real internal mechanical assemblies
    this.buildChassisFrame();
    this.buildVr38dettEngine();
    this.buildDrivetrain();
    this.buildSuspensionCorners();
    this.buildElectricalAndPlumbing();

    // Wheels, sculpted Y-mesh rims, thermal brakes, and soft Fresnel drive beams
    this.buildWheelsAndBrakes();
    this.buildDriveHeadlights();

    // Register tracked meshes for Wireframe/X-Ray switching + Exploded View vectors + Callouts
    this.indexMeshesForInspection();
    this.registerExplodeTargetsAndCallouts();

    this.applyPaint(initialPaint, true);
    this.applyTrim(initialTrim);
  }

  private buildContactShadow() {
    const tex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.85, 5.55);
    // Bake XZ horizontal alignment directly into geometry so YXZ pitch/roll conforms cleanly to 3D hills!
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new THREE.Mesh(shadowGeo, shadowMat);
    mesh.userData.skipInspection = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.rotation.order = 'YXZ';
    mesh.position.set(0, 0.008, 0.02);
    this.contactShadowMesh = mesh;
    this.root.add(mesh);
  }

  private buildMainBodyAndHingedHood(carbonFine: CarbonTextureSet) {
    // Sculpted GT-R R35 main body loft with pinched wheel wells & recessed door opening bay
    // (door waist recessed slightly inward at z = 0.05 so hinged sculpted doors open cleanly into the cockpit!)
    const bodyStations: ZStation[] = [
      {
        z: -2.30,
        profile: [
          [0, 0.22],
          [0.74, 0.24],
          [0.88, 0.39],
          [0.89, 0.67],
          [0.81, 0.875],
          [0.64, 0.905],
          [0, 0.91],
        ],
      },
      {
        z: -1.84,
        profile: [
          [0, 0.17],
          [0.83, 0.18],
          [0.93, 0.38],
          [0.93, 0.69],
          [0.84, 0.89],
          [0.67, 0.912],
          [0, 0.915],
        ],
      },
      {
        z: -1.75,
        profile: [
          [0, 0.16],
          [0.60, 0.17],
          [0.61, 0.45],
          [0.66, 0.74],
          [0.85, 0.885],
          [0.68, 0.91],
          [0, 0.915],
        ],
      },
      {
        z: -1.37,
        profile: [
          [0, 0.15],
          [0.60, 0.16],
          [0.61, 0.46],
          [0.66, 0.745],
          [0.86, 0.885],
          [0.68, 0.91],
          [0, 0.912],
        ],
      },
      {
        z: -0.98,
        profile: [
          [0, 0.15],
          [0.60, 0.16],
          [0.61, 0.45],
          [0.67, 0.73],
          [0.84, 0.875],
          [0.68, 0.895],
          [0, 0.895],
        ],
      },
      {
        z: -0.80,
        profile: [
          [0, 0.14],
          [0.84, 0.15],
          [0.91, 0.36],
          [0.90, 0.68],
          [0.82, 0.865],
          [0.68, 0.885],
          [0, 0.885],
        ],
      },
      // Recessed door sill & inner cabin jamb (flush outer door panels cover this cleanly when closed!)
      {
        z: -0.52,
        profile: [
          [0, 0.14],
          [0.82, 0.15],
          [0.74, 0.28],
          [0.66, 0.36],
          [0.66, 0.42],
          [0.62, 0.42],
          [0, 0.24],
        ],
      },
      {
        z: 0.08,
        profile: [
          [0, 0.14],
          [0.82, 0.15],
          [0.74, 0.28],
          [0.66, 0.36],
          [0.66, 0.42],
          [0.62, 0.42],
          [0, 0.24],
        ],
      },
      {
        z: 0.68,
        profile: [
          [0, 0.14],
          [0.82, 0.15],
          [0.76, 0.28],
          [0.70, 0.42],
          [0.72, 0.72],
          [0.62, 0.78],
          [0, 0.74],
        ],
      },
      {
        z: 0.92,
        profile: [
          [0, 0.14],
          [0.83, 0.15],
          [0.91, 0.36],
          [0.90, 0.64],
          [0.80, 0.80],
          [0.64, 0.815],
          [0, 0.81],
        ],
      },
      {
        z: 1.02,
        profile: [
          [0, 0.15],
          [0.54, 0.16],
          [0.55, 0.44],
          [0.64, 0.72],
          [0.82, 0.79],
          [0.64, 0.80],
          [0, 0.795],
        ],
      },
      {
        z: 1.41,
        profile: [
          [0, 0.15],
          [0.54, 0.16],
          [0.55, 0.44],
          [0.64, 0.715],
          [0.82, 0.775],
          [0.62, 0.778],
          [0, 0.768],
        ],
      },
      {
        z: 1.79,
        profile: [
          [0, 0.15],
          [0.54, 0.16],
          [0.55, 0.42],
          [0.66, 0.67],
          [0.80, 0.72],
          [0.58, 0.725],
          [0, 0.715],
        ],
      },
      {
        z: 1.92,
        profile: [
          [0, 0.14],
          [0.83, 0.15],
          [0.92, 0.35],
          [0.89, 0.58],
          [0.78, 0.68],
          [0.55, 0.69],
          [0, 0.68],
        ],
      },
      {
        z: 2.31,
        profile: [
          [0, 0.14],
          [0.74, 0.15],
          [0.84, 0.30],
          [0.80, 0.47],
          [0.66, 0.55],
          [0.44, 0.57],
          [0, 0.57],
        ],
      },
    ];

    const bodyGeo = buildSymmetricLoft(bodyStations, 108, { capRear: true, capFront: false });
    const bodyMesh = new THREE.Mesh(bodyGeo, this.paintMat);
    bodyMesh.name = 'mainBodyShell';
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    this.bodyShellGroup.add(bodyMesh);

    // === ARTICULATED CARBON FIBER VENTED HOOD (Hinged at Windshield Cowl z = 0.90, y = 0.82!) ===
    this.hoodPivot.name = 'hoodPivot';
    this.hoodPivot.position.set(0, 0.82, 0.90);
    this.hoodAssemblyGroup.add(this.hoodPivot);

    const hoodCarbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: carbonFine.map,
      normalMap: carbonFine.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: carbonFine.roughnessMap,
      metalness: 0.22,
      roughness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.045,
      clearcoatNormalMap: this.paintTextures.clearcoatNormalMap,
      clearcoatNormalScale: new THREE.Vector2(0.022, 0.022),
      envMapIntensity: 1.5,
    });

    // Coordinates shifted into hoodPivot local space (origin at y=0.82, z=0.90)
    const hoodStations: ZStation[] = [
      {
        z: 0.0,
        profile: [
          [0, -0.02],
          [0.56, -0.03],
          [0.62, -0.002],
          [0.34, 0.015],
          [0, 0.018],
        ],
      },
      {
        z: 0.52,
        profile: [
          [0, -0.065],
          [0.54, -0.068],
          [0.59, -0.038],
          [0.32, -0.02],
          [0, -0.018],
        ],
      },
      {
        z: 1.08,
        profile: [
          [0, -0.17],
          [0.48, -0.17],
          [0.52, -0.14],
          [0.28, -0.125],
          [0, -0.122],
        ],
      },
      {
        z: 1.36,
        profile: [
          [0, -0.255],
          [0.40, -0.255],
          [0.43, -0.235],
          [0.22, -0.225],
          [0, -0.222],
        ],
      },
    ];
    const hoodGeo = buildSymmetricLoft(hoodStations, 28);
    const hoodMesh = new THREE.Mesh(hoodGeo, hoodCarbonMat);
    hoodMesh.name = 'carbonVentedHood';
    hoodMesh.castShadow = true;
    hoodMesh.receiveShadow = true;
    this.hoodPivot.add(hoodMesh);

    // Twin Dark Center Racing Stripes contoured along hinged hood
    const stripeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.022, 0.04),
      new THREE.Vector3(0, -0.013, 0.52),
      new THREE.Vector3(0, -0.117, 1.08),
      new THREE.Vector3(0, -0.214, 1.34),
    ]);
    const stripeSegs = 16;
    for (const side of [-1, 1]) {
      const positions: number[] = [];
      const indices: number[] = [];
      const cx = side * 0.062;
      const hw = 0.032;
      for (let i = 0; i <= stripeSegs; i++) {
        const pt = stripeCurve.getPoint(i / stripeSegs);
        positions.push(cx - hw, pt.y, pt.z, cx + hw, pt.y, pt.z);
      }
      for (let i = 0; i < stripeSegs; i++) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      sGeo.setIndex(indices);
      sGeo.computeVertexNormals();
      const stripeMesh = new THREE.Mesh(sGeo, this.glossBlackMat);
      stripeMesh.userData.skipCadEdges = true;
      this.hoodPivot.add(stripeMesh);
    }

    // Twin Sculpted Recessed NACA / Louvered Hood Vents attached cleanly to hoodPivot
    const ventShape = new THREE.Shape();
    ventShape.moveTo(-0.075, -0.20);
    ventShape.lineTo(0.075, -0.20);
    ventShape.lineTo(0.095, 0.20);
    ventShape.lineTo(-0.095, 0.20);
    ventShape.closePath();
    const ventBezelGeo = new THREE.ExtrudeGeometry(ventShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    ventBezelGeo.rotateX(Math.PI / 2);

    for (const side of [-1, 1]) {
      const ventGroup = new THREE.Group();
      ventGroup.position.set(side * 0.34, -0.024, 0.54);
      ventGroup.rotation.x = 0.138;
      ventGroup.rotation.z = -side * 0.06;

      ventGroup.add(new THREE.Mesh(ventBezelGeo, this.glossBlackMat));

      const recess = new THREE.Mesh(new THREE.PlaneGeometry(0.145, 0.36), this.matteBlackMat);
      recess.rotation.x = -Math.PI / 2;
      recess.position.y = 0.003;
      recess.userData.skipCadEdges = true;
      ventGroup.add(recess);

      for (let i = 0; i < 4; i++) {
        const louver = new THREE.Mesh(
          createAirfoilBladeGeometry(0.14, 0.042, 0.01),
          this.carbonMat
        );
        louver.position.set(0, 0.01, -0.11 + i * 0.075);
        louver.rotation.x = -0.34;
        ventGroup.add(louver);
      }
      this.hoodPivot.add(ventGroup);
    }
  }

  private buildGreenhouseAndHingedDoors() {
    // Sleek raked GT-R R35 glasshouse cabin loft (inside roofGlassGroup!)
    const cabinStations: ZStation[] = [
      {
        z: -1.62,
        profile: [
          [0, 0.88],
          [0.64, 0.885],
          [0.58, 0.905],
          [0, 0.91],
        ],
      },
      {
        z: -0.82,
        profile: [
          [0, 0.86],
          [0.73, 0.86],
          [0.57, 1.17],
          [0, 1.195],
        ],
      },
      {
        z: -0.18,
        profile: [
          [0, 0.84],
          [0.75, 0.84],
          [0.59, 1.215],
          [0, 1.242],
        ],
      },
      {
        z: 0.20,
        profile: [
          [0, 0.83],
          [0.74, 0.83],
          [0.58, 1.19],
          [0, 1.215],
        ],
      },
      {
        z: 0.92,
        profile: [
          [0, 0.80],
          [0.69, 0.80],
          [0.62, 0.83],
          [0, 0.84],
        ],
      },
    ];

    const glassGeo = buildSymmetricLoft(cabinStations, 32);
    const glassMesh = new THREE.Mesh(glassGeo, this.glassMat);
    glassMesh.name = 'cabinGlasshouse';
    glassMesh.castShadow = true;
    this.roofGlassGroup.add(glassMesh);

    // Sculpted Roof Cap Panel
    const roofStations: ZStation[] = [
      {
        z: -0.88,
        profile: [
          [0, 1.175],
          [0.54, 1.16],
          [0.51, 1.182],
          [0, 1.202],
        ],
      },
      {
        z: -0.20,
        profile: [
          [0, 1.225],
          [0.57, 1.205],
          [0.55, 1.228],
          [0, 1.252],
        ],
      },
      {
        z: 0.22,
        profile: [
          [0, 1.198],
          [0.56, 1.18],
          [0.53, 1.202],
          [0, 1.224],
        ],
      },
    ];
    const roofGeo = buildSymmetricLoft(roofStations, 18);
    const roofMesh = new THREE.Mesh(roofGeo, this.roofMat);
    roofMesh.name = 'roofPanel';
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    this.roofGlassGroup.add(roofMesh);

    for (const side of [-1, 1]) {
      const aPillar = createPipeMesh(
        [
          new THREE.Vector3(side * 0.63, 0.835, 0.91),
          new THREE.Vector3(side * 0.608, 1.025, 0.56),
          new THREE.Vector3(side * 0.58, 1.195, 0.21),
        ],
        0.03,
        this.glossBlackMat,
        16,
        10
      );
      this.roofGlassGroup.add(aPillar);

      const cPillar = createPipeMesh(
        [
          new THREE.Vector3(side * 0.58, 1.18, -0.80),
          new THREE.Vector3(side * 0.625, 1.05, -1.20),
          new THREE.Vector3(side * 0.65, 0.90, -1.58),
        ],
        0.044,
        this.paintMat,
        16,
        10
      );
      this.roofGlassGroup.add(cPillar);
    }

    // Front Windshield Wipers
    const wiperConfigs = [
      { pivotX: -0.06, tipX: -0.54, pivotZ: 0.89, tipZ: 0.77, tipY: 0.905 },
      { pivotX: 0.44, tipX: -0.02, pivotZ: 0.87, tipZ: 0.76, tipY: 0.91 },
    ];
    for (const w of wiperConfigs) {
      const pivotCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.02, 0.018, 12),
        this.matteBlackMat
      );
      pivotCap.position.set(w.pivotX, 0.838, w.pivotZ);
      this.roofGlassGroup.add(pivotCap);

      const arm = createPipeMesh(
        [
          new THREE.Vector3(w.pivotX, 0.848, w.pivotZ),
          new THREE.Vector3((w.pivotX + w.tipX) * 0.5, 0.882, (w.pivotZ + w.tipZ) * 0.5 + 0.02),
          new THREE.Vector3(w.tipX, w.tipY, w.tipZ),
        ],
        0.0065,
        this.glossBlackMat,
        12,
        6
      );
      this.roofGlassGroup.add(arm);

      const blade = createPipeMesh(
        [
          new THREE.Vector3(w.tipX + 0.36, w.tipY - 0.036, w.tipZ + 0.065),
          new THREE.Vector3(w.tipX + 0.18, w.tipY - 0.014, w.tipZ + 0.03),
          new THREE.Vector3(w.tipX, w.tipY, w.tipZ),
        ],
        0.005,
        this.matteBlackMat,
        10,
        6
      );
      this.roofGlassGroup.add(blade);
    }

    // Rear Window Defroster Grid Lines
    const defrosterTex = createRearDefrosterTexture();
    const defrosterMat = new THREE.MeshBasicMaterial({
      map: defrosterTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const defrosterMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.62), defrosterMat);
    defrosterMesh.userData.skipInspection = true;
    defrosterMesh.position.set(0, 1.056, -1.215);
    defrosterMesh.rotation.order = 'YXZ';
    defrosterMesh.rotation.y = Math.PI;
    defrosterMesh.rotation.x = -(Math.PI / 2 - 0.35);
    this.roofGlassGroup.add(defrosterMesh);

    // LB★PERFORMANCE Windshield Banner Strip
    const bannerTex = createPlateTexture('LB★PERFORMANCE', {
      bg: '#0a0c10',
      fg: '#F8FAFC',
      fontSize: 44,
      width: 512,
      height: 88,
    });
    const bannerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.06, 0.11),
      new THREE.MeshBasicMaterial({ map: bannerTex })
    );
    bannerMesh.userData.skipCadEdges = true;
    bannerMesh.position.set(0, 1.168, 0.295);
    bannerMesh.rotation.x = -1.07;
    this.roofGlassGroup.add(bannerMesh);

    // === ARTICULATED SCULPTED GT-R DOORS (Hinged at A-Pillar Front x = ±0.88, y = 0.50, z = +0.76) ===
    // Sculpted door cross-section extruded cleanly from front hinge (0) to rear jamb (-1.38)
    const buildDoorSkinGeo = (side: number) => {
      const s = new THREE.Shape();
      // Cross-section in XY plane relative to door hinge (x=0 is at world ±0.88, y=0 is at world 0.50)
      const o = side; // +1 for left (+X), -1 for right (-X)
      s.moveTo(-o * 0.06, -0.32); // Lower sill inner edge (y=0.18)
      s.lineTo(o * 0.005, -0.31); // Lower rocker flare
      s.quadraticCurveTo(o * 0.042, -0.12, o * 0.025, 0.16); // Sculpted door waist bulge
      s.lineTo(-o * 0.055, 0.34); // Beltline shoulder crown (y=0.84)
      s.lineTo(-o * 0.12, 0.32); // Inner window ledge
      s.lineTo(-o * 0.12, -0.29); // Inner door trim panel
      s.closePath();

      const geo = new THREE.ExtrudeGeometry(s, {
        depth: 1.38,
        bevelEnabled: true,
        bevelThickness: 0.016,
        bevelSize: 0.012,
        bevelSegments: 3,
      });
      // Extrude runs +Z; shift backward so door extends from z=0 (front hinge) to z=-1.38 (rear B-pillar)!
      geo.translate(0, 0, -1.38);
      geo.computeVertexNormals();
      return geo;
    };

    const teardropPts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.072),
      new THREE.Vector2(0.032, -0.056),
      new THREE.Vector2(0.045, -0.022),
      new THREE.Vector2(0.044, 0.022),
      new THREE.Vector2(0.030, 0.056),
      new THREE.Vector2(0.008, 0.076),
      new THREE.Vector2(0.0, 0.079),
    ];
    const mirrorCapGeo = new THREE.LatheGeometry(teardropPts, 24);
    mirrorCapGeo.rotateX(Math.PI / 2);
    mirrorCapGeo.scale(1.65, 0.92, 1.05);
    mirrorCapGeo.computeVertexNormals();

    const mirrorGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbe6f5,
      metalness: 0.98,
      roughness: 0.03,
      envMapIntensity: 2.0,
    });

    const handleShape = new THREE.Shape();
    handleShape.moveTo(-0.08, -0.016);
    handleShape.lineTo(0.065, -0.016);
    handleShape.quadraticCurveTo(0.085, 0, 0.065, 0.016);
    handleShape.lineTo(-0.08, 0.016);
    handleShape.quadraticCurveTo(-0.092, 0, -0.08, -0.016);
    const handleGeo = new THREE.ExtrudeGeometry(handleShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });

    const innerCardMat = new THREE.MeshStandardMaterial({
      color: 0x161920,
      roughness: 0.85,
      metalness: 0.05,
    });

    const doorConfigs = [
      { side: 1, assembly: this.doorAssemblyL, pivot: this.doorPivotL },
      { side: -1, assembly: this.doorAssemblyR, pivot: this.doorPivotR },
    ];

    for (const cfg of doorConfigs) {
      cfg.pivot.position.set(cfg.side * 0.88, 0.50, 0.76);
      cfg.assembly.add(cfg.pivot);

      // Sculpted painted outer door panel
      const doorPanel = new THREE.Mesh(buildDoorSkinGeo(cfg.side), this.paintMat);
      doorPanel.castShadow = true;
      doorPanel.receiveShadow = true;
      cfg.pivot.add(doorPanel);

      // Inner Alcantara door card + armrest pad
      const innerCard = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.46, 1.24), innerCardMat);
      innerCard.position.set(-cfg.side * 0.12, 0.02, -0.68);
      cfg.pivot.add(innerCard);

      // Flush sculpted GT-R exterior door handle (swings with the door!)
      const handle = new THREE.Mesh(handleGeo, this.glossBlackMat);
      handle.rotation.y = cfg.side * (Math.PI / 2);
      handle.position.set(cfg.side * 0.018, 0.24, -1.10);
      cfg.pivot.add(handle);

      // Swept Aero Mirror Stalk + Tapered Teardrop Carbon Mirror Housing (mounted on the door!)
      const stalk = createPipeMesh(
        [
          new THREE.Vector3(-cfg.side * 0.06, 0.325, -0.24),
          new THREE.Vector3(cfg.side * 0.00, 0.355, -0.27),
          new THREE.Vector3(cfg.side * 0.06, 0.388, -0.29),
        ],
        0.017,
        this.glossBlackMat,
        12,
        8
      );
      cfg.pivot.add(stalk);

      const mirrorHousing = new THREE.Group();
      mirrorHousing.position.set(cfg.side * 0.075, 0.395, -0.30);
      mirrorHousing.rotation.y = -cfg.side * 0.16;
      mirrorHousing.rotation.z = cfg.side * 0.06;

      const cap = new THREE.Mesh(mirrorCapGeo, this.carbonMat);
      cap.castShadow = true;
      mirrorHousing.add(cap);

      const mirrorGlass = new THREE.Mesh(new THREE.CircleGeometry(0.048, 20), mirrorGlassMat);
      mirrorGlass.scale.set(1.42, 0.78, 1);
      mirrorGlass.rotation.y = Math.PI;
      mirrorGlass.position.set(0, -0.002, -0.072);
      mirrorGlass.userData.skipCadEdges = true;
      mirrorHousing.add(mirrorGlass);

      cfg.pivot.add(mirrorHousing);
    }
  }

  private buildCockpitInterior() {
    const alcantaraMat = new THREE.MeshStandardMaterial({
      color: 0x161920,
      roughness: 0.88,
      metalness: 0.04,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x1a1d24,
      roughness: 0.56,
      metalness: 0.08,
    });
    const crimsonAccentMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.52,
      metalness: 0.12,
    });

    // 1. Sculpted Carbon & Leather Dashboard + Driver Instrument Binnacle Cowl
    const dashShape = new THREE.Shape();
    dashShape.moveTo(-0.22, -0.09);
    dashShape.lineTo(0.24, -0.09);
    dashShape.quadraticCurveTo(0.26, 0.08, 0.16, 0.13);
    dashShape.lineTo(-0.18, 0.11);
    dashShape.quadraticCurveTo(-0.25, 0.04, -0.22, -0.09);
    const dashGeo = new THREE.ExtrudeGeometry(dashShape, {
      depth: 1.28,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 3,
    });
    dashGeo.translate(0, 0, -0.64);
    dashGeo.rotateY(Math.PI / 2);
    const dashMesh = new THREE.Mesh(dashGeo, leatherMat);
    dashMesh.position.set(0, 0.77, 0.54);
    this.cockpitGroup.add(dashMesh);

    const binnacleHood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.145, 0.32, 24, 1, true, 0, Math.PI),
      this.carbonMat
    );
    binnacleHood.rotation.z = Math.PI / 2;
    binnacleHood.position.set(-0.33, 0.855, 0.44);
    this.cockpitGroup.add(binnacleHood);

    // Illuminated Live-Updating R35 Digital Instrument Cluster Screen (RHD -X side)
    this.clusterTex = createR35DashboardTexture('cluster');
    this.clusterCanvas = this.clusterTex.image as HTMLCanvasElement;
    this.clusterCtx = this.clusterCanvas.getContext('2d')!;
    const clusterScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.29, 0.105),
      new THREE.MeshStandardMaterial({
        map: this.clusterTex,
        emissiveMap: this.clusterTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 1.25,
        roughness: 0.15,
      })
    );
    clusterScreen.userData.keepInXRay = true;
    clusterScreen.userData.skipCadEdges = true;
    clusterScreen.rotation.order = 'YXZ';
    clusterScreen.rotation.y = Math.PI;
    clusterScreen.rotation.x = -0.18;
    clusterScreen.position.set(-0.33, 0.855, 0.465);
    this.cockpitGroup.add(clusterScreen);

    // Center Polyphony Digital R35 Multi-Function Display Screen
    const mfdTex = createR35DashboardTexture('mfd');
    const mfdBezel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.145, 0.03), this.carbonMat);
    mfdBezel.position.set(0, 0.835, 0.445);
    mfdBezel.rotation.x = 0.2;
    this.cockpitGroup.add(mfdBezel);

    const mfdScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.21, 0.118),
      new THREE.MeshStandardMaterial({
        map: mfdTex,
        emissiveMap: mfdTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 1.2,
        roughness: 0.12,
      })
    );
    mfdScreen.userData.keepInXRay = true;
    mfdScreen.userData.skipCadEdges = true;
    mfdScreen.rotation.order = 'YXZ';
    mfdScreen.rotation.y = Math.PI;
    mfdScreen.rotation.x = -0.2;
    mfdScreen.position.set(0, 0.835, 0.426);
    this.cockpitGroup.add(mfdScreen);

    for (const vx of [-0.55, -0.15, 0.15, 0.55]) {
      const ventRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.006, 10, 20),
        this.polishedAlumMat
      );
      ventRing.position.set(vx, 0.815, 0.34);
      this.cockpitGroup.add(ventRing);
    }

    // 2. Sculpted Center Console Tunnel + Carbon Finisher + GT-R Shifter
    const consoleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.24, 1.06), leatherMat);
    consoleMesh.position.set(0, 0.47, -0.04);
    this.cockpitGroup.add(consoleMesh);

    const consoleTop = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.025, 0.96), this.carbonMat);
    consoleTop.position.set(0, 0.595, -0.04);
    this.cockpitGroup.add(consoleTop);

    const shiftStalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.028, 0.11, 14),
      this.polishedAlumMat
    );
    shiftStalk.position.set(0, 0.65, 0.14);
    shiftStalk.rotation.x = -0.18;
    this.cockpitGroup.add(shiftStalk);

    const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 14), crimsonAccentMat);
    shiftKnob.position.set(0, 0.705, 0.152);
    this.cockpitGroup.add(shiftKnob);

    const startBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.008, 16),
      new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        emissive: 0xd91c28,
        emissiveIntensity: 1.4,
      })
    );
    startBtn.position.set(0, 0.61, 0.02);
    this.cockpitGroup.add(startBtn);

    // 3. Flat-Bottom GT-R Steering Wheel + Brushed-Aluminum Shift Paddles (RHD -X side!)
    const steerColumnGroup = new THREE.Group();
    steerColumnGroup.position.set(-0.33, 0.825, 0.285);
    steerColumnGroup.rotation.x = 0.28;

    // Rotating steering rim + hub + spokes sub-group (paddles remain fixed to column like real R35!)
    this.steerWheelGroup = new THREE.Group();
    steerColumnGroup.add(this.steerWheelGroup);

    const rimPts: THREE.Vector3[] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const rx = Math.cos(a) * 0.152;
      let ry = Math.sin(a) * 0.152;
      if (ry < -0.125) ry = -0.125;
      rimPts.push(new THREE.Vector3(rx, ry, 0));
    }
    const rimCurve = new THREE.CatmullRomCurve3(rimPts, true);
    this.steerWheelGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 40, 0.017, 10, true), leatherMat)
    );

    const topBand = new THREE.Mesh(new THREE.TorusGeometry(0.0185, 0.005, 8, 14), crimsonAccentMat);
    topBand.position.set(0, 0.152, 0);
    topBand.rotation.y = Math.PI / 2;
    this.steerWheelGroup.add(topBand);

    const hubBoss = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.054, 0.045, 20),
      alcantaraMat
    );
    hubBoss.rotation.x = Math.PI / 2;
    this.steerWheelGroup.add(hubBoss);

    for (const ang of [0, Math.PI, -Math.PI / 2]) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.016), this.polishedAlumMat);
      spoke.position.set(Math.cos(ang) * 0.078, Math.sin(ang) * 0.078, -0.004);
      spoke.rotation.z = ang;
      this.steerWheelGroup.add(spoke);
    }

    const paddleShape = new THREE.Shape();
    paddleShape.moveTo(0, -0.036);
    paddleShape.lineTo(0.038, -0.042);
    paddleShape.quadraticCurveTo(0.048, 0, 0.036, 0.058);
    paddleShape.lineTo(0, 0.042);
    paddleShape.closePath();
    const paddleGeo = new THREE.ExtrudeGeometry(paddleShape, {
      depth: 0.006,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    });
    for (const side of [-1, 1]) {
      const paddle = new THREE.Mesh(paddleGeo, this.polishedAlumMat);
      paddle.scale.x = side;
      paddle.position.set(side * 0.072, 0.01, 0.042);
      steerColumnGroup.add(paddle);
    }
    this.cockpitGroup.add(steerColumnGroup);

    // 4. Twin Contoured Bolstered Racing Bucket Seats
    const seatProfile = new THREE.Shape();
    seatProfile.moveTo(0, 0);
    seatProfile.lineTo(0.42, 0.03);
    seatProfile.quadraticCurveTo(0.47, 0.06, 0.45, 0.11);
    seatProfile.lineTo(0.12, 0.10);
    seatProfile.lineTo(-0.08, 0.66);
    seatProfile.quadraticCurveTo(-0.11, 0.74, -0.04, 0.76);
    seatProfile.lineTo(0.04, 0.74);
    seatProfile.lineTo(-0.15, 0.12);
    seatProfile.quadraticCurveTo(-0.14, 0.02, 0, 0);

    const bolsterGeo = new THREE.ExtrudeGeometry(seatProfile, {
      depth: 0.085,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 3,
    });
    bolsterGeo.rotateY(-Math.PI / 2);

    for (const side of [-1, 1]) {
      const seatGroup = new THREE.Group();
      seatGroup.position.set(side * 0.34, 0.34, -0.26);

      const baseCushion = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.09, 0.44), alcantaraMat);
      baseCushion.position.set(0, 0.06, 0.16);
      baseCushion.rotation.x = -0.08;
      seatGroup.add(baseCushion);

      const backCenter = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.60, 0.08), alcantaraMat);
      backCenter.position.set(0, 0.39, -0.10);
      backCenter.rotation.x = -0.24;
      seatGroup.add(backCenter);

      const backShell = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.025), this.carbonMat);
      backShell.position.set(0, 0.40, -0.145);
      backShell.rotation.x = -0.24;
      seatGroup.add(backShell);

      for (const bSide of [-1, 1]) {
        const bolster = new THREE.Mesh(bolsterGeo, leatherMat);
        bolster.position.set(bSide * 0.165, 0, -0.04);
        seatGroup.add(bolster);
      }

      const headrest = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.125, 0.15, 16),
        crimsonAccentMat
      );
      headrest.scale.set(1.15, 1.0, 0.52);
      headrest.position.set(0, 0.72, -0.19);
      seatGroup.add(headrest);

      for (const hx of [-0.075, 0.075]) {
        const eyelet = new THREE.Mesh(
          new THREE.TorusGeometry(0.026, 0.006, 8, 14),
          this.polishedAlumMat
        );
        eyelet.scale.set(1.3, 0.65, 1);
        eyelet.position.set(hx, 0.59, -0.155);
        eyelet.rotation.x = -0.24;
        seatGroup.add(eyelet);
      }

      this.cockpitGroup.add(seatGroup);
    }

    // 5. Optional Half Roll Cage (Track Carbon & Ultimate Trims!)
    const cageMat = new THREE.MeshStandardMaterial({
      color: 0xd91c28,
      metalness: 0.65,
      roughness: 0.25,
    });
    const mainHoop = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.022, 10, 28, Math.PI), cageMat);
    mainHoop.position.set(0, 0.68, -0.62);
    this.rollCageGroup.add(mainHoop);

    const diagBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.92, 10), cageMat);
    diagBar.position.set(0, 0.88, -0.62);
    diagBar.rotation.z = 0.95;
    this.rollCageGroup.add(diagBar);

    for (const side of [-1, 1]) {
      const rearStay = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 10), cageMat);
      rearStay.position.set(side * 0.42, 0.92, -0.92);
      rearStay.rotation.x = 0.72;
      this.rollCageGroup.add(rearStay);
    }
    this.cockpitGroup.add(this.rollCageGroup);
  }

  private buildWidebodyFendersAndAero() {
    const rivetGeo = new THREE.SphereGeometry(0.0085, 8, 8);
    const rivetMat = new THREE.MeshStandardMaterial({
      color: 0xd4dae3,
      metalness: 0.95,
      roughness: 0.15,
    });

    const wheelCenters = [
      { z: 1.41, innerR: 0.392, outerR: 0.498, flareX: 0.74, depth: 0.265, isFront: true },
      { z: -1.37, innerR: 0.396, outerR: 0.512, flareX: 0.74, depth: 0.295, isFront: false },
    ];

    const wellLinerMat = new THREE.MeshStandardMaterial({
      color: 0x0a0c10,
      roughness: 0.92,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });

    for (const wc of wheelCenters) {
      const archGeo = createOverfenderGeometry(
        wc.innerR,
        wc.outerR,
        wc.depth,
        -0.34,
        Math.PI + 0.34,
        34
      );
      const linerGeo = new THREE.CylinderGeometry(
        wc.innerR + 0.008,
        wc.innerR + 0.008,
        0.44,
        28,
        1,
        true,
        0,
        Math.PI
      );

      for (const side of [-1, 1]) {
        const targetGroup = side === 1 ? this.fendersLeftGroup : this.fendersRightGroup;

        const arch = new THREE.Mesh(archGeo, this.paintMat);
        arch.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
        arch.position.set(side * wc.flareX, 0.355, wc.z);
        arch.castShadow = true;
        arch.receiveShadow = true;
        targetGroup.add(arch);

        const liner = new THREE.Mesh(linerGeo, wellLinerMat);
        liner.rotation.z = Math.PI / 2;
        liner.position.set(side * 0.84, 0.355, wc.z);
        liner.userData.skipCadEdges = true;
        this.bodyShellGroup.add(liner);

        const rivetCount = 9;
        for (let r = 0; r < rivetCount; r++) {
          const a = 0.14 + (r / (rivetCount - 1)) * (Math.PI - 0.28);
          const rr = wc.outerR - 0.02;
          const rivet = new THREE.Mesh(rivetGeo, rivetMat);
          rivet.userData.skipCadEdges = true;
          rivet.position.set(
            side * (wc.flareX + wc.depth + 0.028),
            0.355 + Math.sin(a) * rr,
            wc.z + Math.cos(a) * rr
          );
          targetGroup.add(rivet);
        }
      }
    }

    // Front Fender Side Aero Vents
    for (const side of [-1, 1]) {
      const targetGroup = side === 1 ? this.fendersLeftGroup : this.fendersRightGroup;
      const ventHousing = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.18), this.carbonMat);
      ventHousing.position.set(side * 0.93, 0.44, 0.86);
      ventHousing.rotation.y = side * 0.16;
      targetGroup.add(ventHousing);

      for (let i = 0; i < 3; i++) {
        const fin = new THREE.Mesh(
          createAirfoilBladeGeometry(0.14, 0.048, 0.012),
          this.glossBlackMat
        );
        fin.rotation.y = Math.PI / 2;
        fin.position.set(side * 0.94, 0.37 + i * 0.065, 0.86);
        targetGroup.add(fin);
      }
    }

    // Sculpted Carbon Fiber Side Skirts + Tapered Rear Aero Blade Winglets
    const wingletShape = new THREE.Shape();
    wingletShape.moveTo(-0.12, 0);
    wingletShape.lineTo(0.13, 0);
    wingletShape.lineTo(0.11, 0.16);
    wingletShape.quadraticCurveTo(0.02, 0.14, -0.12, 0.04);
    wingletShape.closePath();
    const wingletGeo = new THREE.ExtrudeGeometry(wingletShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    wingletGeo.rotateY(Math.PI / 2);

    for (const side of [-1, 1]) {
      const targetSkirtGroup = side === 1 ? this.skirtsLeftGroup : this.skirtsRightGroup;

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.042, 2.02), this.carbonMat);
      skirt.position.set(side * 0.93, 0.125, 0.03);
      skirt.castShadow = true;
      skirt.receiveShadow = true;
      targetSkirtGroup.add(skirt);

      const winglet = new THREE.Mesh(wingletGeo, this.carbonMat);
      winglet.position.set(side * 1.045, 0.115, -0.84);
      winglet.castShadow = true;
      targetSkirtGroup.add(winglet);

      const accent = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 1.98), this.accentBladeMat);
      accent.position.set(side * 1.052, 0.116, 0.03);
      accent.userData.skipCadEdges = true;
      this.accentBladeMeshes.push(accent);
      targetSkirtGroup.add(accent);
    }
  }

  private buildFrontFasciaAndHeadlights() {
    // === 1. OPEN TRAPEZOIDAL GT-R FRONT FASCIA FRAME (Inside frontFasciaGroup!) ===
    const fasciaOuter = new THREE.Shape();
    fasciaOuter.moveTo(-0.74, 0.15);
    fasciaOuter.lineTo(0.74, 0.15);
    fasciaOuter.lineTo(0.84, 0.30);
    fasciaOuter.lineTo(0.80, 0.47);
    fasciaOuter.lineTo(0.66, 0.55);
    fasciaOuter.lineTo(0.44, 0.57);
    fasciaOuter.lineTo(-0.44, 0.57);
    fasciaOuter.lineTo(-0.66, 0.55);
    fasciaOuter.lineTo(-0.80, 0.47);
    fasciaOuter.lineTo(-0.84, 0.30);
    fasciaOuter.closePath();

    const centerMouth = new THREE.Path();
    centerMouth.moveTo(-0.49, 0.17);
    centerMouth.lineTo(0.49, 0.17);
    centerMouth.lineTo(0.42, 0.475);
    centerMouth.lineTo(-0.42, 0.475);
    centerMouth.closePath();
    fasciaOuter.holes.push(centerMouth);

    for (const side of [-1, 1]) {
      const ductHole = new THREE.Path();
      if (side === 1) {
        ductHole.moveTo(0.55, 0.185);
        ductHole.lineTo(0.76, 0.195);
        ductHole.lineTo(0.74, 0.395);
        ductHole.lineTo(0.54, 0.385);
      } else {
        ductHole.moveTo(-0.76, 0.195);
        ductHole.lineTo(-0.55, 0.185);
        ductHole.lineTo(-0.54, 0.385);
        ductHole.lineTo(-0.74, 0.395);
      }
      ductHole.closePath();
      fasciaOuter.holes.push(ductHole);
    }

    const fasciaGeo = new THREE.ExtrudeGeometry(fasciaOuter, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
    const fasciaMesh = new THREE.Mesh(fasciaGeo, this.paintMat);
    fasciaMesh.position.set(0, 0, 2.27);
    fasciaMesh.castShadow = true;
    fasciaMesh.receiveShadow = true;
    this.frontFasciaGroup.add(fasciaMesh);

    const bezelShape = new THREE.Shape();
    bezelShape.moveTo(-0.52, 0.155);
    bezelShape.lineTo(0.52, 0.155);
    bezelShape.lineTo(0.45, 0.495);
    bezelShape.lineTo(-0.45, 0.495);
    bezelShape.closePath();
    const bezelInner = new THREE.Path();
    bezelInner.moveTo(-0.48, 0.175);
    bezelInner.lineTo(0.48, 0.175);
    bezelInner.lineTo(0.415, 0.47);
    bezelInner.lineTo(-0.415, 0.47);
    bezelInner.closePath();
    bezelShape.holes.push(bezelInner);

    const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    const mouthBezel = new THREE.Mesh(bezelGeo, this.glossBlackMat);
    mouthBezel.position.set(0, 0, 2.25);
    this.frontFasciaGroup.add(mouthBezel);

    const honeycombTex = createHoneycombGrilleTexture();
    const grilleMat = new THREE.MeshStandardMaterial({
      map: honeycombTex,
      alphaTest: 0.35,
      transparent: true,
      side: THREE.DoubleSide,
      roughness: 0.5,
      metalness: 0.4,
    });
    const grilleMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.31), grilleMat);
    grilleMesh.userData.skipCadEdges = true;
    grilleMesh.position.set(0, 0.32, 2.312);
    this.frontFasciaGroup.add(grilleMesh);

    // === 2. VISIBLE BRUSHED-ALUMINUM TWIN-TURBO FMIC + CHARGE PIPES (Inside engineGroup!) ===
    const fmicTex = createIntercoolerCoreTextures();
    const fmicCoreMat = new THREE.MeshStandardMaterial({
      map: fmicTex.map,
      bumpMap: fmicTex.bumpMap,
      bumpScale: 0.008,
      metalness: 0.86,
      roughness: 0.28,
      envMapIntensity: 1.4,
    });
    const fmicGroup = new THREE.Group();
    fmicGroup.name = 'frontMountIntercooler';

    const fmicCore = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.25, 0.082), fmicCoreMat);
    fmicCore.position.set(0, 0.295, 2.18);
    fmicGroup.add(fmicCore);

    const siliconeMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.38,
      metalness: 0.1,
    });
    for (const side of [-1, 1]) {
      const endTank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.058, 0.255, 16),
        this.castAlumMat
      );
      endTank.scale.set(0.85, 1, 0.78);
      endTank.position.set(side * 0.415, 0.295, 2.18);
      fmicGroup.add(endTank);

      const coupler = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.055, 14),
        siliconeMat
      );
      coupler.rotation.z = Math.PI / 2;
      coupler.position.set(side * 0.46, 0.33, 2.16);
      fmicGroup.add(coupler);

      const chargePipe = createPipeMesh(
        [
          new THREE.Vector3(side * 0.47, 0.33, 2.16),
          new THREE.Vector3(side * 0.51, 0.35, 2.02),
          new THREE.Vector3(side * 0.45, 0.45, 1.82),
          new THREE.Vector3(side * 0.34, 0.56, 1.56),
        ],
        0.028,
        this.polishedAlumMat,
        20,
        10
      );
      fmicGroup.add(chargePipe);
    }
    this.engineGroup.add(fmicGroup);

    const crossBar = new THREE.Mesh(
      createAirfoilBladeGeometry(0.96, 0.075, 0.042),
      this.carbonMat
    );
    crossBar.position.set(0, 0.365, 2.332);
    this.frontFasciaGroup.add(crossBar);

    const frontPlateTex = createPlateTexture('LB★PERFORMANCE', {
      bg: '#0c0e13',
      fg: '#F3F6FA',
      fontSize: 40,
      width: 512,
      height: 112,
      border: true,
    });
    const frontPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.072),
      new THREE.MeshBasicMaterial({ map: frontPlateTex })
    );
    frontPlate.userData.skipCadEdges = true;
    frontPlate.position.set(0, 0.365, 2.374);
    this.frontFasciaGroup.add(frontPlate);

    const gtrTex = createGtrBadgeTexture();
    const gtrBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.115, 0.085),
      new THREE.MeshBasicMaterial({ map: gtrTex })
    );
    gtrBadge.userData.skipCadEdges = true;
    gtrBadge.position.set(0, 0.51, 2.342);
    gtrBadge.rotation.x = -0.22;
    this.frontFasciaGroup.add(gtrBadge);

    const ductRedMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      metalness: 0.52,
      roughness: 0.24,
    });
    for (const side of [-1, 1]) {
      const ductBacking = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.22), grilleMat);
      ductBacking.userData.skipCadEdges = true;
      ductBacking.position.set(side * 0.65, 0.285, 2.26);
      ductBacking.rotation.y = -side * 0.12;
      this.frontFasciaGroup.add(ductBacking);

      const redVane = new THREE.Mesh(createAirfoilBladeGeometry(0.20, 0.095, 0.024), ductRedMat);
      redVane.rotation.z = Math.PI / 2;
      redVane.position.set(side * 0.565, 0.285, 2.31);
      this.frontFasciaGroup.add(redVane);
    }

    // Extended Sculpted Carbon Front Splitter + Tapered Endplates + Swept Canards
    const splitterShape = new THREE.Shape();
    splitterShape.moveTo(-0.96, -0.20);
    splitterShape.lineTo(0.96, -0.20);
    splitterShape.quadraticCurveTo(0.96, 0.14, 0.72, 0.22);
    splitterShape.lineTo(-0.72, 0.22);
    splitterShape.quadraticCurveTo(-0.96, 0.14, -0.96, -0.20);
    const splitterGeo = new THREE.ExtrudeGeometry(splitterShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    splitterGeo.rotateX(Math.PI / 2);
    const splitter = new THREE.Mesh(splitterGeo, this.carbonMat);
    splitter.position.set(0, 0.12, 2.27);
    splitter.castShadow = true;
    splitter.receiveShadow = true;
    this.frontFasciaGroup.add(splitter);

    const frontAccent = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.012, 0.014), this.accentBladeMat);
    frontAccent.userData.skipCadEdges = true;
    frontAccent.position.set(0, 0.105, 2.495);
    this.accentBladeMeshes.push(frontAccent);
    this.frontFasciaGroup.add(frontAccent);

    const endplateShape = new THREE.Shape();
    endplateShape.moveTo(-0.16, 0);
    endplateShape.lineTo(0.17, 0);
    endplateShape.lineTo(0.14, 0.14);
    endplateShape.quadraticCurveTo(0, 0.13, -0.16, 0.04);
    endplateShape.closePath();
    const endplateGeo = new THREE.ExtrudeGeometry(endplateShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    endplateGeo.rotateY(Math.PI / 2);

    for (const side of [-1, 1]) {
      const endplate = new THREE.Mesh(endplateGeo, this.carbonMat);
      endplate.position.set(side * 0.965, 0.105, 2.21);
      endplate.castShadow = true;
      this.frontFasciaGroup.add(endplate);

      const canard = new THREE.Mesh(
        createAirfoilBladeGeometry(0.24, 0.13, 0.014),
        this.carbonMat
      );
      canard.position.set(side * 0.90, 0.32, 2.09);
      canard.rotation.order = 'YXZ';
      canard.rotation.y = side * (Math.PI / 2 - 0.24);
      canard.rotation.x = 0.22;
      canard.rotation.z = side * 0.16;
      canard.castShadow = true;
      this.frontFasciaGroup.add(canard);
    }

    // === 3. FLUSH CONTOURED R35 HEADLIGHTS ===
    const darkChromeMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e2430,
      metalness: 0.94,
      roughness: 0.14,
      envMapIntensity: 1.65,
    });
    const projectorCoreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xd4e8ff,
      emissiveIntensity: 3.0,
      roughness: 0.06,
    });
    const projectorLensMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f2ff,
      metalness: 0.12,
      roughness: 0.03,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.0,
    });
    const outerCoverGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c2330,
      metalness: 0.14,
      roughness: 0.03,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.0,
    });

    const hlShape = new THREE.Shape();
    hlShape.moveTo(-0.11, -0.26);
    hlShape.lineTo(0.08, -0.29);
    hlShape.quadraticCurveTo(0.135, -0.02, 0.105, 0.27);
    hlShape.quadraticCurveTo(0.0, 0.30, -0.095, 0.22);
    hlShape.quadraticCurveTo(-0.13, 0.02, -0.11, -0.26);

    const hlBucketGeo = new THREE.ExtrudeGeometry(hlShape, {
      depth: 0.068,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
    hlBucketGeo.rotateX(Math.PI / 2);

    const hlLensGeo = new THREE.ExtrudeGeometry(hlShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 4,
    });
    hlLensGeo.rotateX(Math.PI / 2);

    const bowlGeo = new THREE.SphereGeometry(0.044, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const domeGeo = new THREE.SphereGeometry(0.032, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);

    for (const side of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.position.set(side * 0.67, 0.632, 2.03);
      hlGroup.rotation.order = 'YXZ';
      hlGroup.rotation.y = -side * 0.24;
      hlGroup.rotation.x = 0.29;
      hlGroup.rotation.z = -side * 0.12;

      const bucket = new THREE.Mesh(hlBucketGeo, darkChromeMat);
      bucket.scale.x = side;
      bucket.position.y = 0.025;
      hlGroup.add(bucket);

      for (let i = 0; i < 3; i++) {
        const px = -side * 0.035 + side * i * 0.016;
        const pz = 0.145 - i * 0.125;

        const bowl = new THREE.Mesh(bowlGeo, darkChromeMat);
        bowl.rotation.x = Math.PI * 0.42;
        bowl.position.set(px, -0.008, pz);
        bowl.userData.skipCadEdges = true;
        hlGroup.add(bowl);

        const core = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), projectorCoreMat);
        core.position.set(px, 0.002, pz + 0.008);
        core.userData.keepInXRay = true;
        core.userData.skipCadEdges = true;
        hlGroup.add(core);

        const dome = new THREE.Mesh(domeGeo, projectorLensMat);
        dome.rotation.x = Math.PI * 0.42;
        dome.position.set(px, 0.004, pz + 0.014);
        dome.userData.skipCadEdges = true;
        hlGroup.add(dome);
      }

      const drlCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.045, 0.012, 0.245),
        new THREE.Vector3(side * 0.072, 0.014, 0.215),
        new THREE.Vector3(side * 0.088, 0.016, 0.04),
        new THREE.Vector3(side * 0.052, 0.018, -0.065),
        new THREE.Vector3(side * 0.095, 0.022, -0.225),
      ]);
      const drlTube = new THREE.Mesh(
        new THREE.TubeGeometry(drlCurve, 36, 0.0095, 10, false),
        this.drlMat
      );
      drlTube.userData.keepInXRay = true;
      drlTube.userData.skipCadEdges = true;
      hlGroup.add(drlTube);

      const outerLens = new THREE.Mesh(hlLensGeo, outerCoverGlassMat);
      outerLens.scale.x = side;
      outerLens.position.y = 0.042;
      hlGroup.add(outerLens);

      this.bodyShellGroup.add(hlGroup);
    }
  }

  private buildRearFasciaAndTailLights() {
    const tailPanel = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.23, 0.07), this.glossBlackMat);
    tailPanel.position.set(0, 0.77, -2.285);
    this.rearDiffuserGroup.add(tailPanel);

    const smokedTailLensMat = new THREE.MeshPhysicalMaterial({
      color: 0x6b0b12,
      metalness: 0.12,
      roughness: 0.03,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.0,
    });
    const reflectorDishMat = new THREE.MeshStandardMaterial({
      color: 0x3b0d12,
      metalness: 0.88,
      roughness: 0.2,
    });

    const tailSpecs = [
      { x: -0.63, r: 0.094 },
      { x: -0.40, r: 0.074 },
      { x: 0.40, r: 0.074 },
      { x: 0.63, r: 0.094 },
    ];

    for (const tl of tailSpecs) {
      const group = new THREE.Group();
      group.position.set(tl.x, 0.77, -2.312);

      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(tl.r + 0.015, tl.r + 0.018, 0.048, 32, 1, true),
        this.glossBlackMat
      );
      bezel.rotation.x = Math.PI / 2;
      group.add(bezel);

      const dish = new THREE.Mesh(
        new THREE.CylinderGeometry(tl.r, tl.r * 0.72, 0.026, 28),
        reflectorDishMat
      );
      dish.rotation.x = Math.PI / 2;
      dish.position.z = 0.012;
      dish.userData.skipCadEdges = true;
      group.add(dish);

      const outerHalo = new THREE.Mesh(
        new THREE.TorusGeometry(tl.r * 0.84, 0.015, 14, 36),
        this.brakeLightMat
      );
      outerHalo.position.z = -0.014;
      outerHalo.userData.keepInXRay = true;
      outerHalo.userData.skipCadEdges = true;
      group.add(outerHalo);

      const innerHalo = new THREE.Mesh(
        new THREE.TorusGeometry(tl.r * 0.54, 0.007, 10, 28),
        this.brakeCoreMat
      );
      innerHalo.position.z = -0.004;
      innerHalo.userData.keepInXRay = true;
      innerHalo.userData.skipCadEdges = true;
      group.add(innerHalo);

      const jewelCore = new THREE.Mesh(
        new THREE.SphereGeometry(tl.r * 0.34, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        this.brakeCoreMat
      );
      jewelCore.rotation.x = -Math.PI / 2;
      jewelCore.position.z = -0.002;
      jewelCore.userData.keepInXRay = true;
      jewelCore.userData.skipCadEdges = true;
      group.add(jewelCore);

      const outerLens = new THREE.Mesh(
        new THREE.SphereGeometry(tl.r * 1.02, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.34),
        smokedTailLensMat
      );
      outerLens.rotation.x = -Math.PI / 2;
      outerLens.position.z = -0.012;
      outerLens.userData.skipCadEdges = true;
      group.add(outerLens);

      this.rearDiffuserGroup.add(group);
    }

    const plateRecess = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.17, 0.05), this.matteBlackMat);
    plateRecess.position.set(0, 0.51, -2.285);
    this.rearDiffuserGroup.add(plateRecess);

    const rearPlateTex = createPlateTexture('LB★PERFORMANCE', {
      bg: '#111419',
      fg: '#F8FAFC',
      accent: '#C91E28',
      fontSize: 38,
      width: 512,
      height: 160,
      border: true,
    });
    const rearPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.13),
      new THREE.MeshBasicMaterial({ map: rearPlateTex })
    );
    rearPlate.userData.skipCadEdges = true;
    rearPlate.rotation.y = Math.PI;
    rearPlate.position.set(0, 0.51, -2.315);
    this.rearDiffuserGroup.add(rearPlate);

    const gtrRear = new THREE.Mesh(
      new THREE.PlaneGeometry(0.085, 0.064),
      new THREE.MeshBasicMaterial({ map: createGtrBadgeTexture() })
    );
    gtrRear.userData.skipCadEdges = true;
    gtrRear.rotation.y = Math.PI;
    gtrRear.position.set(0.24, 0.77, -2.325);
    this.rearDiffuserGroup.add(gtrRear);

    // Massive Multi-Fin Carbon Rear Diffuser
    const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.22, 0.34), this.carbonMat);
    diffuserBase.position.set(0, 0.21, -2.21);
    diffuserBase.castShadow = true;
    this.rearDiffuserGroup.add(diffuserBase);

    const finShape = new THREE.Shape();
    finShape.moveTo(-0.18, 0);
    finShape.lineTo(0.18, 0);
    finShape.lineTo(0.14, 0.22);
    finShape.lineTo(-0.16, 0.18);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    finGeo.rotateY(Math.PI / 2);

    const finXs = [-0.74, -0.34, -0.14, 0.14, 0.34, 0.74];
    for (const fx of finXs) {
      const fin = new THREE.Mesh(finGeo, this.carbonMat);
      fin.position.set(fx, 0.095, -2.26);
      fin.castShadow = true;
      this.rearDiffuserGroup.add(fin);
    }

    // Quad Oversized Titanium Exhaust Tips + Dynamic Exhaust Flames
    const pipeXs = [-0.62, -0.46, 0.46, 0.62];
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xff6b1a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    for (const px of pipeXs) {
      const outerPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.062, 0.22, 24, 1, true),
        this.exhaustRingMat
      );
      outerPipe.rotation.x = Math.PI / 2;
      outerPipe.position.set(px, 0.215, -2.32);
      this.rearDiffuserGroup.add(outerPipe);

      const lipRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.058, 0.0055, 10, 24),
        this.exhaustRingMat
      );
      lipRing.position.set(px, 0.215, -2.428);
      lipRing.userData.skipCadEdges = true;
      this.rearDiffuserGroup.add(lipRing);

      const bore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.052, 0.20, 18),
        this.matteBlackMat
      );
      bore.rotation.x = Math.PI / 2;
      bore.position.set(px, 0.215, -2.305);
      bore.userData.skipCadEdges = true;
      this.rearDiffuserGroup.add(bore);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.052, 0.46, 12, 1, true),
        flameMat.clone()
      );
      flame.userData.skipInspection = true;
      flame.visible = false;
      flame.castShadow = false;
      flame.receiveShadow = false;
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(px, 0.215, -2.62);
      this.flameMeshes.push(flame);
      this.rearDiffuserGroup.add(flame);
    }
  }

  private buildRearWings() {
    const lbwkEndplateTex = createPlateTexture('LBWK', {
      bg: '#0e1116',
      fg: '#F3F4F6',
      fontSize: 64,
      width: 256,
      height: 160,
      border: true,
    });
    const endplateDecalMat = new THREE.MeshStandardMaterial({
      map: lbwkEndplateTex,
      roughness: 0.3,
      metalness: 0.2,
    });

    const createEndplateGeo = (h: number, len: number) => {
      const s = new THREE.Shape();
      s.moveTo(-len * 0.5, -h * 0.45);
      s.lineTo(len * 0.42, -h * 0.5);
      s.quadraticCurveTo(len * 0.54, 0, len * 0.45, h * 0.44);
      s.lineTo(-len * 0.42, h * 0.5);
      s.quadraticCurveTo(-len * 0.52, 0.05, -len * 0.5, -h * 0.45);
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 2,
      });
      geo.translate(0, 0, -0.008);
      geo.rotateY(Math.PI / 2);
      return geo;
    };

    const createCurvedPylonGeo = (pts: Array<[number, number]>, thickness = 0.022) => {
      const s = new THREE.Shape();
      s.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        s.lineTo(pts[i][0], pts[i][1]);
      }
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: thickness,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 2,
      });
      geo.translate(0, 0, -thickness / 2);
      geo.rotateY(-Math.PI / 2);
      return geo;
    };

    // 1. LB-WORKS STREET
    const lowBlade = new THREE.Mesh(
      createAirfoilBladeGeometry(1.74, 0.29, 0.042),
      this.carbonMat
    );
    lowBlade.position.set(0, 1.135, -2.22);
    lowBlade.rotation.x = -0.08;
    lowBlade.castShadow = true;
    this.wingLowGroup.add(lowBlade);

    const lowPylonGeo = createCurvedPylonGeo([
      [0.14, 0.0],
      [0.04, 0.0],
      [-0.08, 0.24],
      [-0.01, 0.25],
    ]);
    const lowEndplateGeo = createEndplateGeo(0.20, 0.37);

    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(lowPylonGeo, this.glossBlackMat);
      pylon.position.set(side * 0.50, 0.895, -2.14);
      pylon.castShadow = true;
      this.wingLowGroup.add(pylon);

      const endplate = new THREE.Mesh(lowEndplateGeo, this.carbonMat);
      endplate.position.set(side * 0.878, 1.13, -2.23);
      endplate.castShadow = true;
      this.wingLowGroup.add(endplate);

      const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), endplateDecalMat);
      decal.userData.skipCadEdges = true;
      decal.position.set(side * 0.892, 1.13, -2.23);
      decal.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
      this.wingLowGroup.add(decal);
    }
    this.rearWingAssemblyGroup.add(this.wingLowGroup);

    // 2. TRACK CARBON
    const swanBlade = new THREE.Mesh(
      createAirfoilBladeGeometry(1.88, 0.33, 0.046),
      this.carbonMat
    );
    swanBlade.position.set(0, 1.245, -2.25);
    swanBlade.rotation.x = -0.10;
    swanBlade.castShadow = true;
    this.wingSwanGroup.add(swanBlade);

    const swanPylonGeo = createCurvedPylonGeo([
      [0.15, 0.0],
      [0.05, 0.0],
      [-0.04, 0.24],
      [-0.12, 0.39],
      [-0.24, 0.38],
      [-0.22, 0.34],
      [-0.09, 0.34],
      [0.03, 0.22],
    ]);
    const swanEndplateGeo = createEndplateGeo(0.25, 0.43);

    for (const side of [-1, 1]) {
      const upright = new THREE.Mesh(swanPylonGeo, this.glossBlackMat);
      upright.position.set(side * 0.44, 0.895, -2.06);
      upright.castShadow = true;
      this.wingSwanGroup.add(upright);

      const endplate = new THREE.Mesh(swanEndplateGeo, this.carbonMat);
      endplate.position.set(side * 0.948, 1.235, -2.26);
      endplate.castShadow = true;
      this.wingSwanGroup.add(endplate);

      const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.15), endplateDecalMat);
      decal.userData.skipCadEdges = true;
      decal.position.set(side * 0.962, 1.235, -2.26);
      decal.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
      this.wingSwanGroup.add(decal);
    }
    this.rearWingAssemblyGroup.add(this.wingSwanGroup);

    // 3. ULTIMATE SPEC
    const dualMain = new THREE.Mesh(
      createAirfoilBladeGeometry(1.96, 0.35, 0.048),
      this.carbonMat
    );
    dualMain.position.set(0, 1.26, -2.25);
    dualMain.rotation.x = -0.09;
    dualMain.castShadow = true;
    this.wingDualGroup.add(dualMain);

    const dualUpper = new THREE.Mesh(
      createAirfoilBladeGeometry(1.92, 0.16, 0.028),
      this.carbonMat
    );
    dualUpper.position.set(0, 1.355, -2.37);
    dualUpper.rotation.x = -0.22;
    dualUpper.castShadow = true;
    this.wingDualGroup.add(dualUpper);

    const dualPylonGeo = createCurvedPylonGeo([
      [0.16, 0.0],
      [0.05, 0.0],
      [-0.05, 0.27],
      [-0.13, 0.42],
      [-0.25, 0.41],
      [-0.23, 0.36],
      [-0.10, 0.36],
      [0.04, 0.23],
    ]);
    const dualEndplateGeo = createEndplateGeo(0.29, 0.49);

    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(dualPylonGeo, this.carbonMat);
      pylon.position.set(side * 0.42, 0.895, -2.05);
      pylon.castShadow = true;
      this.wingDualGroup.add(pylon);

      const endplate = new THREE.Mesh(dualEndplateGeo, this.carbonMat);
      endplate.position.set(side * 0.988, 1.28, -2.28);
      endplate.castShadow = true;
      this.wingDualGroup.add(endplate);

      const redEdge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.44), this.accentBladeMat);
      redEdge.userData.skipCadEdges = true;
      redEdge.position.set(side * 0.988, 1.145, -2.28);
      this.wingDualGroup.add(redEdge);

      const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.16), endplateDecalMat);
      decal.userData.skipCadEdges = true;
      decal.position.set(side * 1.003, 1.28, -2.28);
      decal.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
      this.wingDualGroup.add(decal);
    }
    this.rearWingAssemblyGroup.add(this.wingDualGroup);
  }

  private buildBlueprintLiveryDecals() {
    const createAdaptiveDecalMat = (kind: 'advan' | 'csr2' | 'lb-perf' | 'door-script') => {
      const darkTex = createLiveryDecalTexture(kind, '#141821', '#d91c28');
      const lightTex = createLiveryDecalTexture(kind, '#f1f5f9', '#ef4444');
      const mat = new THREE.MeshStandardMaterial({
        map: darkTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.34,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      this.bodyDecalMats.push({ mat, darkTex, lightTex });
      return mat;
    };

    const advanMat = createAdaptiveDecalMat('advan');
    const csr2Mat = createAdaptiveDecalMat('csr2');
    const lbPerfMat = createAdaptiveDecalMat('lb-perf');
    const doorScriptMat = createAdaptiveDecalMat('door-script');

    const skirtStripTex = createPlateTexture('LB★PERFORMANCE', {
      bg: 'rgba(0,0,0,0)',
      fg: '#eef2f7',
      fontSize: 44,
      width: 512,
      height: 80,
    });
    const skirtStripMat = new THREE.MeshStandardMaterial({
      map: skirtStripTex,
      transparent: true,
      depthWrite: false,
      roughness: 0.32,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    for (const side of [-1, 1]) {
      const doorPivot = side === 1 ? this.doorPivotL : this.doorPivotR;
      const skirtGroup = side === 1 ? this.skirtsLeftGroup : this.skirtsRightGroup;

      // Front Bumper Corner ADVAN (attached to frontFasciaGroup so it explodes forward cleanly!)
      const advanMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.092), advanMat);
      advanMesh.userData.skipInspection = true;
      advanMesh.position.set(side * 0.892, 0.455, 2.09);
      advanMesh.rotation.order = 'YXZ';
      advanMesh.rotation.y = side * (Math.PI / 2 - 0.24);
      advanMesh.rotation.x = -0.14;
      this.frontFasciaGroup.add(advanMesh);

      // Door Script attached directly to the hinged doorPivot so it swings with the door!
      const doorScript = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.105), doorScriptMat);
      doorScript.userData.skipInspection = true;
      doorScript.position.set(side * 0.042, -0.015, -0.81);
      doorScript.rotation.y = side * (Math.PI / 2);
      doorPivot.add(doorScript);

      // Lower Front Rocker CSR2 (attached to hinged door lower edge!)
      const csr2Mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.082), csr2Mat);
      csr2Mesh.userData.skipInspection = true;
      csr2Mesh.position.set(side * 0.025, -0.258, -0.15);
      csr2Mesh.rotation.order = 'YXZ';
      csr2Mesh.rotation.y = side * (Math.PI / 2);
      csr2Mesh.rotation.x = 0.22;
      doorPivot.add(csr2Mesh);

      // Lower Rear Quarter LBWK / LB★PERFORMANCE
      const lbPerfMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.115), lbPerfMat);
      lbPerfMesh.userData.skipInspection = true;
      lbPerfMesh.position.set(side * 0.028, -0.242, -1.26);
      lbPerfMesh.rotation.order = 'YXZ';
      lbPerfMesh.rotation.y = side * (Math.PI / 2);
      lbPerfMesh.rotation.x = 0.2;
      doorPivot.add(lbPerfMesh);

      // Carbon Side-Skirt Outer Blade Decal
      const skirtDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.036), skirtStripMat);
      skirtDecal.userData.skipInspection = true;
      skirtDecal.position.set(side * 1.053, 0.125, 0.04);
      skirtDecal.rotation.y = side * (Math.PI / 2);
      skirtGroup.add(skirtDecal);
    }
  }

  // =========================================================================
  // INTERNAL MECHANICAL ASSEMBLIES
  // =========================================================================

  private buildChassisFrame() {
    const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.045, 3.88), this.steelMat);
    floorPan.position.set(0, 0.165, 0.02);
    this.chassisFrameGroup.add(floorPan);

    const tunnelSpine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 2.25), this.steelMat);
    tunnelSpine.position.set(0, 0.275, -0.02);
    this.chassisFrameGroup.add(tunnelSpine);

    for (const side of [-1, 1]) {
      const sillRail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 2.35), this.steelMat);
      sillRail.position.set(side * 0.70, 0.215, 0.02);
      this.chassisFrameGroup.add(sillRail);

      const frontRail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.10, 1.02), this.castAlumMat);
      frontRail.position.set(side * 0.44, 0.36, 1.56);
      this.chassisFrameGroup.add(frontRail);

      const rearRail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.10, 0.96), this.castAlumMat);
      rearRail.position.set(side * 0.46, 0.38, -1.52);
      this.chassisFrameGroup.add(rearRail);

      const fTower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.105, 0.34, 20),
        this.castAlumMat
      );
      fTower.position.set(side * 0.505, 0.55, 1.41);
      this.chassisFrameGroup.add(fTower);

      const rTower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.11, 0.34, 20),
        this.castAlumMat
      );
      rTower.position.set(side * 0.53, 0.56, -1.37);
      this.chassisFrameGroup.add(rTower);
    }

    const frontSubframe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.065, 0.62), this.castAlumMat);
    frontSubframe.position.set(0, 0.21, 1.40);
    this.chassisFrameGroup.add(frontSubframe);

    const rearSubframe = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.065, 0.68), this.castAlumMat);
    rearSubframe.position.set(0, 0.22, -1.37);
    this.chassisFrameGroup.add(rearSubframe);

    const strutBrace = createPipeMesh(
      [
        new THREE.Vector3(-0.505, 0.715, 1.41),
        new THREE.Vector3(-0.26, 0.745, 1.32),
        new THREE.Vector3(0.26, 0.745, 1.32),
        new THREE.Vector3(0.505, 0.715, 1.41),
      ],
      0.018,
      this.carbonMat,
      20,
      10
    );
    this.chassisFrameGroup.add(strutBrace);

    const frontCrashBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.068, 0.075), this.castAlumMat);
    frontCrashBar.position.set(0, 0.455, 2.08);
    this.chassisFrameGroup.add(frontCrashBar);

    const rearCrashBar = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.082, 0.075), this.castAlumMat);
    rearCrashBar.position.set(0, 0.46, -2.10);
    this.chassisFrameGroup.add(rearCrashBar);
  }

  private buildVr38dettEngine() {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.56), this.castAlumMat);
    block.position.set(0, 0.40, 1.36);
    this.engineGroup.add(block);

    const oilPan = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.52), this.matteBlackMat);
    oilPan.position.set(0, 0.23, 1.36);
    this.engineGroup.add(oilPan);

    const bronzeTurbineMat = new THREE.MeshStandardMaterial({
      color: 0x7c5a44,
      metalness: 0.78,
      roughness: 0.44,
    });
    const filterMat = new THREE.MeshStandardMaterial({
      color: 0xa61c24,
      roughness: 0.82,
      metalness: 0.06,
    });

    for (const side of [-1, 1]) {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.54), this.castAlumMat);
      head.position.set(side * 0.20, 0.53, 1.36);
      head.rotation.z = -side * 0.52;
      this.engineGroup.add(head);

      const camCover = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.52), this.matteBlackMat);
      camCover.position.set(side * 0.24, 0.60, 1.36);
      camCover.rotation.z = -side * 0.52;
      this.engineGroup.add(camCover);

      const plenum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.072, 0.48, 16),
        this.crimsonWrinkleMat
      );
      plenum.rotation.x = Math.PI / 2;
      plenum.scale.set(1.3, 1, 0.75);
      plenum.position.set(side * 0.125, 0.665, 1.36);
      this.engineGroup.add(plenum);

      for (let r = 0; r < 3; r++) {
        const runner = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.024, 0.12, 10),
          this.crimsonWrinkleMat
        );
        runner.position.set(side * 0.16, 0.61, 1.21 + r * 0.15);
        runner.rotation.z = -side * 0.45;
        this.engineGroup.add(runner);
      }

      const compressorSnail = new THREE.Mesh(
        new THREE.TorusGeometry(0.056, 0.028, 12, 22),
        this.polishedAlumMat
      );
      compressorSnail.rotation.y = Math.PI / 2;
      compressorSnail.position.set(side * 0.34, 0.41, 1.42);
      this.engineGroup.add(compressorSnail);

      const turbineSnail = new THREE.Mesh(
        new THREE.TorusGeometry(0.052, 0.026, 12, 22),
        bronzeTurbineMat
      );
      turbineSnail.rotation.y = Math.PI / 2;
      turbineSnail.position.set(side * 0.34, 0.41, 1.34);
      this.engineGroup.add(turbineSnail);

      const downpipe = createPipeMesh(
        [
          new THREE.Vector3(side * 0.34, 0.40, 1.31),
          new THREE.Vector3(side * 0.35, 0.34, 1.12),
          new THREE.Vector3(side * 0.24, 0.21, 0.94),
          new THREE.Vector3(side * 0.16, 0.18, 0.65),
        ],
        0.028,
        this.titaniumMat,
        20,
        10
      );
      this.engineGroup.add(downpipe);

      const intakePipe = createPipeMesh(
        [
          new THREE.Vector3(side * 0.34, 0.44, 1.46),
          new THREE.Vector3(side * 0.36, 0.56, 1.66),
          new THREE.Vector3(side * 0.26, 0.58, 1.82),
        ],
        0.028,
        this.polishedAlumMat,
        14,
        10
      );
      this.engineGroup.add(intakePipe);

      const coneFilter = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.13, 18), filterMat);
      coneFilter.rotation.x = Math.PI / 2;
      coneFilter.position.set(side * 0.25, 0.58, 1.89);
      this.engineGroup.add(coneFilter);
    }

    const enginePlaqueTex = createPlateTexture('VR38DETT · 3.8L TWIN TURBO', {
      bg: '#1b1f27',
      fg: '#f1f5f9',
      accent: '#d91c28',
      fontSize: 32,
      width: 512,
      height: 112,
      border: true,
    });
    const enginePlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.058),
      new THREE.MeshBasicMaterial({ map: enginePlaqueTex })
    );
    enginePlaque.userData.skipCadEdges = true;
    enginePlaque.rotation.x = -Math.PI / 2;
    enginePlaque.position.set(0, 0.708, 1.38);
    this.engineGroup.add(enginePlaque);

    const radGroup = new THREE.Group();
    radGroup.position.set(0, 0.39, 1.94);
    radGroup.rotation.x = -0.18;

    const radCore = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 0.05), this.castAlumMat);
    radGroup.add(radCore);

    for (const side of [-1, 1]) {
      const shroudRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.135, 0.014, 10, 24),
        this.matteBlackMat
      );
      shroudRing.position.set(side * 0.20, 0, -0.032);
      radGroup.add(shroudRing);

      const fanHub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.025, 12),
        this.matteBlackMat
      );
      fanHub.rotation.x = Math.PI / 2;
      fanHub.position.set(side * 0.20, 0, -0.032);
      radGroup.add(fanHub);

      for (let b = 0; b < 7; b++) {
        const a = (b / 7) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.11, 0.008), this.matteBlackMat);
        blade.position.set(side * 0.20 + Math.cos(a) * 0.068, Math.sin(a) * 0.068, -0.032);
        blade.rotation.z = a + Math.PI / 2;
        blade.rotation.y = 0.35;
        blade.userData.skipCadEdges = true;
        radGroup.add(blade);
      }
    }
    this.engineGroup.add(radGroup);
  }

  private buildDrivetrain() {
    const mainShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 2.08, 20),
      this.carbonMat
    );
    mainShaft.rotation.x = Math.PI / 2;
    mainShaft.position.set(0, 0.285, 0.02);
    this.drivetrainGroup.add(mainShaft);

    const frontReturnShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 2.38, 14),
      this.steelMat
    );
    frontReturnShaft.rotation.x = Math.PI / 2;
    frontReturnShaft.position.set(0.095, 0.255, 0.16);
    this.drivetrainGroup.add(frontReturnShaft);

    const transHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.18, 0.68, 18),
      this.castAlumMat
    );
    transHousing.rotation.x = Math.PI / 2;
    transHousing.position.set(0, 0.34, -1.26);
    this.drivetrainGroup.add(transHousing);

    const rearDiff = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.32), this.castAlumMat);
    rearDiff.position.set(0, 0.35, -1.42);
    this.drivetrainGroup.add(rearDiff);

    for (let i = -3; i <= 3; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.26, 0.34), this.polishedAlumMat);
      fin.position.set(i * 0.048, 0.34, -1.42);
      fin.userData.skipCadEdges = true;
      this.drivetrainGroup.add(fin);
    }

    const frontDiff = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.17, 0.24), this.castAlumMat);
    frontDiff.position.set(0.08, 0.31, 1.41);
    this.drivetrainGroup.add(frontDiff);

    const axleConfigs = [
      { z: 1.41, y: 0.345, innerX: 0.18, outerX: 0.72 },
      { z: -1.37, y: 0.352, innerX: 0.20, outerX: 0.73 },
    ];
    for (const ax of axleConfigs) {
      const len = ax.outerX - ax.innerX;
      for (const side of [-1, 1]) {
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.019, 0.019, len, 12),
          this.steelMat
        );
        shaft.rotation.z = Math.PI / 2;
        shaft.position.set(side * (ax.innerX + len / 2), ax.y, ax.z);
        this.drivetrainGroup.add(shaft);

        for (const bx of [ax.innerX + 0.05, ax.outerX - 0.05]) {
          const boot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.028, 0.075, 14),
            this.matteBlackMat
          );
          boot.rotation.z = Math.PI / 2;
          boot.position.set(side * bx, ax.y, ax.z);
          this.drivetrainGroup.add(boot);
        }
      }
    }

    for (const side of [-1, 1]) {
      const midPipe = createPipeMesh(
        [
          new THREE.Vector3(side * 0.16, 0.18, 0.65),
          new THREE.Vector3(side * 0.11, 0.17, -0.45),
          new THREE.Vector3(side * 0.26, 0.18, -1.62),
          new THREE.Vector3(side * 0.48, 0.21, -2.02),
        ],
        0.032,
        this.titaniumMat,
        24,
        10
      );
      this.drivetrainGroup.add(midPipe);
    }

    const rearMuffler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 1.06, 20),
      this.titaniumMat
    );
    rearMuffler.rotation.z = Math.PI / 2;
    rearMuffler.position.set(0, 0.215, -2.02);
    this.drivetrainGroup.add(rearMuffler);
  }

  private buildSuspensionCorners() {
    const springGeo = createHelicalSpringGeometry(0.044, 0.0085, 0.22, 6.5);
    const springMat = new THREE.MeshStandardMaterial({
      color: 0x262b36,
      metalness: 0.72,
      roughness: 0.28,
    });
    const damperBodyMat = new THREE.MeshStandardMaterial({
      color: 0x1a1f29,
      metalness: 0.85,
      roughness: 0.22,
    });

    const rackHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.96, 14),
      this.castAlumMat
    );
    rackHousing.rotation.z = Math.PI / 2;
    rackHousing.position.set(0, 0.255, 1.26);
    this.suspensionGroup.add(rackHousing);

    const corners = [
      { name: 'suspensionFL', side: 1, z: 1.41, isFront: true },
      { name: 'suspensionFR', side: -1, z: 1.41, isFront: true },
      { name: 'suspensionRL', side: 1, z: -1.37, isFront: false },
      { name: 'suspensionRR', side: -1, z: -1.37, isFront: false },
    ];

    for (const c of corners) {
      const cornerGroup = new THREE.Group();
      cornerGroup.name = c.name;

      const strutGroup = new THREE.Group();
      strutGroup.position.set(c.side * 0.565, 0.50, c.z);
      strutGroup.rotation.z = c.side * 0.19;

      const upperMount = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.064, 0.026, 20),
        this.anodizedGoldMat
      );
      upperMount.position.y = 0.185;
      strutGroup.add(upperMount);

      const spring = new THREE.Mesh(springGeo, springMat);
      spring.position.y = 0.04;
      strutGroup.add(spring);

      const damperBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.25, 16),
        damperBodyMat
      );
      damperBody.position.y = -0.05;
      strutGroup.add(damperBody);

      const pistonRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.011, 0.16, 12),
        this.polishedAlumMat
      );
      pistonRod.position.y = 0.11;
      strutGroup.add(pistonRod);

      for (const py of [-0.075, -0.095, 0.15]) {
        const perch = new THREE.Mesh(
          new THREE.CylinderGeometry(0.046, 0.046, 0.014, 18),
          this.anodizedGoldMat
        );
        perch.position.y = py;
        strutGroup.add(perch);
      }

      cornerGroup.add(strutGroup);

      // Pivoted lower control/trailing arm assembly anchored cleanly at subframe inner bushing (x = ±0.34, y = 0.23)
      const armPivot = new THREE.Group();
      armPivot.position.set(c.side * 0.34, 0.23, c.z);

      const lowerArmFront = createPipeMesh(
        [
          new THREE.Vector3(0, 0, c.isFront ? 0.16 : 0.24),
          new THREE.Vector3(c.side * 0.22, 0.01, 0.04),
          new THREE.Vector3(c.side * 0.36, 0.02, 0),
        ],
        0.018,
        this.castAlumMat,
        12,
        8
      );
      const lowerArmRear = createPipeMesh(
        [
          new THREE.Vector3(0, 0, c.isFront ? -0.16 : -0.14),
          new THREE.Vector3(c.side * 0.22, 0.01, -0.04),
          new THREE.Vector3(c.side * 0.36, 0.02, 0),
        ],
        0.018,
        this.castAlumMat,
        12,
        8
      );
      armPivot.add(lowerArmFront, lowerArmRear);
      cornerGroup.add(armPivot);

      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.22, 0.11), this.castAlumMat);
      upright.position.set(c.side * 0.71, 0.345, c.z);
      cornerGroup.add(upright);

      const tieZ = c.isFront ? c.z - 0.13 : c.z - 0.14;
      const tieRodPivot = new THREE.Group();
      tieRodPivot.position.set(c.side * 0.44, 0.26, tieZ);

      const tieRod = createPipeMesh(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(c.side * 0.26, 0.015, c.z - 0.08 - tieZ),
        ],
        0.011,
        this.polishedAlumMat,
        8,
        8
      );
      const tieBallJoint = new THREE.Mesh(
        new THREE.SphereGeometry(0.02, 10, 10),
        this.anodizedGoldMat
      );
      tieBallJoint.position.set(c.side * 0.26, 0.015, c.z - 0.08 - tieZ);
      tieRodPivot.add(tieRod, tieBallJoint);
      cornerGroup.add(tieRodPivot);

      this.suspensionRigs.push({
        side: c.side,
        springMesh: spring,
        springBaseY: 0.04,
        armPivot,
        uprightMesh: upright,
        uprightBaseY: 0.345,
        tieRodPivot,
      });

      this.suspensionGroup.add(cornerGroup);
    }
  }

  private buildElectricalAndPlumbing() {
    const batteryBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, 0.16), this.matteBlackMat);
    batteryBox.position.set(-0.46, 0.44, 0.97);
    this.electricalGroup.add(batteryBox);

    const posTerm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.025, 10),
      this.crimsonWrinkleMat
    );
    posTerm.position.set(-0.41, 0.535, 0.99);
    const negTerm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.025, 10),
      this.polishedAlumMat
    );
    negTerm.position.set(-0.51, 0.535, 0.99);
    this.electricalGroup.add(posTerm, negTerm);

    const ecuBox = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.06, 0.16), this.castAlumMat);
    ecuBox.position.set(0.46, 0.47, 0.97);
    this.electricalGroup.add(ecuBox);

    const loomMat = new THREE.MeshStandardMaterial({ color: 0x1b1e25, roughness: 0.75 });
    const hvOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42 });

    const firewallHarness = createPipeMesh(
      [
        new THREE.Vector3(-0.41, 0.52, 0.98),
        new THREE.Vector3(-0.22, 0.56, 0.95),
        new THREE.Vector3(0.18, 0.56, 0.95),
        new THREE.Vector3(0.44, 0.50, 0.97),
      ],
      0.014,
      loomMat,
      20,
      8
    );
    this.electricalGroup.add(firewallHarness);

    const chassisHarness = createPipeMesh(
      [
        new THREE.Vector3(0.46, 0.45, 0.95),
        new THREE.Vector3(0.24, 0.24, 0.65),
        new THREE.Vector3(0.20, 0.23, -0.75),
        new THREE.Vector3(0.16, 0.34, -1.25),
      ],
      0.011,
      hvOrangeMat,
      24,
      8
    );
    this.electricalGroup.add(chassisHarness);

    const braidedMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.88,
      roughness: 0.36,
    });
    const fuelCell = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.42), this.matteBlackMat);
    fuelCell.position.set(0, 0.33, -0.88);
    this.electricalGroup.add(fuelCell);

    for (const offset of [-0.025, 0.025]) {
      const line = createPipeMesh(
        [
          new THREE.Vector3(-0.26 + offset, 0.30, -0.78),
          new THREE.Vector3(-0.22 + offset, 0.22, -0.35),
          new THREE.Vector3(-0.22 + offset, 0.22, 0.85),
          new THREE.Vector3(-0.18 + offset, 0.58, 1.24),
        ],
        0.0085,
        braidedMat,
        24,
        8
      );
      this.electricalGroup.add(line);
    }

    const oilLine = createPipeMesh(
      [
        new THREE.Vector3(0.22, 0.34, 1.56),
        new THREE.Vector3(0.46, 0.28, 1.88),
        new THREE.Vector3(0.58, 0.28, 2.15),
      ],
      0.01,
      braidedMat,
      16,
      8
    );
    this.electricalGroup.add(oilLine);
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

    const wheelSpecs = [
      { x: 0.865, z: 1.41, width: 0.30, radius: 0.345, camber: -0.036, isFront: true, isLeft: true },
      { x: -0.865, z: 1.41, width: 0.30, radius: 0.345, camber: 0.036, isFront: true, isLeft: false },
      { x: 0.875, z: -1.37, width: 0.35, radius: 0.352, camber: -0.052, isFront: false, isLeft: true },
      { x: -0.875, z: -1.37, width: 0.35, radius: 0.352, camber: 0.052, isFront: false, isLeft: false },
    ];

    for (const spec of wheelSpecs) {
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
      sidewallDisc.rotation.y = outDir === 1 ? Math.PI / 2 : -Math.PI / 2;
      sidewallDisc.position.x = outDir * (spec.width / 2 + 0.002);
      spinGroup.add(sidewallDisc);

      const rimRadius = spec.radius * 0.685;
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(rimRadius, rimRadius, spec.width * 0.9, 36, 1, true),
        this.wheelLipMat
      );
      barrel.rotation.z = Math.PI / 2;
      spinGroup.add(barrel);

      const outerLipRing = new THREE.Mesh(
        new THREE.TorusGeometry(rimRadius - 0.008, 0.015, 12, 36),
        this.wheelLipMat
      );
      outerLipRing.rotation.y = Math.PI / 2;
      outerLipRing.position.x = outDir * (spec.width * 0.44);
      spinGroup.add(outerLipRing);

      const valveStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.0045, 0.026, 8),
        this.polishedAlumMat
      );
      valveStem.userData.skipCadEdges = true;
      valveStem.position.set(outDir * (spec.width * 0.36), rimRadius - 0.022, 0);
      spinGroup.add(valveStem);

      const valveCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0055, 0.009, 8),
        this.matteBlackMat
      );
      valveCap.userData.skipCadEdges = true;
      valveCap.position.set(outDir * (spec.width * 0.36), rimRadius - 0.036, 0);
      spinGroup.add(valveCap);

      const hubX = outDir * (spec.width * 0.10);
      const lipX = outDir * (spec.width * 0.39);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.072, 0.08, 24),
        this.wheelMat
      );
      hub.rotation.z = Math.PI / 2;
      hub.position.x = hubX;
      spinGroup.add(hub);

      const lugGroup = new THREE.Group();
      for (let l = 0; l < 5; l++) {
        const la = (l / 5) * Math.PI * 2;
        const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.01, 0.024, 6), lugNutMat);
        lug.userData.skipCadEdges = true;
        lug.rotation.z = Math.PI / 2;
        lug.position.set(hubX + outDir * 0.042, Math.sin(la) * 0.044, Math.cos(la) * 0.044);
        lugGroup.add(lug);
      }
      this.lugNutGroups.push(lugGroup);
      spinGroup.add(lugGroup);

      const centerLock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.044, 0.046, 6),
        centerLockMat
      );
      centerLock.rotation.z = Math.PI / 2;
      centerLock.position.x = hubX + outDir * 0.046;
      this.centerLockMeshes.push(centerLock);
      spinGroup.add(centerLock);

      // 10-Split-Spoke Y-Mesh Forged Rims
      const ySets = 5;
      for (let i = 0; i < ySets; i++) {
        const baseA = (i / ySets) * Math.PI * 2;
        const midR = rimRadius * 0.44;
        const outerR = rimRadius - 0.016;
        const midX = THREE.MathUtils.lerp(hubX + outDir * 0.03, lipX, 0.38);

        const stem = createPipeMesh(
          [
            new THREE.Vector3(
              hubX + outDir * 0.026,
              Math.sin(baseA) * 0.056,
              Math.cos(baseA) * 0.056
            ),
            new THREE.Vector3(midX, Math.sin(baseA) * midR, Math.cos(baseA) * midR),
          ],
          0.0115,
          this.wheelMat,
          6,
          6
        );
        spinGroup.add(stem);

        for (const branchSign of [-1, 1]) {
          const endA = baseA + branchSign * 0.255;
          const midBranchA = baseA + branchSign * 0.135;
          const arm = createPipeMesh(
            [
              new THREE.Vector3(midX, Math.sin(baseA) * midR, Math.cos(baseA) * midR),
              new THREE.Vector3(
                THREE.MathUtils.lerp(midX, lipX, 0.55),
                Math.sin(midBranchA) * (rimRadius * 0.72),
                Math.cos(midBranchA) * (rimRadius * 0.72)
              ),
              new THREE.Vector3(lipX, Math.sin(endA) * outerR, Math.cos(endA) * outerR),
            ],
            0.0085,
            this.wheelMat,
            10,
            6
          );
          spinGroup.add(arm);
        }
      }

      // Cross-Drilled Brake Rotor (tagged 'suspension' for X-Ray amber-gold highlight!)
      const rotorRadius = spec.isFront ? 0.20 : 0.19;
      const rotor = new THREE.Mesh(
        new THREE.CylinderGeometry(rotorRadius, rotorRadius, 0.024, 36),
        spec.isFront ? this.frontRotorMat : this.rearRotorMat
      );
      rotor.userData.xrayCategory = 'suspension';
      rotor.rotation.z = Math.PI / 2;
      rotor.position.x = outDir * 0.008;
      spinGroup.add(rotor);

      // Sculpted Monoblock 6-Pot / 4-Pot Caliper (tagged 'suspension' for X-Ray amber-gold!)
      const calShape = new THREE.Shape();
      const calH = spec.isFront ? 0.088 : 0.072;
      calShape.moveTo(-0.044, -calH);
      calShape.quadraticCurveTo(0.052, -calH * 0.85, 0.056, 0);
      calShape.quadraticCurveTo(0.052, calH * 0.85, -0.044, calH);
      calShape.lineTo(-0.044, -calH);
      const calGeo = new THREE.ExtrudeGeometry(calShape, {
        depth: 0.068,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2,
      });
      calGeo.translate(0, 0, -0.034);
      calGeo.rotateY(Math.PI / 2);

      const caliper = new THREE.Mesh(calGeo, this.caliperMat);
      caliper.userData.xrayCategory = 'suspension';
      caliper.position.set(
        outDir * 0.018,
        0.03,
        spec.isFront ? -rotorRadius * 0.74 : rotorRadius * 0.74
      );
      if (!spec.isFront) caliper.rotation.y = Math.PI;
      camberGroup.add(caliper);

      this.root.add(knuckle);
      this.wheels.push({
        knuckle,
        camberGroup,
        spinGroup,
        isFront: spec.isFront,
        isLeft: spec.isLeft,
        radius: spec.radius,
        basePos: knuckle.position.clone(),
        explodeOffset: new THREE.Vector3(outDir * 0.94, -0.02, spec.isFront ? 0.16 : -0.16),
      });
    }
  }

  private buildDriveHeadlights() {
    const beamLength = 9.5;
    const beamRadius = 1.05;
    // Sleek low-poly FrontSide volumetric cone (18x4) for zero overdraw & crisp 60 FPS!
    const beamGeo = new THREE.ConeGeometry(beamRadius, beamLength, 18, 4, true);

    const createVolumetricBeamMat = () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        uniforms: {
          uIntensity: { value: 0.0 },
          uLength: { value: beamLength },
          uRadius: { value: beamRadius },
        },
        vertexShader: /* glsl */ `
          uniform float uLength;
          uniform float uRadius;
          varying float vDistT;
          varying float vLocalUp;
          varying vec3 vNormalView;
          varying vec3 vViewDir;

          void main() {
            vDistT = clamp(0.5 - position.y / max(uLength, 0.0001), 0.0, 1.0);
            float localR = max(0.06, uRadius * vDistT);
            vLocalUp = clamp(position.z / localR, -1.0, 1.0);

            vec3 nTmp = normalMatrix * normal;
            vNormalView = nTmp / max(length(nTmp), 0.0001);
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vec3 vTmp = -mvPosition.xyz;
            vViewDir = vTmp / max(length(vTmp), 0.0001);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uIntensity;
          varying float vDistT;
          varying float vLocalUp;
          varying vec3 vNormalView;
          varying vec3 vViewDir;

          void main() {
            if (uIntensity <= 0.001) discard;

            vec3 nView = vNormalView / max(length(vNormalView), 0.0001);
            vec3 vDir = vViewDir / max(length(vViewDir), 0.0001);
            float ndotv = clamp(abs(dot(nView, vDir)), 0.0, 1.0);
            float fresnel = pow(max(ndotv, 0.0001), 2.35);

            float invDist = clamp(1.0 - vDistT, 0.0, 1.0);
            float lensFade = smoothstep(0.0, 0.09, vDistT);
            float distFade = pow(max(invDist, 0.0001), 2.0);

            float cutoff = smoothstep(0.28, -0.18, vLocalUp);
            float hotCore = mix(
              0.62,
              1.35,
              pow(max(invDist, 0.0001), 2.8) * pow(max(ndotv, 0.0001), 1.4)
            );

            vec3 tint = mix(
              vec3(0.76, 0.89, 1.0),
              vec3(1.0, 0.99, 0.96),
              pow(max(invDist, 0.0001), 2.2)
            );
            float alpha = clamp(fresnel * lensFade * distFade * cutoff * hotCore * uIntensity, 0.0, 1.0);
            vec3 col = max(tint * alpha, vec3(0.0));

            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

    for (const side of [-1, 1]) {
      const mat = createVolumetricBeamMat();
      const cone = new THREE.Mesh(beamGeo, mat);
      cone.userData.skipInspection = true;
      cone.visible = false;
      cone.castShadow = false;
      cone.receiveShadow = false;
      cone.rotation.x = -Math.PI / 2 + 0.015;
      cone.position.set(
        side * 0.67,
        0.61 - Math.sin(0.015) * (beamLength * 0.5),
        2.34 + beamLength * 0.5
      );
      this.headlightBeamMeshes.push(cone);
      this.headlightBeamMats.push(mat);
      this.chassisGroup.add(cone);
    }

    // Single combined center-front non-shadow SpotLight (zero double projective spot.map overhead!)
    const spotCenter = new THREE.SpotLight(0xeef6ff, 0, 76, Math.PI / 3.8, 0.62, 1.18);
    spotCenter.castShadow = false;
    spotCenter.visible = false;
    spotCenter.position.set(0, 0.64, 2.38);
    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, -0.04, 28);
    this.chassisGroup.add(spotTarget);
    spotCenter.target = spotTarget;
    this.chassisGroup.add(spotCenter);
    this.headSpotCenter = spotCenter;
  }

  /**
   * Returns transparent & helper meshes that must be hidden during Showroom GTAOPass
   * so they never rasterize as solid phantom dark boxes in ambient occlusion.
   */
  public getGtaoExcludedObjects(): THREE.Object3D[] {
    const excluded: THREE.Object3D[] = [];
    if (this.contactShadowMesh) excluded.push(this.contactShadowMesh);
    for (const beam of this.headlightBeamMeshes) excluded.push(beam);
    for (const flame of this.flameMeshes) excluded.push(flame);
    return excluded;
  }

  // =========================================================================
  // INSPECTION MODES (SHOWCASE | WIREFRAME | X-RAY) & EXPLODED VIEW RIGGING
  // =========================================================================

  private isDescendantOf(obj: THREE.Object3D, ancestor: THREE.Object3D): boolean {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (curr === ancestor) return true;
      curr = curr.parent;
    }
    return false;
  }

  private indexMeshesForInspection() {
    this.trackedMeshes = [];
    this.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.userData.skipInspection) return;

      let xrayCategory: XRayCategory = 'ghost';
      if (obj.userData.keepInXRay) {
        xrayCategory = 'keep';
      } else if (obj.userData.xrayCategory) {
        xrayCategory = obj.userData.xrayCategory as XRayCategory;
      } else if (this.isDescendantOf(obj, this.engineGroup)) {
        xrayCategory = 'engine';
      } else if (this.isDescendantOf(obj, this.suspensionGroup)) {
        xrayCategory = 'suspension';
      } else if (
        this.isDescendantOf(obj, this.drivetrainGroup) ||
        this.isDescendantOf(obj, this.chassisFrameGroup)
      ) {
        xrayCategory = 'drivetrain';
      } else if (this.isDescendantOf(obj, this.electricalGroup)) {
        xrayCategory = 'electrical';
      }

      this.trackedMeshes.push({
        mesh: obj,
        originalMaterial: obj.material,
        xrayCategory,
      });
    });
  }

  /**
   * Lazily builds clean CAD EdgesGeometry overlays once on first entry into Wireframe mode.
   */
  private ensureCadEdgesBuilt() {
    if (this.cadEdgesBuilt) return;
    this.cadEdgesBuilt = true;

    for (const rec of this.trackedMeshes) {
      if (rec.mesh.userData.skipCadEdges) continue;
      // Use smart 22° crease angle so curved automotive panels show crisp CAD feature contours!
      const edgesGeo = new THREE.EdgesGeometry(rec.mesh.geometry, 22);
      const lines = new THREE.LineSegments(edgesGeo, this.cadEdgeMat);
      lines.visible = false;
      lines.renderOrder = 2;
      rec.mesh.add(lines);
      rec.cadLines = lines;
    }
  }

  private registerExplodeTargetsAndCallouts() {
    const addTarget = (object: THREE.Object3D, offset: THREE.Vector3) => {
      this.explodeTargets.push({
        object,
        basePos: object.position.clone(),
        offset,
      });
    };

    // Realistic assembly explosion vectors matching Exploded View in public/blueprint.jpg
    addTarget(this.hoodAssemblyGroup, new THREE.Vector3(0, 1.26, 0.42));
    addTarget(this.frontFasciaGroup, new THREE.Vector3(0, -0.04, 1.12));
    addTarget(this.fendersLeftGroup, new THREE.Vector3(0.96, 0.24, 0.0));
    addTarget(this.fendersRightGroup, new THREE.Vector3(-0.96, 0.24, 0.0));
    addTarget(this.skirtsLeftGroup, new THREE.Vector3(0.88, -0.22, 0.0));
    addTarget(this.skirtsRightGroup, new THREE.Vector3(-0.88, -0.22, 0.0));
    addTarget(this.doorAssemblyL, new THREE.Vector3(0.64, 0.08, 0.0));
    addTarget(this.doorAssemblyR, new THREE.Vector3(-0.64, 0.08, 0.0));
    addTarget(this.roofGlassGroup, new THREE.Vector3(0, 1.18, -0.08));
    addTarget(this.rearWingAssemblyGroup, new THREE.Vector3(0, 0.86, -0.94));
    addTarget(this.rearDiffuserGroup, new THREE.Vector3(0, -0.12, -1.06));
    addTarget(this.engineGroup, new THREE.Vector3(0, 0.48, 0.26));
    addTarget(this.drivetrainGroup, new THREE.Vector3(0, -0.34, -0.14));
    addTarget(this.chassisFrameGroup, new THREE.Vector3(0, -0.14, 0.0));
    addTarget(this.electricalGroup, new THREE.Vector3(0, 0.16, 0.04));

    // Individual 4-corner coilover suspension assemblies explode halfway between frame & wheels
    for (const child of this.suspensionGroup.children) {
      if (child.name === 'suspensionFL') addTarget(child, new THREE.Vector3(0.46, -0.04, 0.08));
      else if (child.name === 'suspensionFR') addTarget(child, new THREE.Vector3(-0.46, -0.04, 0.08));
      else if (child.name === 'suspensionRL') addTarget(child, new THREE.Vector3(0.46, -0.04, -0.08));
      else if (child.name === 'suspensionRR') addTarget(child, new THREE.Vector3(-0.46, -0.04, -0.08));
    }

    // 3D anchor points for HTML + SVG Callout Leader Lines during Exploded View
    const suspFL = this.suspensionGroup.getObjectByName('suspensionFL') ?? this.suspensionGroup;
    this.calloutAnchors = [
      {
        id: 'hood',
        label: 'Carbon Vented Hood',
        detail: '2x2 Twill Dry Carbon · Dual Louvers',
        object: this.hoodPivot,
        localOffset: new THREE.Vector3(0, 0.02, 0.65),
      },
      {
        id: 'engine',
        label: 'VR38DETT 3.8L V6',
        detail: 'Twin-Turbo · 650–800 HP · FMIC',
        object: this.engineGroup,
        localOffset: new THREE.Vector3(0, 0.66, 1.42),
      },
      {
        id: 'fascia',
        label: 'Front Bumper & Splitter',
        detail: 'LB★WORKS Wide Intake · Canards',
        object: this.frontFasciaGroup,
        localOffset: new THREE.Vector3(0, 0.34, 2.34),
      },
      {
        id: 'fenders',
        label: 'Widebody Overfenders',
        detail: '2085 mm Stance · Titanium Rivets',
        object: this.fendersLeftGroup,
        localOffset: new THREE.Vector3(1.0, 0.72, 1.41),
      },
      {
        id: 'roof',
        label: 'Glasshouse & Roof',
        detail: 'Floating A-Pillars · Carbon Option',
        object: this.roofGlassGroup,
        localOffset: new THREE.Vector3(0, 1.24, -0.18),
      },
      {
        id: 'wing',
        label: 'Cambered Carbon GT Wing',
        detail: 'Airfoil Profile · Sculpted Pylons',
        object: this.rearWingAssemblyGroup,
        localOffset: new THREE.Vector3(0, 1.22, -2.25),
      },
      {
        id: 'diffuser',
        label: 'Rear Diffuser & Quad Tips',
        detail: 'Multi-Fin Aero · Titanium Exhaust',
        object: this.rearDiffuserGroup,
        localOffset: new THREE.Vector3(0, 0.25, -2.35),
      },
      {
        id: 'drivetrain',
        label: 'ATTESA E-TS Transaxle',
        detail: '6-Speed Dual-Clutch · Carbon Shaft',
        object: this.drivetrainGroup,
        localOffset: new THREE.Vector3(0, 0.34, -1.28),
      },
      {
        id: 'suspension',
        label: 'Coilover Suspension',
        detail: 'Helical Springs · Forged Arms',
        object: suspFL,
        localOffset: new THREE.Vector3(0.58, 0.56, 1.41),
      },
      {
        id: 'wheels',
        label: '20" Forged Y-Mesh & Brakes',
        detail: 'ADVAN AD09 · 6-Pot 390mm Discs',
        object: this.wheels[0].knuckle,
        localOffset: new THREE.Vector3(0.14, 0.05, 0),
      },
    ];
  }

  private applyVisualModeMaterials(mode: VehicleViewMode) {
    this.activeVisualMode = mode;
    if (mode === 'wireframe') {
      this.ensureCadEdgesBuilt();
    }

    for (const rec of this.trackedMeshes) {
      if (mode === 'showcase') {
        rec.mesh.material = rec.originalMaterial;
        if (rec.cadLines) rec.cadLines.visible = false;
      } else if (mode === 'wireframe') {
        rec.mesh.material = this.wireframeHullMat;
        if (rec.cadLines) rec.cadLines.visible = true;
      } else {
        // X-Ray mode: translucent Fresnel ghost exterior + color-coded glowing internal mechanicals
        if (rec.cadLines) rec.cadLines.visible = false;
        if (rec.xrayCategory === 'engine') rec.mesh.material = this.xrayEngineMat;
        else if (rec.xrayCategory === 'suspension') rec.mesh.material = this.xraySuspensionMat;
        else if (rec.xrayCategory === 'drivetrain') rec.mesh.material = this.xrayDrivetrainMat;
        else if (rec.xrayCategory === 'electrical') rec.mesh.material = this.xrayElectricalMat;
        else if (rec.xrayCategory === 'keep') rec.mesh.material = rec.originalMaterial;
        else rec.mesh.material = this.xrayGhostMat;
      }
    }

    // Hide exterior decals cleanly in Wireframe / X-Ray so CAD lines and Fresnel ghost stay pure
    const showDecals = mode === 'showcase';
    for (const entry of this.bodyDecalMats) {
      entry.mat.visible = showDecals;
    }
  }

  public setViewMode(mode: VehicleViewMode) {
    if (this.targetViewMode === mode) return;
    this.targetViewMode = mode;
    if (mode === 'wireframe') {
      this.ensureCadEdgesBuilt();
    }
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

  public setDoorsOpen(open: boolean) {
    this.doorsOpen = open;
  }

  public getCalloutAnchors(): CalloutAnchorSpec[] {
    return this.calloutAnchors;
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
    this.paintMat.clearcoatRoughness = paint.clearcoatRoughness;
    this.paintMat.iridescence = paint.iridescence ?? 0;
    this.paintMat.iridescenceIOR = paint.iridescenceIOR ?? 1.3;

    const flakeStrength = paint.id === 'pearl-white' ? 0.085 : 0.12 + paint.metalness * 0.08;
    this.paintMat.normalScale.set(flakeStrength, flakeStrength);
    this.paintMat.needsUpdate = true;

    const useDarkInk = paint.id === 'pearl-white';
    for (const entry of this.bodyDecalMats) {
      const nextTex = useDarkInk ? entry.darkTex : entry.lightTex;
      if (entry.mat.map !== nextTex) {
        entry.mat.map = nextTex;
        entry.mat.needsUpdate = true;
      }
    }

    if (!this.isRoofCarbon) {
      this.syncRoofToPaint();
    }
  }

  private syncRoofToPaint() {
    this.roofMat.map = null;
    this.roofMat.color.copy(this.currentPaintColor);
    this.roofMat.metalness = this.paintMat.metalness;
    this.roofMat.roughness = this.paintMat.roughness;
    this.roofMat.roughnessMap = this.paintTextures.flakeRoughnessMap;
    this.roofMat.normalMap = this.paintTextures.flakeNormalMap;
    this.roofMat.normalScale.copy(this.paintMat.normalScale);
    this.roofMat.clearcoat = this.paintMat.clearcoat;
    this.roofMat.clearcoatRoughness = this.paintMat.clearcoatRoughness;
    this.roofMat.clearcoatNormalMap = this.paintTextures.clearcoatNormalMap;
    this.roofMat.clearcoatNormalScale.copy(this.paintMat.clearcoatNormalScale);
    this.roofMat.iridescence = this.paintMat.iridescence;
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
      this.roofMat.clearcoatNormalMap = this.paintTextures.clearcoatNormalMap;
      this.roofMat.clearcoatNormalScale.set(0.02, 0.02);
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

  public setDriveModeLights(active: boolean, headlightsOn = true) {
    this.headlightsOn = headlightsOn;
    const isOn = active && headlightsOn;
    const beamIntensity = isOn ? 0.25 : 0.0;
    const spotIntensity = isOn ? 62 : 0;

    for (let i = 0; i < this.headlightBeamMeshes.length; i++) {
      this.headlightBeamMeshes[i].visible = isOn;
    }
    for (let i = 0; i < this.headlightBeamMats.length; i++) {
      this.headlightBeamMats[i].uniforms.uIntensity.value = beamIntensity;
    }
    if (this.headSpotCenter) {
      this.headSpotCenter.visible = isOn;
      this.headSpotCenter.intensity = spotIntensity;
    }
    this.drlMat.emissiveIntensity = headlightsOn ? (active ? 4.4 : 3.2) : 0.4;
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
    const r = Math.min(1, 0.45 + t * 0.55);
    const g = Math.max(0, (t - 0.18) * 0.58);
    const b = Math.max(0, (t - 0.65) * 0.22);
    this.thermalColorTemp.setRGB(r, g, b);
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
      const scaleZ = 0.45 + clamped * flicker * 1.15;
      const scaleXY = 0.75 + clamped * 0.45;
      m.scale.set(scaleXY, scaleZ, scaleXY);
      mat.color.setHex(flicker > 0.88 ? 0x7dd3fc : 0xff6b1a);
    }
  }

  /**
   * Live-renders the in-cockpit R35 3-pod instrument cluster (speedometer, tachometer needle,
   * gear indicator, and boost dial) for the Cockpit Driver Camera!
   */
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

      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const a = Math.PI * 0.78 + t * Math.PI * 1.44;
        const isRed = t >= redStart;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
        ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
        ctx.strokeStyle = isRed ? '#ef4444' : '#e2e8f0';
        ctx.lineWidth = i % 4 === 0 ? 3 : 1.5;
        ctx.stroke();
      }

      const clampedF = Math.max(0, Math.min(1, frac));
      const needleA = Math.PI * 0.78 + clampedF * Math.PI * 1.44;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(needleA) * (r - 14), cy + Math.sin(needleA) * (r - 14));
      ctx.strokeStyle = isRedline ? '#ff2d46' : '#f43f5e';
      ctx.lineWidth = 3.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();

      ctx.fillStyle = isRedline ? '#fca5a5' : '#f8fafc';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(val, cx, cy + 31);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 11px "Inter", sans-serif';
      ctx.fillText(label, cx, cy + 46);
    };

    const gearText = gear === 0 ? 'R' : String(gear);
    const rpmFrac = (rpm - 800) / 7200;
    const isMph = speedUnit === 'mph';
    const displaySpeed = isMph ? speedKmh * 0.621371 : speedKmh;
    const speedFrac = speedKmh / 360;
    const boostFrac = boostPsi / 25;

    drawDial(
      108,
      100,
      66,
      speedFrac,
      0.88,
      isMph ? 'MPH' : 'KM/H',
      String(Math.round(displaySpeed)).padStart(3, '0')
    );
    drawDial(256, 98, 78, rpmFrac, 0.80, 'GEAR', gearText, rpm > 7350);
    drawDial(404, 100, 62, boostFrac, 0.84, 'PSI', boostPsi.toFixed(1));

    this.clusterTex.needsUpdate = true;
  }

  public updateVisuals(
    dt: number,
    options?: {
      steerAngle?: number;
      linearSpeed?: number;
      pitch?: number;
      roll?: number;
      heave?: number;
      wheelSpinOmegas?: readonly [number, number, number, number];
      wheelSuspCompressions?: readonly [number, number, number, number]; // delta compression from static rest (m)
      wheelGroundOffsets?: readonly [number, number, number, number]; // exact per-wheel ground height relative to root.position.y
      directPhysicsPose?: boolean;
      contactShadowScale?: number; // softens underbody contact shadow in Drive Mode / Snow Pass
    }
  ) {
    // Smooth paint interpolation
    if (!this.currentPaintColor.equals(this.targetPaintColor)) {
      this.currentPaintColor.lerp(this.targetPaintColor, Math.min(1, dt * 8));
      this.paintMat.color.copy(this.currentPaintColor);
      if (!this.isRoofCarbon) {
        this.roofMat.color.copy(this.currentPaintColor);
      }
    }

    // Smooth ~400ms View Mode Transition (Showcase | Wireframe | X-Ray)
    const fadeSpeed = 5.0;
    if (this.activeVisualMode !== this.targetViewMode) {
      this.modeFadeAlpha = Math.max(0, this.modeFadeAlpha - dt * fadeSpeed);
      if (this.modeFadeAlpha <= 0.01) {
        this.applyVisualModeMaterials(this.targetViewMode);
      }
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

    // Smooth 2.0-second cubic ease-in-out Exploded View choreography
    const targetExp = this.explodedTarget ? 1 : 0;
    if (this.explodeLinearT !== targetExp) {
      const dir = targetExp > this.explodeLinearT ? 1 : -1;
      this.explodeLinearT = THREE.MathUtils.clamp(this.explodeLinearT + dir * (dt / 2.0), 0, 1);
      this.explodeEased = easeInOutCubic(this.explodeLinearT);

      for (let i = 0; i < this.explodeTargets.length; i++) {
        const item = this.explodeTargets[i];
        item.object.position.set(
          item.basePos.x + item.offset.x * this.explodeEased,
          item.basePos.y + item.offset.y * this.explodeEased,
          item.basePos.z + item.offset.z * this.explodeEased
        );
      }
      for (let i = 0; i < this.wheels.length; i++) {
        const w = this.wheels[i];
        w.knuckle.position.set(
          w.basePos.x + w.explodeOffset.x * this.explodeEased,
          w.basePos.y + w.explodeOffset.y * this.explodeEased,
          w.basePos.z + w.explodeOffset.z * this.explodeEased
        );
      }
    }

    // Articulated Vented Hood & Doors
    const targetHood = this.hoodOpen ? -0.78 : 0;
    this.hoodAngle = THREE.MathUtils.lerp(this.hoodAngle, targetHood, Math.min(1, dt * 6.5));
    this.hoodPivot.rotation.x = this.hoodAngle;

    const targetDoor = this.doorsOpen ? 0.92 : 0;
    this.doorAngle = THREE.MathUtils.lerp(this.doorAngle, targetDoor, Math.min(1, dt * 6.5));
    this.doorPivotL.rotation.y = -this.doorAngle;
    this.doorPivotR.rotation.y = this.doorAngle;

    // Suspension heave, pitch & roll (either spring-damper integrated directly from 120Hz physics or smoothed in showroom)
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
        this.baseRideHeight + targetHeave,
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

    // Rotate in-cockpit steering wheel smoothly with driver steering input!
    const steer = options?.steerAngle ?? 0;
    if (this.steerWheelGroup) {
      // Looking toward +Z (driver view), turning left (steer > 0) rotates top of wheel toward +X (-Z rotation)
      this.steerWheelGroup.rotation.z = THREE.MathUtils.lerp(
        this.steerWheelGroup.rotation.z,
        -steer * 3.4,
        Math.min(1, dt * 16)
      );
    }

    // Independent 4-wheel steering, Pacejka wheel spin, knuckle vertical travel & coilover compression!
    const speed = options?.linearSpeed ?? 0;
    const omegas = options?.wheelSpinOmegas;
    const suspComps = options?.wheelSuspCompressions;
    const groundOffsets = options?.wheelGroundOffsets;

    for (let i = 0; i < this.wheels.length; i++) {
      const w = this.wheels[i];
      if (w.isFront) {
        // Subtle Ackermann inner/outer front wheel steer angle
        const ackermann = steer * (w.isLeft ? (steer > 0 ? 1.07 : 0.94) : (steer < 0 ? 1.07 : 0.94));
        w.knuckle.rotation.y = THREE.MathUtils.lerp(
          w.knuckle.rotation.y,
          ackermann,
          Math.min(1, dt * 16)
        );
      }

      if (omegas) {
        w.spinGroup.rotation.x += omegas[i] * dt;
      } else if (Math.abs(speed) > 0.01) {
        w.spinGroup.rotation.x += (speed * dt) / w.radius;
      }

      // Independent vertical wheel knuckle travel + coilover spring & control arm articulation!
      const compDelta = suspComps ? THREE.MathUtils.clamp(suspComps[i], -0.075, 0.095) : 0;
      if (this.explodeEased < 0.01) {
        const cornerY = targetHeave - w.basePos.z * targetPitch + w.basePos.x * targetRoll;
        if (groundOffsets) {
          // Exact 3D terrain/banking contact height with realistic full-droop limit over crests!
          const tireY = Math.max(groundOffsets[i], cornerY - 0.088);
          w.knuckle.position.y = w.basePos.y + tireY;
        } else {
          const groundContactY = THREE.MathUtils.clamp(cornerY + compDelta, -0.06, 0.11);
          w.knuckle.position.y = w.basePos.y + groundContactY;
        }
      }

      const rig = this.suspensionRigs[i];
      if (rig) {
        // Compress helical coilover spring cleanly against upper strut mount
        const springScale = THREE.MathUtils.clamp(1.0 - compDelta * 3.4, 0.66, 1.26);
        rig.springMesh.scale.y = springScale;
        rig.springMesh.position.y = rig.springBaseY + (1 - springScale) * 0.11;

        // Articulate lower control arm & tie rod upward with wheel bump travel
        const armAngle = Math.atan2(compDelta, 0.36);
        rig.armPivot.rotation.z = rig.side * armAngle;
        rig.tieRodPivot.rotation.z = rig.side * armAngle * 1.15;
        rig.uprightMesh.position.y = rig.uprightBaseY + compDelta;
      }
    }

    // Dynamic thermal brake rotor glow
    const absSpeed = Math.abs(speed);
    const speedFactor = THREE.MathUtils.clamp((absSpeed - 4) / 48, 0, 1.35);
    const brakingLoad = this.currentBrakeIntensity * speedFactor;

    if (brakingLoad > 0.02) {
      this.frontBrakeHeat = Math.min(1, this.frontBrakeHeat + brakingLoad * dt * 0.95);
      this.rearBrakeHeat = Math.min(0.88, this.rearBrakeHeat + brakingLoad * dt * 0.68);
    } else {
      const coolRate = 0.14 + Math.min(1, absSpeed / 65) * 0.18;
      this.frontBrakeHeat = Math.max(0, this.frontBrakeHeat - dt * coolRate);
      this.rearBrakeHeat = Math.max(0, this.rearBrakeHeat - dt * (coolRate * 1.1));
    }

    this.applyRotorThermalGlow(this.frontRotorMat, this.frontBrakeHeat);
    this.applyRotorThermalGlow(this.rearRotorMat, this.rearBrakeHeat);

    if (this.contactShadowMesh) {
      const shadowMat = this.contactShadowMesh.material as THREE.MeshBasicMaterial;
      const shadowScale = options?.contactShadowScale ?? 1.0;
      const targetShadowOp =
        (this.activeVisualMode === 'showcase' ? 0.92 * (1 - this.explodeEased * 0.55) : 0.25) *
        shadowScale;
      shadowMat.opacity = THREE.MathUtils.lerp(shadowMat.opacity, targetShadowOp, Math.min(1, dt * 8));
      this.contactShadowMesh.visible = shadowMat.opacity > 0.02;

      if (groundOffsets) {
        // Conform baked-XZ shadow plane smoothly to 3D hills & banked corners via YXZ Euler
        const frontAvg = (groundOffsets[0] + groundOffsets[1]) * 0.5;
        const rearAvg = (groundOffsets[2] + groundOffsets[3]) * 0.5;
        const leftAvg = (groundOffsets[0] + groundOffsets[2]) * 0.5;
        const rightAvg = (groundOffsets[1] + groundOffsets[3]) * 0.5;
        const groundPitch = -Math.atan2(frontAvg - rearAvg, 2.78);
        const groundRoll = Math.atan2(leftAvg - rightAvg, 1.74);
        this.contactShadowMesh.position.y = 0.032;
        this.contactShadowMesh.rotation.set(groundPitch, 0, groundRoll);
      } else {
        this.contactShadowMesh.position.y = 0.008;
        this.contactShadowMesh.rotation.set(0, 0, 0);
      }
    }
  }

  /**
   * Disposes all procedural geometries, CAD edges, materials, and textures cleanly.
   */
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
      if (Array.isArray(rec.originalMaterial)) {
        rec.originalMaterial.forEach(disposeMat);
      } else {
        disposeMat(rec.originalMaterial);
      }
      if (rec.cadLines) {
        rec.cadLines.geometry.dispose();
      }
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

    for (const entry of this.bodyDecalMats) {
      if (!disposedTexs.has(entry.darkTex)) {
        disposedTexs.add(entry.darkTex);
        entry.darkTex.dispose();
      }
      if (!disposedTexs.has(entry.lightTex)) {
        disposedTexs.add(entry.lightTex);
        entry.lightTex.dispose();
      }
      disposeMat(entry.mat);
    }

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
