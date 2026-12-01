import * as THREE from 'three';

export interface ZStation {
  z: number;
  profile: Array<[number, number]>; // [x >= 0, y] from bottom-center to top-center
}

/**
 * Builds a smooth symmetrical automotive body mesh by Catmull-Rom interpolating
 * cross-section stations along Z and mirroring across X = 0.
 */
export function buildSymmetricLoft(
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
 * Cubic ease-in-out curve for the 2-second Exploded View assembly choreography.
 */
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
