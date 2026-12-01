import * as THREE from 'three';
import {
  buildSymmetricLoft,
  createOverfenderGeometry,
  createPipeMesh,
  ZStation,
} from '../shared/geometryUtils';
import { ProceduralSupercarBase, SupercarLayoutConfig } from '../shared/ProceduralSupercarBase';
import { CalloutAnchorSpec, PaintOption, TrimOption } from '../types';

const GT2RS_LAYOUT: SupercarLayoutConfig = {
  doorStyle: 'conventional',
  engineLayout: 'rear',
  isLhd: true,
  wheelSpecs: [
    { x: 0.835, z: 1.28, width: 0.275, radius: 0.338, camber: -0.038, isFront: true, isLeft: true },
    { x: -0.835, z: 1.28, width: 0.275, radius: 0.338, camber: 0.038, isFront: true, isLeft: false },
    { x: 0.865, z: -1.22, width: 0.335, radius: 0.356, camber: -0.052, isFront: false, isLeft: true },
    { x: -0.865, z: -1.22, width: 0.335, radius: 0.356, camber: 0.052, isFront: false, isLeft: false },
  ],
  cockpitZOffset: 0.08,
  cockpitYOffset: -0.01,
  wingZ: -2.08,
  wingY: 1.04,
  wingSpan: 1.78,
  exhaustPositions: [
    [0.54, 0.34, -2.26],
    [-0.54, 0.34, -2.26],
  ],
  headlightBeamX: 0.65,
  headlightBeamY: 0.66,
  headlightBeamZ: 2.15,
  hoodHingePos: [0, 0.94, -1.08],
  hoodOpenAxisAngle: 0.68, // Rear engine decklid tilts open!
  doorHingePos: [0.82, 0.56, 0.72],
  frontPlatePos: [0, 0.33, 2.245],
  rearPlatePos: [0, 0.48, -2.248],
  defaultPlateHeader: 'WEISSACH',
  defaultPlateCode: 'GT2 RS',
  engineAccentHex: 0xeab308,
};

export class PorscheGt2RsModel extends ProceduralSupercarBase {
  constructor(initialPaint: PaintOption, initialTrim: TrimOption) {
    super(GT2RS_LAYOUT, initialPaint, initialTrim);
    this.root.name = 'porsche911Gt2RsRoot';
  }

  protected buildBodyAndExterior(): void {
    // 1. Iconic 911 Sloping Teardrop Lower Hull Loft
    const lowerStations: ZStation[] = [
      {
        z: -2.24,
        profile: [
          [0.0, 0.28],
          [0.64, 0.28],
          [0.9, 0.44],
          [0.94, 0.68],
          [0.84, 0.88],
          [0.0, 0.9],
        ],
      },
      {
        z: -1.65,
        profile: [
          [0.0, 0.21],
          [0.74, 0.22],
          [0.97, 0.44],
          [0.99, 0.72],
          [0.88, 0.94],
          [0.0, 0.96],
        ],
      },
      {
        z: -0.95,
        profile: [
          [0.0, 0.19],
          [0.78, 0.2],
          [0.96, 0.46],
          [0.95, 0.76],
          [0.84, 0.95],
          [0.0, 0.96],
        ],
      },
      {
        z: 0.05,
        profile: [
          [0.0, 0.18],
          [0.78, 0.19],
          [0.9, 0.44],
          [0.89, 0.72],
          [0.78, 0.88],
          [0.0, 0.86],
        ],
      },
      {
        z: 1.05,
        profile: [
          [0.0, 0.18],
          [0.75, 0.19],
          [0.92, 0.42],
          [0.91, 0.68],
          [0.76, 0.79],
          [0.0, 0.74],
        ],
      },
      {
        z: 1.82,
        profile: [
          [0.0, 0.19],
          [0.68, 0.2],
          [0.86, 0.36],
          [0.84, 0.56],
          [0.66, 0.64],
          [0.0, 0.58],
        ],
      },
      {
        z: 2.24,
        profile: [
          [0.0, 0.2],
          [0.54, 0.21],
          [0.72, 0.32],
          [0.68, 0.45],
          [0.48, 0.5],
          [0.0, 0.49],
        ],
      },
    ];
    const lowerBody = new THREE.Mesh(buildSymmetricLoft(lowerStations, 56), this.paintMat);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    this.bodyShellGroup.add(lowerBody);

    // 2. Signature 911 Continuous Sloping Teardrop Greenhouse Roofline!
    const cabinStations: ZStation[] = [
      {
        z: -1.78,
        profile: [
          [0.0, 0.91],
          [0.56, 0.92],
          [0.54, 0.96],
          [0.0, 0.98],
        ],
      },
      {
        z: -0.95,
        profile: [
          [0.0, 0.94],
          [0.68, 0.95],
          [0.58, 1.15],
          [0.0, 1.18],
        ],
      },
      {
        z: -0.25,
        profile: [
          [0.0, 0.93],
          [0.71, 0.94],
          [0.58, 1.25],
          [0.0, 1.28],
        ],
      },
      {
        z: 0.38,
        profile: [
          [0.0, 0.9],
          [0.7, 0.91],
          [0.56, 1.21],
          [0.0, 1.24],
        ],
      },
      {
        z: 0.98,
        profile: [
          [0.0, 0.78],
          [0.68, 0.79],
          [0.6, 0.9],
          [0.0, 0.91],
        ],
      },
    ];
    const canopyGlass = new THREE.Mesh(buildSymmetricLoft(cabinStations, 42), this.glassMat);
    this.roofGlassGroup.add(canopyGlass);

    // Center Weissach Roof Cap (painted or exposed 2x2 carbon depending on trim!)
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.04, 1.18), this.roofMat);
    roofCap.position.set(0, 1.255, -0.12);
    roofCap.rotation.x = 0.06;
    roofCap.castShadow = true;
    this.roofGlassGroup.add(roofCap);

    // Weissach Front Carbon NACA Hood Stripe + Twin NACA Brake-Cooling Ducts!
    const frunkCarbon = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.018, 1.02), this.carbonMat);
    frunkCarbon.position.set(0, 0.675, 1.5);
    frunkCarbon.rotation.x = 0.21;
    this.bodyShellGroup.add(frunkCarbon);

    for (const side of [-1, 1]) {
      const naca = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.24), this.matteBlackMat);
      naca.position.set(side * 0.22, 0.692, 1.46);
      naca.rotation.x = 0.21;
      this.bodyShellGroup.add(naca);
    }

    // 3. Articulated Rear Engine Decklid (in hoodPivot!) with Cooling Louvers
    const deckLid = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.045, 0.92), this.carbonMat);
    deckLid.position.set(0, 0.02, -0.46);
    deckLid.rotation.x = 0.12;
    deckLid.castShadow = true;
    this.hoodPivot.add(deckLid);

    for (let i = 0; i < 6; i++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.014, 0.055), this.darkTrimMat);
      louver.position.set(0, 0.055 - i * 0.012, -0.18 - i * 0.11);
      louver.rotation.x = 0.24;
      this.hoodPivot.add(louver);
    }

    // 4. Sculpted Doors (conventional swing) + Carbon Aero Side Mirrors
    for (const side of [1, -1]) {
      const pivot = side > 0 ? this.doorPivotL : this.doorPivotR;
      const doorSkin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 1.24), this.paintMat);
      doorSkin.position.set(side * 0.03, 0.02, -0.62);
      doorSkin.castShadow = true;
      pivot.add(doorSkin);

      const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.05), this.darkTrimMat);
      mirrorArm.position.set(side * 0.11, 0.26, -0.12);
      pivot.add(mirrorArm);

      const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.12), this.carbonMat);
      mirrorCap.position.set(side * 0.18, 0.29, -0.14);
      pivot.add(mirrorCap);
    }

    // 5. RS Front Fender Louvers + Sculpted Rear Hip Side Intakes!
    const frontArchGeo = createOverfenderGeometry(0.365, 0.47, 0.12, -0.12, Math.PI + 0.12, 28);
    const rearArchGeo = createOverfenderGeometry(0.382, 0.51, 0.15, -0.12, Math.PI + 0.12, 28);
    for (const side of [1, -1]) {
      const grp = side > 0 ? this.fendersLeftGroup : this.fendersRightGroup;
      const fArch = new THREE.Mesh(frontArchGeo, this.paintMat);
      fArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      fArch.position.set(side * 0.82, 0.34, 1.28);
      grp.add(fArch);

      // GT2 RS carbon front fender top vents!
      const fenderVent = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.28), this.carbonMat);
      fenderVent.position.set(side * 0.72, 0.755, 1.25);
      fenderVent.rotation.z = -side * 0.16;
      grp.add(fenderVent);

      const rArch = new THREE.Mesh(rearArchGeo, this.paintMat);
      rArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      rArch.position.set(side * 0.85, 0.355, -1.22);
      grp.add(rArch);

      // Deep RS side intercooler air scoop ahead of rear wheels
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.44), this.carbonMat);
      scoop.position.set(side * 0.91, 0.54, -0.78);
      grp.add(scoop);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 1.72), this.carbonMat);
      skirt.position.set(side * 0.86, 0.2, 0.02);
      grp.add(skirt);
    }

    // 6. Iconic Porsche 911 Oval Raised-Fender 4-Point LED PDLS Headlights + Massive Front Intakes
    const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.036, 0.36), this.carbonMat);
    frontSplitter.position.set(0, 0.185, 2.15);
    frontSplitter.castShadow = true;
    this.frontFasciaGroup.add(frontSplitter);

    const centerIntake = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.08), this.honeycombMat);
    centerIntake.position.set(0, 0.31, 2.21);
    this.frontFasciaGroup.add(centerIntake);

    for (const side of [-1, 1]) {
      const sideIntake = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.09), this.honeycombMat);
      sideIntake.position.set(side * 0.62, 0.31, 2.14);
      sideIntake.rotation.y = side * 0.22;
      this.frontFasciaGroup.add(sideIntake);

      // Oval 911 Headlight Pod with 4 Signature Porsche DRL Points!
      const hlPod = new THREE.Group();
      hlPod.userData.interactiveZone = 'front';
      hlPod.position.set(side * 0.64, 0.645, 1.88);
      hlPod.rotation.set(0.46, side * 0.18, -side * 0.12);

      const housing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125, 0.135, 0.08, 24),
        this.darkTrimMat
      );
      housing.scale.set(0.88, 1, 1.38);
      hlPod.add(housing);

      const mainLens = new THREE.Mesh(
        new THREE.SphereGeometry(0.048, 16, 12),
        this.projectorCoreMat
      );
      mainLens.position.set(0, 0.03, 0);
      mainLens.userData.keepInXRay = true;
      hlPod.add(mainLens);

      // Iconic 4-point Porsche PDLS LED Daytime Running Lights!
      for (const [dx, dz] of [
        [-0.055, 0.065],
        [0.055, 0.065],
        [-0.055, -0.065],
        [0.055, -0.065],
      ]) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), this.drlMat);
        dot.position.set(dx, 0.048, dz);
        dot.userData.keepInXRay = true;
        dot.userData.skipCadEdges = true;
        hlPod.add(dot);
      }
      this.bodyShellGroup.add(hlPod);
    }

    // 7. Sleek 991.2 3D LED Taillights + Carbon Rear Diffuser
    for (const side of [-1, 1]) {
      const tailHousing = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.085, 0.07),
        this.darkTrimMat
      );
      tailHousing.position.set(side * 0.56, 0.72, -2.23);
      tailHousing.rotation.y = -side * 0.12;
      this.rearDiffuserGroup.add(tailHousing);

      const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.032, 0.05), this.brakeLightMat);
      tailBar.position.set(side * 0.56, 0.72, -2.25);
      tailBar.rotation.y = -side * 0.12;
      tailBar.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(tailBar);

      const tailInner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.016, 0.04), this.brakeCoreMat);
      tailInner.position.set(side * 0.56, 0.72, -2.265);
      tailInner.rotation.y = -side * 0.12;
      tailInner.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(tailInner);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.18, 0.24), this.carbonMat);
    diffuser.position.set(0, 0.26, -2.18);
    this.rearDiffuserGroup.add(diffuser);
    for (const fx of [-0.52, -0.26, 0, 0.26, 0.52]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.15, 0.3), this.carbonMat);
      fin.position.set(fx, 0.23, -2.2);
      this.rearDiffuserGroup.add(fin);
    }
  }

  protected buildEngineBay(): void {
    // Rear-mounted 3.8L Twin-Turbo Flat-6 Boxer Engine!
    const boxerCase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.26, 0.58), this.castAlumMat);
    boxerCase.position.set(0, 0.44, -1.62);
    this.engineGroup.add(boxerCase);

    // Horizontally opposed left & right cylinder banks + yellow/carbon Weissach plenum
    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.54), this.engineAccentMat);
      bank.position.set(side * 0.44, 0.46, -1.62);
      this.engineGroup.add(bank);

      // Twin VTG Turbochargers + charge piping
      const turbo = new THREE.Mesh(
        new THREE.TorusGeometry(0.075, 0.036, 12, 20),
        this.polishedAlumMat
      );
      turbo.position.set(side * 0.46, 0.42, -1.96);
      this.engineGroup.add(turbo);

      const pipe = createPipeMesh(
        [
          new THREE.Vector3(side * 0.46, 0.46, -1.92),
          new THREE.Vector3(side * 0.36, 0.68, -1.72),
          new THREE.Vector3(side * 0.14, 0.7, -1.52),
        ],
        0.028,
        this.titaniumMat,
        16,
        8
      );
      this.engineGroup.add(pipe);
    }

    const plenum = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.44), this.carbonMat);
    plenum.position.set(0, 0.68, -1.58);
    this.engineGroup.add(plenum);
  }

  protected getCustomCalloutSpecs(): CalloutAnchorSpec[] {
    return [
      {
        id: 'engine',
        label: '3.8L TWIN-TURBO FLAT-6',
        detail: '700 HP · VTG Twin Turbos · Water-Spray Intercoolers',
        object: this.engineGroup,
        localOffset: new THREE.Vector3(0, 0.72, -1.6),
      },
      {
        id: 'wing',
        label: 'WEISSACH CARBON WING',
        detail: 'High-Downforce Inverted Airfoil · Nürburgring Spec',
        object: this.rearWingAssemblyGroup,
        localOffset: new THREE.Vector3(0, 1.15, -2.08),
      },
      {
        id: 'roof',
        label: 'DRY-CARBON MONOCOQUE ROOF',
        detail: 'Magnesium & CFRP Lightweight Weissach Package',
        object: this.roofGlassGroup,
        localOffset: new THREE.Vector3(0, 1.28, -0.1),
      },
      {
        id: 'front',
        label: 'PDLS 4-POINT LED & NACA DUCTS',
        detail: 'Front Brake-Cooling NACA Intakes & Carbon Splitter',
        object: this.frontFasciaGroup,
        localOffset: new THREE.Vector3(0, 0.45, 2.2),
      },
      {
        id: 'wheels',
        label: 'CENTER-LOCK FORGED WHEELS',
        detail: '20"/21" Magnesium Rims · PCCB Carbon-Ceramic Brakes',
        object: this.wheels[0].knuckle,
        localOffset: new THREE.Vector3(0.18, 0.12, 0),
      },
    ];
  }
}
