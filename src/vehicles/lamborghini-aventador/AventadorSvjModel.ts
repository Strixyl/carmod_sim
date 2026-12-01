import * as THREE from 'three';
import {
  buildSymmetricLoft,
  createOverfenderGeometry,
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
    // 1. Razor-Edged Stealth-Fighter Wedge Hull (Ultra-Low 1.13m, Ultra-Wide 2.09m!)
    const wedgeStations: ZStation[] = [
      {
        z: -2.38,
        profile: [
          [0.0, 0.24],
          [0.74, 0.24],
          [1.02, 0.42],
          [1.04, 0.72],
          [0.92, 0.88],
          [0.0, 0.88],
        ],
      },
      {
        z: -1.55,
        profile: [
          [0.0, 0.18],
          [0.82, 0.19],
          [1.05, 0.42],
          [1.05, 0.74],
          [0.92, 0.93],
          [0.0, 0.94],
        ],
      },
      {
        z: -0.55,
        profile: [
          [0.0, 0.17],
          [0.84, 0.18],
          [1.02, 0.42],
          [1.01, 0.74],
          [0.86, 0.91],
          [0.0, 0.92],
        ],
      },
      {
        z: 0.65,
        profile: [
          [0.0, 0.17],
          [0.82, 0.18],
          [0.96, 0.4],
          [0.95, 0.66],
          [0.82, 0.78],
          [0.0, 0.76],
        ],
      },
      {
        z: 1.65,
        profile: [
          [0.0, 0.18],
          [0.76, 0.19],
          [0.94, 0.34],
          [0.9, 0.54],
          [0.72, 0.6],
          [0.0, 0.56],
        ],
      },
      {
        z: 2.38,
        profile: [
          [0.0, 0.19],
          [0.52, 0.2],
          [0.72, 0.28],
          [0.64, 0.39],
          [0.42, 0.42],
          [0.0, 0.41],
        ],
      },
    ];
    const wedgeHull = new THREE.Mesh(buildSymmetricLoft(wedgeStations, 54), this.paintMat);
    wedgeHull.castShadow = true;
    wedgeHull.receiveShadow = true;
    this.bodyShellGroup.add(wedgeHull);

    // 2. Forward-Shifted Angular Fighter-Jet Canopy
    const cabinStations: ZStation[] = [
      {
        z: -0.7,
        profile: [
          [0.0, 0.92],
          [0.68, 0.92],
          [0.54, 1.09],
          [0.0, 1.12],
        ],
      },
      {
        z: 0.18,
        profile: [
          [0.0, 0.88],
          [0.72, 0.89],
          [0.54, 1.13],
          [0.0, 1.15],
        ],
      },
      {
        z: 1.18,
        profile: [
          [0.0, 0.69],
          [0.68, 0.7],
          [0.58, 0.78],
          [0.0, 0.79],
        ],
      },
    ];
    const canopy = new THREE.Mesh(buildSymmetricLoft(cabinStations, 38), this.glassMat);
    this.roofGlassGroup.add(canopy);

    const roofPanel = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.036, 0.96), this.roofMat);
    roofPanel.position.set(0, 1.135, -0.18);
    roofPanel.castShadow = true;
    this.roofGlassGroup.add(roofPanel);

    // 3. Articulated Rear Hexagonal-Louvered V12 Engine Deck (in hoodPivot!)
    for (const side of [-1, 1]) {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.38), this.paintMat);
      buttress.position.set(side * 0.56, -0.02, -0.72);
      buttress.rotation.x = 0.06;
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

    // 4. Sculpted Angular Scissor Doors (hinged upward!) + Angular Side Mirrors
    for (const side of [1, -1]) {
      const pivot = side > 0 ? this.doorPivotL : this.doorPivotR;
      const doorMain = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 1.22), this.paintMat);
      doorMain.position.set(side * 0.04, 0.02, -0.62);
      doorMain.castShadow = true;
      pivot.add(doorMain);

      const crease = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.96), this.carbonMat);
      crease.position.set(side * 0.05, -0.14, -0.66);
      pivot.add(crease);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.13), this.carbonMat);
      mirror.position.set(side * 0.19, 0.24, -0.16);
      pivot.add(mirror);
    }

    // 5. Massive Hexagonal Side Air Intakes + Aggressive Wheel Arches
    const frontArchGeo = createOverfenderGeometry(0.365, 0.47, 0.12, -0.1, Math.PI + 0.1, 24);
    const rearArchGeo = createOverfenderGeometry(0.388, 0.51, 0.15, -0.1, Math.PI + 0.1, 24);
    for (const side of [1, -1]) {
      const grp = side > 0 ? this.fendersLeftGroup : this.fendersRightGroup;
      const fArch = new THREE.Mesh(frontArchGeo, this.paintMat);
      fArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      fArch.position.set(side * 0.88, 0.34, 1.38);
      grp.add(fArch);

      const rArch = new THREE.Mesh(rearArchGeo, this.paintMat);
      rArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      rArch.position.set(side * 0.91, 0.362, -1.34);
      grp.add(rArch);

      // Iconic Lamborghini hexagonal side intake scoops
      const intakeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.58), this.carbonMat);
      intakeBlade.position.set(side * 0.98, 0.54, -0.58);
      grp.add(intakeBlade);

      const intakeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.42), this.honeycombMat);
      intakeMesh.position.set(side * 0.96, 0.54, -0.52);
      grp.add(intakeMesh);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 1.92), this.carbonMat);
      skirt.position.set(side * 0.94, 0.185, 0.02);
      grp.add(skirt);
    }

    // 6. Signature SVJ Front ALA Splitter + Sharp Y-Signature LED Headlights!
    const svjSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.036, 0.42), this.carbonMat);
    svjSplitter.position.set(0, 0.175, 2.26);
    svjSplitter.castShadow = true;
    this.frontFasciaGroup.add(svjSplitter);

    for (const side of [-1, 1]) {
      const bumperMouth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.1), this.honeycombMat);
      bumperMouth.position.set(side * 0.56, 0.29, 2.28);
      bumperMouth.rotation.y = side * 0.26;
      this.frontFasciaGroup.add(bumperMouth);

      // SVJ front nose moustache vents
      const noseSlot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.08), this.matteBlackMat);
      noseSlot.position.set(side * 0.22, 0.45, 2.34);
      this.frontFasciaGroup.add(noseSlot);

      // Angular Y-Signature Headlight Assembly
      const hl = new THREE.Group();
      hl.userData.interactiveZone = 'front';
      hl.position.set(side * 0.66, 0.555, 1.98);
      hl.rotation.set(0.28, side * 0.24, -side * 0.08);

      const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.44), this.darkTrimMat);
      hl.add(bucket);

      // Iconic Lamborghini Y-DRL arms!
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.24), this.drlMat);
      stem.position.set(0, 0.034, -0.06);
      stem.userData.keepInXRay = true;
      hl.add(stem);

      for (const armSign of [-1, 1]) {
        const branch = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.15), this.drlMat);
        branch.position.set(armSign * 0.045, 0.034, 0.1);
        branch.rotation.y = armSign * 0.52;
        branch.userData.keepInXRay = true;
        hl.add(branch);
      }

      const proj = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), this.projectorCoreMat);
      proj.position.set(0, 0.028, 0.02);
      proj.userData.keepInXRay = true;
      hl.add(proj);
      this.bodyShellGroup.add(hl);
    }

    // 7. Signature Y-Arrow LED Taillights + Massive SVJ Rear Vent Grille & Diffuser
    const rearGrille = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.36, 0.06), this.honeycombMat);
    rearGrille.position.set(0, 0.58, -2.36);
    this.rearDiffuserGroup.add(rearGrille);

    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const yBarA = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.04), this.brakeLightMat);
        yBarA.position.set(side * (0.42 + k * 0.17), 0.72, -2.385);
        yBarA.rotation.z = side * 0.48;
        yBarA.userData.keepInXRay = true;
        this.rearDiffuserGroup.add(yBarA);

        const yBarB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.04), this.brakeCoreMat);
        yBarB.position.set(side * (0.42 + k * 0.17), 0.66, -2.385);
        yBarB.rotation.z = -side * 0.48;
        yBarB.userData.keepInXRay = true;
        this.rearDiffuserGroup.add(yBarB);
      }
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.22, 0.26), this.carbonMat);
    diffuser.position.set(0, 0.25, -2.32);
    this.rearDiffuserGroup.add(diffuser);
    for (const fx of [-0.68, -0.34, 0, 0.34, 0.68]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.19, 0.34), this.carbonMat);
      fin.position.set(fx, 0.22, -2.35);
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
