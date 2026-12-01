import * as THREE from 'three';
import {
  buildSymmetricLoft,
  createOverfenderGeometry,
  createPanelShutlineMesh,
  createPipeMesh,
  ZStation,
} from '../shared/geometryUtils';
import { ProceduralSupercarBase, SupercarLayoutConfig } from '../shared/ProceduralSupercarBase';
import { CalloutAnchorSpec, PaintOption, TrimOption } from '../types';

const AVENTADOR_LAYOUT: SupercarLayoutConfig = {
  doorStyle: 'scissor',
  engineLayout: 'mid',
  isLhd: true,
  wheelSpecs: [
    { x: 0.895, z: 1.38, width: 0.275, radius: 0.34, camber: -0.036, isFront: true, isLeft: true },
    { x: -0.895, z: 1.38, width: 0.275, radius: 0.34, camber: 0.036, isFront: true, isLeft: false },
    { x: 0.925, z: -1.34, width: 0.365, radius: 0.362, camber: -0.052, isFront: false, isLeft: true },
    { x: -0.925, z: -1.34, width: 0.365, radius: 0.362, camber: 0.052, isFront: false, isLeft: false },
  ],
  cockpitZOffset: 0.28,
  cockpitYOffset: -0.06,
  wingZ: -2.26,
  wingY: 0.98,
  wingSpan: 1.94,
  exhaustPositions: [
    [0.2, 0.56, -2.4],
    [-0.2, 0.56, -2.4],
  ],
  headlightBeamX: 0.68,
  headlightBeamY: 0.56,
  headlightBeamZ: 2.34,
  hoodHingePos: [0, 0.98, -0.52],
  hoodOpenAxisAngle: 0.72, // Rear louvered V12 engine deck opens upward!
  doorHingePos: [0.88, 0.54, 0.86],
  frontPlatePos: [0, 0.27, 2.41],
  rearPlatePos: [0, 0.39, -2.385],
  defaultPlateHeader: 'SANT AGATA',
  defaultPlateCode: 'SVJ 63',
  engineAccentHex: 0xd4a537,
};

export class AventadorSvjModel extends ProceduralSupercarBase {
  constructor(initialPaint: PaintOption, initialTrim: TrimOption) {
    super(AVENTADOR_LAYOUT, initialPaint, initialTrim);
    this.root.name = 'lamborghiniAventadorSvjRoot';
  }

  protected buildBodyAndExterior(): void {
    // 1. Razor-Edged Stealth-Fighter Wedge Hull (13 stations with pinched wheel wells, recessed door bay & sharp creases!)
    const wedgeStations: ZStation[] = [
      { z: -2.38, profile: [[0.0, 0.24], [0.74, 0.24], [1.01, 0.42], [1.03, 0.72], [0.91, 0.88], [0.0, 0.88]] },
      { z: -1.86, profile: [[0.0, 0.19], [0.82, 0.20], [1.04, 0.42], [1.04, 0.74], [0.92, 0.92], [0.0, 0.93]] },
      // Rear wheel well pinch (z = -1.34): lower well recessed, upper haunch stays full-width over arch!
      { z: -1.68, profile: [[0.0, 0.18], [0.64, 0.19], [0.66, 0.46], [0.96, 0.76], [0.93, 0.93], [0.0, 0.94]] },
      { z: -1.34, profile: [[0.0, 0.18], [0.62, 0.19], [0.64, 0.46], [0.98, 0.77], [0.94, 0.94], [0.0, 0.94]] },
      { z: -0.96, profile: [[0.0, 0.18], [0.65, 0.19], [0.68, 0.45], [0.96, 0.75], [0.92, 0.92], [0.0, 0.93]] },
      // Mid-body intake hip & subtly tucked scissor-door bay
      { z: -0.68, profile: [[0.0, 0.17], [0.84, 0.18], [1.01, 0.42], [1.00, 0.74], [0.88, 0.91], [0.0, 0.92]] },
      { z: -0.25, profile: [[0.0, 0.17], [0.82, 0.18], [0.83, 0.38], [0.82, 0.67], [0.83, 0.86], [0.0, 0.85]] },
      { z: 0.45, profile: [[0.0, 0.17], [0.81, 0.18], [0.82, 0.38], [0.82, 0.65], [0.81, 0.79], [0.0, 0.76]] },
      { z: 0.86, profile: [[0.0, 0.17], [0.81, 0.18], [0.95, 0.39], [0.94, 0.67], [0.84, 0.76], [0.0, 0.71]] },
      // Front wheel well pinch (z = +1.38): lower well recessed, raised sculpted fender crest bridges over wheel!
      { z: 1.06, profile: [[0.0, 0.18], [0.62, 0.19], [0.63, 0.43], [0.92, 0.69], [0.84, 0.745], [0.0, 0.66]] },
      { z: 1.38, profile: [[0.0, 0.18], [0.60, 0.19], [0.62, 0.43], [0.93, 0.68], [0.83, 0.735], [0.0, 0.61]] },
      { z: 1.70, profile: [[0.0, 0.18], [0.64, 0.19], [0.68, 0.40], [0.90, 0.60], [0.78, 0.65], [0.0, 0.56]] },
      { z: 1.94, profile: [[0.0, 0.18], [0.74, 0.19], [0.91, 0.34], [0.87, 0.52], [0.69, 0.56], [0.0, 0.52]] },
      { z: 2.38, profile: [[0.0, 0.19], [0.52, 0.20], [0.72, 0.28], [0.64, 0.39], [0.42, 0.42], [0.0, 0.41]] },
    ];
    const wedgeHull = new THREE.Mesh(
      buildSymmetricLoft(wedgeStations, 88, { creaseIndices: [2, 4] }),
      this.paintMat
    );
    wedgeHull.castShadow = true;
    wedgeHull.receiveShadow = true;
    this.bodyShellGroup.add(wedgeHull);

    // Subtle dark front trunk & bumper panel shutlines
    for (const side of [-1, 1]) {
      this.bodyShellGroup.add(
        createPanelShutlineMesh(
          [
            new THREE.Vector3(side * 0.44, 0.715, 1.02),
            new THREE.Vector3(side * 0.42, 0.615, 1.56),
            new THREE.Vector3(side * 0.34, 0.49, 2.08),
          ],
          this.shutlineMat,
          0.0042,
          14
        )
      );
    }

    // 2. Forward-Shifted Angular Fighter-Jet Canopy + Contoured Roof & Pillars
    const cabinStations: ZStation[] = [
      { z: -0.7, profile: [[0.0, 0.92], [0.68, 0.92], [0.54, 1.09], [0.0, 1.12]] },
      { z: 0.18, profile: [[0.0, 0.88], [0.72, 0.89], [0.54, 1.13], [0.0, 1.15]] },
      { z: 1.18, profile: [[0.0, 0.69], [0.68, 0.7], [0.58, 0.78], [0.0, 0.79]] },
    ];
    const canopy = new THREE.Mesh(buildSymmetricLoft(cabinStations, 38, { creaseIndices: [2] }), this.glassMat);
    this.roofGlassGroup.add(canopy);

    this.addGreenhouseDetails({
      roofStations: [
        { z: -0.72, profile: [[0, 1.09], [0.52, 1.08], [0.5, 1.105], [0, 1.125]] },
        { z: -0.18, profile: [[0, 1.125], [0.53, 1.115], [0.51, 1.142], [0, 1.162]] },
        { z: 0.24, profile: [[0, 1.118], [0.52, 1.108], [0.5, 1.132], [0, 1.15]] },
      ],
      aPillar: [
        new THREE.Vector3(0.62, 0.74, 1.12),
        new THREE.Vector3(0.58, 0.96, 0.68),
        new THREE.Vector3(0.52, 1.13, 0.22),
      ],
      cPillar: [
        new THREE.Vector3(0.53, 1.095, -0.68),
        new THREE.Vector3(0.62, 1.01, -1.08),
        new THREE.Vector3(0.68, 0.93, -1.48),
      ],
      wiperY: 0.74,
      wiperZ: 1.12,
    });

    // 3. Articulated Rear Hexagonal-Louvered V12 Engine Deck (in hoodPivot!)
    for (const side of [-1, 1]) {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.38), this.paintMat);
      buttress.position.set(side * 0.56, -0.02, -0.72);
      buttress.rotation.x = 0.06;
      buttress.castShadow = true;
      this.hoodPivot.add(buttress);
    }
    const deckGlass = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.02, 1.32), this.glassMat);
    deckGlass.position.set(0, -0.02, -0.72);
    deckGlass.rotation.x = 0.06;
    this.hoodPivot.add(deckGlass);

    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.018, 0.14), this.carbonMat);
      slat.position.set(0, 0.025 - i * 0.015, -0.26 - i * 0.28);
      slat.rotation.x = 0.18;
      this.hoodPivot.add(slat);
    }

    // 4. Sculpted Angular Scissor Doors (hinged upward!) + Teardrop Carbon Aero Mirrors
    for (const side of [1, -1] as const) {
      this.addSculptedDoor(side, {
        length: 1.24,
        height: 0.45,
        bulge: 0.065,
        yOffset: 0.01,
        mirrorY: 0.22,
        mirrorZ: -0.18,
        lowerAeroBlade: true,
        bladeHeight: 0.085,
      });
    }

    // 5. Recessed Hexagonal Side Air Intakes + Integrated Flush Wheel Arches + Carbon Side Skirts
    const frontArchGeo = createOverfenderGeometry(0.362, 0.418, 0.28, -0.1, Math.PI + 0.1, 28);
    const rearArchGeo = createOverfenderGeometry(0.385, 0.455, 0.32, -0.1, Math.PI + 0.1, 28);
    for (const side of [1, -1]) {
      const grp = side > 0 ? this.fendersLeftGroup : this.fendersRightGroup;
      const fArch = new THREE.Mesh(frontArchGeo, this.paintMat);
      fArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      fArch.position.set(side * 0.72, 0.34, 1.38);
      fArch.castShadow = true;
      grp.add(fArch);

      const rArch = new THREE.Mesh(rearArchGeo, this.paintMat);
      rArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      rArch.position.set(side * 0.74, 0.362, -1.34);
      rArch.castShadow = true;
      grp.add(rArch);

      // Recessed Lamborghini side air intake scoop tucked flush into the rear haunch
      this.addRecessedIntake(grp, {
        width: 0.48,
        height: 0.31,
        depth: 0.14,
        position: [side * 0.94, 0.55, -0.58],
        rotation: [0, side * (Math.PI / 2 - 0.14), 0],
        frameMat: this.carbonMat,
        showCore: true,
        horizontalBlade: true,
        bladeMat: this.carbonMat,
      });

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 1.92), this.carbonMat);
      skirt.position.set(side * 0.94, 0.185, 0.02);
      skirt.castShadow = true;
      grp.add(skirt);
    }

    // 6. Signature SVJ Front ALA Splitter + Recessed Intakes + 3-Layer Optical Y-LED Headlights!
    const svjSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.036, 0.44), this.carbonMat);
    svjSplitter.position.set(0, 0.175, 2.26);
    svjSplitter.castShadow = true;
    this.frontFasciaGroup.add(svjSplitter);

    for (const side of [-1, 1]) {
      this.addRecessedIntake(this.frontFasciaGroup, {
        width: 0.56,
        height: 0.21,
        depth: 0.14,
        position: [side * 0.54, 0.29, 2.27],
        rotation: [0, side * 0.28, 0],
        frameMat: this.carbonMat,
        showCore: true,
        horizontalBlade: true,
        bladeMat: this.carbonMat,
      });

      // SVJ front nose moustache vents (recessed gloss bezel)
      this.addRecessedIntake(this.frontFasciaGroup, {
        width: 0.26,
        height: 0.055,
        depth: 0.08,
        position: [side * 0.22, 0.455, 2.33],
        frameMat: this.glossBlackMat,
        showCore: false,
      });

      // 3-Layer Optical Angular Y-Signature Headlight Assembly (Bucket + Chrome Shroud + LED + Clear Lens Dome!)
      const hl = new THREE.Group();
      hl.userData.interactiveZone = 'front';
      hl.position.set(side * 0.65, 0.548, 1.98);
      hl.rotation.set(0.28, side * 0.24, -side * 0.08);

      const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.065, 0.45), this.glossBlackMat);
      hl.add(bucket);

      const innerCavity = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.035, 0.41), this.matteBlackMat);
      innerCavity.position.y = 0.022;
      hl.add(innerCavity);

      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.24), this.drlMat);
      stem.position.set(0, 0.032, -0.06);
      stem.userData.keepInXRay = true;
      hl.add(stem);

      for (const armSign of [-1, 1]) {
        const branch = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.15), this.drlMat);
        branch.position.set(armSign * 0.045, 0.032, 0.1);
        branch.rotation.y = armSign * 0.52;
        branch.userData.keepInXRay = true;
        hl.add(branch);
      }

      const projShroud = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 10, 20), this.chromeMat);
      projShroud.rotation.x = Math.PI / 2;
      projShroud.position.set(0, 0.03, 0.02);
      hl.add(projShroud);

      const proj = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 12), this.projectorCoreMat);
      proj.position.set(0, 0.026, 0.02);
      proj.userData.keepInXRay = true;
      hl.add(proj);

      // Curved clear polycarbonate outer lens dome
      const lensDome = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), this.clearLensMat);
      lensDome.scale.set(0.95, 0.36, 1.65);
      lensDome.position.set(0, 0.028, 0);
      lensDome.userData.skipCadEdges = true;
      hl.add(lensDome);

      this.bodyShellGroup.add(hl);
    }

    // 7. Recessed Rear Heat-Extractor Vent Mesh + Multi-Layer Y-Arrow LED Taillights + SVJ Diffuser
    this.addRecessedIntake(this.rearDiffuserGroup, {
      width: 1.78,
      height: 0.36,
      depth: 0.12,
      position: [0, 0.58, -2.35],
      rotation: [0, Math.PI, 0],
      frameMat: this.carbonMat,
      showCore: true,
    });

    for (const side of [-1, 1]) {
      const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.07), this.glossBlackMat);
      tailHousing.position.set(side * 0.6, 0.69, -2.36);
      this.rearDiffuserGroup.add(tailHousing);

      for (let k = 0; k < 3; k++) {
        const yBarA = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.036), this.brakeLightMat);
        yBarA.position.set(side * (0.42 + k * 0.17), 0.72, -2.39);
        yBarA.rotation.z = side * 0.48;
        yBarA.userData.keepInXRay = true;
        this.rearDiffuserGroup.add(yBarA);

        const yBarB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.036), this.brakeCoreMat);
        yBarB.position.set(side * (0.42 + k * 0.17), 0.66, -2.39);
        yBarB.rotation.z = -side * 0.48;
        yBarB.userData.keepInXRay = true;
        this.rearDiffuserGroup.add(yBarB);
      }

      const tailLens = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.125, 0.02), this.clearLensMat);
      tailLens.position.set(side * 0.6, 0.69, -2.405);
      tailLens.userData.skipCadEdges = true;
      this.rearDiffuserGroup.add(tailLens);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.22, 0.28), this.carbonMat);
    diffuser.position.set(0, 0.25, -2.32);
    this.rearDiffuserGroup.add(diffuser);
    for (const fx of [-0.68, -0.34, 0, 0.34, 0.68]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.2, 0.36), this.carbonMat);
      fin.position.set(fx, 0.22, -2.36);
      this.rearDiffuserGroup.add(fin);
    }
  }

  protected buildEngineBay(): void {
    // Mid-mounted 6.5L Naturally Aspirated V12 (L539) with Bronze/Gold Manifolds & Carbon X-Brace!
    const v12Block = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.34, 0.94), this.castAlumMat);
    v12Block.position.set(0, 0.46, -1.16);
    this.engineGroup.add(v12Block);

    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.9), this.engineAccentMat);
      bank.position.set(side * 0.24, 0.68, -1.16);
      bank.rotation.z = -side * 0.38;
      this.engineGroup.add(bank);

      // 6 Individual intake velocity runners per bank (12 cylinders total!)
      for (let c = 0; c < 6; c++) {
        const runner = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.024, 0.14, 10),
          this.polishedAlumMat
        );
        runner.position.set(side * 0.12, 0.74, -0.78 - c * 0.15);
        runner.rotation.z = side * 0.32;
        this.engineGroup.add(runner);
      }
    }

    // Iconic Lamborghini Carbon X-Brace Engine Strut Bar!
    for (const diag of [-1, 1]) {
      const brace = createPipeMesh(
        [
          new THREE.Vector3(-0.46, 0.78, -0.72 * diag - 1.16),
          new THREE.Vector3(0, 0.84, -1.16),
          new THREE.Vector3(0.46, 0.78, 0.72 * diag - 1.16),
        ],
        0.024,
        this.carbonMat,
        14,
        8
      );
      this.engineGroup.add(brace);
    }
  }

  protected getCustomCalloutSpecs(): CalloutAnchorSpec[] {
    return [
      {
        id: 'engine',
        label: '6.5L NA L539 V12',
        detail: '770 HP @ 8,500 RPM · 12-Cylinder Titanium Valvetrain',
        object: this.engineGroup,
        localOffset: new THREE.Vector3(0, 0.85, -1.16),
      },
      {
        id: 'doors',
        label: 'ICONIC SCISSOR DOORS',
        detail: 'Upward-Pivoting Carbon Monocoque Doors',
        object: this.doorAssemblyL,
        localOffset: new THREE.Vector3(0.95, 0.72, 0.2),
      },
      {
        id: 'wing',
        label: 'ALA 2.0 ACTIVE AERO WING',
        detail: 'Aerodinamica Lamborghini Attiva Vectoring Downforce',
        object: this.rearWingAssemblyGroup,
        localOffset: new THREE.Vector3(0, 1.12, -2.26),
      },
      {
        id: 'front',
        label: 'Y-SIGNATURE LED & ALA SPLITTER',
        detail: 'Active Front Flaps & Carbon Aero Nose',
        object: this.frontFasciaGroup,
        localOffset: new THREE.Vector3(0, 0.42, 2.32),
      },
      {
        id: 'wheels',
        label: 'CENTER-LOCK FORGED RIMS',
        detail: '20"/21" Forged Alloy · Carbon-Ceramic Brakes',
        object: this.wheels[0].knuckle,
        localOffset: new THREE.Vector3(0.18, 0.12, 0),
      },
    ];
  }
}
