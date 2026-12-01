import * as THREE from 'three';
import { heightfieldToNormalTexture } from './proceduralAssets';

export type DriveMapId = 'wangan' | 'hakone';
export type SurfaceType = 'asphalt' | 'wet' | 'kerb' | 'snow';

export interface TrackSample {
  point: THREE.Vector3;
  tangentXZ: THREE.Vector3;
  rightXZ: THREE.Vector3;
  bankAngle: number; // Radians: positive tilts +right side UP
  slopePitch: number;
  arcS: number;
  t: number;
}

export interface TrackCollisionResult {
  clampedPos: THREE.Vector3;
  hitWall: boolean;
  wallNormal: THREE.Vector3;
  contactPoint: THREE.Vector3;
  progressT: number;
}

export interface SurfaceSample {
  height: number;
  normal: THREE.Vector3;
  gripMultiplier: number;
  surfaceType: SurfaceType;
  onKerb: boolean;
}

export interface MinimapData {
  pathD: string;
  startX: number;
  startY: number;
  sectors: Array<{ x: number; y: number }>;
}

interface BillowingParticle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  rotVel: number;
  life: number;
  maxLife: number;
  baseScale: number;
  growRate: number;
  baseOpacity: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface SkidRibbon {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
  alphas: Float32Array;
  maxSegments: number;
  headSeg: number;
  prevActive: boolean;
  prevLeft: THREE.Vector3;
  prevRight: THREE.Vector3;
}

interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

/**
 * Generates wet Wangan expressway asphalt textures with organic glossy puddles
 * in both roughnessMap and normalMap (micro-grain aggregate on damp asphalt,
 * mirror-smooth flattened normals inside rain puddles).
 */
function createWetExpresswayTextures(repeatY: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
} {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#11151e';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#a4a4a4'; // Damp asphalt ~0.64 roughness
  rCtx.fillRect(0, 0, size, size);

  // Fine asphalt mineral grain + micro-heightfield for procedural asphalt normalMap
  const height = new Float32Array(size * size);
  let seed = 133791;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < size * size; i++) {
    height[i] = 0.42 + rand() * 0.28;
  }

  for (let i = 0; i < 18000; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const v = 14 + Math.floor(rand() * 20);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 7})`;
    ctx.fillRect(x, y, 2, 2);
    const hVal = 0.2 + rand() * 0.8;
    height[y * size + x] = hVal;
  }

  // Organic rain puddles (dark glossy patches in roughnessMap ~0.05!)
  for (let i = 0; i < 28; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 28 + rand() * 78;
    const ry = 46 + rand() * 118;

    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.scale(1, ry / rx);
    const rg = rCtx.createRadialGradient(0, 0, 4, 0, 0, rx);
    rg.addColorStop(0, 'rgba(12, 12, 12, 0.96)');
    rg.addColorStop(0.65, 'rgba(26, 26, 26, 0.78)');
    rg.addColorStop(1, 'rgba(164, 164, 164, 0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(0, 0, rx, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const cg = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    cg.addColorStop(0, 'rgba(4, 7, 14, 0.52)');
    cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Polished wheel-track grooves (smoother + slightly darker)
  for (const tx of [128, 384]) {
    const g = ctx.createLinearGradient(tx - 36, 0, tx + 36, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(5,7,12,0.44)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(tx - 36, 0, 72, size);

    const rg = rCtx.createLinearGradient(tx - 34, 0, tx + 34, 0);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(0.5, 'rgba(40,40,40,0.42)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(tx - 34, 0, 68, size);
  }

  // Flatten asphalt micro-grain heightfield inside puddles so puddles act like smooth wet mirrors!
  const rData = rCtx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) {
    const rough01 = rData[i * 4] / 255;
    const grainKeep = THREE.MathUtils.smoothstep(rough01, 0.14, 0.42);
    height[i] = 0.5 + (height[i] - 0.5) * grainKeep;
  }

  // Crisp reflective expressway shoulder & dashed lane lines
  ctx.fillStyle = 'rgba(235, 242, 252, 0.84)';
  ctx.fillRect(20, 0, 8, size);
  ctx.fillRect(size - 28, 0, 8, size);

  ctx.fillStyle = 'rgba(244, 248, 255, 0.74)';
  ctx.fillRect(size / 2 - 4, 24, 8, 190);
  ctx.fillRect(size / 2 - 4, 286, 8, 190);

  const map = new THREE.CanvasTexture(cCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, repeatY);
  roughnessMap.anisotropy = 8;

  const normalMap = heightfieldToNormalTexture(height, size, 0.75, 1, repeatY);

  return { map, roughnessMap, normalMap };
}

/**
 * Generates an authentic illuminated green Japanese Shuto Expressway overhead highway sign.
 */
function createExpresswaySignTexture(
  routeCode: string,
  jpLine: string,
  enLine: string,
  subRight: string,
  isEtc = false
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Classic Shuto Expressway deep highway green (or ETC midnight purple)
  ctx.fillStyle = isEtc ? '#24144a' : '#005e3a';
  ctx.fillRect(0, 0, w, h);

  // Subtle top floodlight gradient
  const lightGrad = ctx.createLinearGradient(0, 0, 0, h);
  lightGrad.addColorStop(0, 'rgba(255,255,255,0.16)');
  lightGrad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = lightGrad;
  ctx.fillRect(0, 0, w, h);

  // Crisp reflective white highway sign border
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Route shield badge (top-left)
  ctx.fillStyle = isEtc ? '#7c3aed' : '#0284c7';
  ctx.fillRect(28, 28, 86, 66);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 86, 66);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px "Outfit", "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(routeCode, 71, 63);

  // Main Japanese highway destination
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 50px "Inter", "Yu Gothic", sans-serif';
  ctx.fillText(jpLine, 134, 62);

  // Secondary English subtitle
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 28px "Outfit", "Inter", sans-serif';
  ctx.fillText(enLine, 134, 114);

  // Right-side distance / exit badge
  ctx.textAlign = 'right';
  ctx.fillStyle = isEtc ? '#38bdf8' : '#fde047';
  ctx.font = '800 32px "JetBrains Mono", monospace';
  ctx.fillText(subRight, w - 32, 114);

  // Bottom glowing lane arrows
  ctx.fillStyle = '#f8fafc';
  for (const ax of [128, 256, 384]) {
    ctx.beginPath();
    ctx.moveTo(ax, 218);
    ctx.lineTo(ax - 22, 184);
    ctx.lineTo(ax - 8, 184);
    ctx.lineTo(ax - 8, 152);
    ctx.lineTo(ax + 8, 152);
    ctx.lineTo(ax + 8, 184);
    ctx.lineTo(ax + 22, 184);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates vibrant glowing vertical/horizontal Tokyo midnight neon billboard textures.
 */
function createTokyoNeonSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  glowHex: string,
  accentHex: string,
  vertical: boolean
): THREE.CanvasTexture {
  const w = vertical ? 192 : 512;
  const h = vertical ? 512 : 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  // Neon outer tube frame
  ctx.save();
  ctx.shadowColor = glowHex;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = glowHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.restore();

  // Accent header strip
  ctx.fillStyle = accentHex;
  if (vertical) {
    ctx.fillRect(22, 22, w - 44, 52);
  } else {
    ctx.fillRect(22, 22, 118, h - 44);
  }

  ctx.save();
  ctx.shadowColor = glowHex;
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (vertical) {
    ctx.font = '800 24px "Outfit", sans-serif';
    ctx.fillText(subtitle, w / 2, 48);

    const chars = Array.from(title);
    const step = (h - 120) / Math.max(1, chars.length);
    ctx.font = `900 ${Math.min(72, Math.floor(step * 0.82))}px "Inter", "Yu Gothic", sans-serif`;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], w / 2, 108 + step * (i + 0.45));
    }
  } else {
    ctx.font = '800 32px "Outfit", sans-serif';
    ctx.fillText(subtitle, 81, h / 2);

    ctx.font = '900 72px "Outfit", "Inter", sans-serif';
    ctx.fillText(title, (w + 130) / 2, h / 2 + 4);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates an anisotropic elongated golden-amber reflection streak projected onto
 * wet expressway asphalt beneath overhead sodium highway lamps.
 */
function createLightPoolTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Broad warm ambient splash
  const baseGrad = ctx.createRadialGradient(half, half, 4, half, half, half);
  baseGrad.addColorStop(0.0, 'rgba(255, 210, 140, 0.42)');
  baseGrad.addColorStop(0.38, 'rgba(255, 174, 92, 0.2)');
  baseGrad.addColorStop(0.75, 'rgba(235, 138, 66, 0.06)');
  baseGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Crisp elongated wet-asphalt specular reflection streak along highway direction (Y)
  ctx.save();
  ctx.translate(half, half);
  ctx.scale(0.32, 1.0);
  const streak = ctx.createRadialGradient(0, 0, 2, 0, 0, half);
  streak.addColorStop(0.0, 'rgba(255, 240, 200, 0.55)');
  streak.addColorStop(0.28, 'rgba(255, 198, 120, 0.34)');
  streak.addColorStop(0.72, 'rgba(245, 152, 74, 0.11)');
  streak.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = streak;
  ctx.beginPath();
  ctx.arc(0, 0, half, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates soft billowing multi-puff radial cloud texture for tire smoke & snow spray sprites.
 */
function createParticleCloudTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const puffs = [
    { x: 64, y: 64, r: 44, a: 0.45 },
    { x: 48, y: 58, r: 34, a: 0.35 },
    { x: 80, y: 60, r: 32, a: 0.34 },
    { x: 60, y: 78, r: 30, a: 0.32 },
    { x: 68, y: 48, r: 28, a: 0.3 },
  ];

  for (const p of puffs) {
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r);
    g.addColorStop(0, `rgba(255, 255, 255, ${p.a})`);
    g.addColorStop(0.55, `rgba(245, 250, 255, ${p.a * 0.45})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates crisp winter snow surface texture with subtle compacted track grain & sparkle.
 */
function createSnowGroundTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#dce6f2';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d2d2d2';
  rCtx.fillRect(0, 0, size, size);

  // Soft snowdrift tonal variation
  for (let i = 0; i < 48; i++) {
    const cx = Math.random() * size;
    const cy = Math.random() * size;
    const r = 34 + Math.random() * 88;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    const cool = i % 2 === 0;
    g.addColorStop(0, cool ? 'rgba(182, 204, 232, 0.28)' : 'rgba(250, 253, 255, 0.34)');
    g.addColorStop(1, 'rgba(220, 230, 242, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  // Crisp frost & ice crystal micro-glints
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const sparkle = Math.random() < 0.08;
    ctx.fillStyle = sparkle ? '#ffffff' : 'rgba(195, 212, 232, 0.32)';
    ctx.fillRect(x, y, 2, 2);
    rCtx.fillStyle = sparkle ? '#383838' : '#dcdcdc';
    rCtx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(36, 36);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(36, 36);

  return { map, roughnessMap };
}

/**
 * Manages selectable Drive Mode environments:
 *  - Map A: "Wangan Wet Expressway" (3D hills, banked sweepers, wet puddles, light pools, W-beam rails, Tokyo skyline)
 *  - Map B: "Hakone Snowy Alpine Pass" (rolling snow mountain terrain, pines, rocks, bumps, snow roost & ruts)
 * Plus billboarded billowing smoke/snow spray particles, persistent 4-wheel ribbon skidmarks, and guardrail sparks.
 */
export class DriveWorld {
  public readonly group = new THREE.Group();
  private readonly wanganGroup = new THREE.Group();
  private readonly hakoneGroup = new THREE.Group();
  private readonly fxGroup = new THREE.Group();

  private activeMap: DriveMapId = 'wangan';
  private wanganBuilt = false;
  private hakoneBuilt = false;

  // Wangan Expressway spline data
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly roadHalfWidth = 9.5;
  public readonly trackSamples: TrackSample[] = [];
  private readonly sampleCount = 360;
  private readonly trackLength: number;

  // Hakone Alpine Pass bounds & solid obstacle colliders (trees & boulders)
  private readonly hakonePlayRadius = 255;
  private readonly hakoneObstacles: CircleCollider[] = [];
  private lastNearestIdx = 0;

  // Cached SVG minimap projection bounds & path data
  private wanganMinimapCache: {
    data: MinimapData;
    cx: number;
    cz: number;
    scale: number;
  } | null = null;
  private hakoneMinimapCache: {
    data: MinimapData;
    cx: number;
    cz: number;
    scale: number;
  } | null = null;

  // Reusable scratch vectors (zero per-frame GC allocation!)
  private readonly scratchRel = new THREE.Vector3();
  private readonly scratchPos = new THREE.Vector3();
  private readonly scratchTan = new THREE.Vector3();
  private readonly scratchRight = new THREE.Vector3();
  private readonly scratchLeftPt = new THREE.Vector3();
  private readonly scratchRightPt = new THREE.Vector3();

  // Billboarded smoke / snow spray sprite pool
  private particles: BillowingParticle[] = [];
  private particleCursor = 0;

  // Guardrail scrape sparks pool
  private sparks: SparkParticle[] = [];
  private sparkCursor = 0;

  // 4 Persistent ribbon-mesh tire skidmarks / snow track ruts
  private skidRibbons: SkidRibbon[] = [];
  private skidMat!: THREE.ShaderMaterial;

  // Dynamic Wangan night atmosphere uniforms & leapfrogging local lights
  private wanganTimeUniform = { value: 0 };
  private wanganLampPositions: THREE.Vector3[] = [];
  private streetLampPool: THREE.PointLight[] = [];
  private tailGlowLight: THREE.PointLight | null = null;
  private tailGlowDecal: THREE.Mesh | null = null;
  private tailGlowDecalMat: THREE.MeshBasicMaterial | null = null;

  // Animated Wangan night city landmarks & parallel viaduct ambient traffic
  private ferrisWheelRotor: THREE.Group | null = null;
  private trafficBodyInst: THREE.InstancedMesh | null = null;
  private trafficHeadInst: THREE.InstancedMesh | null = null;
  private trafficTailInst: THREE.InstancedMesh | null = null;
  private trafficAgents: Array<{
    t: number;
    speedT: number;
    laneOffset: number;
    direction: number;
  }> = [];
  private readonly trafficDummy = new THREE.Object3D();

  constructor() {
    // Map A: 1.15km Coastal Wangan Wet Expressway with smooth 3D elevation hills & banked sweeping corners!
    const controlPoints = [
      new THREE.Vector3(0, 0.0, 0),
      new THREE.Vector3(0, 1.4, 145),
      new THREE.Vector3(24, 5.8, 255),
      new THREE.Vector3(110, 9.2, 315),
      new THREE.Vector3(220, 7.6, 285),
      new THREE.Vector3(268, 3.2, 175),
      new THREE.Vector3(242, 1.8, 45),
      new THREE.Vector3(262, 5.4, -90),
      new THREE.Vector3(212, 7.2, -210),
      new THREE.Vector3(105, 4.4, -255),
      new THREE.Vector3(18, 1.2, -195),
      new THREE.Vector3(0, 0.0, -100),
    ];

    this.curve = new THREE.CatmullRomCurve3(controlPoints, true, 'centripetal', 0.5);
    this.trackLength = this.curve.getLength();

    // Precompute track samples + smooth corner curvature banking angles!
    const up = new THREE.Vector3(0, 1, 0);
    const rawPts: THREE.Vector3[] = [];
    const rawTans: THREE.Vector3[] = [];
    for (let i = 0; i < this.sampleCount; i++) {
      const t = i / this.sampleCount;
      rawPts.push(this.curve.getPointAt(t));
      rawTans.push(this.curve.getTangentAt(t).normalize());
    }

    const rawBanks: number[] = [];
    for (let i = 0; i < this.sampleCount; i++) {
      const prevT = rawTans[(i - 3 + this.sampleCount) % this.sampleCount];
      const nextT = rawTans[(i + 3) % this.sampleCount];
      // Signed horizontal turn rate (cross product Y component in XZ)
      const crossY = prevT.z * nextT.x - prevT.x * nextT.z;
      // Bank smoothly up to ±7.5° (0.13 rad) into sweeping turns!
      rawBanks.push(THREE.MathUtils.clamp(-crossY * 0.55, -0.13, 0.13));
    }

    // Box-filter bank angles twice so corner entry/exit banking transitions are silky smooth
    const smoothBanks = rawBanks.slice();
    for (let pass = 0; pass < 2; pass++) {
      const src = smoothBanks.slice();
      for (let i = 0; i < this.sampleCount; i++) {
        let sum = 0;
        for (let k = -4; k <= 4; k++) {
          sum += src[(i + k + this.sampleCount) % this.sampleCount];
        }
        smoothBanks[i] = sum / 9;
      }
    }

    for (let i = 0; i < this.sampleCount; i++) {
      const t = i / this.sampleCount;
      const point = rawPts[i];
      const tan = rawTans[i];
      const tangentXZ = new THREE.Vector3(tan.x, 0, tan.z).normalize();
      const rightXZ = new THREE.Vector3().crossVectors(tangentXZ, up).normalize();
      this.trackSamples.push({
        point,
        tangentXZ,
        rightXZ,
        bankAngle: smoothBanks[i],
        slopePitch: Math.asin(THREE.MathUtils.clamp(tan.y, -0.5, 0.5)),
        arcS: t * this.trackLength,
        t,
      });
    }

    this.group.add(this.wanganGroup, this.hakoneGroup, this.fxGroup);

    // Build shared VFX systems; each driving map builds lazily on first activation!
    this.buildBillowingParticlePool();
    this.buildSkidmarkRibbons();
    this.buildSparkPool();

    this.setMap('wangan');
    this.group.visible = false;
  }

  private ensureMapBuilt(mapId: DriveMapId) {
    if (mapId === 'wangan' && !this.wanganBuilt) {
      this.wanganBuilt = true;
      this.buildWanganExpressway();
    } else if (mapId === 'hakone' && !this.hakoneBuilt) {
      this.hakoneBuilt = true;
      this.buildHakoneSnowPass();
    }
  }

  public setMap(mapId: DriveMapId) {
    this.ensureMapBuilt(mapId);
    this.activeMap = mapId;
    this.lastNearestIdx = 0;
    this.wanganGroup.visible = mapId === 'wangan';
    this.hakoneGroup.visible = mapId === 'hakone';

    // Update skidmark color: dark rubber on wet asphalt vs. carved icy-blue tracks on snow
    if (this.skidMat) {
      if (mapId === 'hakone') {
        this.skidMat.uniforms.uColor.value.setHex(0x88a4c4);
        this.skidMat.uniforms.uMaxAlpha.value = 0.52;
      } else {
        this.skidMat.uniforms.uColor.value.setHex(0x07080b);
        this.skidMat.uniforms.uMaxAlpha.value = 0.62;
      }
    }
    this.clearEffects();
  }

  public getMap(): DriveMapId {
    return this.activeMap;
  }

  private ensureMinimapCache(mapId: DriveMapId) {
    if (mapId === 'wangan') {
      if (this.wanganMinimapCache) return this.wanganMinimapCache;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = 0; i < this.trackSamples.length; i++) {
        const p = this.trackSamples[i].point;
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      const span = Math.max(maxX - minX, maxZ - minZ, 1);
      const scale = 82 / span;
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;

      const projX = (wx: number) => 50 + (wx - cx) * scale;
      const projY = (wz: number) => 50 - (wz - cz) * scale;

      const cmds: string[] = [];
      for (let i = 0; i < this.trackSamples.length; i += 3) {
        const p = this.trackSamples[i].point;
        cmds.push(`${i === 0 ? 'M' : 'L'}${projX(p.x).toFixed(1)},${projY(p.z).toFixed(1)}`);
      }
      cmds.push('Z');

      const s0 = this.trackSamples[0].point;
      const s1 = this.trackSamples[120].point;
      const s2 = this.trackSamples[240].point;

      this.wanganMinimapCache = {
        cx,
        cz,
        scale,
        data: {
          pathD: cmds.join(' '),
          startX: projX(s0.x),
          startY: projY(s0.z),
          sectors: [
            { x: projX(s1.x), y: projY(s1.z) },
            { x: projX(s2.x), y: projY(s2.z) },
          ],
        },
      };
      return this.wanganMinimapCache;
    }

    if (this.hakoneMinimapCache) return this.hakoneMinimapCache;
    const scale = 82 / (this.hakonePlayRadius * 2);
    const cx = 0;
    const cz = 0;
    const projX = (wx: number) => 50 + (wx - cx) * scale;
    const projY = (wz: number) => 50 - (wz - cz) * scale;

    const cmds: string[] = [];
    const steps = 96;
    for (let i = 0; i < steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      const r = 115 + Math.sin(ang * 2) * 38 + Math.cos(ang * 3) * 18;
      const wx = 15 + Math.cos(ang) * r;
      const wz = 25 + Math.sin(ang) * r;
      cmds.push(`${i === 0 ? 'M' : 'L'}${projX(wx).toFixed(1)},${projY(wz).toFixed(1)}`);
    }
    cmds.push('Z');

    this.hakoneMinimapCache = {
      cx,
      cz,
      scale,
      data: {
        pathD: cmds.join(' '),
        startX: projX(0),
        startY: projY(0),
        sectors: [],
      },
    };
    return this.hakoneMinimapCache;
  }

  public getMinimapData(mapId: DriveMapId): MinimapData {
    return this.ensureMinimapCache(mapId).data;
  }

  public projectToMinimap(
    x: number,
    z: number,
    mapId: DriveMapId,
    out: { x: number; y: number }
  ): void {
    const cache = this.ensureMinimapCache(mapId);
    out.x = THREE.MathUtils.clamp(50 + (x - cache.cx) * cache.scale, 4, 96);
    out.y = THREE.MathUtils.clamp(50 - (z - cache.cz) * cache.scale, 4, 96);
  }

  public clearEffects() {
    for (const p of this.particles) {
      p.life = 0;
      p.sprite.visible = false;
    }
    for (const sp of this.sparks) {
      sp.life = 0;
      sp.mesh.visible = false;
    }
    for (const r of this.skidRibbons) {
      r.positions.fill(0);
      r.alphas.fill(0);
      r.headSeg = 0;
      r.prevActive = false;
      (r.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (r.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  // =========================================================================
  // MAP A: WANGAN WET EXPRESSWAY (3D Hills, Banked Corners, Puddles, W-Beams)
  // =========================================================================

  private computeWanganBankedY(s: TrackSample, latOffset: number): number {
    return s.point.y + latOffset * Math.tan(s.bankAngle);
  }

  private buildWanganExpressway() {
    // 1. Deep Tokyo Midnight Sky Dome (City-Backlit Storm Clouds + Faint Stars) & Animated Tokyo Bay Water
    const skyGeo = new THREE.SphereGeometry(940, 36, 28);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: this.wanganTimeUniform,
        topColor: { value: new THREE.Color(0x02040d) },
        midColor: { value: new THREE.Color(0x0a1329) },
        horizonColor: { value: new THREE.Color(0x281833) },
        glowColor: { value: new THREE.Color(0xd96b38) },
        neonBounceColor: { value: new THREE.Color(0x3a6cc9) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 glowColor;
        uniform vec3 neonBounceColor;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 3; i++) {
            v += amp * vnoise(p);
            p = p * 2.06 + vec2(13.7, 9.2);
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = vWorldPos / max(length(vWorldPos), 0.0001);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
          col = mix(col, topColor, smoothstep(0.18, 0.72, h));

          // City light-pollution dome glow concentrated toward downtown Tokyo & Odaiba
          vec3 horizVec = vec3(dir.x, 0.0, dir.z);
          vec3 horizDir = horizVec / max(length(horizVec), 0.0001);
          float cityWarm = pow(max(0.0001, dot(horizDir, normalize(vec3(0.32, 0.0, 0.94)))), 3.2);
          float cityCyan = pow(max(0.0001, dot(horizDir, normalize(vec3(-0.76, 0.0, -0.65)))), 2.8);
          float horizonBand = 1.0 - smoothstep(0.0, 0.34, h);
          col += glowColor * cityWarm * horizonBand * 0.44;
          col += neonBounceColor * cityCyan * horizonBand * 0.26;

          // Drifting low nocturnal rain-clouds backlit from beneath by Tokyo's sodium & magenta glow
          if (h > 0.015) {
            vec2 cloudUv = dir.xz / (h + 0.19) * 1.45 + vec2(uTime * 0.012, uTime * 0.006);
            float c1 = fbm(cloudUv);
            float c2 = fbm(cloudUv * 2.1 - vec2(uTime * 0.018, 0.0));
            float cloudMask = smoothstep(0.42, 0.78, c1 * 0.72 + c2 * 0.28) * smoothstep(0.02, 0.14, h) * (1.0 - smoothstep(0.55, 0.92, h));
            vec3 cloudUnderlit = mix(vec3(0.09, 0.11, 0.20), glowColor * 0.42 + vec3(0.18, 0.08, 0.24), horizonBand * 0.75 + cityWarm * 0.25);
            col = mix(col, cloudUnderlit, cloudMask * 0.68);

            // Subtle high-altitude stars peeking between clouds
            vec2 starCell = floor(dir.xz / (h + 0.25) * 190.0);
            float starVal = hash21(starCell);
            float starBright = smoothstep(0.9965, 0.9998, starVal) * (1.0 - cloudMask) * smoothstep(0.22, 0.62, h);
            col += vec3(0.75, 0.86, 1.0) * starBright * 0.65;
          }

          gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.position.set(120, 0, 40);
    this.wanganGroup.add(sky);

    // Animated Tokyo Bay Water with dual-scrolling wave ripples & shimmering skyline reflection pillars
    const bayMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.wanganTimeUniform,
        uFogColor: { value: new THREE.Color(0x080d1d) },
        uFogDensity: { value: 0.00175 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying float vFogDepth;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vec4 mvPos = viewMatrix * wp;
          vFogDepth = -mvPos.z;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vWorldPos;
        varying float vFogDepth;

        void main() {
          vec2 p = vWorldPos.xz;
          // Multi-directional Tokyo Bay wavelets
          float w1 = sin(p.x * 0.22 + p.y * 0.14 + uTime * 1.45) * cos(p.y * 0.19 - uTime * 1.1);
          float w2 = sin(p.x * 0.58 - p.y * 0.41 - uTime * 2.15) * 0.5;
          float w3 = cos(p.x * 1.35 + p.y * 1.15 + uTime * 3.1) * 0.25;
          float nx = (cos(p.x * 0.22 + p.y * 0.14 + uTime * 1.45) * 0.08 + cos(p.x * 0.58 - p.y * 0.41 - uTime * 2.15) * 0.055 + w3 * 0.03);
          float nz = (sin(p.y * 0.19 - uTime * 1.1) * 0.08 + sin(p.x * 0.58 - p.y * 0.41 - uTime * 2.15) * 0.055 + w1 * 0.03);
          vec3 N = normalize(vec3(nx, 1.0, nz));

          vec3 V = (cameraPosition - vWorldPos) / max(length(cameraPosition - vWorldPos), 0.0001);
          vec3 R = reflect(-V, N);
          float fresnel = 0.04 + 0.96 * pow(max(1.0 - clamp(dot(N, V), 0.0, 1.0), 0.0001), 4.2);

          // Deep midnight water body + reflected nocturnal sky gradient
          vec3 waterDeep = vec3(0.012, 0.022, 0.048);
          vec3 skyRefl = mix(vec3(0.11, 0.09, 0.18), vec3(0.02, 0.04, 0.10), smoothstep(0.0, 0.42, max(R.y, 0.0)));

          // Shimmering vertical neon/sodium city skyline light pillars dancing across the bay waves
          float az = atan(R.z, R.x + 0.0001);
          float pillar1 = pow(max(0.5 + 0.5 * sin(az * 24.0 + nx * 16.0), 0.0001), 10.0);
          float pillar2 = pow(max(0.5 + 0.5 * sin(az * 39.0 - nz * 20.0 + 1.4), 0.0001), 14.0);
          float pillar3 = pow(max(0.5 + 0.5 * cos(az * 17.0 + nx * 12.0 - 0.7), 0.0001), 8.0);
          float horizonBand = smoothstep(-0.02, 0.04, R.y) * (1.0 - smoothstep(0.06, 0.34, R.y));
          float shimmer = 0.65 + 0.35 * sin(p.x * 0.35 + p.y * 0.35 + uTime * 2.8 + w2 * 3.0);

          vec3 cityShimmer =
            vec3(1.55, 0.85, 0.36) * pillar1 * 0.52 +
            vec3(0.28, 0.82, 1.35) * pillar2 * 0.42 +
            vec3(1.15, 0.24, 0.62) * pillar3 * 0.28;

          vec3 col = mix(waterDeep, skyRefl + cityShimmer * horizonBand * shimmer, fresnel);

          // Subtle moonlight specular glints on wave crests
          vec3 moonDir = normalize(vec3(0.32, 0.24, 0.91));
          vec3 H = (moonDir + V) / max(length(moonDir + V), 0.0001);
          float spec = pow(max(dot(N, H), 0.0001), 96.0);
          col += vec3(0.65, 0.80, 1.0) * spec * 0.55;

          // Match scene FogExp2 cleanly
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        }
      `,
    });
    const bay = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), bayMat);
    bay.rotation.x = -Math.PI / 2;
    bay.position.set(120, -2.5, 40);
    this.wanganGroup.add(bay);

    // 2. Banked 3D Wet-Asphalt Road Deck + Concrete Viaduct Underside + Raised Sawtooth Kerbs
    const N = this.sampleCount;
    const roadTexSet = createWetExpresswayTextures(Math.round(this.trackLength / 14));

    const buildBankedRibbon = (
      innerLat: number,
      outerLat: number,
      yOffsetInner: number,
      yOffsetOuter: number
    ) => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let i = 0; i <= N; i++) {
        const s = this.trackSamples[i % N];
        const v = i / N;
        const pL = s.point.clone().addScaledVector(s.rightXZ, innerLat);
        const pR = s.point.clone().addScaledVector(s.rightXZ, outerLat);
        pL.y = this.computeWanganBankedY(s, innerLat) + yOffsetInner;
        pR.y = this.computeWanganBankedY(s, outerLat) + yOffsetOuter;
        positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
        uvs.push(0, v, 1, v);
      }

      for (let i = 0; i < N; i++) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const wetRoadMat = new THREE.MeshStandardMaterial({
      map: roadTexSet.map,
      roughnessMap: roadTexSet.roughnessMap,
      normalMap: roadTexSet.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.9, // Driven by wet puddle roughnessMap (0.05 mirror puddles vs 0.64 damp asphalt)
      metalness: 0.16,
      envMapIntensity: 1.32,
    });
    // Inject animated raindrop concentric ripple rings strictly inside smooth wet puddles!
    wetRoadMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.wanganTimeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vWetWorldPos;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\nvWetWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          varying vec3 vWetWorldPos;
          vec2 puddleRippleGrad(vec2 wp, float t, float scale) {
            vec2 g = wp * scale;
            vec2 cell = floor(g);
            vec2 f = fract(g) - 0.5;
            float rnd = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
            vec2 center = vec2(rnd - 0.5, fract(rnd * 17.3) - 0.5) * 0.45;
            vec2 d = f - center;
            float dist = length(d);
            float phase = fract(t * 0.85 + rnd);
            float radius = phase * 0.44;
            float diff = (dist - radius) * 26.0;
            float ring = exp(-(diff * diff)) * (1.0 - phase) * sin((dist - radius) * 42.0);
            vec2 dir = d / max(dist, 0.001);
            return dir * ring;
          }`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          float puddleMask = smoothstep(0.42, 0.14, roughnessFactor);
          if (puddleMask > 0.01) {
            vec2 rip = puddleRippleGrad(vWetWorldPos.xz, uTime, 0.72) + puddleRippleGrad(vWetWorldPos.xz + 4.3, uTime * 1.18 + 0.37, 1.15) * 0.7;
            vec3 ripView = (viewMatrix * vec4(rip.x, 0.0, rip.y, 0.0)).xyz;
            normal = normalize(normal + ripView * (0.085 * puddleMask));
          }`
        );
    };
    const roadMesh = new THREE.Mesh(
      buildBankedRibbon(-this.roadHalfWidth, this.roadHalfWidth, 0, 0),
      wetRoadMat
    );
    roadMesh.receiveShadow = true;
    this.wanganGroup.add(roadMesh);

    // Elevated precast concrete box-girder side fascia (1.55m deep deck beam — exposes glowing bay water below!)
    const viaductMat = new THREE.MeshStandardMaterial({
      color: 0x1b202b,
      roughness: 0.82,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const buildViaductFascia = (sideLat: number) => {
      const positions: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i <= N; i++) {
        const s = this.trackSamples[i % N];
        const p = s.point.clone().addScaledVector(s.rightXZ, sideLat);
        const topY = this.computeWanganBankedY(s, sideLat) + 0.06;
        positions.push(p.x, topY, p.z, p.x, topY - 1.55, p.z);
      }
      for (let i = 0; i < N; i++) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, viaductMat);
    };
    const deckUnderside = new THREE.Mesh(
      buildBankedRibbon(-(this.roadHalfWidth + 1.4), this.roadHalfWidth + 1.4, -1.5, -1.5),
      viaductMat
    );
    this.wanganGroup.add(
      buildViaductFascia(-(this.roadHalfWidth + 1.4)),
      buildViaductFascia(this.roadHalfWidth + 1.4),
      deckUnderside
    );

    // Sculptural Reinforced Concrete Viaduct T-Piers rising cleanly out of Tokyo Bay water!
    const pierStep = 10;
    const pierCount = Math.floor(N / pierStep);
    const pierShaftInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1.15, 1.38, 1, 10),
      viaductMat,
      pierCount
    );
    const pierCapInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(this.roadHalfWidth * 1.95, 1.25, 2.2),
      viaductMat,
      pierCount
    );
    const pierDummy = new THREE.Object3D();
    let pierIdx = 0;
    for (let i = 0; i < N && pierIdx < pierCount; i += pierStep) {
      const s = this.trackSamples[i];
      const yaw = Math.atan2(s.tangentXZ.x, s.tangentXZ.z);
      const deckBottomY = s.point.y - 1.5;
      const shaftH = Math.max(1.2, deckBottomY - -2.8);
      pierDummy.position.set(s.point.x, -2.8 + shaftH * 0.5, s.point.z);
      pierDummy.rotation.set(0, yaw, 0);
      pierDummy.scale.set(1, shaftH, 1);
      pierDummy.updateMatrix();
      pierShaftInst.setMatrixAt(pierIdx, pierDummy.matrix);

      pierDummy.position.set(s.point.x, deckBottomY - 0.55, s.point.z);
      pierDummy.scale.set(1, 1, 1);
      pierDummy.updateMatrix();
      pierCapInst.setMatrixAt(pierIdx, pierDummy.matrix);
      pierIdx++;
    }
    this.wanganGroup.add(pierShaftInst, pierCapInst);

    // Semi-Translucent Expressway Acoustic Sound Barriers along urban stretches for crisp foreground speed parallax
    const soundWallMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b6696,
      roughness: 0.16,
      metalness: 0.1,
      transparent: true,
      opacity: 0.34,
      clearcoat: 0.85,
      side: THREE.DoubleSide,
    });
    const barrierOffsetEarly = this.roadHalfWidth + 1.25;
    const soundWallSegs: number[] = [];
    for (let i = 0; i < N; i++) {
      // Place acoustic sound barriers along the start/west straight & eastern urban flank
      if ((i >= 325 || i <= 52) || (i >= 155 && i <= 225)) {
        soundWallSegs.push(i);
      }
    }
    const wallPanelInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.08, 2.35, 3.35),
      soundWallMat,
      soundWallSegs.length
    );
    const wallFrameMat = new THREE.MeshStandardMaterial({
      color: 0x252d3c,
      metalness: 0.72,
      roughness: 0.35,
    });
    const wallPostInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.14, 2.55, 0.14),
      wallFrameMat,
      soundWallSegs.length
    );
    for (let k = 0; k < soundWallSegs.length; k++) {
      const i = soundWallSegs[k];
      const s = this.trackSamples[i];
      const yaw = Math.atan2(s.tangentXZ.x, s.tangentXZ.z);
      // Always place acoustic sound barriers on the outer (+rightXZ) edge so the Odaiba bay view stays open inside!
      const side = 1;
      const lat = side * (barrierOffsetEarly + 0.32);
      const pos = s.point.clone().addScaledVector(s.rightXZ, lat);
      const y = this.computeWanganBankedY(s, lat);
      pierDummy.position.set(pos.x, y + 1.78, pos.z);
      pierDummy.rotation.set(0, yaw, 0);
      pierDummy.scale.set(1, 1, 1);
      pierDummy.updateMatrix();
      wallPanelInst.setMatrixAt(k, pierDummy.matrix);
      wallPostInst.setMatrixAt(k, pierDummy.matrix);
    }
    this.wanganGroup.add(wallPanelInst, wallPostInst);

    // Raised Wedged Motorsport Rumble-Strip Kerbs (physically matched in sampleSurface!)
    const kerbCanvas = document.createElement('canvas');
    kerbCanvas.width = 64;
    kerbCanvas.height = 128;
    const kCtx = kerbCanvas.getContext('2d')!;
    kCtx.fillStyle = '#dde2ea';
    kCtx.fillRect(0, 0, 64, 64);
    kCtx.fillStyle = '#cc1e2a';
    kCtx.fillRect(0, 64, 64, 64);
    const kerbTex = new THREE.CanvasTexture(kerbCanvas);
    kerbTex.wrapS = THREE.RepeatWrapping;
    kerbTex.wrapT = THREE.RepeatWrapping;
    kerbTex.repeat.set(1, Math.round(this.trackLength / 3.8));
    kerbTex.colorSpace = THREE.SRGBColorSpace;

    const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.62 });
    const leftKerb = new THREE.Mesh(
      buildBankedRibbon(-this.roadHalfWidth - 1.15, -this.roadHalfWidth + 0.05, 0.068, 0.008),
      kerbMat
    );
    const rightKerb = new THREE.Mesh(
      buildBankedRibbon(this.roadHalfWidth - 0.05, this.roadHalfWidth + 1.15, 0.008, 0.068),
      kerbMat
    );
    this.wanganGroup.add(leftKerb, rightKerb);

    // 3. Corrugated Galvanized W-Beam Metal Guardrails + Steel I-Beam Posts!
    const barrierOffset = this.roadHalfWidth + 1.25;
    const wBeamMat = new THREE.MeshStandardMaterial({
      color: 0x8b95a5,
      metalness: 0.82,
      roughness: 0.34,
      side: THREE.DoubleSide,
      envMapIntensity: 1.25,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x3b4250,
      metalness: 0.72,
      roughness: 0.42,
    });

    // Multi-ridge W-beam profile (lower ridge -> recessed valley -> upper ridge)
    const buildCorrugatedWBeam = (sideSign: number) => {
      // Cross-section [radialOffset, yHeight] for corrugated W-beam face facing track
      const profile: Array<[number, number]> = [
        [0.05, 0.36],
        [0.0, 0.43], // Lower outer peak
        [0.075, 0.54], // Center recessed valley
        [0.0, 0.65], // Upper outer peak
        [0.05, 0.72],
      ];
      const pLen = profile.length;
      const positions: number[] = [];
      const indices: number[] = [];

      for (let i = 0; i <= N; i++) {
        const s = this.trackSamples[i % N];
        const baseY = this.computeWanganBankedY(s, sideSign * barrierOffset);
        for (let p = 0; p < pLen; p++) {
          const lat = sideSign * (barrierOffset + profile[p][0]);
          const pos = s.point.clone().addScaledVector(s.rightXZ, lat);
          positions.push(pos.x, baseY + profile[p][1], pos.z);
        }
      }

      for (let i = 0; i < N; i++) {
        for (let p = 0; p < pLen - 1; p++) {
          const a = i * pLen + p;
          const b = a + 1;
          const c = (i + 1) * pLen + p;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, wBeamMat);
    };
    this.wanganGroup.add(buildCorrugatedWBeam(-1), buildCorrugatedWBeam(1));

    // Steel W-Beam Support Posts (Instanced!)
    const postStep = 3;
    const postCount = Math.floor(N / postStep) * 2;
    const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), postMat, postCount);
    const dummy = new THREE.Object3D();
    let pIdx = 0;
    for (let i = 0; i < N && pIdx < postCount; i += postStep) {
      const s = this.trackSamples[i];
      const yaw = Math.atan2(s.tangentXZ.x, s.tangentXZ.z);
      for (const side of [-1, 1]) {
        const lat = side * (barrierOffset + 0.14);
        const pos = s.point.clone().addScaledVector(s.rightXZ, lat);
        const y = this.computeWanganBankedY(s, lat);
        dummy.position.set(pos.x, y + 0.36, pos.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.updateMatrix();
        postInst.setMatrixAt(pIdx++, dummy.matrix);
      }
    }
    this.wanganGroup.add(postInst);

    // 4. Expressway Light Poles + HDR Bulbs + Projected Warm Road Light Pools!
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      metalness: 0.78,
      roughness: 0.28,
    });
    const lampBulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.7, 2.1, 1.4) });
    const railGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 1.45, 0.65) });
    const poolTex = createLightPoolTexture();
    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    const poleStep = 9;
    const lampPairs = Math.floor(N / poleStep);
    const poleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.11, 0.15, 7.6, 8),
      poleMat,
      lampPairs * 2
    );
    const armInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.8, 0.12, 0.14),
      poleMat,
      lampPairs * 2
    );
    const headInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.95, 0.09, 0.34),
      lampBulbMat,
      lampPairs * 2
    );
    const refInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.12, 0.11, 0.48),
      railGlowMat,
      lampPairs * 2
    );
    const poolGeo = new THREE.PlaneGeometry(8.5, 19.5);
    poolGeo.rotateX(-Math.PI / 2);
    const poolInst = new THREE.InstancedMesh(poolGeo, poolMat, lampPairs * 2);

    // Volumetric golden mist cones hanging beneath every overhead expressway lamp (1 instanced draw call!)
    const coneHeight = 7.1;
    const lampConeGeo = new THREE.CylinderGeometry(0.42, 4.4, coneHeight, 16, 1, true);
    const lampConeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying float vT;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vT = clamp(0.5 - position.y / ${coneHeight.toFixed(1)}, 0.0, 1.0);
          vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vec4 mvPos = viewMatrix * worldPos;
          mat3 instNorm = mat3(viewMatrix * modelMatrix * instanceMatrix);
          vNormalView = normalize(instNorm * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vT;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vec3 nV = vNormalView / max(length(vNormalView), 0.0001);
          vec3 vD = vViewDir / max(length(vViewDir), 0.0001);
          float ndotv = clamp(abs(dot(nV, vD)), 0.0001, 1.0);
          float softEdge = pow(ndotv, 1.85);
          float vertFade = smoothstep(0.0, 0.14, vT) * pow(max(1.0 - vT, 0.0001), 1.9);
          float alpha = clamp(softEdge * vertFade * 0.16, 0.0, 1.0);
          gl_FragColor = vec4(vec3(1.0, 0.72, 0.38) * alpha, alpha);
        }
      `,
    });
    const coneInst = new THREE.InstancedMesh(lampConeGeo, lampConeMat, lampPairs * 2);

    this.wanganLampPositions = [];

    let lIdx = 0;
    for (let i = 0; i < N && lIdx < lampPairs * 2; i += poleStep) {
      const s = this.trackSamples[i];
      const yaw = Math.atan2(s.tangentXZ.x, s.tangentXZ.z);

      for (const side of [-1, 1]) {
        const baseLat = side * (barrierOffset + 0.45);
        const basePos = s.point.clone().addScaledVector(s.rightXZ, baseLat);
        const baseY = this.computeWanganBankedY(s, baseLat);

        dummy.position.set(basePos.x, baseY + 3.8, basePos.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poleInst.setMatrixAt(lIdx, dummy.matrix);

        const armLat = side * (barrierOffset - 0.85);
        const armPos = s.point.clone().addScaledVector(s.rightXZ, armLat);
        dummy.position.set(armPos.x, baseY + 7.55, armPos.z);
        dummy.updateMatrix();
        armInst.setMatrixAt(lIdx, dummy.matrix);

        const lampLat = side * (barrierOffset - 2.0);
        const lampPos = s.point.clone().addScaledVector(s.rightXZ, lampLat);
        dummy.position.set(lampPos.x, baseY + 7.45, lampPos.z);
        dummy.updateMatrix();
        headInst.setMatrixAt(lIdx, dummy.matrix);

        // Save lamp world position for leapfrogging real overhead sodium PointLights!
        this.wanganLampPositions.push(new THREE.Vector3(lampPos.x, baseY + 7.15, lampPos.z));

        // Volumetric mist cone under the lamp head
        dummy.position.set(lampPos.x, baseY + 7.4 - coneHeight * 0.5, lampPos.z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        coneInst.setMatrixAt(lIdx, dummy.matrix);

        const refLat = side * (barrierOffset - 0.04);
        const refPos = s.point.clone().addScaledVector(s.rightXZ, refLat);
        dummy.position.set(refPos.x, this.computeWanganBankedY(s, refLat) + 0.66, refPos.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.updateMatrix();
        refInst.setMatrixAt(lIdx, dummy.matrix);

        // Projected elongated golden reflection streak hugging the banked wet asphalt!
        const poolLat = side * (this.roadHalfWidth - 3.6);
        const poolPos = s.point.clone().addScaledVector(s.rightXZ, poolLat);
        const poolY = this.computeWanganBankedY(s, poolLat) + 0.035;
        dummy.position.set(poolPos.x, poolY, poolPos.z);
        dummy.rotation.order = 'YXZ';
        dummy.rotation.set(-s.slopePitch, yaw, s.bankAngle);
        dummy.updateMatrix();
        poolInst.setMatrixAt(lIdx, dummy.matrix);

        lIdx++;
      }
    }
    this.wanganGroup.add(poleInst, armInst, headInst, refInst, poolInst, coneInst);

    // 4b. Leapfrogging Local Overhead Sodium PointLight Pool (casts sweeping highlights across the car!)
    this.streetLampPool = [];
    for (let k = 0; k < 4; k++) {
      const pl = new THREE.PointLight(0xffb463, 0, 38, 1.55);
      pl.castShadow = false;
      this.wanganGroup.add(pl);
      this.streetLampPool.push(pl);
    }

    // 4c. Rear Crimson Taillight Wet-Asphalt Glow Reflection (brightens dramatically on braking!)
    this.tailGlowLight = new THREE.PointLight(0xff1e28, 0, 12, 1.8);
    this.tailGlowLight.castShadow = false;
    this.wanganGroup.add(this.tailGlowLight);

    const tailGlowCanvas = document.createElement('canvas');
    tailGlowCanvas.width = 128;
    tailGlowCanvas.height = 128;
    const tCtx = tailGlowCanvas.getContext('2d')!;
    const tGrad = tCtx.createRadialGradient(64, 64, 2, 64, 64, 64);
    tGrad.addColorStop(0.0, 'rgba(255, 28, 38, 0.72)');
    tGrad.addColorStop(0.42, 'rgba(220, 16, 28, 0.28)');
    tGrad.addColorStop(1.0, 'rgba(180, 0, 12, 0.0)');
    tCtx.fillStyle = tGrad;
    tCtx.fillRect(0, 0, 128, 128);
    const tailGlowTex = new THREE.CanvasTexture(tailGlowCanvas);
    tailGlowTex.colorSpace = THREE.SRGBColorSpace;

    this.tailGlowDecalMat = new THREE.MeshBasicMaterial({
      map: tailGlowTex,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    const tailDecalGeo = new THREE.PlaneGeometry(3.8, 5.8);
    tailDecalGeo.rotateX(-Math.PI / 2);
    this.tailGlowDecal = new THREE.Mesh(tailDecalGeo, this.tailGlowDecalMat);
    this.wanganGroup.add(this.tailGlowDecal);

    // 5. Overhead Shuto Expressway Telemetry & Illuminated Japanese Highway Sign Gantries
    const gantrySpecs: Array<{
      index: number;
      route: string;
      jp: string;
      en: string;
      sub: string;
      isEtc?: boolean;
    }> = [
      { index: 0, route: 'ETC', jp: '湾岸線 本線料金所', en: 'WANGAN EXPRESSWAY · START', sub: 'OPEN', isEtc: true },
      { index: 58, route: 'B', jp: 'お台場・レインボー橋', en: 'ODAIBA / RAINBOW BRIDGE', sub: '600m' },
      { index: 120, route: 'C1', jp: '芝浦・銀座・都心環状', en: 'SHIBAURA / GINZA · S1', sub: '1.2km' },
      { index: 185, route: 'B', jp: '辰巳PA・有明JCT', en: 'TATSUMI PA / ARIAKE', sub: '800m' },
      { index: 240, route: 'B', jp: '羽田空港・大黒PA', en: 'HANEDA / DAIKOKU · S2', sub: '2.0km' },
      { index: 305, route: 'B', jp: '東京湾岸・品川', en: 'TOKYO BAY / SHINAGAWA', sub: '400m' },
    ];
    const gantryMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e27,
      metalness: 0.72,
      roughness: 0.28,
    });
    const gantryStripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.9, 2.2) });
    const etcPurpleMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 0.72, 2.6) });
    const etcGreenMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.35, 1.15) });

    for (const gs of gantrySpecs) {
      const s = this.trackSamples[gs.index];
      const yaw = Math.atan2(s.tangentXZ.x, s.tangentXZ.z);
      const gantry = new THREE.Group();
      gantry.position.copy(s.point);
      gantry.rotation.y = yaw;

      const span = (barrierOffset + 1.2) * 2;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(span, 0.72, 0.66), gantryMat);
      beam.position.set(0, 7.3, 0);
      gantry.add(beam);

      const topTruss = new THREE.Mesh(new THREE.BoxGeometry(span, 0.22, 0.44), gantryMat);
      topTruss.position.set(0, 8.35, 0);
      gantry.add(topTruss);

      const ledStrip = new THREE.Mesh(
        new THREE.BoxGeometry(span - 3.0, 0.08, 0.72),
        gs.isEtc ? etcPurpleMat : gantryStripMat
      );
      ledStrip.position.set(0, 6.92, 0);
      gantry.add(ledStrip);

      // Authentic illuminated Shuto Expressway overhead destination sign board facing oncoming drivers (-Z local)
      const signTex = createExpresswaySignTexture(gs.route, gs.jp, gs.en, gs.sub, gs.isEtc);
      const signMat = new THREE.MeshBasicMaterial({
        map: signTex,
        color: new THREE.Color(1.22, 1.22, 1.22), // Subtle HDR glow for night bloom
      });
      const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 3.6), signMat);
      signBoard.rotation.y = Math.PI;
      signBoard.position.set(0, 8.65, -0.38);
      gantry.add(signBoard);

      const signBacking = new THREE.Mesh(new THREE.BoxGeometry(9.0, 3.8, 0.14), gantryMat);
      signBacking.position.set(0, 8.65, -0.28);
      gantry.add(signBacking);

      if (gs.isEtc) {
        // Glowing ETC green lane-open indicator lamps over both lanes
        for (const lx of [-4.6, 4.6]) {
          const laneInd = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 0.3), etcGreenMat);
          laneInd.position.set(lx, 6.72, -0.35);
          gantry.add(laneInd);
        }
      }

      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.58, 8.2, 0.58), gantryMat);
        leg.position.set(side * (barrierOffset + 1.2), 3.9, 0);
        gantry.add(leg);
      }
      this.wanganGroup.add(gantry);
    }

    // Helper: fast minimum distance squared from any (x, z) to the Wangan track centerline
    const minDistSqToTrack = (x: number, z: number): number => {
      let best = Infinity;
      for (let i = 0; i < N; i += 2) {
        const p = this.trackSamples[i].point;
        const dx = x - p.x;
        const dz = z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < best) best = dSq;
      }
      return best;
    };

    // 6. Multi-Layered Tokyo Night City (World-Space Metric Window Shader — Zero Stretching!)
    const buildingShaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.wanganTimeUniform,
        uFogColor: { value: new THREE.Color(0x080d1d) },
        uFogDensity: { value: 0.00175 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aBuildingSeed;
        varying vec3 vWorldPos;
        varying vec3 vLocalNorm;
        varying vec2 vMetricWall;
        varying float vHeightFrac;
        varying float vFogDepth;
        varying vec4 vSeed;

        void main() {
          vSeed = aBuildingSeed;
          vLocalNorm = normal;

          // Extract true metric instance scale along local X, Y, Z axes so windows stay real-world meters!
          float sx = length(vec3(instanceMatrix[0].xyz));
          float sy = length(vec3(instanceMatrix[1].xyz));
          float sz = length(vec3(instanceMatrix[2].xyz));

          float wallU = abs(normal.x) > 0.5 ? (position.z + 0.5) * sz : (position.x + 0.5) * sx;
          float wallV = (position.y + 0.5) * sy;
          vMetricWall = vec2(wallU, wallV);
          vHeightFrac = position.y + 0.5;

          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vec4 mvPos = viewMatrix * wp;
          vFogDepth = -mvPos.z;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vWorldPos;
        varying vec3 vLocalNorm;
        varying vec2 vMetricWall;
        varying float vHeightFrac;
        varying float vFogDepth;
        varying vec4 vSeed;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }

        void main() {
          // Dark nocturnal concrete & curtain-wall facade base
          vec3 wallBase = mix(vec3(0.025, 0.036, 0.068), vec3(0.05, 0.064, 0.105), vSeed.x);
          vec3 col = wallBase;

          if (abs(vLocalNorm.y) > 0.5) {
            // Rooftop deck: dark gravel/metal with subtle moonlight sheen
            col = vec3(0.02, 0.028, 0.052);
          } else {
            // Real-world metric architectural window grid (floor ~3.6m, bay ~2.7m)
            float floorH = 3.2 + vSeed.z * 1.1;
            float bayW = 2.3 + fract(vSeed.x * 7.3) * 1.2;
            vec2 grid = vec2(vMetricWall.x / bayW, vMetricWall.y / floorH);
            vec2 cell = floor(grid);
            vec2 f = fract(grid);

            // Style mix: office curtain-wall horizontal bands vs residential grid
            float isRibbonOffice = step(0.55, vSeed.x);
            float padX = mix(0.18, 0.06, isRibbonOffice);
            float padY = mix(0.22, 0.28, isRibbonOffice);
            float inWindow = step(padX, f.x) * step(f.x, 1.0 - padX) * step(padY, f.y) * step(f.y, 1.0 - padY);

            // Periodic dark mechanical service floors every ~13 stories
            float isMechFloor = step(0.92, fract((cell.y + floor(vSeed.y * 10.0)) / 13.0));

            // Deterministic per-room occupancy + slight vertical distribution (busier lower/mid floors)
            float roomRnd = hash21(cell + vec2(vSeed.x * 53.0, vSeed.y * 91.0));
            float floorBand = hash21(vec2(cell.y, vSeed.z * 41.0));
            float litThreshold = (0.24 + vSeed.z * 0.28) * (0.65 + 0.55 * floorBand) * (1.15 - vHeightFrac * 0.38);

            // Brighter warm retail lobby glow near ground floors
            float isLobby = 1.0 - smoothstep(4.0, 12.0, vMetricWall.y);
            float isLit = step(roomRnd, litThreshold + isLobby * 0.36) * (1.0 - isMechFloor);

            // Warm tungsten vs cool Tokyo office fluorescent color temperature (crisp, non-bloomed rooms!)
            float warmPick = hash21(cell * 1.7 + vSeed.w * 19.0);
            vec3 warmCol = vec3(1.18, 0.84, 0.48);
            vec3 coolCol = vec3(0.52, 0.86, 1.24);
            vec3 officeWhite = vec3(0.95, 1.04, 1.16);
            vec3 winCol = mix(coolCol, warmCol, step(warmPick, vSeed.y));
            winCol = mix(winCol, officeWhite, isRibbonOffice * 0.45);

            // Subtle vertical interior ceiling-to-floor blind gradient inside each lit window
            float interiorDepth = 0.65 + 0.35 * smoothstep(0.2, 0.85, f.y);
            // Subtle glossy dark glass reflection on unlit windows
            vec3 unlitGlass = mix(vec3(0.032, 0.052, 0.098), vec3(0.068, 0.092, 0.155), vHeightFrac * 0.7);

            vec3 paneCol = mix(unlitGlass, winCol * interiorDepth, isLit);
            col = mix(wallBase, paneCol, inWindow);

            // Rooftop glowing Tokyo neon architectural crown strip on select skyscrapers!
            if (vSeed.w > 0.42 && vHeightFrac > 0.968 && vHeightFrac < 0.994) {
              vec3 crownCol = vSeed.w > 0.8
                ? vec3(0.25, 1.55, 2.25)   // Electric Cyan
                : vSeed.w > 0.62
                  ? vec3(2.15, 0.38, 1.15) // Neon Magenta
                  : vec3(2.1, 1.15, 0.38); // Warm Amber
              col = crownCol;
            }
          }

          // Match scene FogExp2 cleanly
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    interface BuildingRec {
      x: number;
      z: number;
      w: number;
      h: number;
      d: number;
      rotY: number;
      seed: [number, number, number, number];
      hasSpire: boolean;
      hasNeon: boolean;
    }

    const buildings: BuildingRec[] = [];
    let bSeed = 42069;
    const bRand = () => {
      bSeed = (bSeed * 1664525 + 1013904223) >>> 0;
      return bSeed / 4294967296;
    };

    // Tier A: Midground Tokyo Urban Canyon Blocks (flanking expressway 38–215m away for dramatic speed parallax!)
    for (let i = 0; i < 240 && buildings.length < 108; i++) {
      const sample = this.trackSamples[(i * 7) % N];
      // Cluster heavily on the outer (+rightXZ) city side, with sparse Odaiba waterfront towers inside
      const outerSide = i % 5 !== 0 ? 1 : -1;
      const distLat = outerSide > 0 ? 38 + bRand() * 145 : 46 + bRand() * 68;
      const bx = sample.point.x + sample.rightXZ.x * outerSide * distLat + (bRand() - 0.5) * 28;
      const bz = sample.point.z + sample.rightXZ.z * outerSide * distLat + (bRand() - 0.5) * 28;

      // Keep clear of the track deck + parallel traffic lane (min 34m clearance) and Odaiba Ferris wheel center
      if (minDistSqToTrack(bx, bz) < 34 * 34) continue;
      if (Math.hypot(bx - 128, bz - 38) < 62) continue;

      const w = 13 + bRand() * 20;
      const d = 13 + bRand() * 20;
      const h = outerSide > 0 ? 28 + bRand() * 98 : 24 + bRand() * 62;
      const yaw = Math.atan2(sample.tangentXZ.x, sample.tangentXZ.z) + (bRand() > 0.5 ? 0 : Math.PI * 0.5);
      buildings.push({
        x: bx,
        z: bz,
        w,
        h,
        d,
        rotY: yaw,
        seed: [bRand(), 0.25 + bRand() * 0.65, bRand(), bRand()],
        hasSpire: h > 78,
        hasNeon: distLat < 92 && outerSide > 0,
      });

      // Add architectural stepped upper setback tier on 55% of midground towers for rich silhouettes!
      if (bRand() < 0.55) {
        const subH = 10 + bRand() * 26;
        buildings.push({
          x: bx,
          z: bz,
          w: w * (0.58 + bRand() * 0.16),
          h: h + subH,
          d: d * (0.58 + bRand() * 0.16),
          rotY: yaw,
          seed: [bRand(), 0.3 + bRand() * 0.55, bRand(), bRand()],
          hasSpire: false,
          hasNeon: false,
        });
      }
    }

    // Tier B: Distant Tokyo Bay High-Rise Skyline Ring (88 towers, 340–620m radius)
    const distantCount = 88;
    for (let i = 0; i < distantCount; i++) {
      const angle = (i / distantCount) * Math.PI * 2;
      // Leave an open bay corridor around the northern Rainbow Bridge vista
      const radius = 360 + bRand() * 235;
      const bx = 130 + Math.cos(angle) * radius;
      const bz = 40 + Math.sin(angle) * radius;
      if (minDistSqToTrack(bx, bz) < 42 * 42) continue;

      const w = 18 + bRand() * 28;
      const d = 18 + bRand() * 26;
      const h = 55 + bRand() * 145;
      buildings.push({
        x: bx,
        z: bz,
        w,
        h,
        d,
        rotY: (i * 0.42) % Math.PI,
        seed: [bRand(), 0.25 + bRand() * 0.65, bRand(), bRand()],
        hasSpire: h > 110,
        hasNeon: false,
      });
    }

    const totalBuildings = buildings.length;
    const buildingGeo = new THREE.BoxGeometry(1, 1, 1);
    const seedArray = new Float32Array(totalBuildings * 4);
    for (let i = 0; i < totalBuildings; i++) {
      const sd = buildings[i].seed;
      seedArray[i * 4] = sd[0];
      seedArray[i * 4 + 1] = sd[1];
      seedArray[i * 4 + 2] = sd[2];
      seedArray[i * 4 + 3] = sd[3];
    }
    buildingGeo.setAttribute('aBuildingSeed', new THREE.InstancedBufferAttribute(seedArray, 4));

    const towersInst = new THREE.InstancedMesh(buildingGeo, buildingShaderMat, totalBuildings);
    const spireBuildings = buildings.filter((b) => b.hasSpire);
    const aviationRedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.22, 0.2) });
    const spiresInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.18, 0.45, 1, 6),
      poleMat,
      Math.max(1, spireBuildings.length)
    );
    const beaconsInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.95, 8, 8),
      aviationRedMat,
      Math.max(1, spireBuildings.length)
    );

    let spIdx = 0;
    for (let i = 0; i < totalBuildings; i++) {
      const b = buildings[i];
      dummy.position.set(b.x, b.h * 0.5 - 2.5, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.updateMatrix();
      towersInst.setMatrixAt(i, dummy.matrix);

      if (b.hasSpire && spIdx < spireBuildings.length) {
        const spireH = 12 + (i % 20);
        dummy.position.set(b.x, b.h - 2.5 + spireH * 0.5, b.z);
        dummy.scale.set(1, spireH, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        spiresInst.setMatrixAt(spIdx, dummy.matrix);

        dummy.position.set(b.x, b.h - 2.5 + spireH, b.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        beaconsInst.setMatrixAt(spIdx, dummy.matrix);
        spIdx++;
      }
    }
    this.wanganGroup.add(towersInst, spiresInst, beaconsInst);

    // 6b. Glowing Vertical & Horizontal Tokyo Midnight Neon Signboards on Midground Towers!
    const neonTemplates = [
      { title: '東京湾岸', sub: 'WANGAN', bg: '#090d24', glow: '#38bdf8', accent: '#0284c7', vert: true },
      { title: '深夜特急', sub: 'MIDNIGHT', bg: '#1e061d', glow: '#f472b6', accent: '#db2777', vert: true },
      { title: '首都高速', sub: 'SHUTO', bg: '#1c0f05', glow: '#fb923c', accent: '#ea580c', vert: true },
      { title: '秋葉原', sub: 'AKIBA', bg: '#051c20', glow: '#2dd4bf', accent: '#0d9488', vert: true },
      { title: 'RACING', sub: 'JP', bg: '#1e050a', glow: '#fb7185', accent: '#e11d48', vert: false },
      { title: 'TURBO', sub: 'GT', bg: '#07142a', glow: '#60a5fa', accent: '#2563eb', vert: false },
    ];
    const neonMats = neonTemplates.map((tpl) => {
      const tex = createTokyoNeonSignTexture(tpl.title, tpl.sub, tpl.bg, tpl.glow, tpl.accent, tpl.vert);
      return new THREE.MeshBasicMaterial({
        map: tex,
        color: new THREE.Color(1.48, 1.48, 1.48), // HDR boost so UnrealBloom creates lush rainy neon halos!
        side: THREE.DoubleSide,
      });
    });

    const vertSignGeo = new THREE.PlaneGeometry(4.6, 15.5);
    const horizSignGeo = new THREE.PlaneGeometry(14.5, 5.2);
    let neonPlaced = 0;
    for (let i = 0; i < buildings.length && neonPlaced < 36; i++) {
      const b = buildings[i];
      if (!b.hasNeon || b.h < 28) continue;
      const tplIdx = neonPlaced % neonTemplates.length;
      const isVert = neonTemplates[tplIdx].vert;
      const signMesh = new THREE.Mesh(isVert ? vertSignGeo : horizSignGeo, neonMats[tplIdx]);

      // Orient signboard cleanly toward the expressway center so passing drivers see crisp glowing typography
      const toCenterAngle = Math.atan2(130 - b.x, 40 - b.z);
      const offsetDist = Math.max(b.w, b.d) * 0.56 + 0.8;
      signMesh.position.set(
        b.x + Math.sin(toCenterAngle) * offsetDist,
        Math.min(b.h - 10, 14 + (neonPlaced % 4) * 8),
        b.z + Math.cos(toCenterAngle) * offsetDist
      );
      signMesh.rotation.y = toCenterAngle;
      this.wanganGroup.add(signMesh);
      neonPlaced++;
    }

    // 7. Iconic Tokyo Bay Landmarks (Tokyo Tower, Rainbow Bridge, Rotating Odaiba Ferris Wheel & Port Cranes!)
    this.buildWanganLandmarks();

    // 8. Parallel Lower Viaduct Deck + Animated Midnight Expressway Traffic Light Streams!
    this.buildParallelTrafficDeck(viaductMat, barrierOffset);
  }

  private buildWanganLandmarks() {
    // --- A. ODAIBA FERRIS WHEEL (Daikanransha) at center bayfront pier (128, -2.5, 38) ---
    const odaibaPier = new THREE.Mesh(
      new THREE.CylinderGeometry(36, 40, 3.2, 24),
      new THREE.MeshStandardMaterial({ color: 0x161b26, roughness: 0.82, metalness: 0.15 })
    );
    odaibaPier.position.set(128, -1.5, 38);
    this.wanganGroup.add(odaibaPier);

    // Illuminated waterfront pier promenade ring
    const pierRing = new THREE.Mesh(
      new THREE.TorusGeometry(35.8, 0.32, 8, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.55, 2.25) })
    );
    pierRing.rotation.x = Math.PI / 2;
    pierRing.position.set(128, 0.25, 38);
    this.wanganGroup.add(pierRing);

    const ferrisBase = new THREE.Group();
    ferrisBase.position.set(128, 0.0, 38);
    ferrisBase.rotation.y = 0.35;

    const legMat = new THREE.MeshStandardMaterial({ color: 0x323b4e, metalness: 0.7, roughness: 0.35 });
    const wheelR = 40;
    const hubY = 48;
    for (const zSide of [-4.2, 4.2]) {
      for (const xSpread of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.1, 52, 8), legMat);
        leg.position.set(xSpread * 11, hubY * 0.48, zSide);
        leg.rotation.z = xSpread * 0.24;
        ferrisBase.add(leg);
      }
    }

    const rotor = new THREE.Group();
    rotor.position.set(0, hubY, 0);
    const outerNeonRim = new THREE.Mesh(
      new THREE.TorusGeometry(wheelR, 0.62, 10, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.95, 2.55) })
    );
    const midNeonRim = new THREE.Mesh(
      new THREE.TorusGeometry(wheelR * 0.68, 0.42, 8, 40),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.25, 0.45, 1.45) })
    );
    const innerNeonRim = new THREE.Mesh(
      new THREE.TorusGeometry(wheelR * 0.34, 0.36, 8, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.35, 1.55, 0.45) })
    );
    rotor.add(outerNeonRim, midNeonRim, innerNeonRim);

    const spokeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.65, 0.95, 1.35) });
    const podMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.4) });
    const spokeGeo = new THREE.CylinderGeometry(0.16, 0.16, wheelR * 2, 6);
    const podGeo = new THREE.BoxGeometry(2.1, 2.4, 2.1);
    for (let s = 0; s < 12; s++) {
      const ang = (s / 12) * Math.PI;
      const spoke = new THREE.Mesh(spokeGeo, spokeMat);
      spoke.rotation.z = ang;
      rotor.add(spoke);
    }
    for (let g = 0; g < 24; g++) {
      const ang = (g / 24) * Math.PI * 2;
      const pod = new THREE.Mesh(podGeo, podMat);
      pod.position.set(Math.cos(ang) * wheelR, Math.sin(ang) * wheelR, 0);
      rotor.add(pod);
    }
    ferrisBase.add(rotor);
    this.ferrisWheelRotor = rotor;
    this.wanganGroup.add(ferrisBase);

    // --- B. TOKYO TOWER Silhouette (-142, -2.5, 295) — Iconic Illuminated Orange & White Lattice! ---
    const towerGroup = new THREE.Group();
    towerGroup.position.set(-142, -2.5, 295);

    const towerOrangeGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.35, 0.78, 0.22) });
    const towerWhiteGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.65, 1.78, 2.0) });
    const towerDarkSteel = new THREE.MeshStandardMaterial({ color: 0x2a1816, metalness: 0.65, roughness: 0.4 });

    // Alternating illuminated orange & white tapered lattice tiers
    const tiers: Array<{ y0: number; y1: number; r0: number; r1: number; orange: boolean }> = [
      { y0: 0, y1: 42, r0: 24, r1: 14, orange: true },
      { y0: 42, y1: 78, r0: 14, r1: 9.2, orange: false },
      { y0: 78, y1: 118, r0: 9.2, r1: 5.0, orange: true },
      { y0: 118, y1: 148, r0: 5.0, r1: 2.5, orange: false },
      { y0: 148, y1: 182, r0: 2.5, r1: 0.55, orange: true },
    ];
    for (const tr of tiers) {
      const h = tr.y1 - tr.y0;
      const tierMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(tr.r1, tr.r0, h, 4, 1, true),
        tr.orange ? towerOrangeGlow : towerWhiteGlow
      );
      tierMesh.rotation.y = Math.PI / 4;
      tierMesh.position.y = tr.y0 + h * 0.5;
      towerGroup.add(tierMesh);
    }
    // Lower Main Observation Deck & Upper Top Deck
    const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(19, 6.2, 19), towerDarkSteel);
    mainDeck.position.y = 78;
    const mainDeckGlow = new THREE.Mesh(new THREE.BoxGeometry(19.6, 1.4, 19.6), towerOrangeGlow);
    mainDeckGlow.position.y = 78;
    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.8, 10.5), towerDarkSteel);
    topDeck.position.y = 122;
    const topDeckGlow = new THREE.Mesh(new THREE.BoxGeometry(11.0, 1.1, 11.0), towerWhiteGlow);
    topDeckGlow.position.y = 122;
    const peakBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 10, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 0.25, 0.22) })
    );
    peakBeacon.position.y = 183;
    towerGroup.add(mainDeck, mainDeckGlow, topDeck, topDeckGlow, peakBeacon);
    this.wanganGroup.add(towerGroup);

    // --- C. RAINBOW BRIDGE Suspension Span crossing northern Tokyo Bay (z = 415) ---
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(135, -2.5, 415);

    const pylonMat = new THREE.MeshStandardMaterial({
      color: 0xd4dfee,
      emissive: 0x3b4d72,
      emissiveIntensity: 0.72,
      roughness: 0.42,
      metalness: 0.35,
    });
    const cableGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.85, 2.35) });
    const bridgeDeckGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.45, 0.65) });

    // Twin iconic H-shaped suspension towers
    for (const px of [-125, 125]) {
      for (const pz of [-9, 9]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(4.2, 86, 4.2), pylonMat);
        col.position.set(px, 43, pz);
        bridgeGroup.add(col);
      }
      for (const cy of [34, 58, 82]) {
        const cross = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.4, 21), pylonMat);
        cross.position.set(px, cy, 0);
        bridgeGroup.add(cross);
      }
    }

    // Illuminated double-deck bridge roadway spanning 520m across Tokyo Bay
    const bridgeDeck = new THREE.Mesh(
      new THREE.BoxGeometry(520, 4.2, 18),
      new THREE.MeshStandardMaterial({ color: 0x1c2434, roughness: 0.65, metalness: 0.3 })
    );
    bridgeDeck.position.set(0, 26, 0);
    bridgeGroup.add(bridgeDeck);

    const deckStrip = new THREE.Mesh(new THREE.BoxGeometry(520, 0.75, 18.8), bridgeDeckGlowMat);
    deckStrip.position.set(0, 28.4, 0);
    bridgeGroup.add(deckStrip);

    // Illuminated catenary main suspension cables & vertical hanger ropes
    for (const pz of [-8.8, 8.8]) {
      const centerCurvePts: THREE.Vector3[] = [];
      for (let k = 0; k <= 20; k++) {
        const u = k / 20;
        const x = -125 + u * 250;
        const sag = 4 * u * (1 - u);
        const y = 84 - sag * 51;
        centerCurvePts.push(new THREE.Vector3(x, y, pz));
      }
      const centerCable = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(centerCurvePts), 28, 0.55, 6, false),
        cableGlowMat
      );
      bridgeGroup.add(centerCable);

      for (const side of [-1, 1]) {
        const sideCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 125, 84, pz),
          new THREE.Vector3(side * 190, 48, pz),
          new THREE.Vector3(side * 255, 27, pz),
        ]);
        bridgeGroup.add(
          new THREE.Mesh(new THREE.TubeGeometry(sideCurve, 14, 0.52, 6, false), cableGlowMat)
        );
      }

      // Vertical hanger cables connecting catenary to bridge deck
      for (let x = -110; x <= 110; x += 22) {
        const u = (x + 125) / 250;
        const topY = 84 - 4 * u * (1 - u) * 51;
        const h = Math.max(2, topY - 28);
        const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, h, 4), cableGlowMat);
        hanger.position.set(x, 28 + h * 0.5, pz);
        bridgeGroup.add(hanger);
      }
    }
    this.wanganGroup.add(bridgeGroup);

    // --- D. TOKYO BAY CONTAINER PORT GANTRY CRANES (Industrial Wangan East/South Waterfront) ---
    const craneOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xd94826,
      emissive: 0x451208,
      emissiveIntensity: 0.55,
      roughness: 0.5,
      metalness: 0.55,
    });
    const craneLampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.85, 0.95) });
    for (let c = 0; c < 5; c++) {
      const crane = new THREE.Group();
      crane.position.set(355 + (c % 2) * 14, -2.5, -170 + c * 52);
      crane.rotation.y = -Math.PI * 0.5;
      for (const sx of [-5.5, 5.5]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 34, 1.4), craneOrangeMat);
        leg.position.set(sx, 17, 0);
        crane.add(leg);
      }
      const boom = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 42), craneOrangeMat);
      boom.position.set(0, 31, 6);
      crane.add(boom);
      const flood = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 1.4), craneLampMat);
      flood.position.set(0, 29.6, 14);
      crane.add(flood);
      this.wanganGroup.add(crane);
    }
  }

  /**
   * Builds a secondary lower parallel Shuto Expressway commuter viaduct deck outside the main loop
   * populated with 18 animated midnight traffic vehicles (HDR headlights + glowing crimson tail trails).
   */
  private buildParallelTrafficDeck(viaductMat: THREE.Material, barrierOffset: number) {
    const N = this.sampleCount;
    const laneCenterLat = barrierOffset + 8.6;
    const deckHalfW = 4.2;
    const deckYOffset = -2.2;

    // Parallel commuter asphalt deck ribbon
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= N; i++) {
      const s = this.trackSamples[i % N];
      const pL = s.point.clone().addScaledVector(s.rightXZ, laneCenterLat - deckHalfW);
      const pR = s.point.clone().addScaledVector(s.rightXZ, laneCenterLat + deckHalfW);
      const y = s.point.y + deckYOffset;
      positions.push(pL.x, y, pL.z, pR.x, y, pR.z);
    }
    for (let i = 0; i < N; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    deckGeo.setIndex(indices);
    deckGeo.computeVertexNormals();
    const deckMesh = new THREE.Mesh(deckGeo, viaductMat);
    this.wanganGroup.add(deckMesh);

    // 18 moving midnight commuter cars (sleek dark silhouette + HDR white headlights + crimson taillight streak!)
    const trafficCount = 18;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0f141e,
      metalness: 0.65,
      roughness: 0.25,
    });
    const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.9, 3.1, 3.5) });
    const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 0.28, 0.25) });

    this.trafficBodyInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.85, 0.92, 4.35), bodyMat, trafficCount);
    this.trafficHeadInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.55, 0.22, 0.35), headMat, trafficCount);
    this.trafficTailInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.62, 0.22, 1.35), tailMat, trafficCount);

    this.trafficAgents = [];
    for (let i = 0; i < trafficCount; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      this.trafficAgents.push({
        t: i / trafficCount,
        speedT: (0.018 + (i % 5) * 0.0045) * dir,
        laneOffset: laneCenterLat + (dir > 0 ? -1.85 : 1.85),
        direction: dir,
      });
    }

    this.wanganGroup.add(this.trafficBodyInst, this.trafficHeadInst, this.trafficTailInst);
    this.updateAmbientTraffic(0);
  }

  private updateAmbientTraffic(dt: number) {
    if (!this.trafficBodyInst || !this.trafficHeadInst || !this.trafficTailInst) return;
    const N = this.sampleCount;
    const d = this.trafficDummy;

    for (let i = 0; i < this.trafficAgents.length; i++) {
      const ag = this.trafficAgents[i];
      ag.t = ((ag.t + ag.speedT * dt) % 1 + 1) % 1;

      const fIdx = ag.t * N;
      const i0 = Math.floor(fIdx) % N;
      const i1 = (i0 + 1) % N;
      const frac = fIdx - Math.floor(fIdx);
      const s0 = this.trackSamples[i0];
      const s1 = this.trackSamples[i1];

      const px = THREE.MathUtils.lerp(s0.point.x, s1.point.x, frac);
      const py = THREE.MathUtils.lerp(s0.point.y, s1.point.y, frac) - 2.2;
      const pz = THREE.MathUtils.lerp(s0.point.z, s1.point.z, frac);
      const rx = THREE.MathUtils.lerp(s0.rightXZ.x, s1.rightXZ.x, frac);
      const rz = THREE.MathUtils.lerp(s0.rightXZ.z, s1.rightXZ.z, frac);
      const tx = THREE.MathUtils.lerp(s0.tangentXZ.x, s1.tangentXZ.x, frac) * ag.direction;
      const tz = THREE.MathUtils.lerp(s0.tangentXZ.z, s1.tangentXZ.z, frac) * ag.direction;

      const cx = px + rx * ag.laneOffset;
      const cz = pz + rz * ag.laneOffset;
      const yaw = Math.atan2(tx, tz);
      const fwdLen = Math.hypot(tx, tz) || 1;
      const fx = tx / fwdLen;
      const fz = tz / fwdLen;

      d.position.set(cx, py + 0.62, cz);
      d.rotation.set(0, yaw, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      this.trafficBodyInst.setMatrixAt(i, d.matrix);

      d.position.set(cx + fx * 2.15, py + 0.56, cz + fz * 2.15);
      d.updateMatrix();
      this.trafficHeadInst.setMatrixAt(i, d.matrix);

      d.position.set(cx - fx * 2.65, py + 0.6, cz - fz * 2.65);
      d.updateMatrix();
      this.trafficTailInst.setMatrixAt(i, d.matrix);
    }

    this.trafficBodyInst.instanceMatrix.needsUpdate = true;
    this.trafficHeadInst.instanceMatrix.needsUpdate = true;
    this.trafficTailInst.instanceMatrix.needsUpdate = true;
  }

  // =========================================================================
  // MAP B: HAKONE SNOWY ALPINE PASS (Rolling Snow Terrain, Pines, Rocks)
  // =========================================================================

  /**
   * Deterministic continuous analytical elevation heightfield for Hakone Snowy Alpine Pass.
   * Used by BOTH the terrain mesh vertices AND the 120Hz 4-wheel suspension sampler so tires
   * kiss every rolling snow hill, crest, and suspension-working mogul with 1:1 exactness!
   */
  private getHakoneHeight(x: number, z: number): number {
    // Broad rolling mountain hills & alpine basin
    const broadHills =
      Math.sin(x * 0.0145) * Math.cos(z * 0.013) * 8.4 +
      Math.sin((x + z) * 0.009) * 5.2 +
      Math.cos(x * 0.024 - z * 0.019) * 2.6;

    // Active medium-frequency snow moguls & frost heaves that work each coilover independently!
    const distFromStart = Math.hypot(x, z);
    const bumpBlend = THREE.MathUtils.smoothstep(distFromStart, 10, 32);
    const snowBumps =
      (Math.sin(x * 0.16 + Math.cos(z * 0.14)) * 0.11 +
        Math.cos(z * 0.23 - x * 0.11) * 0.07 +
        Math.sin((x - z) * 0.38) * 0.035) *
      bumpBlend;

    // Gentle snow-ring alpine amphitheater rim rising around play radius (> 235m)
    const rimDist = Math.max(0, distFromStart - 225);
    const mountainRim = rimDist * rimDist * 0.0022;

    // Keep immediate starting clearing gentle & welcoming
    const startFlatten = THREE.MathUtils.smoothstep(distFromStart, 8, 55);
    return broadHills * startFlatten + snowBumps + mountainRim;
  }

  /**
   * Returns true if (x, z) lies on the winding compacted Hakone alpine snow-pass loop.
   */
  private isOnHakonePassRoad(x: number, z: number): boolean {
    const r = Math.hypot(x - 15, z - 25);
    const angle = Math.atan2(z - 25, x - 15);
    const targetR = 115 + Math.sin(angle * 2) * 38 + Math.cos(angle * 3) * 18;
    return Math.abs(r - targetR) < 12.5;
  }

  private buildHakoneSnowPass() {
    // 1. Crisp Winter Blue-Hour Alpine Sky Dome with Pink-Amber Alpenglow Horizon
    const skyGeo = new THREE.SphereGeometry(950, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1f365c) },
        midColor: { value: new THREE.Color(0x5d82b0) },
        horizonColor: { value: new THREE.Color(0xd7c5ca) },
        glowColor: { value: new THREE.Color(0xf7be99) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 glowColor;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = vWorldPos / max(length(vWorldPos), 0.0001);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.24, 0.78, h));
          vec3 horiz = vec3(dir.x, 0.0, dir.z);
          vec3 horizDir = horiz / max(length(horiz), 0.0001);
          float sunAlign = max(0.0001, dot(horizDir, normalize(vec3(-0.3, 0.0, 0.95))));
          float glow = pow(sunAlign, 4.0) * (1.0 - smoothstep(0.0, 0.3, h));
          col = max(col + glowColor * glow * 0.38, vec3(0.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.hakoneGroup.add(new THREE.Mesh(skyGeo, skyMat));

    // 2. High-Resolution Undulating Snow Mountain Terrain Mesh (760m x 760m, 180x180 grid)
    const snowTex = createSnowGroundTextures();
    const terrainSize = 760;
    const segs = 180;
    const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const colPass = new THREE.Color(0xb8c8dc);
    const colSnow = new THREE.Color(0xeef4fb);
    const colRidge = new THREE.Color(0xc8d8ec);

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = this.getHakoneHeight(vx, vz);
      posAttr.setY(i, vy);

      // Subtle vertex-color distinction between compacted alpine pass road & fresh powder hills
      const onRoad = this.isOnHakonePassRoad(vx, vz);
      const c = onRoad ? colPass : vy > 14 ? colRidge : colSnow;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: snowTex.map,
      roughnessMap: snowTex.roughnessMap,
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.04,
      envMapIntensity: 0.9,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.hakoneGroup.add(terrainMesh);

    // 3. Instanced Snow-Dusted Alpine Pine Trees (180 trees outside the road & start zone!)
    const treePositions: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
    for (let i = 0; i < 420 && treePositions.length < 180; i++) {
      const h1 = Math.sin(i * 127.1 + 31.4) * 43758.5453;
      const h2 = Math.sin(i * 269.5 + 17.8) * 43758.5453;
      const r1 = h1 - Math.floor(h1);
      const r2 = h2 - Math.floor(h2);
      const angle = r1 * Math.PI * 2;
      const dist = 28 + Math.sqrt(r2) * 235;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;

      // Keep clear of starting straight & compacted pass corridor
      if (Math.hypot(tx, tz) < 28 || this.isOnHakonePassRoad(tx, tz)) continue;
      if (Math.abs(tx) < 14 && tz > -20 && tz < 95) continue;

      const ty = this.getHakoneHeight(tx, tz);
      const scale = 0.8 + ((i * 17) % 10) * 0.085;
      treePositions.push({
        x: tx,
        y: ty,
        z: tz,
        scale,
        rot: r1 * Math.PI * 2,
      });
      this.hakoneObstacles.push({
        x: tx,
        z: tz,
        radius: 0.72 * scale,
      });
    }

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.92 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x1b3a2e, roughness: 0.84 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xedf4fc, roughness: 0.62 });

    const tc = treePositions.length;
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 2.4, 7), trunkMat, tc);
    const tier1 = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 4.2, 8), pineMat, tc);
    const tier2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.65, 3.6, 8), pineMat, tc);
    const tier3 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.05, 2.8, 8), snowCapMat, tc);
    const snowDust1 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.85, 1.15, 8), snowCapMat, tc);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < tc; i++) {
      const tp = treePositions[i];
      const s = tp.scale;

      dummy.position.set(tp.x, tp.y + 1.1 * s, tp.z);
      dummy.rotation.set(0, tp.rot, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x, tp.y + 3.4 * s, tp.z);
      dummy.updateMatrix();
      tier1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x, tp.y + 4.9 * s, tp.z);
      dummy.updateMatrix();
      snowDust1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x, tp.y + 5.7 * s, tp.z);
      dummy.updateMatrix();
      tier2.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x, tp.y + 7.6 * s, tp.z);
      dummy.updateMatrix();
      tier3.setMatrixAt(i, dummy.matrix);
    }
    this.hakoneGroup.add(trunks, tier1, snowDust1, tier2, tier3);

    // 4. Instanced Alpine Granite Rocks & Snow-Capped Boulders (85 boulders)
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x5d6776,
      roughness: 0.86,
      metalness: 0.08,
    });
    const rockGeo = new THREE.DodecahedronGeometry(1.2, 0);
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 85);
    let rIdx = 0;
    for (let i = 0; i < 240 && rIdx < 85; i++) {
      const h1 = Math.sin(i * 91.7 + 7.2) * 43758.5453;
      const h2 = Math.sin(i * 193.3 + 4.1) * 43758.5453;
      const a = (h1 - Math.floor(h1)) * Math.PI * 2;
      const d = 32 + Math.sqrt(h2 - Math.floor(h2)) * 220;
      const rx = Math.cos(a) * d;
      const rz = Math.sin(a) * d;
      if (this.isOnHakonePassRoad(rx, rz) || (Math.abs(rx) < 15 && rz > -15 && rz < 85)) continue;
      const ry = this.getHakoneHeight(rx, rz);
      const sx = 1.1 + (i % 5) * 0.35;
      const sy = 0.65 + (i % 3) * 0.25;
      const sz = 1.0 + ((i + 2) % 4) * 0.3;
      dummy.position.set(rx, ry + 0.35, rz);
      dummy.rotation.set(a, a * 1.7, a * 0.6);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      rocks.setMatrixAt(rIdx++, dummy.matrix);
      this.hakoneObstacles.push({
        x: rx,
        z: rz,
        radius: 1.05 * Math.max(sx, sz),
      });
    }
    this.hakoneGroup.add(rocks);

    // 5. Japanese Alpine Snow-Guide Reflective Marker Poles along the pass loop
    const markerCount = 64;
    const markerPoleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
    const markerTipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.35, 0.25) });
    const markerPoles = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.055, 0.055, 2.2, 6),
      markerPoleMat,
      markerCount * 2
    );
    const markerTips = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.32, 6),
      markerTipMat,
      markerCount * 2
    );
    let mIdx = 0;
    for (let i = 0; i < markerCount; i++) {
      const ang = (i / markerCount) * Math.PI * 2;
      const baseR = 115 + Math.sin(ang * 2) * 38 + Math.cos(ang * 3) * 18;
      for (const side of [-1, 1]) {
        const rr = baseR + side * 13.5;
        const mx = 15 + Math.cos(ang) * rr;
        const mz = 25 + Math.sin(ang) * rr;
        const my = this.getHakoneHeight(mx, mz);
        dummy.position.set(mx, my + 1.05, mz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        markerPoles.setMatrixAt(mIdx, dummy.matrix);

        dummy.position.set(mx, my + 2.0, mz);
        dummy.updateMatrix();
        markerTips.setMatrixAt(mIdx, dummy.matrix);
        mIdx++;
      }
    }
    this.hakoneGroup.add(markerPoles, markerTips);
  }

  // =========================================================================
  // REALISTIC VFX: BILLBOARDED SMOKE/SNOW SPRITES, RIBBON SKIDMARKS & SPARKS
  // =========================================================================

  private buildBillowingParticlePool() {
    const cloudTex = createParticleCloudTexture();
    const count = 96;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTex,
        color: 0xe6edf5,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.fxGroup.add(sprite);
      this.particles.push({
        sprite,
        vel: new THREE.Vector3(),
        rotVel: 0,
        life: 0,
        maxLife: 0.9,
        baseScale: 0.7,
        growRate: 2.2,
        baseOpacity: 0.4,
      });
    }
  }

  private buildSkidmarkRibbons() {
    const maxSegments = 140;
    this.skidMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      uniforms: {
        uColor: { value: new THREE.Color(0x07080b) },
        uMaxAlpha: { value: 0.62 },
      },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uMaxAlpha;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.005) discard;
          gl_FragColor = vec4(uColor, vAlpha * uMaxAlpha);
        }
      `,
    });

    for (let w = 0; w < 4; w++) {
      const vertCount = maxSegments * 6; // 2 triangles per quad segment
      const positions = new Float32Array(vertCount * 3);
      const alphas = new Float32Array(vertCount);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

      const mesh = new THREE.Mesh(geo, this.skidMat);
      mesh.frustumCulled = false;
      this.fxGroup.add(mesh);

      this.skidRibbons.push({
        mesh,
        geometry: geo,
        positions,
        alphas,
        maxSegments,
        headSeg: 0,
        prevActive: false,
        prevLeft: new THREE.Vector3(),
        prevRight: new THREE.Vector3(),
      });
    }
  }

  private buildSparkPool() {
    const sparkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.36);
    for (let i = 0; i < 32; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(3.2, 1.75, 0.45), // HDR glowing orange-gold sparks for selective Bloom!
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.fxGroup.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.42,
      });
    }
  }

  /**
   * Spawns a billboarded radial-gradient tire smoke puff (asphalt/wet) or sparkling snow roost spray (snow).
   */
  public spawnTireParticle(
    worldPos: THREE.Vector3,
    carVel: THREE.Vector3,
    intensity: number,
    surfaceType: SurfaceType
  ) {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;

    const isSnow = surfaceType === 'snow';
    const isWet = surfaceType === 'wet';

    p.sprite.visible = true;
    p.sprite.position.set(
      worldPos.x + (Math.random() - 0.5) * 0.22,
      worldPos.y + 0.16,
      worldPos.z + (Math.random() - 0.5) * 0.22
    );

    const mat = p.sprite.material;
    mat.rotation = Math.random() * Math.PI * 2;
    if (isSnow) {
      mat.color.setHex(0xeaf5ff);
      p.baseScale = 0.55 + Math.random() * 0.35;
      p.growRate = 2.9;
      p.maxLife = 0.52 + Math.random() * 0.26;
      p.baseOpacity = Math.min(0.62, 0.28 + intensity * 0.36);
      p.vel.set(
        carVel.x * 0.16 + (Math.random() - 0.5) * 2.4,
        1.85 + Math.random() * 1.45,
        carVel.z * 0.16 + (Math.random() - 0.5) * 2.4
      );
    } else if (isWet) {
      mat.color.setHex(0xd4e2f0);
      p.baseScale = 0.65 + Math.random() * 0.35;
      p.growRate = 2.6;
      p.maxLife = 0.65 + Math.random() * 0.32;
      p.baseOpacity = Math.min(0.45, 0.18 + intensity * 0.32);
      p.vel.set(
        carVel.x * 0.12 + (Math.random() - 0.5) * 1.6,
        1.15 + Math.random() * 0.85,
        carVel.z * 0.12 + (Math.random() - 0.5) * 1.6
      );
    } else {
      mat.color.setHex(0xe2e7ee);
      p.baseScale = 0.72 + Math.random() * 0.38;
      p.growRate = 2.45;
      p.maxLife = 0.82 + Math.random() * 0.38;
      p.baseOpacity = Math.min(0.48, 0.22 + intensity * 0.34);
      p.vel.set(
        carVel.x * 0.08 + (Math.random() - 0.5) * 1.4,
        0.95 + Math.random() * 0.72,
        carVel.z * 0.08 + (Math.random() - 0.5) * 1.4
      );
    }

    p.life = p.maxLife;
    p.rotVel = (Math.random() - 0.5) * 2.8;
    p.sprite.scale.setScalar(p.baseScale);
    mat.opacity = p.baseOpacity;
  }

  /**
   * Appends a persistent ribbon-mesh tire mark (rubber skid on asphalt, twin rut track on snow)
   * for wheel index 0..3. Passing active = false cleanly lifts the ribbon without stretching!
   */
  public updateWheelSkidmark(
    wheelIndex: number,
    worldPos: THREE.Vector3,
    carRight: THREE.Vector3,
    surfaceNormal: THREE.Vector3,
    tireWidth: number,
    intensity: number,
    active: boolean
  ) {
    const ribbon = this.skidRibbons[wheelIndex];
    if (!ribbon) return;

    if (!active || intensity <= 0.05) {
      ribbon.prevActive = false;
      return;
    }

    const halfW = tireWidth * 0.48;
    const liftY = 0.028;
    this.scratchLeftPt
      .copy(worldPos)
      .addScaledVector(carRight, halfW)
      .addScaledVector(surfaceNormal, liftY);
    this.scratchRightPt
      .copy(worldPos)
      .addScaledVector(carRight, -halfW)
      .addScaledVector(surfaceNormal, liftY);

    if (!ribbon.prevActive) {
      ribbon.prevLeft.copy(this.scratchLeftPt);
      ribbon.prevRight.copy(this.scratchRightPt);
      ribbon.prevActive = true;
      return;
    }

    // Require minimum travel spacing (~0.32m) so ribbon stretches smoothly without wasting segments
    const distSq = ribbon.prevLeft.distanceToSquared(this.scratchLeftPt);
    if (distSq < 0.1) return;
    // Break cleanly on teleport/reset
    if (distSq > 36) {
      ribbon.prevLeft.copy(this.scratchLeftPt);
      ribbon.prevRight.copy(this.scratchRightPt);
      return;
    }

    const seg = ribbon.headSeg;
    ribbon.headSeg = (ribbon.headSeg + 1) % ribbon.maxSegments;

    const p0 = ribbon.prevLeft;
    const p1 = ribbon.prevRight;
    const p2 = this.scratchLeftPt;
    const p3 = this.scratchRightPt;

    const baseV = seg * 6;
    const pos = ribbon.positions;
    const alp = ribbon.alphas;
    const clampedA = Math.min(1, intensity);

    // Triangle 1: p0, p1, p2; Triangle 2: p1, p3, p2
    const writeVert = (vIdx: number, pt: THREE.Vector3, alpha: number) => {
      pos[vIdx * 3] = pt.x;
      pos[vIdx * 3 + 1] = pt.y;
      pos[vIdx * 3 + 2] = pt.z;
      alp[vIdx] = alpha;
    };

    writeVert(baseV, p0, clampedA);
    writeVert(baseV + 1, p1, clampedA);
    writeVert(baseV + 2, p2, clampedA);
    writeVert(baseV + 3, p1, clampedA);
    writeVert(baseV + 4, p3, clampedA);
    writeVert(baseV + 5, p2, clampedA);

    ribbon.prevLeft.copy(p2);
    ribbon.prevRight.copy(p3);
    (ribbon.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (ribbon.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
  }

  /**
   * Spawns bright metallic guardrail scrape sparks upon concrete/W-beam wall impact.
   */
  public spawnScrapeSparks(contactPoint: THREE.Vector3, carVel: THREE.Vector3, wallNormal: THREE.Vector3) {
    const burst = 4;
    for (let k = 0; k < burst; k++) {
      const sp = this.sparks[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % this.sparks.length;

      sp.mesh.visible = true;
      sp.mesh.position.set(
        contactPoint.x + (Math.random() - 0.5) * 0.3,
        contactPoint.y + 0.42 + Math.random() * 0.25,
        contactPoint.z + (Math.random() - 0.5) * 0.3
      );
      sp.vel.set(
        carVel.x * 0.45 + wallNormal.x * (2.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 2.5,
        1.8 + Math.random() * 2.8,
        carVel.z * 0.45 + wallNormal.z * (2.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 2.5
      );
      sp.maxLife = 0.25 + Math.random() * 0.22;
      sp.life = sp.maxLife;
      (sp.mesh.material as THREE.MeshBasicMaterial).opacity = 1.0;
    }
  }

  /**
   * Advances dynamic Wangan night atmosphere: clouds, Tokyo Bay waves, wet puddle raindrop ripples,
   * leapfrogging overhead sodium streetlamp lights, and rear crimson taillight wet-asphalt reflection.
   */
  public updateAtmosphere(
    dt: number,
    elapsedTime: number,
    carPos: THREE.Vector3,
    carForward: THREE.Vector3,
    brakeIntensity: number
  ) {
    if (this.activeMap !== 'wangan' || !this.wanganBuilt) return;
    this.wanganTimeUniform.value = elapsedTime;

    if (this.ferrisWheelRotor) {
      this.ferrisWheelRotor.rotation.z = elapsedTime * 0.085;
    }
    this.updateAmbientTraffic(dt);

    // Leapfrog the 4 pooled overhead sodium PointLights to the 4 closest highway lamps around the car
    const lampCount = this.wanganLampPositions.length;
    if (lampCount > 0 && this.streetLampPool.length > 0) {
      // Find top-4 nearest lamps (zero allocations via fixed 4-slot selection)
      const bestIdx = [-1, -1, -1, -1];
      const bestDistSq = [Infinity, Infinity, Infinity, Infinity];
      for (let i = 0; i < lampCount; i++) {
        const lp = this.wanganLampPositions[i];
        const dx = lp.x - carPos.x;
        const dz = lp.z - carPos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq[3]) {
          let slot = 3;
          while (slot > 0 && dSq < bestDistSq[slot - 1]) {
            bestDistSq[slot] = bestDistSq[slot - 1];
            bestIdx[slot] = bestIdx[slot - 1];
            slot--;
          }
          bestDistSq[slot] = dSq;
          bestIdx[slot] = i;
        }
      }

      for (let k = 0; k < this.streetLampPool.length; k++) {
        const pl = this.streetLampPool[k];
        const idx = bestIdx[k];
        if (idx >= 0) {
          pl.position.copy(this.wanganLampPositions[idx]);
          const dist = Math.sqrt(bestDistSq[k]);
          // Smooth falloff envelope so lamps sweep cleanly across the car without washing out road markings
          const env = THREE.MathUtils.clamp(1.0 - (dist - 10) / 36, 0, 1);
          pl.intensity = env * env * 18.5;
        } else {
          pl.intensity = 0;
        }
      }
    }

    // Rear crimson taillight glow reflecting on the wet asphalt directly behind the car (offset clear of bumper!)
    const rearX = carPos.x - carForward.x * 3.65;
    const rearZ = carPos.z - carForward.z * 3.65;
    if (this.tailGlowLight) {
      this.tailGlowLight.position.set(rearX, carPos.y + 0.42, rearZ);
      this.tailGlowLight.intensity = 2.0 + brakeIntensity * 6.5;
    }
    if (this.tailGlowDecal && this.tailGlowDecalMat) {
      const yaw = Math.atan2(carForward.x, carForward.z);
      this.tailGlowDecal.position.set(
        carPos.x - carForward.x * 4.15,
        carPos.y + 0.045,
        carPos.z - carForward.z * 4.15
      );
      this.tailGlowDecal.rotation.set(0, yaw, 0);
      this.tailGlowDecalMat.opacity = 0.36 + brakeIntensity * 0.44;
      const stretch = 1.0 + brakeIntensity * 0.25;
      this.tailGlowDecal.scale.set(1.0 + brakeIntensity * 0.14, 1, stretch);
    }
  }

  public updateEffects(dt: number) {
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.visible = false;
        continue;
      }
      const ratio = p.life / p.maxLife;
      p.sprite.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(1 - dt * 1.4);
      const scale = p.baseScale + (1 - ratio) * p.growRate;
      p.sprite.scale.setScalar(scale);
      p.sprite.material.rotation += p.rotVel * dt;
      // Smooth fade-in then natural dissipation
      const fadeEnv = ratio > 0.85 ? (1 - ratio) / 0.15 : ratio;
      p.sprite.material.opacity = fadeEnv * p.baseOpacity;
    }

    for (const sp of this.sparks) {
      if (sp.life <= 0) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.mesh.visible = false;
        continue;
      }
      sp.vel.y -= 9.8 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      this.scratchPos.copy(sp.mesh.position).add(sp.vel);
      sp.mesh.lookAt(this.scratchPos);
      (sp.mesh.material as THREE.MeshBasicMaterial).opacity = sp.life / sp.maxLife;
    }
  }

  // =========================================================================
  // UNIFIED SURFACE SAMPLING & START / COLLISION API
  // =========================================================================

  public getStartPose(): { position: THREE.Vector3; yaw: number } {
    if (this.activeMap === 'hakone') {
      const y = this.getHakoneHeight(0, 0);
      return {
        position: new THREE.Vector3(0, y, 0),
        yaw: 0,
      };
    }
    const s = this.trackSamples[0];
    return {
      position: s.point.clone(),
      yaw: Math.atan2(s.tangentXZ.x, s.tangentXZ.z),
    };
  }

  /**
   * Fast O(1) amortized nearest Wangan track sample lookup using cached ±14 local window
   * with automatic fallback to full 360-sample scan only if distance > 25m.
   */
  private findNearestTrackIndex(x: number, z: number): number {
    const N = this.sampleCount;
    const center = this.lastNearestIdx;
    let bestIdx = center;
    let bestDistSq = Infinity;

    for (let offset = -14; offset <= 14; offset++) {
      const i = (center + offset + N) % N;
      const sp = this.trackSamples[i].point;
      const dx = x - sp.x;
      const dz = z - sp.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }

    // Fallback to full scan only on teleports/resets (> 25m away from cached window)
    if (bestDistSq > 625) {
      for (let i = 0; i < N; i++) {
        const sp = this.trackSamples[i].point;
        const dx = x - sp.x;
        const dz = z - sp.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    this.lastNearestIdx = bestIdx;
    return bestIdx;
  }

  /**
   * Unified zero-allocation ground query returning exact height, surface normal,
   * grip multiplier, and surfaceType ('asphalt' | 'wet' | 'kerb' | 'snow')
   * for the 120Hz 4-wheel suspension & Pacejka tire solver.
   */
  public sampleSurface(x: number, z: number, out: SurfaceSample): void {
    if (this.activeMap === 'hakone') {
      const h = this.getHakoneHeight(x, z);
      const eps = 0.25;
      const hx = (this.getHakoneHeight(x + eps, z) - this.getHakoneHeight(x - eps, z)) / (2 * eps);
      const hz = (this.getHakoneHeight(x, z + eps) - this.getHakoneHeight(x, z - eps)) / (2 * eps);

      const onPass = this.isOnHakonePassRoad(x, z);
      out.height = h;
      out.normal.set(-hx, 1.0, -hz).normalize();
      out.surfaceType = 'snow';
      // Compacted snow pass has slightly more bite (0.72) than deep off-piste powder (0.58)
      out.gripMultiplier = onPass ? 0.72 : 0.58;
      out.onKerb = false;
      return;
    }

    // Map A: Wangan Wet Expressway 3D Hills + Banked Sweeping Corners + Wet Puddles + Rumble Kerbs
    const bestIdx = this.findNearestTrackIndex(x, z);

    const s = this.trackSamples[bestIdx];
    const nextS = this.trackSamples[(bestIdx + 1) % this.sampleCount];
    const prevS = this.trackSamples[(bestIdx - 1 + this.sampleCount) % this.sampleCount];

    this.scratchRel.set(x - s.point.x, 0, z - s.point.z);
    const lat = this.scratchRel.dot(s.rightXZ);
    const along = this.scratchRel.dot(s.tangentXZ);
    const segLen = Math.max(0.5, this.trackLength / this.sampleCount);

    // Smoothly interpolate elevation & banking along track segment so hills have zero stair-stepping!
    const frac = THREE.MathUtils.clamp(along / segLen, -0.5, 0.5);
    const interpY =
      frac >= 0
        ? THREE.MathUtils.lerp(s.point.y, nextS.point.y, frac)
        : THREE.MathUtils.lerp(s.point.y, prevS.point.y, -frac);
    const interpBank =
      frac >= 0
        ? THREE.MathUtils.lerp(s.bankAngle, nextS.bankAngle, frac)
        : THREE.MathUtils.lerp(s.bankAngle, prevS.bankAngle, -frac);

    const arcS = s.arcS + along;
    const absLat = Math.abs(lat);

    // Banked deck elevation + bridge expansion joints & gentle asphalt ripples
    const bankY = lat * Math.tan(interpBank);
    const jointPhase = ((arcS % 34) + 34) % 34;
    const jointBump = jointPhase < 0.65 ? Math.sin((jointPhase / 0.65) * Math.PI) * 0.016 : 0;
    const microWave = Math.sin(arcS * 0.14 + lat * 0.2) * 0.008;

    let height = interpY + bankY + jointBump + microWave;
    let totalLatSlope = Math.tan(interpBank);
    let surfaceType: SurfaceType = 'asphalt';
    let gripMultiplier = 1.0;
    let onKerb = false;

    const kerbStart = this.roadHalfWidth - 0.15;
    if (absLat > kerbStart) {
      // Raised serrated apex rumble kerbs physically jolt individual wheels!
      onKerb = true;
      surfaceType = 'kerb';
      const kerbFrac = Math.min(1, (absLat - kerbStart) / 0.95);
      const rumble = (Math.sin(arcS * 4.8) * 0.5 + 0.5) * 0.026;
      height += kerbFrac * 0.058 + rumble;
      totalLatSlope += Math.sign(lat) * 0.062;
      gripMultiplier = 0.82;
    } else {
      // Deterministic wet puddle zones along the expressway (matches wet sheen feel!)
      const puddleNoise =
        Math.sin(arcS * 0.09 + lat * 0.32) * Math.cos(arcS * 0.045 - lat * 0.24);
      if (puddleNoise > 0.36) {
        surfaceType = 'wet';
        gripMultiplier = 0.86;
      }
    }

    // Surface normal combining longitudinal hill slope + lateral corner banking + kerb wedge
    this.scratchTan.set(s.tangentXZ.x, Math.tan(s.slopePitch), s.tangentXZ.z).normalize();
    this.scratchRight.set(s.rightXZ.x, totalLatSlope, s.rightXZ.z).normalize();
    out.normal.crossVectors(this.scratchRight, this.scratchTan).normalize();
    if (out.normal.y < 0) out.normal.negate();

    out.height = height;
    out.gripMultiplier = gripMultiplier;
    out.surfaceType = surfaceType;
    out.onKerb = onKerb;
  }

  public constrainToTrack(pos: THREE.Vector3, out: TrackCollisionResult): TrackCollisionResult {
    out.clampedPos.copy(pos);
    out.hitWall = false;
    out.wallNormal.set(0, 0, 0);
    out.contactPoint.copy(pos);
    out.progressT = 0;

    if (this.activeMap === 'hakone') {
      const carRadius = 1.08;

      // Check solid snow-pine & alpine granite boulder colliders
      for (let i = 0; i < this.hakoneObstacles.length; i++) {
        const obs = this.hakoneObstacles[i];
        const dx = out.clampedPos.x - obs.x;
        const dz = out.clampedPos.z - obs.z;
        const minDist = obs.radius + carRadius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const nx = dist > 0.0001 ? dx / dist : 1;
          const nz = dist > 0.0001 ? dz / dist : 0;
          const cx = obs.x + nx * minDist;
          const cz = obs.z + nz * minDist;
          const cy = this.getHakoneHeight(cx, cz);

          out.clampedPos.set(cx, cy, cz);
          out.hitWall = true;
          out.wallNormal.set(nx, 0, nz);
          out.contactPoint.set(
            obs.x + nx * obs.radius,
            this.getHakoneHeight(obs.x + nx * obs.radius, obs.z + nz * obs.radius) + 0.35,
            obs.z + nz * obs.radius
          );
        }
      }

      // Soft mountain-basin perimeter boundary keeping free-roam inside the 510m diameter snowy pass
      const dist = Math.hypot(out.clampedPos.x, out.clampedPos.z);
      if (dist > this.hakonePlayRadius) {
        const inv = 1 / dist;
        const nx = -out.clampedPos.x * inv;
        const nz = -out.clampedPos.z * inv;
        const cx = out.clampedPos.x * (this.hakonePlayRadius * inv);
        const cz = out.clampedPos.z * (this.hakonePlayRadius * inv);
        const cy = this.getHakoneHeight(cx, cz);

        out.clampedPos.set(cx, cy, cz);
        out.hitWall = true;
        out.wallNormal.set(nx, 0, nz);
        out.contactPoint.set(cx, cy, cz);
      }

      return out;
    }

    const bestIdx = this.findNearestTrackIndex(pos.x, pos.z);

    const s = this.trackSamples[bestIdx];
    this.scratchRel.set(pos.x - s.point.x, 0, pos.z - s.point.z);
    const lateral = this.scratchRel.dot(s.rightXZ);
    const maxLat = this.roadHalfWidth + 0.35;
    out.progressT = s.t;

    if (Math.abs(lateral) > maxLat) {
      const sign = Math.sign(lateral);
      const excess = Math.abs(lateral) - maxLat;
      out.clampedPos.copy(pos).addScaledVector(s.rightXZ, -sign * excess);
      out.wallNormal.copy(s.rightXZ).multiplyScalar(-sign);
      out.contactPoint.copy(out.clampedPos).addScaledVector(s.rightXZ, sign * 0.92);
      out.contactPoint.y = this.computeWanganBankedY(s, sign * (this.roadHalfWidth + 1.2));
      out.hitWall = true;
    }

    return out;
  }

  public dispose() {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
        if (obj instanceof THREE.Mesh && !geos.has(obj.geometry)) {
          geos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mList = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mList) {
          if (!mats.has(m)) {
            mats.add(m);
            m.dispose();
          }
        }
      }
    });
  }
}
