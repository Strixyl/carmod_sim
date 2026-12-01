import * as THREE from 'three';

export type WeatherMode = 'off' | 'rain' | 'snow';

function createSnowflakeSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.38, 'rgba(232, 244, 255, 0.82)');
  grad.addColorStop(0.75, 'rgba(210, 232, 255, 0.22)');
  grad.addColorStop(1.0, 'rgba(210, 232, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Lightweight, zero-GC procedural atmospheric weather volume for Drive Mode:
 * - 'rain': 720 velocity-tilted Wangan night rain streaks wrapping around the car
 * - 'snow': 850 drifting radial-sprite Hakone alpine snowflakes with wind sway
 */
export class WeatherSystem {
  public readonly group = new THREE.Group();
  private mode: WeatherMode = 'off';

  // Rain volume (LineSegments)
  private readonly rainCount = 720;
  private readonly rainSpanXZ = 36;
  private readonly rainSpanY = 20;
  private readonly rainRelPos: Float32Array;
  private readonly rainFallSpeed: Float32Array;
  private readonly rainVerts: Float32Array;
  private readonly rainGeo: THREE.BufferGeometry;
  private readonly rainMat: THREE.LineBasicMaterial;
  private readonly rainMesh: THREE.LineSegments;

  // Snow volume (Points)
  private readonly snowCount = 850;
  private readonly snowSpanXZ = 42;
  private readonly snowSpanY = 22;
  private readonly snowRelPos: Float32Array;
  private readonly snowPhase: Float32Array;
  private readonly snowFallSpeed: Float32Array;
  private readonly snowVerts: Float32Array;
  private readonly snowGeo: THREE.BufferGeometry;
  private readonly snowTex: THREE.CanvasTexture;
  private readonly snowMat: THREE.PointsMaterial;
  private readonly snowPoints: THREE.Points;

  private elapsed = 0;

  constructor() {
    this.group.name = 'driveWeatherSystem';

    // 1. Wangan Rain Streaks (two vertices per raindrop segment)
    this.rainRelPos = new Float32Array(this.rainCount * 3);
    this.rainFallSpeed = new Float32Array(this.rainCount);
    this.rainVerts = new Float32Array(this.rainCount * 6);

    for (let i = 0; i < this.rainCount; i++) {
      this.rainRelPos[i * 3] = (Math.random() - 0.5) * this.rainSpanXZ;
      this.rainRelPos[i * 3 + 1] = Math.random() * this.rainSpanY - 2;
      this.rainRelPos[i * 3 + 2] = (Math.random() - 0.5) * this.rainSpanXZ;
      this.rainFallSpeed[i] = 17 + Math.random() * 8;
    }

    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainVerts, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xb9d6f4,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rainMesh = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.group.add(this.rainMesh);

    // 2. Hakone Alpine Snowfall (soft radial points)
    this.snowRelPos = new Float32Array(this.snowCount * 3);
    this.snowPhase = new Float32Array(this.snowCount);
    this.snowFallSpeed = new Float32Array(this.snowCount);
    this.snowVerts = new Float32Array(this.snowCount * 3);

    for (let i = 0; i < this.snowCount; i++) {
      this.snowRelPos[i * 3] = (Math.random() - 0.5) * this.snowSpanXZ;
      this.snowRelPos[i * 3 + 1] = Math.random() * this.snowSpanY - 2;
      this.snowRelPos[i * 3 + 2] = (Math.random() - 0.5) * this.snowSpanXZ;
      this.snowPhase[i] = Math.random() * Math.PI * 2;
      this.snowFallSpeed[i] = 1.9 + Math.random() * 1.8;
    }

    this.snowTex = createSnowflakeSpriteTexture();
    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowVerts, 3));
    this.snowMat = new THREE.PointsMaterial({
      map: this.snowTex,
      color: 0xf4f9ff,
      size: 0.24,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(this.snowGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    this.group.add(this.snowPoints);

    this.group.visible = false;
  }

  public setMode(nextMode: WeatherMode) {
    this.mode = nextMode;
    this.group.visible = nextMode !== 'off';
    this.rainMesh.visible = nextMode === 'rain';
    this.snowPoints.visible = nextMode === 'snow';
  }

  public update(dt: number, anchorPos: THREE.Vector3, carVel: THREE.Vector3) {
    if (this.mode === 'off') return;
    this.elapsed += dt;

    if (this.mode === 'rain') {
      const halfXZ = this.rainSpanXZ * 0.5;
      const spanXZ = this.rainSpanXZ;
      const spanY = this.rainSpanY;
      // Streak vector tilts against car motion so high-speed driving slices cleanly through rain!
      const streakX = THREE.MathUtils.clamp(-carVel.x * 0.032, -1.65, 1.65) + 0.08;
      const streakZ = THREE.MathUtils.clamp(-carVel.z * 0.032, -1.65, 1.65) + 0.06;

      for (let i = 0; i < this.rainCount; i++) {
        const i3 = i * 3;
        const speed = this.rainFallSpeed[i];
        let rx = this.rainRelPos[i3] - carVel.x * dt * 0.85;
        let ry = this.rainRelPos[i3 + 1] - speed * dt;
        let rz = this.rainRelPos[i3 + 2] - carVel.z * dt * 0.85;

        if (rx > halfXZ) rx -= spanXZ;
        else if (rx < -halfXZ) rx += spanXZ;
        if (rz > halfXZ) rz -= spanXZ;
        else if (rz < -halfXZ) rz += spanXZ;
        if (ry < -2) ry += spanY;

        this.rainRelPos[i3] = rx;
        this.rainRelPos[i3 + 1] = ry;
        this.rainRelPos[i3 + 2] = rz;

        const wx = anchorPos.x + rx;
        const wy = anchorPos.y + ry;
        const wz = anchorPos.z + rz;
        const streakY = 0.52 + speed * 0.022;

        const v6 = i * 6;
        this.rainVerts[v6] = wx;
        this.rainVerts[v6 + 1] = wy;
        this.rainVerts[v6 + 2] = wz;
        this.rainVerts[v6 + 3] = wx + streakX;
        this.rainVerts[v6 + 4] = wy + streakY;
        this.rainVerts[v6 + 5] = wz + streakZ;
      }

      (this.rainGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      return;
    }

    // Snowfall volume
    const halfXZ = this.snowSpanXZ * 0.5;
    const spanXZ = this.snowSpanXZ;
    const spanY = this.snowSpanY;

    for (let i = 0; i < this.snowCount; i++) {
      const i3 = i * 3;
      const phase = this.snowPhase[i];
      const swayX = Math.sin(this.elapsed * 1.35 + phase) * 0.9;
      const swayZ = Math.cos(this.elapsed * 1.05 + phase * 1.4) * 0.9;

      let rx = this.snowRelPos[i3] + (swayX - carVel.x * 0.8) * dt;
      let ry = this.snowRelPos[i3 + 1] - this.snowFallSpeed[i] * dt;
      let rz = this.snowRelPos[i3 + 2] + (swayZ - carVel.z * 0.8) * dt;

      if (rx > halfXZ) rx -= spanXZ;
      else if (rx < -halfXZ) rx += spanXZ;
      if (rz > halfXZ) rz -= spanXZ;
      else if (rz < -halfXZ) rz += spanXZ;
      if (ry < -2) ry += spanY;

      this.snowRelPos[i3] = rx;
      this.snowRelPos[i3 + 1] = ry;
      this.snowRelPos[i3 + 2] = rz;

      this.snowVerts[i3] = anchorPos.x + rx;
      this.snowVerts[i3 + 1] = anchorPos.y + ry;
      this.snowVerts[i3 + 2] = anchorPos.z + rz;
    }

    (this.snowGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose() {
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.snowGeo.dispose();
    this.snowMat.dispose();
    this.snowTex.dispose();
  }
}
