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
    // 1. Iconic 911 Wide-Hip Lower Hull Loft (14 stations: pinched wheel wells, tucked door bay & crisp hip crease!)
    const lowerStations: ZStation[] = [
      { z: -2.24, profile: [[0.0, 0.28], [0.64, 0.28], [0.90, 0.44], [0.94, 0.68], [0.84, 0.88], [0.0, 0.90]] },
      { z: -1.72, profile: [[0.0, 0.21], [0.74, 0.22], [0.97, 0.44], [0.99, 0.72], [0.88, 0.94], [0.0, 0.96]] },
      // Rear wheel well pinch (z = -1.22): lower well recessed, iconic 911 wide hip bridges seamlessly over wheel!
      { z: -1.55, profile: [[0.0, 0.20], [0.60, 0.21], [0.62, 0.46], [0.94, 0.76], [0.88, 0.95], [0.0, 0.96]] },
      { z: -1.22, profile: [[0.0, 0.19], [0.58, 0.20], [0.60, 0.46], [0.96, 0.77], [0.89, 0.96], [0.0, 0.96]] },
      { z: -0.88, profile: [[0.0, 0.19], [0.62, 0.20], [0.65, 0.46], [0.94, 0.75], [0.86, 0.95], [0.0, 0.96]] },
      // Muscular 911 hip & subtly tucked door bay
      { z: -0.62, profile: [[0.0, 0.18], [0.77, 0.19], [0.93, 0.45], [0.92, 0.74], [0.82, 0.92], [0.0, 0.92]] },
      { z: -0.15, profile: [[0.0, 0.18], [0.75, 0.19], [0.77, 0.40], [0.77, 0.68], [0.78, 0.87], [0.0, 0.86]] },
      { z: 0.48, profile: [[0.0, 0.18], [0.74, 0.19], [0.77, 0.40], [0.77, 0.66], [0.77, 0.82], [0.0, 0.79]] },
      { z: 0.82, profile: [[0.0, 0.18], [0.75, 0.19], [0.91, 0.42], [0.90, 0.69], [0.78, 0.79], [0.0, 0.74]] },
      // Front wheel well pinch (z = +1.28): iconic 911 raised front fender crest curves cleanly above center frunk!
      { z: 1.00, profile: [[0.0, 0.18], [0.58, 0.19], [0.59, 0.43], [0.88, 0.70], [0.79, 0.765], [0.0, 0.68]] },
      { z: 1.28, profile: [[0.0, 0.18], [0.56, 0.19], [0.58, 0.43], [0.89, 0.69], [0.78, 0.755], [0.0, 0.63]] },
      { z: 1.58, profile: [[0.0, 0.19], [0.60, 0.20], [0.64, 0.40], [0.86, 0.62], [0.72, 0.68], [0.0, 0.59]] },
      { z: 1.86, profile: [[0.0, 0.19], [0.67, 0.20], [0.85, 0.36], [0.83, 0.55], [0.65, 0.63], [0.0, 0.57]] },
      { z: 2.24, profile: [[0.0, 0.20], [0.54, 0.21], [0.72, 0.32], [0.68, 0.45], [0.48, 0.50], [0.0, 0.49]] },
    ];
    // Smooth organic 911 curves (no harsh crease splitting on curved Porsche haunches!)
    const lowerBody = new THREE.Mesh(
      buildSymmetricLoft(lowerStations, 88),
      this.paintMat
    );
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    this.bodyShellGroup.add(lowerBody);

    for (const side of [-1, 1]) {
      this.bodyShellGroup.add(
        createPanelShutlineMesh(
          [
            new THREE.Vector3(side * 0.45, 0.745, 0.96),
            new THREE.Vector3(side * 0.44, 0.675, 1.50),
            new THREE.Vector3(side * 0.38, 0.555, 2.02),
          ],
          this.shutlineMat,
          0.0042,
          14
        )
      );
    }

    // 2. Signature 911 Continuous Sloping Teardrop Greenhouse Roofline + Pillars & Wipers!
    const cabinStations: ZStation[] = [
      { z: -1.78, profile: [[0.0, 0.91], [0.56, 0.92], [0.54, 0.96], [0.0, 0.98]] },
      { z: -0.95, profile: [[0.0, 0.94], [0.68, 0.95], [0.58, 1.15], [0.0, 1.18]] },
      { z: -0.25, profile: [[0.0, 0.93], [0.71, 0.94], [0.58, 1.25], [0.0, 1.28]] },
      { z: 0.38, profile: [[0.0, 0.9], [0.7, 0.91], [0.56, 1.21], [0.0, 1.24]] },
      { z: 0.98, profile: [[0.0, 0.78], [0.68, 0.79], [0.6, 0.9], [0.0, 0.91]] },
    ];
    const canopyGlass = new THREE.Mesh(buildSymmetricLoft(cabinStations, 42), this.glassMat);
    this.roofGlassGroup.add(canopyGlass);

    this.addGreenhouseDetails({
      roofStations: [
        { z: -0.92, profile: [[0, 1.155], [0.54, 1.14], [0.52, 1.165], [0, 1.185]] },
        { z: -0.25, profile: [[0, 1.252], [0.56, 1.238], [0.54, 1.262], [0, 1.286]] },
        { z: 0.36, profile: [[0, 1.215], [0.54, 1.202], [0.52, 1.225], [0, 1.246]] },
      ],
      aPillar: [
        new THREE.Vector3(0.62, 0.85, 0.96),
        new THREE.Vector3(0.59, 1.07, 0.68),
        new THREE.Vector3(0.55, 1.22, 0.36),
      ],
      cPillar: [
        new THREE.Vector3(0.55, 1.16, -0.92),
        new THREE.Vector3(0.56, 1.05, -1.35),
        new THREE.Vector3(0.56, 0.95, -1.72),
      ],
      wiperY: 0.84,
      wiperZ: 0.95,
    });

    // Weissach Front Carbon NACA Hood Stripe + Twin Recessed NACA Brake-Cooling Ducts!
    const frunkCarbon = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.018, 1.02), this.carbonMat);
    frunkCarbon.position.set(0, 0.675, 1.5);
    frunkCarbon.rotation.x = 0.21;
    this.bodyShellGroup.add(frunkCarbon);

    for (const side of [-1, 1]) {
      this.addRecessedIntake(this.bodyShellGroup, {
        width: 0.16,
        height: 0.22,
        depth: 0.06,
        position: [side * 0.22, 0.694, 1.46],
        rotation: [-Math.PI / 2 + 0.21, 0, 0],
        frameMat: this.glossBlackMat,
        showCore: false,
      });
    }

    // 3. Articulated Rear Engine Decklid (in hoodPivot!) with Cooling Louvers
    const deckLid = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.045, 0.92), this.carbonMat);
    deckLid.position.set(0, 0.02, -0.46);
    deckLid.rotation.x = 0.12;
    deckLid.castShadow = true;
    this.hoodPivot.add(deckLid);

    for (let i = 0; i < 6; i++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.014, 0.055), this.glossBlackMat);
      louver.position.set(0, 0.055 - i * 0.012, -0.18 - i * 0.11);
      louver.rotation.x = 0.24;
      this.hoodPivot.add(louver);
    }

    // 4. Sculpted Doors + Aerodynamic Teardrop Carbon Side Mirrors
    for (const side of [1, -1] as const) {
      this.addSculptedDoor(side, {
        length: 1.24,
        height: 0.46,
        bulge: 0.052,
        yOffset: 0.02,
        mirrorY: 0.27,
        mirrorZ: -0.16,
      });
    }

    // 5. RS Front Fender Louvers + Integrated Flush Wheel Arches + Sculpted Rear Hip Side Intakes!
    const frontArchGeo = createOverfenderGeometry(0.36, 0.42, 0.26, -0.1, Math.PI + 0.1, 28);
    const rearArchGeo = createOverfenderGeometry(0.378, 0.452, 0.29, -0.1, Math.PI + 0.1, 28);
    for (const side of [1, -1]) {
      const grp = side > 0 ? this.fendersLeftGroup : this.fendersRightGroup;
      const fArch = new THREE.Mesh(frontArchGeo, this.paintMat);
      fArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      fArch.position.set(side * 0.67, 0.34, 1.28);
      fArch.castShadow = true;
      grp.add(fArch);

      // GT2 RS carbon front fender top vents with individual louvers!
      const fenderVent = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.3), this.matteBlackMat);
      fenderVent.position.set(side * 0.72, 0.752, 1.25);
      fenderVent.rotation.z = -side * 0.16;
      grp.add(fenderVent);
      for (let lv = 0; lv < 5; lv++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.012, 0.026), this.carbonMat);
        blade.position.set(side * 0.722, 0.762, 1.15 + lv * 0.052);
        blade.rotation.set(-0.32, 0, -side * 0.16);
        grp.add(blade);
      }

      const rArch = new THREE.Mesh(rearArchGeo, this.paintMat);
      rArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      rArch.position.set(side * 0.69, 0.355, -1.22);
      rArch.castShadow = true;
      grp.add(rArch);

      // Deep recessed RS side intercooler air scoop tucked flush into rear hip
      this.addRecessedIntake(grp, {
        width: 0.4,
        height: 0.27,
        depth: 0.12,
        position: [side * 0.88, 0.54, -0.78],
        rotation: [0, side * (Math.PI / 2 - 0.12), 0],
        frameMat: this.carbonMat,
        showCore: true,
        horizontalBlade: true,
        bladeMat: this.carbonMat,
      });

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.055, 1.72), this.carbonMat);
      skirt.position.set(side * 0.86, 0.2, 0.02);
      skirt.castShadow = true;
      grp.add(skirt);
    }

    // 6. Iconic Porsche 911 Oval 3-Layer 4-Point PDLS Headlights + Recessed Massive Front Intakes
    const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.036, 0.38), this.carbonMat);
    frontSplitter.position.set(0, 0.185, 2.15);
    frontSplitter.castShadow = true;
    this.frontFasciaGroup.add(frontSplitter);

    this.addRecessedIntake(this.frontFasciaGroup, {
      width: 0.86,
      height: 0.22,
      depth: 0.14,
      position: [0, 0.31, 2.2],
      frameMat: this.carbonMat,
      showCore: true,
      horizontalBlade: true,
      bladeMat: this.glossBlackMat,
    });

    for (const side of [-1, 1]) {
      this.addRecessedIntake(this.frontFasciaGroup, {
        width: 0.42,
        height: 0.22,
        depth: 0.13,
        position: [side * 0.61, 0.31, 2.13],
        rotation: [0, side * 0.24, 0],
        frameMat: this.carbonMat,
        showCore: true,
        horizontalBlade: true,
        bladeMat: this.glossBlackMat,
      });

      // Oval 3-Layer 911 Headlight Pod (Gloss Black Bucket + Chrome Ring + 4-Point PDLS + Clear Glass Dome!)
      const hlPod = new THREE.Group();
      hlPod.userData.interactiveZone = 'front';
      hlPod.position.set(side * 0.64, 0.645, 1.88);
      hlPod.rotation.set(0.46, side * 0.18, -side * 0.12);

      const housing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125, 0.138, 0.08, 24),
        this.glossBlackMat
      );
      housing.scale.set(0.88, 1, 1.38);
      hlPod.add(housing);

      const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.01, 10, 28), this.chromeMat);
      bezelRing.rotation.x = Math.PI / 2;
      bezelRing.scale.set(0.88, 1.38, 1);
      bezelRing.position.y = 0.038;
      hlPod.add(bezelRing);

      const projShroud = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 10, 22), this.chromeMat);
      projShroud.rotation.x = Math.PI / 2;
      projShroud.position.y = 0.032;
      hlPod.add(projShroud);

      const mainLens = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 12), this.projectorCoreMat);
      mainLens.position.set(0, 0.026, 0);
      mainLens.userData.keepInXRay = true;
      hlPod.add(mainLens);

      for (const [dx, dz] of [
        [-0.055, 0.065],
        [0.055, 0.065],
        [-0.055, -0.065],
        [0.055, -0.065],
      ]) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 10), this.drlMat);
        dot.position.set(dx, 0.042, dz);
        dot.userData.keepInXRay = true;
        dot.userData.skipCadEdges = true;
        hlPod.add(dot);
      }

      // Clear curved glass headlight bubble dome
      const glassBubble = new THREE.Mesh(
        new THREE.SphereGeometry(0.124, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
        this.clearLensMat
      );
      glassBubble.scale.set(0.88, 0.42, 1.38);
      glassBubble.position.y = 0.032;
      glassBubble.userData.skipCadEdges = true;
      hlPod.add(glassBubble);

      this.bodyShellGroup.add(hlPod);
    }

    // 7. Sleek 991.2 3D Multi-Layer LED Taillights + Recessed Rear Cooling Vent & Carbon Diffuser
    for (const side of [-1, 1]) {
      const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.095, 0.07), this.glossBlackMat);
      tailHousing.position.set(side * 0.56, 0.72, -2.23);
      tailHousing.rotation.y = -side * 0.12;
      this.rearDiffuserGroup.add(tailHousing);

      const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.032, 0.048), this.brakeLightMat);
      tailBar.position.set(side * 0.56, 0.72, -2.25);
      tailBar.rotation.y = -side * 0.12;
      tailBar.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(tailBar);

      const tailInner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.016, 0.04), this.brakeCoreMat);
      tailInner.position.set(side * 0.56, 0.72, -2.265);
      tailInner.rotation.y = -side * 0.12;
      tailInner.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(tailInner);

      const tailLens = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.09, 0.022), this.clearLensMat);
      tailLens.position.set(side * 0.56, 0.72, -2.275);
      tailLens.rotation.y = -side * 0.12;
      tailLens.userData.skipCadEdges = true;
      this.rearDiffuserGroup.add(tailLens);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.18, 0.26), this.carbonMat);
    diffuser.position.set(0, 0.26, -2.18);
    this.rearDiffuserGroup.add(diffuser);
    for (const fx of [-0.52, -0.26, 0, 0.26, 0.52]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.16, 0.32), this.carbonMat);
      fin.position.set(fx, 0.23, -2.21);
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
