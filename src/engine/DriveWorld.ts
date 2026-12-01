import * as THREE from 'three';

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
 * in the roughnessMap so twilight sky, lamps, and tail lights reflect cleanly.
 */
function createWetExpresswayTextures(repeatY: number): {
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

  ctx.fillStyle = '#151820';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b0b0b0'; // Damp asphalt ~0.69 roughness
  rCtx.fillRect(0, 0, size, size);

  // Fine asphalt mineral grain
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 16 + Math.floor(Math.random() * 20);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Organic rain puddles (dark glossy patches in roughnessMap ~0.08!)
  for (let i = 0; i < 24; i++) {
    const cx = Math.random() * size;
    const cy = Math.random() * size;
    const rx = 26 + Math.random() * 74;
    const ry = 42 + Math.random() * 110;

    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.scale(1, ry / rx);
    const rg = rCtx.createRadialGradient(0, 0, 4, 0, 0, rx);
    rg.addColorStop(0, 'rgba(18, 18, 18, 0.94)');
    rg.addColorStop(0.65, 'rgba(34, 34, 34, 0.72)');
    rg.addColorStop(1, 'rgba(176, 176, 176, 0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(0, 0, rx, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const cg = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    cg.addColorStop(0, 'rgba(6, 9, 16, 0.42)');
    cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Polished wheel-track grooves
  for (const tx of [128, 384]) {
    const g = ctx.createLinearGradient(tx - 34, 0, tx + 34, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(6,8,12,0.38)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(tx - 34, 0, 68, size);
  }

  // Crisp reflective expressway shoulder & dashed lane lines
  ctx.fillStyle = 'rgba(235, 242, 250, 0.78)';
  ctx.fillRect(20, 0, 8, size);
  ctx.fillRect(size - 28, 0, 8, size);

  ctx.fillStyle = 'rgba(244, 248, 255, 0.68)';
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

  return { map, roughnessMap };
}

/**
 * Generates illuminated multi-window Tokyo skyscraper facade texture for skyline towers.
 */
function createSkylineWindowTexture(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const ctx = cCanvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const eCtx = eCanvas.getContext('2d')!;

  ctx.fillStyle = '#0c1220';
  ctx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  const cols = 12;
  const rows = 36;
  const padX = 4;
  const padY = 4;
  const winW = w / cols - padX;
  const winH = h / rows - padY;

  for (let r = 1; r < rows - 1; r++) {
    // Occasional dark mechanical service floors
    if (r % 11 === 0) continue;
    const floorLitBias = 0.25 + ((r * 17) % 10) * 0.04;
    for (let c = 0; c < cols; c++) {
      const hash = Math.sin(r * 127.1 + c * 311.7) * 43758.5453;
      const rnd = hash - Math.floor(hash);
      if (rnd < floorLitBias) {
        const warm = rnd < floorLitBias * 0.58;
        const col = warm ? '#ffd89c' : '#a8d4ff';
        const px = c * (w / cols) + padX * 0.5;
        const py = r * (h / rows) + padY * 0.5;
        ctx.fillStyle = col;
        ctx.fillRect(px, py, winW, winH);
        eCtx.fillStyle = col;
        eCtx.fillRect(px, py, winW, winH);
      } else {
        const px = c * (w / cols) + padX * 0.5;
        const py = r * (h / rows) + padY * 0.5;
        ctx.fillStyle = '#151e30';
        ctx.fillRect(px, py, winW, winH);
      }
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, emissiveMap };
}

/**
 * Generates soft warm radial light pool projected onto wet asphalt beneath highway lamps.
 */
function createLightPoolTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 212, 152, 0.55)');
  grad.addColorStop(0.32, 'rgba(255, 192, 122, 0.28)');
  grad.addColorStop(0.68, 'rgba(245, 168, 96, 0.09)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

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
    // 1. Twilight Coastal Sky Dome + Reflective Bay Water
    const skyGeo = new THREE.SphereGeometry(940, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x050814) },
        midColor: { value: new THREE.Color(0x131e38) },
        horizonColor: { value: new THREE.Color(0x523142) },
        glowColor: { value: new THREE.Color(0xd2703d) },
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
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.22, h));
          col = mix(col, topColor, smoothstep(0.18, 0.72, h));
          vec3 horiz = vec3(dir.x, 0.0, dir.z);
          vec3 horizDir = horiz / max(length(horiz), 0.0001);
          float sunAlign = max(0.0001, dot(horizDir, normalize(vec3(0.35, 0.0, 0.94))));
          float sunsetGlow = pow(sunAlign, 5.0) * (1.0 - smoothstep(0.0, 0.26, h));
          col = max(col + glowColor * sunsetGlow * 0.58, vec3(0.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.position.set(120, 0, 40);
    this.wanganGroup.add(sky);

    const bayMat = new THREE.MeshStandardMaterial({
      color: 0x070d1a,
      metalness: 0.82,
      roughness: 0.16,
      envMapIntensity: 1.25,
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
      roughness: 0.92, // Driven by wet puddle roughnessMap (0.08 in puddles, 0.68 on damp asphalt)
      metalness: 0.16,
      envMapIntensity: 1.45,
    });
    const roadMesh = new THREE.Mesh(
      buildBankedRibbon(-this.roadHalfWidth, this.roadHalfWidth, 0, 0),
      wetRoadMat
    );
    roadMesh.receiveShadow = true;
    this.wanganGroup.add(roadMesh);

    // Concrete elevated expressway side fascia aprons (grounds the 3D hills visually above Tokyo Bay!)
    const viaductMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e28,
      roughness: 0.82,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const buildViaductSkirt = (sideLat: number) => {
      const positions: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i <= N; i++) {
        const s = this.trackSamples[i % N];
        const p = s.point.clone().addScaledVector(s.rightXZ, sideLat);
        const topY = this.computeWanganBankedY(s, sideLat) + 0.05;
        positions.push(p.x, topY, p.z, p.x, -2.6, p.z);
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
    this.wanganGroup.add(
      buildViaductSkirt(-(this.roadHalfWidth + 1.4)),
      buildViaductSkirt(this.roadHalfWidth + 1.4)
    );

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
      opacity: 0.82,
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
    const poolGeo = new THREE.PlaneGeometry(10.5, 11.5);
    poolGeo.rotateX(-Math.PI / 2);
    const poolInst = new THREE.InstancedMesh(poolGeo, poolMat, lampPairs * 2);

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

        const refLat = side * (barrierOffset - 0.04);
        const refPos = s.point.clone().addScaledVector(s.rightXZ, refLat);
        dummy.position.set(refPos.x, this.computeWanganBankedY(s, refLat) + 0.66, refPos.z);
        dummy.updateMatrix();
        refInst.setMatrixAt(lIdx, dummy.matrix);

        // Projected warm golden light pool hugging the exact banked wet asphalt surface!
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
    this.wanganGroup.add(poleInst, armInst, headInst, refInst, poolInst);

    // 5. Overhead Expressway Telemetry Gantries
    const gantryIndices = [0, 120, 240];
    const gantryMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e27,
      metalness: 0.72,
      roughness: 0.28,
    });
    const gantryStripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.9, 2.15) });
    for (const gi of gantryIndices) {
      const s = this.trackSamples[gi];
      const yaw = Math.atan2(s.tangentXZ.x, s.tangentXZ.z);
      const gantry = new THREE.Group();
      gantry.position.copy(s.point);
      gantry.rotation.y = yaw;

      const span = (barrierOffset + 1.2) * 2;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(span, 0.68, 0.62), gantryMat);
      beam.position.set(0, 7.2, 0);
      gantry.add(beam);

      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(span - 3.0, 0.08, 0.68), gantryStripMat);
      ledStrip.position.set(0, 6.95, 0);
      gantry.add(ledStrip);

      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 7.6, 0.55), gantryMat);
        leg.position.set(side * (barrierOffset + 1.2), 3.6, 0);
        gantry.add(leg);
      }
      this.wanganGroup.add(gantry);
    }

    // 6. Detailed Illuminated Multi-Window Tokyo Bay Skyline Towers
    const winTex = createSkylineWindowTexture();
    const towerMat = new THREE.MeshStandardMaterial({
      map: winTex.map,
      emissiveMap: winTex.emissiveMap,
      emissive: new THREE.Color(1.1, 1.05, 1.0),
      emissiveIntensity: 1.25,
      roughness: 0.45,
      metalness: 0.55,
    });
    const aviationRedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 0.25, 0.22) });
    const count = 64;
    const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), towerMat, count);
    const spires = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.15, 0.4, 1, 6),
      poleMat,
      count
    );
    const beacons = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.85, 8, 8),
      aviationRedMat,
      count
    );

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 420 + ((i * 43) % 185);
      const x = 130 + Math.cos(angle) * radius;
      const z = 40 + Math.sin(angle) * radius;
      const w = 15 + ((i * 13) % 24);
      const d = 15 + ((i * 19) % 22);
      const h = 42 + ((i * 31) % 132);
      const rotY = (i * 0.45) % Math.PI;

      dummy.position.set(x, h / 2 - 2.5, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, rotY, 0);
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);

      const spireH = 8 + (i % 16);
      dummy.position.set(x, h - 2.5 + spireH / 2, z);
      dummy.scale.set(1, spireH, 1);
      dummy.updateMatrix();
      spires.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, h - 2.5 + spireH, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      beacons.setMatrixAt(i, dummy.matrix);
    }
    this.wanganGroup.add(towers, spires, beacons);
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
