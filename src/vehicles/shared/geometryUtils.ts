import * as THREE from 'three';

export interface ZStation {
  z: number;
  profile: Array<[number, number]>; // [x >= 0, y] from bottom-center to top-center
}

/**
 * Builds a smooth symmetrical automotive body mesh by Catmull-Rom interpolating
 * cross-section stations along Z and mirroring across X = 0.
 *
 * Optional `creaseIndices` specifies profile point indices (0 < idx < profile.length - 1)
 * where vertices are split so `computeVertexNormals()` produces razor-sharp automotive
 * character lines & shoulder creases instead of smoothing highlights across them.
 */
export function buildSymmetricLoft(
  stations: ZStation[],
  zSamples = 56,
  options?: { capRear?: boolean; capFront?: boolean; creaseIndices?: number[] }
): THREE.BufferGeometry {
  const capRear = options?.capRear ?? true;
  const capFront = options?.capFront ?? true;
  const creaseSet = new Set<number>(options?.creaseIndices ?? []);
  const numPts = stations[0].profile.length;
  const curves: THREE.CatmullRomCurve3[] = [];

  for (let p = 0; p < numPts; p++) {
    const ctrlPts = stations.map((s) => new THREE.Vector3(s.profile[p][0], s.profile[p][1], s.z));
    curves.push(new THREE.CatmullRomCurve3(ctrlPts, false, 'centripetal', 0.45));
  }

  // Build ring topology descriptor once (handles mirrored symmetry + split hard-crease strips)
  const ringEntries: Array<{ p: number; sign: 1 | -1; connectNext: boolean }> = [];
  const rawSeq: Array<{ p: number; sign: 1 | -1 }> = [];
  for (let p = 0; p < numPts; p++) {
    rawSeq.push({ p, sign: 1 });
  }
  for (let p = numPts - 2; p >= 0; p--) {
    rawSeq.push({ p, sign: -1 });
  }

  for (let idx = 0; idx < rawSeq.length; idx++) {
    const entry = rawSeq[idx];
    const isLast = idx === rawSeq.length - 1;
    const isInteriorCrease = idx > 0 && !isLast && creaseSet.has(entry.p);
    if (isInteriorCrease) {
      // End previous smooth strip cleanly and start a fresh smooth strip at the same 3D coordinate
      ringEntries.push({ p: entry.p, sign: entry.sign, connectNext: false });
      ringEntries.push({ p: entry.p, sign: entry.sign, connectNext: true });
    } else {
      ringEntries.push({ p: entry.p, sign: entry.sign, connectNext: !isLast });
    }
  }

  const sampleRing = (t: number): Array<[number, number, number]> => {
    const rightPts: Array<[number, number, number]> = [];
    for (let p = 0; p < numPts; p++) {
      const v = curves[p].getPoint(t);
      rightPts.push([Math.max(0, v.x), v.y, v.z]);
    }
    const ring: Array<[number, number, number]> = [];
    for (let j = 0; j < ringEntries.length; j++) {
      const e = ringEntries[j];
      const rp = rightPts[e.p];
      ring.push([e.sign * rp[0], rp[1], rp[2]]);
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
      if (!ringEntries[j].connectNext) continue;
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
      if (!ringEntries[j].connectNext) continue;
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
 * Builds a widebody overfender flare arch with smooth outer taper.
 */
export function createOverfenderGeometry(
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
export function createAirfoilBladeGeometry(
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
export function createTireGeometry(radius: number, width: number): THREE.BufferGeometry {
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
export function createHelicalSpringGeometry(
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
export function createPipeMesh(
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
 * Builds a contoured extruded automotive door panel skin (extending from z = 0 hinge to z = -length)
 * with lower rocker tuck, sculpted mid-door shoulder bulge, and beveled chamfer edges.
 */
export function createSculptedDoorGeometry(
  length: number,
  height: number,
  side: number,
  bulge = 0.048
): THREE.BufferGeometry {
  const halfH = height * 0.5;
  const o = side; // +1 left (+X), -1 right (-X)
  const s = new THREE.Shape();
  s.moveTo(-o * 0.055, -halfH);
  s.lineTo(o * 0.006, -halfH + 0.015);
  s.quadraticCurveTo(o * bulge, -halfH * 0.25, o * (bulge * 0.65), halfH * 0.45);
  s.lineTo(-o * 0.042, halfH);
  s.lineTo(-o * 0.105, halfH - 0.018);
  s.lineTo(-o * 0.105, -halfH + 0.02);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.011,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -length);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a curved motorsport monoblock multi-piston brake caliper hugging the brake rotor arc.
 */
export function createSculptedCaliperGeometry(
  innerR: number,
  outerR: number,
  thickness: number,
  arcRad = 0.88
): THREE.BufferGeometry {
  const halfA = arcRad * 0.5;
  const segs = 14;
  const s = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = -halfA + (i / segs) * arcRad;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = -halfA + (i / segs) * arcRad;
    s.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness * 0.5);
  // Rotate so the caliper arc wraps in the YZ wheel plane (hub axis along X!)
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an aerodynamic teardrop side-mirror cap using LatheGeometry.
 */
export function createTeardropMirrorGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.07),
    new THREE.Vector2(0.032, -0.055),
    new THREE.Vector2(0.044, -0.02),
    new THREE.Vector2(0.043, 0.022),
    new THREE.Vector2(0.029, 0.054),
    new THREE.Vector2(0.008, 0.074),
    new THREE.Vector2(0.0, 0.077),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.rotateX(Math.PI / 2);
  geo.scale(1.62, 0.9, 1.04);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a tapered forged motorsport wheel spoke that dishes concavely inward toward the hub.
 */
export function createTaperedSpokeGeometry(
  length: number,
  innerWidth: number,
  outerWidth: number,
  depth: number
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-innerWidth * 0.5, 0);
  s.lineTo(innerWidth * 0.5, 0);
  s.lineTo(outerWidth * 0.5, length);
  s.lineTo(-outerWidth * 0.5, length);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a subtle dark recessed automotive panel shutline / body-gap spline mesh.
 */
export function createPanelShutlineMesh(
  points: THREE.Vector3[],
  material: THREE.Material,
  radius = 0.0042,
  segments = 20
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, segments, radius, 6, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.userData.skipCadEdges = true;
  return mesh;
}

/**
 * Cubic ease-in-out curve for the 2-second Exploded View assembly choreography.
 */
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
