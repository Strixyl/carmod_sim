import * as THREE from 'three';
import {
  buildSymmetricLoft,
  createOverfenderGeometry,
  createPipeMesh,
  ZStation,
} from '../shared/geometryUtils';
import { ProceduralSupercarBase, SupercarLayoutConfig } from '../shared/ProceduralSupercarBase';
import { CalloutAnchorSpec, PaintOption, TrimOption } from '../types';

const RCF_LAYOUT: SupercarLayoutConfig = {
  doorStyle: 'conventional',
  engineLayout: 'front',
  isLhd: false,
  wheelSpecs: [
    { x: 0.835, z: 1.38, width: 0.265, radius: 0.34, camber: -0.032, isFront: true, isLeft: true },
    { x: -0.835, z: 1.38, width: 0.265, radius: 0.34, camber: 0.032, isFront: true, isLeft: false },
    { x: 0.855, z: -1.35, width: 0.295, radius: 0.348, camber: -0.044, isFront: false, isLeft: true },
    { x: -0.855, z: -1.35, width: 0.295, radius: 0.348, camber: 0.044, isFront: false, isLeft: false },
  ],
  cockpitZOffset: -0.05,
  cockpitYOffset: 0.04,
  wingZ: -2.14,
  wingY: 1.08,
  wingSpan: 1.72,
  // Signature Lexus F stacked diagonal quad titanium exhaust tips!
  exhaustPositions: [
    [0.54, 0.3, -2.35],
    [0.64, 0.38, -2.33],
    [-0.54, 0.3, -2.35],
    [-0.64, 0.38, -2.33],
  ],
  headlightBeamX: 0.68,
  headlightBeamY: 0.65,
  headlightBeamZ: 2.28,
  hoodHingePos: [0, 0.9, 0.82],
  hoodOpenAxisAngle: -0.76, // Front hood opens up to showcase the 5.0L 2UR-GSE V8!
  doorHingePos: [0.85, 0.58, 0.72],
  frontPlatePos: [0, 0.38, 2.385],
  rearPlatePos: [0, 0.56, -2.345],
  defaultPlateHeader: 'FUJI 300',
  defaultPlateCode: 'RC-F V8',
  engineAccentHex: 0x1d4ed8,
};

export class LexusRcfModel extends ProceduralSupercarBase {
  constructor(initialPaint: PaintOption, initialTrim: TrimOption) {
    super(RCF_LAYOUT, initialPaint, initialTrim);
    this.root.name = 'lexusRcfTrackEditionRoot';
  }

  protected buildBodyAndExterior(): void {
    // 1. Muscular Japanese GT Coupe Lower Body Loft
    const stations: ZStation[] = [
      {
        z: -2.34,
        profile: [
          [0.0, 0.27],
          [0.66, 0.28],
          [0.88, 0.48],
          [0.9, 0.78],
          [0.78, 0.96],
          [0.0, 0.97],
        ],
      },
      {
        z: -1.35,
        profile: [
          [0.0, 0.2],
          [0.76, 0.21],
          [0.94, 0.46],
          [0.95, 0.78],
          [0.84, 0.98],
          [0.0, 0.99],
        ],
      },
      {
        z: 0.0,
        profile: [
          [0.0, 0.19],
          [0.77, 0.2],
          [0.91, 0.46],
          [0.9, 0.78],
          [0.8, 0.94],
          [0.0, 0.93],
        ],
      },
      {
        z: 1.08,
        profile: [
          [0.0, 0.19],
          [0.76, 0.2],
          [0.92, 0.44],
          [0.91, 0.76],
          [0.78, 0.89],
          [0.0, 0.89],
        ],
      },
      {
        z: 1.98,
        profile: [
          [0.0, 0.2],
          [0.66, 0.21],
          [0.85, 0.39],
          [0.84, 0.64],
          [0.68, 0.72],
          [0.0, 0.72],
        ],
      },
      {
        z: 2.36,
        profile: [
          [0.0, 0.21],
          [0.48, 0.22],
          [0.64, 0.36],
          [0.62, 0.56],
          [0.45, 0.62],
          [0.0, 0.62],
        ],
      },
    ];
    const bodyMesh = new THREE.Mesh(buildSymmetricLoft(stations, 54), this.paintMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    this.bodyShellGroup.add(bodyMesh);

    // 2. Sculpted GT Coupe Greenhouse Canopy
    const cabinStations: ZStation[] = [
      {
        z: -1.58,
        profile: [
          [0.0, 0.96],
          [0.62, 0.97],
          [0.54, 1.15],
          [0.0, 1.18],
        ],
      },
      {
        z: -0.42,
        profile: [
          [0.0, 0.95],
          [0.72, 0.96],
          [0.59, 1.32],
          [0.0, 1.35],
        ],
      },
      {
        z: 0.35,
        profile: [
          [0.0, 0.93],
          [0.72, 0.94],
          [0.58, 1.29],
          [0.0, 1.32],
        ],
      },
      {
        z: 0.95,
        profile: [
          [0.0, 0.88],
          [0.7, 0.89],
          [0.62, 0.96],
          [0.0, 0.97],
        ],
      },
    ];
    const glass = new THREE.Mesh(buildSymmetricLoft(cabinStations, 40), this.glassMat);
    this.roofGlassGroup.add(glass);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.04, 1.22), this.roofMat);
    roof.position.set(0, 1.335, -0.08);
    roof.castShadow = true;
    this.roofGlassGroup.add(roof);

    // 3. Articulated Bulging Carbon V8 Power-Dome Hood (in hoodPivot!)
    const hoodSkin = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.042, 1.38), this.carbonMat);
    hoodSkin.position.set(0, -0.07, 0.69);
    hoodSkin.rotation.x = 0.14;
    hoodSkin.castShadow = true;
    this.hoodPivot.add(hoodSkin);

    const powerBulge = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.055, 0.96), this.carbonMat);
    powerBulge.position.set(0, -0.035, 0.65);
    powerBulge.rotation.x = 0.13;
    this.hoodPivot.add(powerBulge);

    const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.24), this.honeycombMat);
    hoodVent.position.set(0, -0.015, 0.86);
    hoodVent.rotation.x = 0.14;
    this.hoodPivot.add(hoodVent);

    // 4. Conventional Sculpted Doors + F-Sport Side Vents & Mirrors
    for (const side of [1, -1]) {
      const pivot = side > 0 ? this.doorPivotL : this.doorPivotR;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 1.3), this.paintMat);
      door.position.set(side * 0.03, 0.02, -0.65);
      door.castShadow = true;
      pivot.add(door);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.095, 0.13), this.carbonMat);
      mirror.position.set(side * 0.17, 0.3, -0.14);
      pivot.add(mirror);
    }

    // 5. F-Sport Fender Arches, Front Brake Extractor Ducts & Carbon Skirts
    const archGeo = createOverfenderGeometry(0.365, 0.46, 0.1, -0.1, Math.PI + 0.1, 26);
    for (const side of [1, -1]) {
      const grp = side > 0 ? this.fendersLeftGroup : this.fendersRightGroup;
      const fArch = new THREE.Mesh(archGeo, this.paintMat);
      fArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      fArch.position.set(side * 0.84, 0.34, 1.38);
      grp.add(fArch);

      const rArch = new THREE.Mesh(archGeo, this.paintMat);
      rArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      rArch.position.set(side * 0.86, 0.348, -1.35);
      grp.add(rArch);

      // Signature Lexus F vertical side-fender air extractor vent
      const fVent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.14), this.matteBlackMat);
      fVent.position.set(side * 0.91, 0.52, 0.88);
      grp.add(fVent);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 1.84), this.carbonMat);
      skirt.position.set(side * 0.88, 0.2, 0.02);
      grp.add(skirt);
    }

    // 6. Unmistakable Lexus Spindle Honeycomb Grille + Razor L-Swoosh LED DRLs!
    const spindleShape = new THREE.Shape();
    spindleShape.moveTo(-0.46, 0.24);
    spindleShape.lineTo(0.46, 0.24);
    spindleShape.lineTo(0.34, 0.04);
    spindleShape.lineTo(0.52, -0.22);
    spindleShape.lineTo(-0.52, -0.22);
    spindleShape.lineTo(-0.34, 0.04);
    spindleShape.closePath();

    const spindleGeo = new THREE.ExtrudeGeometry(spindleShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.016,
      bevelSegments: 2,
    });
    const spindleFrame = new THREE.Mesh(spindleGeo, this.darkTrimMat);
    spindleFrame.position.set(0, 0.44, 2.31);
    this.frontFasciaGroup.add(spindleFrame);

    const spindleMesh = new THREE.Mesh(
      new THREE.ShapeGeometry(spindleShape),
      this.honeycombMat
    );
    spindleMesh.position.set(0, 0.44, 2.38);
    spindleMesh.scale.set(0.92, 0.92, 1);
    this.frontFasciaGroup.add(spindleMesh);

    const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.036, 0.34), this.carbonMat);
    frontSplitter.position.set(0, 0.19, 2.28);
    this.frontFasciaGroup.add(frontSplitter);

    for (const side of [-1, 1]) {
      const hl = new THREE.Group();
      hl.userData.interactiveZone = 'front';
      hl.position.set(side * 0.65, 0.66, 2.16);
      hl.rotation.y = side * 0.28;

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.24), this.darkTrimMat);
      hl.add(housing);

      // Triple-beam stacked LED projectors
      for (let i = 0; i < 3; i++) {
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), this.projectorCoreMat);
        core.position.set(side * (-0.08 + i * 0.075), 0.015, 0.11);
        core.userData.keepInXRay = true;
        hl.add(core);
      }

      // Iconic Lexus Nike-Swoosh L-DRL checkmark!
      const swooshA = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.018, 0.025), this.drlMat);
      swooshA.position.set(0, -0.042, 0.125);
      swooshA.rotation.z = side * 0.16;
      swooshA.userData.keepInXRay = true;
      hl.add(swooshA);

      const swooshB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.025), this.drlMat);
      swooshB.position.set(-side * 0.11, -0.018, 0.125);
      swooshB.rotation.z = -side * 0.62;
      swooshB.userData.keepInXRay = true;
      hl.add(swooshB);

      this.bodyShellGroup.add(hl);
    }

    // 7. Signature L-Motif LED Taillights + Carbon Rear Diffuser
    for (const side of [-1, 1]) {
      const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.08), this.darkTrimMat);
      tailHousing.position.set(side * 0.6, 0.77, -2.33);
      tailHousing.rotation.y = -side * 0.14;
      this.rearDiffuserGroup.add(tailHousing);

      const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.026, 0.04), this.brakeLightMat);
      lUpper.position.set(side * 0.6, 0.8, -2.36);
      lUpper.rotation.y = -side * 0.14;
      lUpper.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(lUpper);

      const lLower = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.04), this.brakeCoreMat);
      lLower.position.set(side * 0.56, 0.74, -2.36);
      lLower.rotation.y = -side * 0.14;
      lLower.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(lLower);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.2, 0.22), this.carbonMat);
    diffuser.position.set(0, 0.28, -2.3);
    this.rearDiffuserGroup.add(diffuser);
  }

  protected buildEngineBay(): void {
    // Front-mounted 5.0L Naturally Aspirated 2UR-GSE V8 (Yamaha-tuned ribbed plenum + F-Blue cover!)
    const v8Block = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.78), this.castAlumMat);
    v8Block.position.set(0, 0.46, 1.38);
    this.engineGroup.add(v8Block);

    // Signature Yamaha/Lexus F central ribbed intake surge tank + F-Blue beauty cover
    const surgeTank = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.64), this.polishedAlumMat);
    surgeTank.position.set(0, 0.7, 1.38);
    this.engineGroup.add(surgeTank);

    const blueAccent = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.52), this.engineAccentMat);
    blueAccent.position.set(0, 0.78, 1.38);
    this.engineGroup.add(blueAccent);

    for (const side of [-1, 1]) {
      const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.72), this.darkTrimMat);
      valveCover.position.set(side * 0.32, 0.62, 1.38);
      valveCover.rotation.z = -side * 0.42;
      this.engineGroup.add(valveCover);

      const header = createPipeMesh(
        [
          new THREE.Vector3(side * 0.36, 0.52, 1.56),
          new THREE.Vector3(side * 0.44, 0.42, 1.2),
          new THREE.Vector3(side * 0.32, 0.32, 0.85),
        ],
        0.026,
        this.titaniumMat,
        14,
        8
      );
      this.engineGroup.add(header);
    }
  }

  protected getCustomCalloutSpecs(): CalloutAnchorSpec[] {
    return [
      {
        id: 'engine',
        label: '5.0L NA 2UR-GSE V8',
        detail: 'Yamaha-Tuned Cylinder Heads · Titanium Valves · 7,350 RPM',
        object: this.engineGroup,
        localOffset: new THREE.Vector3(0, 0.8, 1.38),
      },
      {
        id: 'front',
        label: 'LEXUS SPINDLE GRILLE & L-DRL',
        detail: 'Triple-Beam LED Projectors & Front Carbon Splitter',
        object: this.frontFasciaGroup,
        localOffset: new THREE.Vector3(0, 0.5, 2.34),
      },
      {
        id: 'exhaust',
        label: 'STACKED QUAD TITANIUM PIPES',
        detail: 'Iconic Diagonal Lexus F Exhaust & Carbon Diffuser',
        object: this.rearDiffuserGroup,
        localOffset: new THREE.Vector3(0.58, 0.36, -2.35),
      },
      {
        id: 'wing',
        label: 'TRACK EDITION CFRP WING',
        detail: 'Fuji Speedway High-Downforce Carbon Airfoil',
        object: this.rearWingAssemblyGroup,
        localOffset: new THREE.Vector3(0, 1.18, -2.14),
      },
      {
        id: 'wheels',
        label: 'BBS FORGED WHEELS & BREMBO',
        detail: 'Carbon-Ceramic Rotors & Torque Vectoring Rear Diff',
        object: this.wheels[0].knuckle,
        localOffset: new THREE.Vector3(0.18, 0.12, 0),
      },
    ];
  }
}
