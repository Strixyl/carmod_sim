import * as THREE from 'three';
import {
  buildSymmetricLoft,
  createOverfenderGeometry,
  createPipeMesh,
  ZStation,
} from '../shared/geometryUtils';
import { ProceduralSupercarBase, SupercarLayoutConfig } from '../shared/ProceduralSupercarBase';
import { CalloutAnchorSpec, PaintOption, TrimOption } from '../types';

const FERRARI_LAYOUT: SupercarLayoutConfig = {
  doorStyle: 'conventional',
  engineLayout: 'mid',
  isLhd: true,
  wheelSpecs: [
    { x: 0.87, z: 1.34, width: 0.265, radius: 0.338, camber: -0.036, isFront: true, isLeft: true },
    { x: -0.87, z: 1.34, width: 0.265, radius: 0.338, camber: 0.036, isFront: true, isLeft: false },
    { x: 0.89, z: -1.31, width: 0.325, radius: 0.354, camber: -0.048, isFront: false, isLeft: true },
    { x: -0.89, z: -1.31, width: 0.325, radius: 0.354, camber: 0.048, isFront: false, isLeft: false },
  ],
  cockpitZOffset: 0.2,
  cockpitYOffset: -0.03,
  wingZ: -2.18,
  wingY: 0.98,
  wingSpan: 1.84,
  // Signature Ferrari 488 Pista wide twin titanium exhaust cannons!
  exhaustPositions: [
    [0.54, 0.36, -2.31],
    [-0.54, 0.36, -2.31],
  ],
  headlightBeamX: 0.68,
  headlightBeamY: 0.62,
  headlightBeamZ: 2.24,
  hoodHingePos: [0, 0.95, -0.52],
  hoodOpenAxisAngle: 0.72, // Rear Lexan engine cover opens up to reveal red-crinkle F154 V8!
  doorHingePos: [0.86, 0.56, 0.76],
  frontPlatePos: [0, 0.28, 2.305],
  rearPlatePos: [0, 0.44, -2.295],
  defaultPlateHeader: 'MARANELLO',
  defaultPlateCode: '488 PISTA',
  engineAccentHex: 0xdc141e,
};

export class Ferrari488PistaModel extends ProceduralSupercarBase {
  constructor(initialPaint: PaintOption, initialTrim: TrimOption) {
    super(FERRARI_LAYOUT, initialPaint, initialTrim);
    this.root.name = 'ferrari488PistaRoot';
  }

  protected buildBodyAndExterior(): void {
    // 1. Sensual Italian Mid-Engine Pininfarina/Centro Stile Body Loft
    const stations: ZStation[] = [
      {
        z: -2.29,
        profile: [
          [0.0, 0.24],
          [0.7, 0.25],
          [0.95, 0.45],
          [0.96, 0.76],
          [0.84, 0.92],
          [0.0, 0.9],
        ],
      },
      {
        z: -1.35,
        profile: [
          [0.0, 0.18],
          [0.8, 0.19],
          [1.0, 0.44],
          [1.0, 0.78],
          [0.88, 0.96],
          [0.0, 0.95],
        ],
      },
      {
        z: -0.25,
        profile: [
          [0.0, 0.17],
          [0.78, 0.18],
          [0.92, 0.43],
          [0.92, 0.75],
          [0.8, 0.9],
          [0.0, 0.89],
        ],
      },
      {
        z: 0.85,
        profile: [
          [0.0, 0.17],
          [0.78, 0.18],
          [0.95, 0.42],
          [0.94, 0.7],
          [0.8, 0.82],
          [0.0, 0.76],
        ],
      },
      {
        z: 1.75,
        profile: [
          [0.0, 0.18],
          [0.7, 0.19],
          [0.9, 0.37],
          [0.88, 0.58],
          [0.7, 0.65],
          [0.0, 0.54],
        ],
      },
      {
        z: 2.3,
        profile: [
          [0.0, 0.19],
          [0.54, 0.2],
          [0.74, 0.31],
          [0.68, 0.45],
          [0.46, 0.49],
          [0.0, 0.44],
        ],
      },
    ];
    const body = new THREE.Mesh(buildSymmetricLoft(stations, 56), this.paintMat);
    body.castShadow = true;
    body.receiveShadow = true;
    this.bodyShellGroup.add(body);

    // 2. Sculpted Mid-Engine Canopy + Pista Central Racing Livery Stripe!
    const cabinStations: ZStation[] = [
      {
        z: -0.78,
        profile: [
          [0.0, 0.94],
          [0.62, 0.94],
          [0.5, 1.13],
          [0.0, 1.16],
        ],
      },
      {
        z: 0.16,
        profile: [
          [0.0, 0.89],
          [0.7, 0.9],
          [0.55, 1.18],
          [0.0, 1.21],
        ],
      },
      {
        z: 1.05,
        profile: [
          [0.0, 0.74],
          [0.68, 0.75],
          [0.58, 0.83],
          [0.0, 0.84],
        ],
      },
    ];
    const glass = new THREE.Mesh(buildSymmetricLoft(cabinStations, 42), this.glassMat);
    this.roofGlassGroup.add(glass);

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.036, 0.94), this.roofMat);
    roofCap.position.set(0, 1.19, -0.14);
    roofCap.castShadow = true;
    this.roofGlassGroup.add(roofCap);

    // Signature 488 Pista F1 S-Duct Recessed Nose Channel + Silver/Blue Center Livery Stripe!
    const sDuctCavity = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.56), this.carbonMat);
    sDuctCavity.position.set(0, 0.54, 1.88);
    sDuctCavity.rotation.x = 0.24;
    this.bodyShellGroup.add(sDuctCavity);

    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.65,
      roughness: 0.22,
    });
    const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.72), stripeMat);
    noseStripe.position.set(0, 0.68, 1.38);
    noseStripe.rotation.x = 0.18;
    this.bodyShellGroup.add(noseStripe);

    const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.96), stripeMat);
    roofStripe.position.set(0, 1.212, -0.14);
    this.roofGlassGroup.add(roofStripe);

    // 3. Articulated Clear Lexan Rear Engine Deck (in hoodPivot!) with Flying Buttresses
    for (const side of [-1, 1]) {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.28), this.paintMat);
      buttress.position.set(side * 0.54, 0.0, -0.68);
      buttress.rotation.x = 0.06;
      this.hoodPivot.add(buttress);
    }
    const lexan = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.018, 1.24), this.glassMat);
    lexan.position.set(0, 0.01, -0.68);
    lexan.rotation.x = 0.06;
    this.hoodPivot.add(lexan);

    // 4. Sculpted Doors + Scalloped Side Intercooler Air Scoops
    for (const side of [1, -1]) {
      const pivot = side > 0 ? this.doorPivotL : this.doorPivotR;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 1.18), this.paintMat);
      door.position.set(side * 0.03, 0.02, -0.59);
      door.castShadow = true;
      pivot.add(door);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.085, 0.13), this.paintMat);
      mirror.position.set(side * 0.19, 0.26, -0.14);
      pivot.add(mirror);
    }

    const fArchGeo = createOverfenderGeometry(0.362, 0.46, 0.1, -0.1, Math.PI + 0.1, 28);
    const rArchGeo = createOverfenderGeometry(0.38, 0.495, 0.14, -0.1, Math.PI + 0.1, 28);
    for (const side of [1, -1]) {
      const grp = side > 0 ? this.fendersLeftGroup : this.fendersRightGroup;
      const fArch = new THREE.Mesh(fArchGeo, this.paintMat);
      fArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      fArch.position.set(side * 0.86, 0.338, 1.34);
      grp.add(fArch);

      const rArch = new THREE.Mesh(rArchGeo, this.paintMat);
      rArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      rArch.position.set(side * 0.88, 0.354, -1.31);
      grp.add(rArch);

      // Iconic Ferrari 488 split side intercooler intake scoop
      const sideScoop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.56), this.carbonMat);
      sideScoop.position.set(side * 0.94, 0.56, -0.58);
      grp.add(sideScoop);

      const divider = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.48), this.paintMat);
      divider.position.set(side * 0.95, 0.56, -0.58);
      grp.add(divider);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.052, 1.84), this.carbonMat);
      skirt.position.set(side * 0.9, 0.185, 0.02);
      grp.add(skirt);
    }

    // 5. F1 Front Wing Splitter + Swept Vertical Boomerang Ferrari LED Headlights!
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.036, 0.38), this.carbonMat);
    splitter.position.set(0, 0.185, 2.2);
    splitter.castShadow = true;
    this.frontFasciaGroup.add(splitter);

    for (const side of [-1, 1]) {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.09), this.honeycombMat);
      intake.position.set(side * 0.58, 0.3, 2.22);
      intake.rotation.y = side * 0.22;
      this.frontFasciaGroup.add(intake);

      // Iconic vertical swept Ferrari boomerang headlight!
      const hl = new THREE.Group();
      hl.userData.interactiveZone = 'front';
      hl.position.set(side * 0.67, 0.615, 1.82);
      hl.rotation.set(0.32, side * 0.16, -side * 0.18);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.06, 0.52), this.darkTrimMat);
      hl.add(housing);

      const drlStrip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.46), this.drlMat);
      drlStrip.position.set(side * 0.04, 0.035, 0);
      drlStrip.userData.keepInXRay = true;
      hl.add(drlStrip);

      const proj = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), this.projectorCoreMat);
      proj.position.set(-side * 0.02, 0.03, 0.1);
      proj.userData.keepInXRay = true;
      hl.add(proj);
      this.bodyShellGroup.add(hl);
    }

    // 6. Iconic Twin Ferrari Round Halo LED Taillights + Huge Rear Vent Mesh & F1 Diffuser!
    const rearVent = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.3, 0.06), this.honeycombMat);
    rearVent.position.set(0, 0.68, -2.28);
    this.rearDiffuserGroup.add(rearVent);

    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.095, 0.02, 14, 32),
        this.brakeLightMat
      );
      ring.position.set(side * 0.64, 0.72, -2.305);
      ring.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(ring);

      const innerCore = new THREE.Mesh(
        new THREE.CircleGeometry(0.056, 20),
        this.brakeCoreMat
      );
      innerCore.rotation.y = Math.PI;
      innerCore.position.set(side * 0.64, 0.72, -2.302);
      innerCore.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(innerCore);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.24, 0.26), this.carbonMat);
    diffuser.position.set(0, 0.26, -2.26);
    this.rearDiffuserGroup.add(diffuser);
    for (const fx of [-0.66, -0.33, 0, 0.33, 0.66]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.2, 0.34), this.carbonMat);
      fin.position.set(fx, 0.23, -2.29);
      this.rearDiffuserGroup.add(fin);
    }
  }

  protected buildEngineBay(): void {
    // Mid-mounted 3.9L Twin-Turbo F154CD Flat-Plane V8 with Iconic Ferrari Red Crinkle Plenums!
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.3, 0.78), this.castAlumMat);
    block.position.set(0, 0.46, -1.12);
    this.engineGroup.add(block);

    for (const side of [-1, 1]) {
      // Iconic Ferrari red crinkle-coat twin intake plenums visible through Lexan glass!
      const redPlenum = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.74), this.engineAccentMat);
      redPlenum.position.set(side * 0.22, 0.68, -1.12);
      redPlenum.rotation.z = -side * 0.22;
      this.engineGroup.add(redPlenum);

      // Brushed silver Ferrari script rib along each red plenum
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.66), this.polishedAlumMat);
      rib.position.set(side * 0.23, 0.76, -1.12);
      this.engineGroup.add(rib);

      // Twin IHI ball-bearing turbos + Inconel headers
      const turbo = new THREE.Mesh(
        new THREE.TorusGeometry(0.072, 0.034, 12, 20),
        this.polishedAlumMat
      );
      turbo.position.set(side * 0.34, 0.56, -1.62);
      this.engineGroup.add(turbo);

      const header = createPipeMesh(
        [
          new THREE.Vector3(side * 0.34, 0.56, -1.62),
          new THREE.Vector3(side * 0.48, 0.44, -1.94),
          new THREE.Vector3(side * 0.54, 0.36, -2.26),
        ],
        0.028,
        this.titaniumMat,
        14,
        8
      );
      this.engineGroup.add(header);
    }

    const carbonAirbox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.58), this.carbonMat);
    carbonAirbox.position.set(0, 0.7, -1.18);
    this.engineGroup.add(carbonAirbox);
  }

  protected getCustomCalloutSpecs(): CalloutAnchorSpec[] {
    return [
      {
        id: 'engine',
        label: '3.9L TWIN-TURBO F154CD V8',
        detail: '710 HP @ 8,000 RPM · Red Crinkle Plenums & Inconel Headers',
        object: this.engineGroup,
        localOffset: new THREE.Vector3(0, 0.78, -1.12),
      },
      {
        id: 'front',
        label: 'F1 S-DUCT AERO NOSE',
        detail: 'Formula 1 Front Downforce Duct & Boomerang LED Lights',
        object: this.frontFasciaGroup,
        localOffset: new THREE.Vector3(0, 0.54, 2.05),
      },
      {
        id: 'rear',
        label: 'ROUND HALO LED & F1 DIFFUSER',
        detail: 'Twin Titanium Exhaust Cannons & Blown Rear Diffuser',
        object: this.rearDiffuserGroup,
        localOffset: new THREE.Vector3(0.62, 0.72, -2.3),
      },
      {
        id: 'wing',
        label: 'CORSE CLIENTI CARBON AERO',
        detail: 'High-Downforce Carbon Rear Airfoil & Blown Spoiler',
        object: this.rearWingAssemblyGroup,
        localOffset: new THREE.Vector3(0, 1.12, -2.18),
      },
      {
        id: 'wheels',
        label: 'CARBON-FIBER FORGED RIMS',
        detail: '20" Lightweight Carbon Wheels & CCM Ceramic Brakes',
        object: this.wheels[0].knuckle,
        localOffset: new THREE.Vector3(0.18, 0.12, 0),
      },
    ];
  }
}
