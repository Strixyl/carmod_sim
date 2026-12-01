import * as THREE from 'three';

export type StudioEnvironmentId = 'obsidian' | 'cyclorama' | 'tokyo';

export interface AutomotivePaintTextures {
  flakeNormalMap: THREE.DataTexture;
  flakeRoughnessMap: THREE.DataTexture;
  clearcoatNormalMap: THREE.DataTexture;
}

export interface CarbonTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface TireTreadTextures {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface TireSidewallTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export interface BrakeRotorTextures {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export interface StudioFloorTextures {
  basaltMap: THREE.CanvasTexture;
  basaltRoughness: THREE.CanvasTexture;
  wetAsphaltMap: THREE.CanvasTexture;
  wetAsphaltRoughness: THREE.CanvasTexture;
  cycloramaMap: THREE.CanvasTexture;
  radialReflectionMask: THREE.CanvasTexture;
}

/**
 * Deterministic PRNG for reproducible, crisp procedural PBR maps.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Converts a periodic scalar heightfield [0..1] into a seamless tangent-space normal DataTexture.
 */
export function heightfieldToNormalTexture(
  height: Float32Array,
  size: number,
  strength: number,
  repeatX = 1,
  repeatY = 1
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const mask = size - 1;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) & mask;
    const yp = (y + 1) & mask;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) & mask;
      const xp = (x + 1) & mask;

      // Sobel-style periodic gradient for smooth anti-aliased tangent-space normals
      const tl = height[ym * size + xm];
      const t = height[ym * size + x];
      const tr = height[ym * size + xp];
      const l = height[y * size + xm];
      const r = height[y * size + xp];
      const bl = height[yp * size + xm];
      const b = height[yp * size + x];
      const br = height[yp * size + xp];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;

      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates tileable automotive paint micro-textures:
 * - Fine metallic flake normalMap & roughnessMap for authentic specular sparkle
 * - Ultra-subtle clearcoat orange-peel normalMap for realistic lacquered panel reflections
 */
export function createAutomotivePaintTextures(): AutomotivePaintTextures {
  const size = 256;
  const rand = mulberry32(352026);

  // 1. Metallic Flake Normal Map + Roughness Map
  const flakeNormalData = new Uint8Array(size * size * 4);
  const flakeRoughData = new Uint8Array(size * size * 4);

  for (let i = 0; i < size * size; i++) {
    // Sparse bright metallic micro-facets embedded in smooth pigmented binder
    const isFlake = rand() < 0.42;
    let nx = 0;
    let ny = 0;
    let roughVal = 232;

    if (isFlake) {
      const angle = rand() * Math.PI * 2;
      const tilt = 0.08 + rand() * 0.34;
      nx = Math.cos(angle) * tilt;
      ny = Math.sin(angle) * tilt;
      roughVal = Math.round(176 + rand() * 58);
    } else {
      nx = (rand() - 0.5) * 0.06;
      ny = (rand() - 0.5) * 0.06;
      roughVal = Math.round(224 + rand() * 26);
    }

    const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
    const idx = i * 4;
    flakeNormalData[idx] = Math.round((nx * 0.5 + 0.5) * 255);
    flakeNormalData[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
    flakeNormalData[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    flakeNormalData[idx + 3] = 255;

    flakeRoughData[idx] = roughVal;
    flakeRoughData[idx + 1] = roughVal;
    flakeRoughData[idx + 2] = roughVal;
    flakeRoughData[idx + 3] = 255;
  }

  const flakeNormalMap = new THREE.DataTexture(flakeNormalData, size, size, THREE.RGBAFormat);
  flakeNormalMap.wrapS = THREE.RepeatWrapping;
  flakeNormalMap.wrapT = THREE.RepeatWrapping;
  flakeNormalMap.repeat.set(32, 32);
  flakeNormalMap.generateMipmaps = true;
  flakeNormalMap.minFilter = THREE.LinearMipmapLinearFilter;
  flakeNormalMap.magFilter = THREE.LinearFilter;
  flakeNormalMap.anisotropy = 8;
  flakeNormalMap.needsUpdate = true;

  const flakeRoughnessMap = new THREE.DataTexture(flakeRoughData, size, size, THREE.RGBAFormat);
  flakeRoughnessMap.wrapS = THREE.RepeatWrapping;
  flakeRoughnessMap.wrapT = THREE.RepeatWrapping;
  flakeRoughnessMap.repeat.set(32, 32);
  flakeRoughnessMap.generateMipmaps = true;
  flakeRoughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  flakeRoughnessMap.magFilter = THREE.LinearFilter;
  flakeRoughnessMap.needsUpdate = true;

  // 2. Ultra-fine Seamless Automotive Clearcoat Orange-Peel Normal Map
  // Multi-harmonic periodic heightfield so it tiles seamlessly with zero seams
  const orangeHeight = new Float32Array(size * size);
  const modes = [
    { fx: 4, fy: 3, amp: 0.35, ph: 0.4 },
    { fx: -3, fy: 5, amp: 0.32, ph: 1.7 },
    { fx: 7, fy: -6, amp: 0.22, ph: 2.9 },
    { fx: -8, fy: -5, amp: 0.18, ph: 4.1 },
    { fx: 11, fy: 9, amp: 0.12, ph: 0.9 },
    { fx: -13, fy: 10, amp: 0.09, ph: 5.2 },
  ];
  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * twoPi;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * twoPi;
      let h = 0;
      for (const m of modes) {
        h += Math.sin(u * m.fx + v * m.fy + m.ph) * m.amp;
      }
      orangeHeight[y * size + x] = h * 0.5 + 0.5;
    }
  }

  const clearcoatNormalMap = heightfieldToNormalTexture(orangeHeight, size, 0.38, 14, 14);

  return { flakeNormalMap, flakeRoughnessMap, clearcoatNormalMap };
}

/**
 * Generates a high-resolution 512x512 2x2 twill dry/gloss carbon fiber PBR set:
 * - Albedo map with directional fiber filaments
 * - True tangent-space normalMap computed from curved tow heightfield
 * - RoughnessMap contrasting glossy clear resin gaps vs. satin directional carbon weave
 */
export function createCarbonTextures(repeatX = 10, repeatY = 10): CarbonTextureSet {
  const size = 512;
  const cell = 16; // 32x32 tow grid per 512px tile
  const height = new Float32Array(size * size);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;
  const colorImg = ctx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const roughImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const cy = Math.floor(y / cell);
    const ly = (y % cell) / cell; // 0..1 inside tow cell
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / cell);
      const lx = (x % cell) / cell;

      // 2x2 twill shift rule
      const phase = (cx + cy) & 3;
      const isWarp = phase < 2; // Warp runs horizontally (along X), Weft runs vertically (along Y)

      // Smooth pillowed cross-section profile across tow width + gentle arch along tow length
      const across = isWarp ? ly : lx;
      const along = isWarp ? lx : ly;

      // Edge resin pocket bevel at tow boundaries
      const edgeMask = Math.sin(across * Math.PI);
      const pillow = Math.pow(Math.max(0, edgeMask), 0.58);
      // Slight elevation arch over the 2-cell twill span
      const spanOffset = isWarp ? (phase === 0 ? along * 0.5 : 0.5 + along * 0.5) : (phase === 2 ? along * 0.5 : 0.5 + along * 0.5);
      const arch = 0.65 + 0.35 * Math.sin(spanOffset * Math.PI);

      // Fine individual carbon filament micro-striations along tow axis
      const filament = Math.sin(across * Math.PI * 10) * 0.055;
      const h = Math.max(0, Math.min(1, pillow * arch * 0.88 + filament * pillow));
      height[y * size + x] = h;

      // Directional albedo contrast (warp catches studio top light differently from weft!)
      const resinFactor = 1.0 - pillow;
      const baseTone = isWarp ? 24 + h * 34 : 15 + h * 22;
      const sheen = Math.pow(Math.max(0, Math.sin(across * Math.PI)), 2.2) * (isWarp ? 12 : 7);
      const col = Math.round(Math.max(8, Math.min(82, baseTone + sheen - resinFactor * 10)));

      // Roughness map: resin gaps are glossy dark (~0.10 -> 26), woven carbon crowns are satin (~0.38–0.52 -> 98–132)
      const rough = Math.round(
        26 + pillow * (isWarp ? 82 : 104) + Math.abs(filament) * 140
      );

      const pIdx = (y * size + x) * 4;
      colorImg.data[pIdx] = col;
      colorImg.data[pIdx + 1] = Math.min(255, col + 2);
      colorImg.data[pIdx + 2] = Math.min(255, col + 5);
      colorImg.data[pIdx + 3] = 255;

      roughImg.data[pIdx] = rough;
      roughImg.data[pIdx + 1] = rough;
      roughImg.data[pIdx + 2] = rough;
      roughImg.data[pIdx + 3] = 255;
    }
  }

  ctx.putImageData(colorImg, 0, 0);
  rCtx.putImageData(roughImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = 8;

  const normalMap = heightfieldToNormalTexture(height, size, 1.35, repeatX, repeatY);

  return { map, normalMap, roughnessMap };
}

/**
 * Generates procedural ADVAN NEOVA AD09 directional semi-slick tire tread PBR maps
 * (U = circumferential direction, V = shoulder-to-shoulder width across LatheGeometry).
 */
export function createTireTreadTextures(): TireTreadTextures {
  const size = 512;
  const rand = mulberry32(909);

  // Heightfield canvas (white = raised tread block, black = deep drainage groove)
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  // Base raised vulcanized rubber
  hCtx.fillStyle = '#dcdcdc';
  hCtx.fillRect(0, 0, size, size);

  // Fine rubber micro-grain across blocks
  for (let i = 0; i < 14000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 196 + Math.floor(rand() * 38);
    hCtx.fillStyle = `rgb(${v},${v},${v})`;
    hCtx.fillRect(x, y, 2, 2);
  }

  // Softly fade tread depth near outer sidewall margins (Lathe V near 0 & 1 are sidewalls)
  hCtx.fillStyle = '#a8a8a8';
  hCtx.fillRect(0, 0, size, 68);
  hCtx.fillRect(0, size - 68, size, 68);

  // 3 Bold Circumferential AD09 Main Drainage Grooves (horizontal along U)
  const drawGroove = (yCenter: number, thickness: number) => {
    const grad = hCtx.createLinearGradient(0, yCenter - thickness, 0, yCenter + thickness);
    grad.addColorStop(0, 'rgba(20,20,20,0)');
    grad.addColorStop(0.25, '#121212');
    grad.addColorStop(0.75, '#121212');
    grad.addColorStop(1, 'rgba(20,20,20,0)');
    hCtx.fillStyle = grad;
    hCtx.fillRect(0, yCenter - thickness, size, thickness * 2);
  };
  drawGroove(166, 13);
  drawGroove(256, 15);
  drawGroove(346, 13);

  // Aggressive Directional AD09 Swept Shoulder & Intermediate Slash Sipes (periodic along X!)
  hCtx.strokeStyle = '#181818';
  hCtx.lineCap = 'round';
  const pitchCount = 4;
  const pitchStep = size / pitchCount;

  for (let wrap = -1; wrap <= pitchCount + 1; wrap++) {
    const x0 = wrap * pitchStep;

    // Outer shoulder swept slashes (V = 68..162)
    hCtx.lineWidth = 10;
    hCtx.beginPath();
    hCtx.moveTo(x0 + 10, 74);
    hCtx.quadraticCurveTo(x0 + 46, 114, x0 + 72, 158);
    hCtx.stroke();

    // Inner shoulder swept slashes (V = 350..444)
    hCtx.beginPath();
    hCtx.moveTo(x0 + 18, 438);
    hCtx.quadraticCurveTo(x0 + 52, 398, x0 + 78, 354);
    hCtx.stroke();

    // Center-intermediate lightning sipes (classic AD09 curved twin-rib motif)
    hCtx.lineWidth = 8;
    hCtx.beginPath();
    hCtx.moveTo(x0 + 38, 174);
    hCtx.quadraticCurveTo(x0 + 72, 210, x0 + 96, 246);
    hCtx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(x0 + 44, 338);
    hCtx.quadraticCurveTo(x0 + 78, 302, x0 + 102, 266);
    hCtx.stroke();

    // Secondary micro-sipe kerfs on shoulder blocks
    hCtx.lineWidth = 4;
    hCtx.strokeStyle = '#383838';
    hCtx.beginPath();
    hCtx.moveTo(x0 + 68, 76);
    hCtx.lineTo(x0 + 98, 128);
    hCtx.moveTo(x0 + 74, 436);
    hCtx.lineTo(x0 + 104, 384);
    hCtx.stroke();
    hCtx.strokeStyle = '#181818';
  }

  // Extract heightfield + synthesize matched albedo & roughness maps
  const hData = hCtx.getImageData(0, 0, size, size).data;
  const height = new Float32Array(size * size);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let i = 0; i < size * size; i++) {
    const hv = hData[i * 4] / 255;
    height[i] = hv;

    // Deep groove shadows are near-black, scuffed tread crowns are matte dark charcoal rubber
    const albedo = Math.round(11 + hv * 21);
    const rough = Math.round(244 - hv * 42); // Grooves 0.96, tread blocks ~0.79

    const p = i * 4;
    cImg.data[p] = albedo;
    cImg.data[p + 1] = albedo + 1;
    cImg.data[p + 2] = albedo + 3;
    cImg.data[p + 3] = 255;

    rImg.data[p] = rough;
    rImg.data[p + 1] = rough;
    rImg.data[p + 2] = rough;
    rImg.data[p + 3] = 255;
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const repX = 8;
  const repY = 1;

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repX, repY);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(hCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repX, repY);
  bumpMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repX, repY);
  roughnessMap.anisotropy = 8;

  const normalMap = heightfieldToNormalTexture(height, size, 1.85, repX, repY);

  return { map, normalMap, bumpMap, roughnessMap };
}

/**
 * Generates radial ADVAN NEOVA AD09 tire sidewall PBR maps
 * (albedo + molded rubber roughness variation + subtle sidewall serration bump).
 */
export function createTireSidewallTextures(): TireSidewallTextures {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const rand = mulberry32(409);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#141619';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8'; // ~0.78 base molded sidewall rubber
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle radial rubber grain & sidewall wear variation
  for (let i = 0; i < 9000; i++) {
    const a = rand() * Math.PI * 2;
    const rad = 160 + rand() * 92;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    const v = 16 + Math.floor(rand() * 14);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    ctx.fillRect(x, y, 2, 2);

    const rv = 180 + Math.floor(rand() * 52);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  // Concentric vulcanized sidewall bead rings
  for (let r = 166; r <= 248; r += 6) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 12 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.34)';
    ctx.lineWidth = 2;
    ctx.stroke();

    bCtx.beginPath();
    bCtx.arc(cx, cy, r, 0, Math.PI * 2);
    bCtx.strokeStyle = r % 12 === 0 ? '#a8a8a8' : '#585858';
    bCtx.lineWidth = 2;
    bCtx.stroke();

    rCtx.beginPath();
    rCtx.arc(cx, cy, r, 0, Math.PI * 2);
    rCtx.strokeStyle = r % 12 === 0 ? '#b2b2b2' : '#d8d8d8';
    rCtx.lineWidth = 2;
    rCtx.stroke();
  }

  // Molded Yokohama-style sidewall shoulder serration ribs around outer perimeter
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const x1 = cx + Math.cos(a) * 228;
    const y1 = cy + Math.sin(a) * 228;
    const x2 = cx + Math.cos(a) * 244;
    const y2 = cy + Math.sin(a) * 244;
    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.strokeStyle = '#bcbcbc';
    bCtx.lineWidth = 2.5;
    bCtx.stroke();
  }

  const drawArcText = (
    targetCtx: CanvasRenderingContext2D,
    text: string,
    radius: number,
    startAngle: number,
    color: string,
    fontSize: number
  ) => {
    targetCtx.save();
    targetCtx.font = `800 ${fontSize}px "Outfit", "Inter", sans-serif`;
    targetCtx.fillStyle = color;
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    const step = (fontSize * 0.68) / radius;
    const total = step * (text.length - 1);
    for (let i = 0; i < text.length; i++) {
      const angle = startAngle - total / 2 + i * step;
      targetCtx.save();
      targetCtx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      targetCtx.rotate(angle + Math.PI / 2);
      targetCtx.fillText(text[i], 0, 0);
      targetCtx.restore();
    }
    targetCtx.restore();
  };

  // Crisp white ADVAN / NEOVA AD09 stencil + matching satin ink roughness & slight raised bump
  for (const [text, angle, color, fs] of [
    ['ADVAN', -Math.PI / 2, '#EAECEF', 28],
    ['ADVAN', Math.PI / 2, '#EAECEF', 28],
    ['NEOVA AD09', 0, 'rgba(229,231,235,0.58)', 16],
    ['NEOVA AD09', Math.PI, 'rgba(229,231,235,0.58)', 16],
  ] as const) {
    drawArcText(ctx, text, 204, angle, color, fs);
    drawArcText(rCtx, text, 204, angle, '#929292', fs); // Stencil ink slightly smoother than raw rubber
    drawArcText(bCtx, text, 204, angle, '#b8b8b8', fs); // Slightly raised molded sidewall lettering
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 8;

  return { map, roughnessMap, bumpMap };
}

/**
 * Generates 512x512 cross-drilled performance brake rotor PBR maps:
 * - Albedo with brushed lathe steel & cross-drilled holes
 * - Radial/concentric anisotropic brushed normalMap + beveled hole recesses
 * - RoughnessMap contrasting matte cast hub hat vs. swept steel friction ring
 * - Emissive thermal glow mask restricted strictly to the hot swept braking ring
 */
export function createBrakeRotorTextures(): BrakeRotorTextures {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const half = size / 2;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d')!;

  // Base metallic gradient
  const grad = ctx.createRadialGradient(cx, cy, 48, cx, cy, half);
  grad.addColorStop(0, '#22262d');
  grad.addColorStop(0.37, '#2f343d');
  grad.addColorStop(0.41, '#8c94a0');
  grad.addColorStop(0.72, '#b9c0ca');
  grad.addColorStop(0.95, '#7e8692');
  grad.addColorStop(1, '#363b44');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Roughness: dark matte aluminum rotor hat (0.68) vs. polished swept friction ring (0.20..0.34)
  const rGrad = rCtx.createRadialGradient(cx, cy, 48, cx, cy, half);
  rGrad.addColorStop(0, '#b5b5b5');
  rGrad.addColorStop(0.38, '#a8a8a8');
  rGrad.addColorStop(0.42, '#484848');
  rGrad.addColorStop(0.7, '#343434');
  rGrad.addColorStop(0.95, '#545454');
  rGrad.addColorStop(1, '#888888');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, size, size);

  // Thermal emissive mask: ONLY the swept annular braking track glows under heavy braking!
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);
  const eGrad = eCtx.createRadialGradient(cx, cy, half * 0.39, cx, cy, half * 0.98);
  eGrad.addColorStop(0.0, '#000000');
  eGrad.addColorStop(0.12, '#999999');
  eGrad.addColorStop(0.48, '#ffffff');
  eGrad.addColorStop(0.86, '#dcdcdc');
  eGrad.addColorStop(1.0, '#000000');
  eCtx.fillStyle = eGrad;
  eCtx.beginPath();
  eCtx.arc(cx, cy, half * 0.98, 0, Math.PI * 2);
  eCtx.fill();

  // Fine concentric brushed lathe scoring bands on albedo, roughness & emissive
  for (let r = 106; r < 246; r += 2) {
    const wave = Math.sin(r * 0.9) * 0.5 + 0.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = wave > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    rCtx.beginPath();
    rCtx.arc(cx, cy, r, 0, Math.PI * 2);
    rCtx.strokeStyle = wave > 0.5 ? 'rgba(95,95,95,0.25)' : 'rgba(30,30,30,0.25)';
    rCtx.lineWidth = 1;
    rCtx.stroke();
  }

  // Precompute cross-drilled hole coordinates (10 swept clusters of 4 holes)
  const holes: Array<{ x: number; y: number; r: number }> = [];
  for (let i = 0; i < 10; i++) {
    const baseAngle = (i / 10) * Math.PI * 2;
    for (let j = 0; j < 4; j++) {
      const r = 132 + j * 27;
      const a = baseAngle + j * 0.085;
      holes.push({
        x: cx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r,
        r: 5.4,
      });
    }
  }

  // Draw crisp holes on albedo, roughness & mask them out of thermal emissive glow
  for (const h of holes) {
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r + 1.2, 0, Math.PI * 2);
    ctx.fillStyle = '#4a505a';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    ctx.fillStyle = '#0e1014';
    ctx.fill();

    rCtx.beginPath();
    rCtx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    rCtx.fillStyle = '#ececec';
    rCtx.fill();

    eCtx.beginPath();
    eCtx.arc(h.x, h.y, h.r + 0.8, 0, Math.PI * 2);
    eCtx.fillStyle = '#000000';
    eCtx.fill();
  }

  // Compute radial/concentric anisotropic brushed heightfield + beveled cross-drill depressions
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const dy = y - cy;
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const r = Math.sqrt(dx * dx + dy * dy);
      const theta = Math.atan2(dy, dx);
      if (r > 104 && r < 248) {
        // Concentric lathe grooves + subtle radial anisotropic brush harmonics
        const concentric = Math.sin(r * 1.65) * 0.16 + Math.sin(r * 3.9) * 0.08;
        const radialSheen = Math.sin(theta * 24 + r * 0.06) * 0.05;
        height[y * size + x] = 0.65 + concentric + radialSheen;
      } else {
        height[y * size + x] = 0.5;
      }
    }
  }

  // Carve smooth beveled depressions for cross-drilled ventilation holes
  for (const h of holes) {
    const minX = Math.max(0, Math.floor(h.x - h.r - 3));
    const maxX = Math.min(size - 1, Math.ceil(h.x + h.r + 3));
    const minY = Math.max(0, Math.floor(h.y - h.r - 3));
    const maxY = Math.min(size - 1, Math.ceil(h.y + h.r + 3));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d = Math.hypot(x - h.x, y - h.y);
        if (d < h.r + 2.5) {
          const factor = Math.max(0, Math.min(1, (d - h.r * 0.6) / (h.r * 0.4 + 2.5)));
          height[y * size + x] *= factor * factor;
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 8;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.anisotropy = 8;

  const normalMap = heightfieldToNormalTexture(height, size, 1.45, 1, 1);

  return { map, normalMap, roughnessMap, emissiveMap };
}

/**
 * Generates a realistic automotive projector low-beam cutoff projection map
 * for SpotLight.map in Drive Mode (crisp upper horizontal cutoff with slight step-up).
 */
export function createHeadlightCutoffTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  // Soft wide elliptical road spread concentrated in lower 60% of projection cone
  ctx.save();
  const spread = ctx.createRadialGradient(size * 0.5, size * 0.58, 8, size * 0.5, size * 0.58, size * 0.46);
  spread.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  spread.addColorStop(0.45, 'rgba(235, 245, 255, 0.82)');
  spread.addColorStop(0.78, 'rgba(190, 215, 255, 0.32)');
  spread.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spread;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // Sharp-soft projector shield cutoff along upper beam boundary with subtle asymmetric JDM step
  const cutoffMask = ctx.createLinearGradient(0, size * 0.32, 0, size * 0.46);
  cutoffMask.addColorStop(0.0, 'rgba(0, 0, 0, 1)');
  cutoffMask.addColorStop(0.7, 'rgba(0, 0, 0, 0.96)');
  cutoffMask.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = cutoffMask;
  ctx.fillRect(0, 0, size, size * 0.46);

  // Clean black top shield
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size * 0.34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates high-DPI transparent body livery decal textures matching public/blueprint.jpg
 * ("ADVAN", "CSR2", "LB★PERFORMANCE", and Liberty Walk door script).
 */
export function createLiveryDecalTexture(
  kind: 'advan' | 'csr2' | 'lb-perf' | 'door-script',
  inkColor: string,
  accentColor = '#d91c28'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  let width = 512;
  let height = 160;

  if (kind === 'door-script') {
    width = 1024;
    height = 128;
  } else if (kind === 'lb-perf') {
    width = 768;
    height = 192;
  } else if (kind === 'csr2') {
    width = 512;
    height = 160;
  }

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  if (kind === 'advan') {
    // Italicized aggressive ADVAN motorsport wordmark with crisp crimson slant bar
    ctx.save();
    ctx.transform(1, 0, -0.18, 1, 24, 0);
    ctx.fillStyle = accentColor;
    ctx.fillRect(28, 114, 420, 12);
    ctx.fillStyle = inkColor;
    ctx.font = '800 94px "Outfit", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ADVAN', width / 2 - 14, 70);
    ctx.restore();
  } else if (kind === 'csr2') {
    // Bold CSR2 motorsport side-skirt logo
    ctx.save();
    ctx.transform(1, 0, -0.16, 1, 18, 0);
    ctx.fillStyle = inkColor;
    ctx.font = '800 88px "Outfit", "Inter", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CSR', 64, 80);

    // Highlighted "2" badge block
    ctx.fillStyle = accentColor;
    ctx.fillRect(306, 36, 86, 86);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 72px "Outfit", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('2', 349, 82);
    ctx.restore();
  } else if (kind === 'lb-perf') {
    // Stacked LBWK + LB★PERFORMANCE rear rocker & skirt graphic matching blueprint
    ctx.fillStyle = inkColor;
    ctx.font = '800 54px "Outfit", "Inter", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('LBWK', width - 36, 56);

    ctx.fillStyle = accentColor;
    ctx.fillRect(width - 210, 88, 174, 5);

    ctx.fillStyle = inkColor;
    ctx.font = '700 44px "Outfit", "Inter", sans-serif';
    ctx.fillText('LB★PERFORMANCE', width - 36, 134);
  } else {
    // Liberty Walk iconic door script: "▪ Imagine all the people living life in peace"
    ctx.fillStyle = accentColor;
    ctx.fillRect(36, 52, 22, 22);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 52, 22, 22);

    ctx.fillStyle = inkColor;
    ctx.font = 'italic 500 38px "Inter", Georgia, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Imagine all the people living life in peace', 76, 64);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates crisp plate / badge / banner decal texture.
 */
export function createPlateTexture(
  text: string,
  options?: {
    bg?: string;
    fg?: string;
    accent?: string;
    width?: number;
    height?: number;
    fontSize?: number;
    border?: boolean;
  }
): THREE.CanvasTexture {
  const width = options?.width ?? 512;
  const height = options?.height ?? 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = options?.bg ?? '#0e1014';
  ctx.fillRect(0, 0, width, height);

  if (options?.border) {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, width - 8, height - 8);
  }

  if (options?.accent) {
    ctx.fillStyle = options.accent;
    ctx.fillRect(0, height - 8, width, 8);
  }

  ctx.fillStyle = options?.fg ?? '#F4F6FA';
  ctx.font = `700 ${options?.fontSize ?? 48}px "Outfit", "Inter", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export type LicensePlateStyle = 'jdm-white' | 'show-dark';

/**
 * Generates an authentic customizable Japanese license plate (green-on-white embossed JDM plate
 * with top-left prefecture seal & mounting bolts) OR a dark LB★WORKS show plate.
 */
export function createJapanesePlateTexture(
  region: string,
  code: string,
  style: LicensePlateStyle = 'jdm-white',
  options?: { width?: number; height?: number }
): THREE.CanvasTexture {
  const width = options?.width ?? 512;
  const height = options?.height ?? 160;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const cleanRegion = (region.trim() || '品川 300').slice(0, 14);
  const cleanCode = (code.trim() || '35-00').slice(0, 12);

  if (style === 'show-dark') {
    ctx.fillStyle = '#0e1117';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(5, 5, width - 10, height - 10);

    ctx.fillStyle = '#d91c28';
    ctx.fillRect(0, height - 9, width, 9);

    ctx.fillStyle = 'rgba(203, 213, 225, 0.8)';
    ctx.font = `600 ${Math.round(height * 0.2)}px "JetBrains Mono", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanRegion.toUpperCase(), width / 2, height * 0.27);

    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${Math.round(height * 0.44)}px "Outfit", "Inter", sans-serif`;
    ctx.fillText(cleanCode.toUpperCase(), width / 2, height * 0.64);
  } else {
    // Classic Japanese white aluminum plate with deep JDM green typography & embossed rim
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#f8fafc');
    bgGrad.addColorStop(1, '#e4e9f0');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, width - 10, height - 10);

    ctx.strokeStyle = 'rgba(15, 81, 50, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(11, 11, width - 22, height - 22);

    // Top-left Prefecture Seal & Top-right Mounting Bolt
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(width * 0.16, height * 0.24, Math.max(5, height * 0.065), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(width * 0.84, height * 0.24, Math.max(4, height * 0.045), 0, Math.PI * 2);
    ctx.fill();

    // Forest-green JDM region header (e.g. 品川 300)
    ctx.fillStyle = '#0d5b34';
    ctx.font = `700 ${Math.round(height * 0.23)}px "Outfit", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanRegion, width / 2, height * 0.26);

    // Subtle hiragana character on the left of the plate number
    ctx.font = `700 ${Math.round(height * 0.22)}px "Inter", sans-serif`;
    ctx.fillText('れ', width * 0.14, height * 0.68);

    // Bold JDM main plate number
    ctx.font = `800 ${Math.round(height * 0.48)}px "JetBrains Mono", "Outfit", monospace`;
    ctx.fillText(cleanCode, width * 0.54, height * 0.68);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates iconic red/silver GT-R emblem badge texture.
 */
export function createGtrBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0d0f13';
  ctx.fillRect(0, 0, 256, 192);

  ctx.strokeStyle = '#d1d6df';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 176);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '800 72px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GT', 128, 66);

  ctx.fillStyle = '#d91c28';
  ctx.fillRect(24, 108, 208, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px "Outfit", sans-serif';
  ctx.fillText('R', 128, 141);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates soft ambient occlusion contact shadow plane beneath the GT-R.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);

  const outer = ctx.createRadialGradient(width / 2, height / 2, 60, width / 2, height / 2, 430);
  outer.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  outer.addColorStop(0.55, 'rgba(0, 0, 0, 0.48)');
  outer.addColorStop(0.82, 'rgba(0, 0, 0, 0.14)');
  outer.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(0.54, 1.0);
  ctx.translate(-width / 2, -height / 2);
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  ctx.save();
  ctx.filter = 'blur(26px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
  ctx.beginPath();
  ctx.roundRect(128, 130, 256, 764, 96);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

/**
 * Helper to create a curved cylindrical arc lightbox for photorealistic liquid highlights
 * on curved automotive fenders, hoods, and rooflines.
 */
function createCurvedLightbox(
  radius: number,
  length: number,
  arcAngle: number,
  color: THREE.Color
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(
    radius,
    radius,
    length,
    24,
    1,
    true,
    -arcAngle / 2,
    arcAngle
  );
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Generates high-contrast automotive studio PMREM environments with curved overhead
 * lightboxes, lateral horizon rim strips, and dark negative-fill flags so curved
 * clearcoat body panels catch crisp liquid highlights.
 */
export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  preset: StudioEnvironmentId = 'obsidian'
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  if (preset === 'obsidian') {
    envScene.background = new THREE.Color(0x05070b);

    const mainCanopy = createCurvedLightbox(
      9.2,
      19.0,
      Math.PI * 0.24,
      new THREE.Color(5.8, 6.0, 6.4)
    );
    mainCanopy.rotation.z = Math.PI;
    mainCanopy.position.set(0, 0.2, 0);
    envScene.add(mainCanopy);

    const negFillMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.015, 0.018, 0.025),
      side: THREE.DoubleSide,
    });
    for (const side of [-1, 1]) {
      const upperFlag = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 22), negFillMat);
      upperFlag.position.set(side * 4.8, 7.6, 0);
      upperFlag.rotation.set(Math.PI / 2, -side * 0.42, 0);
      envScene.add(upperFlag);

      const sideFlag = new THREE.Mesh(new THREE.PlaneGeometry(24, 2.4), negFillMat);
      sideFlag.position.set(side * 9.8, 2.8, 0);
      sideFlag.rotation.y = -side * (Math.PI / 2);
      envScene.add(sideFlag);
    }

    const leftRimArc = createCurvedLightbox(
      10.2,
      17.0,
      Math.PI * 0.09,
      new THREE.Color(3.4, 3.9, 4.9)
    );
    leftRimArc.rotation.z = Math.PI - 0.62;
    envScene.add(leftRimArc);

    const rightRimArc = createCurvedLightbox(
      10.2,
      17.0,
      Math.PI * 0.09,
      new THREE.Color(4.5, 4.1, 3.6)
    );
    rightRimArc.rotation.z = Math.PI + 0.62;
    envScene.add(rightRimArc);

    const leftFenderStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 0.72),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.5, 3.1), side: THREE.DoubleSide })
    );
    leftFenderStrip.position.set(-10.4, 1.35, 0);
    leftFenderStrip.rotation.y = Math.PI / 2;
    envScene.add(leftFenderStrip);

    const rightFenderStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 0.72),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.4, 2.15), side: THREE.DoubleSide })
    );
    rightFenderStrip.position.set(10.4, 1.35, 0);
    rightFenderStrip.rotation.y = -Math.PI / 2;
    envScene.add(rightFenderStrip);

    const frontCard = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 2.0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.75, 3.0), side: THREE.DoubleSide })
    );
    frontCard.position.set(0, 3.4, 11.2);
    frontCard.rotation.y = Math.PI;
    envScene.add(frontCard);

    const rearCard = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 1.6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 2.05, 2.65), side: THREE.DoubleSide })
    );
    rearCard.position.set(0, 2.8, -11.2);
    envScene.add(rearCard);

    const floorBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 34),
      new THREE.MeshBasicMaterial({ color: 0x0a0d12, side: THREE.DoubleSide })
    );
    floorBounce.position.set(0, -1.2, 0);
    floorBounce.rotation.x = -Math.PI / 2;
    envScene.add(floorBounce);
  } else if (preset === 'cyclorama') {
    envScene.background = new THREE.Color(0xcbd3df);

    const canopy = createCurvedLightbox(
      9.4,
      19.5,
      Math.PI * 0.28,
      new THREE.Color(3.4, 3.5, 3.65)
    );
    canopy.rotation.z = Math.PI;
    envScene.add(canopy);

    const darkFlagMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.06, 0.075, 0.1),
      side: THREE.DoubleSide,
    });
    for (const side of [-1, 1]) {
      const upperFlag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 18), darkFlagMat);
      upperFlag.position.set(side * 5.6, 6.8, 0);
      upperFlag.rotation.set(Math.PI / 2, -side * 0.55, 0);
      envScene.add(upperFlag);

      const lowerFlag = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.8), darkFlagMat);
      lowerFlag.position.set(side * 10.2, 1.65, 0);
      lowerFlag.rotation.y = -side * (Math.PI / 2);
      envScene.add(lowerFlag);

      const brightStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 1.6),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.25, 2.35), side: THREE.DoubleSide })
      );
      brightStrip.position.set(side * 10.6, 3.9, 0);
      brightStrip.rotation.y = -side * (Math.PI / 2);
      envScene.add(brightStrip);
    }

    const frontAccent = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 1.4),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.65, 2.75), side: THREE.DoubleSide })
    );
    frontAccent.position.set(0, 4.2, 11);
    frontAccent.rotation.y = Math.PI;
    envScene.add(frontAccent);

    const floorBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 34),
      new THREE.MeshBasicMaterial({ color: 0xbac3d0, side: THREE.DoubleSide })
    );
    floorBounce.position.set(0, -1.2, 0);
    floorBounce.rotation.x = -Math.PI / 2;
    envScene.add(floorBounce);
  } else {
    envScene.background = new THREE.Color(0x040711);

    const amberCanopy = createCurvedLightbox(
      9.4,
      18.0,
      Math.PI * 0.14,
      new THREE.Color(4.8, 3.1, 1.55)
    );
    amberCanopy.rotation.z = Math.PI + 0.16;
    envScene.add(amberCanopy);

    const cyanArc = createCurvedLightbox(
      9.8,
      18.0,
      Math.PI * 0.11,
      new THREE.Color(1.3, 4.2, 5.4)
    );
    cyanArc.rotation.z = Math.PI - 0.52;
    envScene.add(cyanArc);

    const darkNightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.01, 0.015, 0.025),
      side: THREE.DoubleSide,
    });
    for (const side of [-1, 1]) {
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.2), darkNightMat);
      flag.position.set(side * 9.5, 4.0, 0);
      flag.rotation.y = -side * (Math.PI / 2);
      envScene.add(flag);
    }

    const cyanSign = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 0.9),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 3.2, 4.4), side: THREE.DoubleSide })
    );
    cyanSign.position.set(-10.5, 1.6, 1.5);
    cyanSign.rotation.y = Math.PI / 2;
    envScene.add(cyanSign);

    const crimsonSign = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 0.85),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 0.65, 1.25), side: THREE.DoubleSide })
    );
    crimsonSign.position.set(10.5, 1.75, -1.8);
    crimsonSign.rotation.y = -Math.PI / 2;
    envScene.add(crimsonSign);

    const frontAmber = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 1.4),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.8, 2.4, 1.2), side: THREE.DoubleSide })
    );
    frontAmber.position.set(2.0, 3.2, 11.2);
    frontAmber.rotation.y = Math.PI;
    envScene.add(frontAmber);

    const rearBlue = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 1.8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 1.65, 3.4), side: THREE.DoubleSide })
    );
    rearBlue.position.set(-1.5, 2.6, -11.2);
    envScene.add(rearBlue);

    const wetFloorBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 34),
      new THREE.MeshBasicMaterial({ color: 0x070c18, side: THREE.DoubleSide })
    );
    wetFloorBounce.position.set(0, -1.2, 0);
    wetFloorBounce.rotation.x = -Math.PI / 2;
    envScene.add(wetFloorBounce);
  }

  const envRT = pmrem.fromScene(envScene, 0.032);
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  pmrem.dispose();
  return envRT.texture;
}

/**
 * Generates high-contrast 360° Tokyo Midnight Wangan expressway PMREM environment for Drive Mode
 * with overhead sodium highway strips, magenta-cyan urban neon reflections, and wet road bounce.
 */
export function createDriveEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x040712);

  // 360° Tokyo city horizon glow cylinder (warm sodium + subtle neon violet haze)
  const horizonGeo = new THREE.CylinderGeometry(16, 16, 4.2, 32, 1, true);
  const horizonMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.55, 0.32, 0.58),
    side: THREE.BackSide,
  });
  const horizonBand = new THREE.Mesh(horizonGeo, horizonMat);
  horizonBand.position.set(0, 1.3, 0);
  envScene.add(horizonBand);

  // Warm Tokyo Bay skyline twilight-sodium glow band
  const skylineGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 3.6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.25, 0.72), side: THREE.DoubleSide })
  );
  skylineGlow.position.set(0, 1.8, 14);
  skylineGlow.rotation.y = Math.PI;
  envScene.add(skylineGlow);

  // Opposite skyline cool cyan-magenta reflection wall
  const rearCityGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 3.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.65, 1.45, 2.45), side: THREE.DoubleSide })
  );
  rearCityGlow.position.set(0, 1.9, -14);
  envScene.add(rearCityGlow);

  // Deep midnight sky canopy
  const skyCanopy = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 28),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.28, 0.62), side: THREE.DoubleSide })
  );
  skyCanopy.position.set(0, 11, 0);
  skyCanopy.rotation.x = Math.PI / 2;
  envScene.add(skyCanopy);

  // Twin curved overhead highway sodium light ribbons (give roofs & hoods crisp liquid streaks!)
  for (const side of [-1, 1]) {
    const lampRibbon = createCurvedLightbox(
      9.4,
      20.0,
      Math.PI * 0.065,
      new THREE.Color(4.6, 2.85, 1.35)
    );
    lampRibbon.rotation.z = Math.PI + side * 0.34;
    envScene.add(lampRibbon);
  }

  // Discrete bright sodium highway lamps overhead
  for (let i = -2; i <= 2; i++) {
    const lamp = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 2.8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(6.2, 4.1, 2.1), side: THREE.DoubleSide })
    );
    lamp.position.set(i * 4.4, 8.2, (i % 2) * 2.5);
    lamp.rotation.x = Math.PI / 2;
    envScene.add(lamp);
  }

  // Lateral Tokyo neon billboards & expressway sign reflections (critical for car door/fender depth!)
  const neonCards: Array<{ pos: [number, number, number]; rotY: number; size: [number, number]; col: [number, number, number] }> = [
    { pos: [-12.5, 2.4, 3.5], rotY: Math.PI / 2, size: [9.5, 1.3], col: [0.55, 3.2, 4.6] }, // Electric cyan
    { pos: [-12.5, 4.8, -4.5], rotY: Math.PI / 2, size: [7.0, 1.1], col: [3.8, 0.65, 1.65] }, // Neon magenta
    { pos: [12.5, 2.3, -2.5], rotY: -Math.PI / 2, size: [10.0, 1.2], col: [4.4, 2.15, 0.78] }, // Warm amber neon
    { pos: [12.5, 4.9, 4.5], rotY: -Math.PI / 2, size: [6.5, 1.15], col: [0.65, 2.85, 2.1] }, // Expressway green sign
    { pos: [-9.0, 1.4, 9.5], rotY: Math.PI * 0.75, size: [5.5, 0.9], col: [3.6, 0.55, 0.72] }, // Tail-red accent
    { pos: [9.0, 1.4, -9.5], rotY: -Math.PI * 0.25, size: [5.5, 0.9], col: [0.95, 2.2, 4.2] }, // Cool LED strip
  ];
  for (const c of neonCards) {
    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(c.size[0], c.size[1]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c.col[0], c.col[1], c.col[2]), side: THREE.DoubleSide })
    );
    card.position.set(c.pos[0], c.pos[1], c.pos[2]);
    card.rotation.y = c.rotY;
    envScene.add(card);
  }

  // Wet asphalt ground bounce with dark specular contrast
  const roadBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.09, 0.14), side: THREE.DoubleSide })
  );
  roadBounce.position.set(0, -1.4, 0);
  roadBounce.rotation.x = -Math.PI / 2;
  envScene.add(roadBounce);

  const envRT = pmrem.fromScene(envScene, 0.03);
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  pmrem.dispose();
  return envRT.texture;
}

/**
 * Generates crisp winter blue-hour alpine PMREM environment for Hakone Snowy Pass.
 */
export function createSnowDriveEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x6b88b4);

  const skyDome = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 28),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.85, 2.5), side: THREE.DoubleSide })
  );
  skyDome.position.set(0, 10, 0);
  skyDome.rotation.x = Math.PI / 2;
  envScene.add(skyDome);

  // Crisp alpine alpenglow horizon strip
  const horizonGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 5.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.05, 1.85), side: THREE.DoubleSide })
  );
  horizonGlow.position.set(0, 2.4, 13);
  horizonGlow.rotation.y = Math.PI;
  envScene.add(horizonGlow);

  // Bright snowy ground bounce (makes dark paints & carbon weave gleam in winter light!)
  const snowBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.38, 1.55), side: THREE.DoubleSide })
  );
  snowBounce.position.set(0, -1.5, 0);
  snowBounce.rotation.x = -Math.PI / 2;
  envScene.add(snowBounce);

  const envRT = pmrem.fromScene(envScene, 0.035);
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  pmrem.dispose();
  return envRT.texture;
}

/**
 * Generates detailed asphalt road texture with aggregate grain & lane markings for Drive Mode.
 */
export function createAsphaltTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181b21';
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const v = 18 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const drawTrack = (x: number) => {
    const g = ctx.createLinearGradient(x - 36, 0, x + 36, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(8,9,12,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 36, 0, 72, height);
  };
  drawTrack(130);
  drawTrack(382);

  ctx.fillStyle = 'rgba(235, 240, 248, 0.72)';
  ctx.fillRect(22, 0, 7, height);
  ctx.fillRect(width - 29, 0, 7, height);

  ctx.fillStyle = 'rgba(244, 246, 250, 0.62)';
  ctx.fillRect(width / 2 - 4, 30, 8, 185);
  ctx.fillRect(width / 2 - 4, 290, 8, 185);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Generates procedural glossy basalt, wet rain-slicked Tokyo asphalt, satin cyclorama,
 * and radial reflection-blending alpha mask textures for the Showroom Studio floor.
 */
export function createStudioFloorTextures(): StudioFloorTextures {
  const size = 512;

  const basaltCanvas = document.createElement('canvas');
  basaltCanvas.width = size;
  basaltCanvas.height = size;
  const bCtx = basaltCanvas.getContext('2d')!;

  const basaltRoughCanvas = document.createElement('canvas');
  basaltRoughCanvas.width = size;
  basaltRoughCanvas.height = size;
  const brCtx = basaltRoughCanvas.getContext('2d')!;

  bCtx.fillStyle = '#12151c';
  bCtx.fillRect(0, 0, size, size);
  brCtx.fillStyle = '#5a5a5a';
  brCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 42; i++) {
    const cx = Math.random() * size;
    const cy = Math.random() * size;
    const r = 28 + Math.random() * 88;
    const grad = bCtx.createRadialGradient(cx, cy, 4, cx, cy, r);
    const bright = i % 2 === 0;
    grad.addColorStop(0, bright ? 'rgba(34, 40, 52, 0.22)' : 'rgba(6, 8, 12, 0.24)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    bCtx.fillStyle = grad;
    bCtx.fillRect(cx - r, cy - r, r * 2, r * 2);

    const rGrad = brCtx.createRadialGradient(cx, cy, 4, cx, cy, r);
    rGrad.addColorStop(0, bright ? 'rgba(130, 130, 130, 0.28)' : 'rgba(42, 42, 42, 0.28)');
    rGrad.addColorStop(1, 'rgba(90, 90, 90, 0)');
    brCtx.fillStyle = rGrad;
    brCtx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 14 + Math.floor(Math.random() * 18);
    bCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    bCtx.fillRect(x, y, 2, 2);

    const rv = 68 + Math.floor(Math.random() * 58);
    brCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    brCtx.fillRect(x, y, 2, 2);
  }

  bCtx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
  bCtx.lineWidth = 1;
  bCtx.strokeRect(0.5, 0.5, size - 1, size - 1);

  const basaltMap = new THREE.CanvasTexture(basaltCanvas);
  basaltMap.wrapS = THREE.RepeatWrapping;
  basaltMap.wrapT = THREE.RepeatWrapping;
  basaltMap.repeat.set(16, 16);
  basaltMap.colorSpace = THREE.SRGBColorSpace;
  basaltMap.anisotropy = 8;

  const basaltRoughness = new THREE.CanvasTexture(basaltRoughCanvas);
  basaltRoughness.wrapS = THREE.RepeatWrapping;
  basaltRoughness.wrapT = THREE.RepeatWrapping;
  basaltRoughness.repeat.set(16, 16);

  const wetCanvas = document.createElement('canvas');
  wetCanvas.width = size;
  wetCanvas.height = size;
  const wCtx = wetCanvas.getContext('2d')!;

  const wetRoughCanvas = document.createElement('canvas');
  wetRoughCanvas.width = size;
  wetRoughCanvas.height = size;
  const wrCtx = wetRoughCanvas.getContext('2d')!;

  wCtx.fillStyle = '#0d111a';
  wCtx.fillRect(0, 0, size, size);
  wrCtx.fillStyle = '#6c6c6c';
  wrCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 28; i++) {
    const cx = Math.random() * size;
    const cy = Math.random() * size;
    const r = 36 + Math.random() * 96;
    const pGrad = wrCtx.createRadialGradient(cx, cy, 8, cx, cy, r);
    pGrad.addColorStop(0, 'rgba(14, 14, 14, 0.85)');
    pGrad.addColorStop(0.65, 'rgba(28, 28, 28, 0.5)');
    pGrad.addColorStop(1, 'rgba(108, 108, 108, 0)');
    wrCtx.fillStyle = pGrad;
    wrCtx.fillRect(cx - r, cy - r, r * 2, r * 2);

    const cGrad = wCtx.createRadialGradient(cx, cy, 8, cx, cy, r);
    cGrad.addColorStop(0, 'rgba(6, 9, 16, 0.45)');
    cGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    wCtx.fillStyle = cGrad;
    wCtx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 10 + Math.floor(Math.random() * 19);
    wCtx.fillStyle = `rgb(${v},${v + 3},${v + 9})`;
    wCtx.fillRect(x, y, 2, 2);
  }

  const wetAsphaltMap = new THREE.CanvasTexture(wetCanvas);
  wetAsphaltMap.wrapS = THREE.RepeatWrapping;
  wetAsphaltMap.wrapT = THREE.RepeatWrapping;
  wetAsphaltMap.repeat.set(14, 14);
  wetAsphaltMap.colorSpace = THREE.SRGBColorSpace;
  wetAsphaltMap.anisotropy = 8;

  const wetAsphaltRoughness = new THREE.CanvasTexture(wetRoughCanvas);
  wetAsphaltRoughness.wrapS = THREE.RepeatWrapping;
  wetAsphaltRoughness.wrapT = THREE.RepeatWrapping;
  wetAsphaltRoughness.repeat.set(14, 14);

  const cycCanvas = document.createElement('canvas');
  cycCanvas.width = size;
  cycCanvas.height = size;
  const cCtx = cycCanvas.getContext('2d')!;
  cCtx.fillStyle = '#d4dbe4';
  cCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 205 + Math.floor(Math.random() * 16);
    cCtx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    cCtx.fillRect(x, y, 2, 2);
  }
  const cycloramaMap = new THREE.CanvasTexture(cycCanvas);
  cycloramaMap.wrapS = THREE.RepeatWrapping;
  cycloramaMap.wrapT = THREE.RepeatWrapping;
  cycloramaMap.repeat.set(12, 12);
  cycloramaMap.colorSpace = THREE.SRGBColorSpace;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = size;
  maskCanvas.height = size;
  const mCtx = maskCanvas.getContext('2d')!;
  const half = size / 2;
  const mGrad = mCtx.createRadialGradient(half, half, 12, half, half, half);
  mGrad.addColorStop(0.0, 'rgb(142, 142, 142)');
  mGrad.addColorStop(0.18, 'rgb(168, 168, 168)');
  mGrad.addColorStop(0.36, 'rgb(218, 218, 218)');
  mGrad.addColorStop(0.55, 'rgb(248, 248, 248)');
  mGrad.addColorStop(1.0, 'rgb(255, 255, 255)');
  mCtx.fillStyle = mGrad;
  mCtx.fillRect(0, 0, size, size);

  const radialReflectionMask = new THREE.CanvasTexture(maskCanvas);

  return {
    basaltMap,
    basaltRoughness,
    wetAsphaltMap,
    wetAsphaltRoughness,
    cycloramaMap,
    radialReflectionMask,
  };
}

/**
 * Generates a crisp see-through hexagonal motorsport honeycomb grille texture
 * so the brushed-aluminum twin-turbo FMIC stays clearly visible behind the mouth.
 */
export function createHoneycombGrilleTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = '#181c23';
  ctx.lineWidth = 4.2;

  const r = 16;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);

  for (let row = -1; row < size / dy + 2; row++) {
    for (let col = -1; col < size / dx + 2; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates brushed-aluminum bar-and-plate front-mount intercooler core textures
 * (albedo + bump) with realistic horizontal cooling tubes and fine louvered fins.
 */
export function createIntercoolerCoreTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const width = 512;
  const height = 256;

  const cCanvas = document.createElement('canvas');
  cCanvas.width = width;
  cCanvas.height = height;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = width;
  bCanvas.height = height;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#aeb6c2';
  ctx.fillRect(0, 0, width, height);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, width, height);

  // Horizontal bar-and-plate rows + zigzag internal cooling fins
  const rows = 16;
  const rowH = height / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;

    // Bright machined aluminum plate bar
    const barGrad = ctx.createLinearGradient(0, y, 0, y + 4);
    barGrad.addColorStop(0, '#dde3ec');
    barGrad.addColorStop(0.5, '#b8c0cc');
    barGrad.addColorStop(1, '#7c8491');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, y, width, 4);

    bCtx.fillStyle = '#e5e5e5';
    bCtx.fillRect(0, y, width, 4);

    // Recessed louvered cooling fin channel
    ctx.fillStyle = '#3c434e';
    ctx.fillRect(0, y + 4, width, rowH - 4);
    bCtx.fillStyle = '#242424';
    bCtx.fillRect(0, y + 4, width, rowH - 4);

    for (let x = 0; x < width; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? '#9aa3b0' : '#656d7a';
      ctx.fillRect(x, y + 4, 2, rowH - 4);
      bCtx.fillStyle = x % 12 === 0 ? '#a8a8a8' : '#585858';
      bCtx.fillRect(x, y + 4, 2, rowH - 4);
    }
  }

  // Subtle dark motorsport stencil across the aluminum intercooler core
  ctx.save();
  ctx.fillStyle = 'rgba(15, 18, 24, 0.42)';
  ctx.font = '800 54px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LB★WORKS', width / 2, height / 2 + 2);
  ctx.restore();

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = 8;

  return { map, bumpMap };
}

/**
 * Generates an illuminated Nissan GT-R R35 digital instrument cluster & Polyphony Digital MFD texture.
 */
export function createR35DashboardTexture(kind: 'cluster' | 'mfd'): THREE.CanvasTexture {
  const width = 512;
  const height = kind === 'cluster' ? 192 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07090e';
  ctx.fillRect(0, 0, width, height);

  if (kind === 'cluster') {
    // Classic R35 3-pod instrument cluster: Left Speedo, Center Big Tachometer, Right Fuel/Gear
    const drawDial = (cx: number, cy: number, r: number, redlineStart: number, label: string, val: string) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#0c1018';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#334155';
      ctx.stroke();

      // Tick marks
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const a = Math.PI * 0.78 + t * Math.PI * 1.44;
        const isRed = t >= redlineStart;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
        ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
        ctx.strokeStyle = isRed ? '#ef4444' : '#e2e8f0';
        ctx.lineWidth = i % 4 === 0 ? 3 : 1.5;
        ctx.stroke();
      }

      // Glowing crimson needle
      const needleA = Math.PI * 0.92;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(needleA) * (r - 15), cy + Math.sin(needleA) * (r - 15));
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(val, cx, cy + 28);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 11px "Inter", sans-serif';
      ctx.fillText(label, cx, cy + 44);
    };

    drawDial(108, 100, 66, 0.88, 'KM/H', '000');
    drawDial(256, 98, 78, 0.78, 'RPM x1000', 'N');
    drawDial(404, 100, 62, 0.85, 'BOOST', '1.4');
  } else {
    // Center Polyphony Digital R35 Multi-Function Telemetry Screen
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, width - 16, height - 16);

    ctx.fillStyle = '#d91c28';
    ctx.fillRect(18, 18, width - 36, 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('GT-R MULTI-FUNCTION DISPLAY', 28, 40);

    const drawBarGauge = (x: number, y: number, w: number, title: string, value: string, fill: number, color: string) => {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 14px "JetBrains Mono", monospace';
      ctx.fillText(title, x, y);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText(value, x, y + 26);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x, y + 36, w, 12);
      ctx.fillStyle = color;
      ctx.fillRect(x, y + 36, w * fill, 12);
    };

    drawBarGauge(28, 82, 200, 'TWIN TURBO', '18.6 PSI', 0.74, '#ef4444');
    drawBarGauge(28, 166, 200, 'OIL TEMP', '94 °C', 0.52, '#f59e0b');
    drawBarGauge(276, 82, 200, 'ATTESA AWD', '30:70', 0.7, '#38bdf8');
    drawBarGauge(276, 166, 200, 'TRANS TEMP', '88 °C', 0.48, '#22c55e');
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates fine amber-copper rear fastback window defroster filament lines.
 */
export function createRearDefrosterTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);

  // Subtle side collector bus bars
  ctx.strokeStyle = 'rgba(184, 112, 62, 0.42)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(28, 26);
  ctx.lineTo(14, height - 26);
  ctx.moveTo(width - 28, 26);
  ctx.lineTo(width - 14, height - 26);
  ctx.stroke();

  // 10 crisp horizontal defroster filaments
  ctx.strokeStyle = 'rgba(196, 122, 68, 0.36)';
  ctx.lineWidth = 2;
  const lineCount = 10;
  for (let i = 0; i < lineCount; i++) {
    const t = i / (lineCount - 1);
    const y = 30 + t * (height - 60);
    const inset = 28 - t * 14;
    ctx.beginPath();
    ctx.moveTo(inset, y);
    ctx.lineTo(width - inset, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
