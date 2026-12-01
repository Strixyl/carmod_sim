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
    // 1. Muscular Japanese GT Coupe Body Loft (14 stations: pinched wheel wells, tucked door bay & razor beltline crease!)
    const stations: ZStation[] = [
      { z: -2.34, profile: [[0.0, 0.27], [0.66, 0.28], [0.88, 0.48], [0.90, 0.78], [0.78, 0.96], [0.0, 0.97]] },
      { z: -1.84, profile: [[0.0, 0.21], [0.75, 0.22], [0.93, 0.46], [0.94, 0.78], [0.84, 0.98], [0.0, 0.99]] },
      // Rear wheel well pinch (z = -1.35): lower well recessed, upper rear quarter bridges cleanly over wheel!
      { z: -1.68, profile: [[0.0, 0.20], [0.60, 0.21], [0.62, 0.46], [0.91, 0.78], [0.85, 0.98], [0.0, 0.99]] },
      { z: -1.35, profile: [[0.0, 0.20], [0.58, 0.21], [0.60, 0.46], [0.92, 0.78], [0.86, 0.985], [0.0, 0.99]] },
      { z: -1.00, profile: [[0.0, 0.20], [0.62, 0.21], [0.65, 0.46], [0.91, 0.78], [0.84, 0.97], [0.0, 0.97]] },
      // Sculpted rear quarter & subtly tucked door bay
      { z: -0.72, profile: [[0.0, 0.19], [0.77, 0.20], [0.91, 0.46], [0.90, 0.78], [0.81, 0.95], [0.0, 0.95]] },
      { z: -0.22, profile: [[0.0, 0.19], [0.75, 0.20], [0.78, 0.41], [0.78, 0.72], [0.79, 0.93], [0.0, 0.92]] },
      { z: 0.48, profile: [[0.0, 0.19], [0.75, 0.20], [0.78, 0.41], [0.78, 0.71], [0.79, 0.91], [0.0, 0.90]] },
      { z: 0.86, profile: [[0.0, 0.19], [0.76, 0.20], [0.91, 0.45], [0.90, 0.76], [0.79, 0.89], [0.0, 0.89]] },
      // Front wheel well pinch (z = +1.38): front GT fender bridges smoothly over tire!
      { z: 1.06, profile: [[0.0, 0.19], [0.58, 0.20], [0.59, 0.44], [0.89, 0.75], [0.78, 0.86], [0.0, 0.86]] },
      { z: 1.38, profile: [[0.0, 0.19], [0.56, 0.20], [0.58, 0.44], [0.90, 0.74], [0.77, 0.82], [0.0, 0.82]] },
      { z: 1.72, profile: [[0.0, 0.20], [0.61, 0.21], [0.65, 0.42], [0.87, 0.69], [0.73, 0.77], [0.0, 0.76]] },
      { z: 1.98, profile: [[0.0, 0.20], [0.66, 0.21], [0.85, 0.39], [0.84, 0.64], [0.68, 0.72], [0.0, 0.72]] },
      { z: 2.36, profile: [[0.0, 0.21], [0.48, 0.22], [0.64, 0.36], [0.62, 0.56], [0.45, 0.62], [0.0, 0.62]] },
    ];
    const bodyMesh = new THREE.Mesh(
      buildSymmetricLoft(stations, 88, { creaseIndices: [4] }),
      this.paintMat
    );
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    this.bodyShellGroup.add(bodyMesh);

    for (const side of [-1, 1]) {
      this.bodyShellGroup.add(
        createPanelShutlineMesh(
          [
            new THREE.Vector3(side * 0.66, 0.875, 0.90),
            new THREE.Vector3(side * 0.64, 0.79, 1.48),
            new THREE.Vector3(side * 0.54, 0.68, 2.08),
          ],
          this.shutlineMat,
          0.0042,
          14
        )
      );
    }

    // 2. Sculpted GT Coupe Greenhouse Canopy + Contoured Roof, Pillars & Wipers
    const cabinStations: ZStation[] = [
      { z: -1.58, profile: [[0.0, 0.96], [0.62, 0.97], [0.54, 1.15], [0.0, 1.18]] },
      { z: -0.42, profile: [[0.0, 0.95], [0.72, 0.96], [0.59, 1.32], [0.0, 1.35]] },
      { z: 0.35, profile: [[0.0, 0.93], [0.72, 0.94], [0.58, 1.29], [0.0, 1.32]] },
      { z: 0.95, profile: [[0.0, 0.88], [0.7, 0.89], [0.62, 0.96], [0.0, 0.97]] },
    ];
    const glass = new THREE.Mesh(buildSymmetricLoft(cabinStations, 40), this.glassMat);
    this.roofGlassGroup.add(glass);

    this.addGreenhouseDetails({
      roofStations: [
        { z: -0.92, profile: [[0, 1.25], [0.55, 1.235], [0.53, 1.26], [0, 1.28]] },
        { z: -0.18, profile: [[0, 1.322], [0.57, 1.308], [0.55, 1.335], [0, 1.358]] },
        { z: 0.36, profile: [[0, 1.292], [0.56, 1.28], [0.54, 1.305], [0, 1.325]] },
      ],
      aPillar: [
        new THREE.Vector3(0.64, 0.93, 0.94),
        new THREE.Vector3(0.61, 1.13, 0.64),
        new THREE.Vector3(0.56, 1.3, 0.34),
      ],
      cPillar: [
        new THREE.Vector3(0.56, 1.26, -0.88),
        new THREE.Vector3(0.59, 1.13, -1.24),
        new THREE.Vector3(0.62, 0.99, -1.56),
      ],
      wiperY: 0.91,
      wiperZ: 0.92,
    });

    // 3. Articulated Sculpted Carbon V8 Power-Dome Hood (in hoodPivot!) with Recessed Heat Extractor Vent
    const hoodStations: ZStation[] = [
      { z: 0.02, profile: [[0, -0.02], [0.64, -0.03], [0.68, -0.002], [0.34, 0.024], [0, 0.03]] },
      { z: 0.65, profile: [[0, -0.095], [0.62, -0.105], [0.66, -0.075], [0.32, -0.042], [0, -0.032]] },
      { z: 1.36, profile: [[0, -0.22], [0.46, -0.225], [0.50, -0.198], [0.24, -0.175], [0, -0.17]] },
    ];
    const hoodSkin = new THREE.Mesh(buildSymmetricLoft(hoodStations, 24), this.carbonMat);
    hoodSkin.castShadow = true;
    hoodSkin.receiveShadow = true;
    this.hoodPivot.add(hoodSkin);

    this.addRecessedIntake(this.hoodPivot, {
      width: 0.42,
      height: 0.22,
      depth: 0.06,
      position: [0, -0.068, 0.86],
      rotation: [-Math.PI / 2 + 0.16, 0, 0],
      frameMat: this.glossBlackMat,
      showCore: false,
    });

    // 4. Sculpted Doors + Aerodynamic Teardrop Carbon Side Mirrors
    for (const side of [1, -1] as const) {
      this.addSculptedDoor(side, {
        length: 1.3,
        height: 0.5,
        bulge: 0.052,
        yOffset: 0.02,
        mirrorY: 0.28,
        mirrorZ: -0.18,
      });
    }

    // 5. Integrated Flush F-Sport Fender Arches, Recessed Vertical Brake Extractor Ducts & Carbon Skirts
    const fArchGeo = createOverfenderGeometry(0.362, 0.425, 0.26, -0.1, Math.PI + 0.1, 28);
    const rArchGeo = createOverfenderGeometry(0.37, 0.435, 0.27, -0.1, Math.PI + 0.1, 28);
    for (const side of [1, -1]) {
      const grp = side > 0 ? this.fendersLeftGroup : this.fendersRightGroup;
      const fArch = new THREE.Mesh(fArchGeo, this.paintMat);
      fArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      fArch.position.set(side * 0.67, 0.34, 1.38);
      fArch.castShadow = true;
      grp.add(fArch);

      const rArch = new THREE.Mesh(rArchGeo, this.paintMat);
      rArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      rArch.position.set(side * 0.69, 0.348, -1.35);
      rArch.castShadow = true;
      grp.add(rArch);

      // Recessed signature Lexus F vertical side-fender air extractor vent
      this.addRecessedIntake(grp, {
        width: 0.14,
        height: 0.34,
        depth: 0.08,
        position: [side * 0.915, 0.52, 0.88],
        rotation: [0, side * Math.PI / 2, 0],
        frameMat: this.glossBlackMat,
        showCore: false,
      });

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 1.84), this.carbonMat);
      skirt.position.set(side * 0.88, 0.2, 0.02);
      skirt.castShadow = true;
      grp.add(skirt);
    }

    // 6. Deep Multi-Layer Lexus Spindle Honeycomb Grille (Frame + Dark Duct + Brushed Radiator + Alpha Mesh!)
    const spindleShape = new THREE.Shape();
    spindleShape.moveTo(-0.46, 0.24);
    spindleShape.lineTo(0.46, 0.24);
    spindleShape.lineTo(0.34, 0.04);
    spindleShape.lineTo(0.52, -0.22);
    spindleShape.lineTo(-0.52, -0.22);
    spindleShape.lineTo(-0.34, 0.04);
    spindleShape.closePath();

    const spindleHole = new THREE.Path();
    spindleHole.moveTo(-0.41, 0.2);
    spindleHole.lineTo(0.41, 0.2);
    spindleHole.lineTo(0.3, 0.04);
    spindleHole.lineTo(0.47, -0.18);
    spindleHole.lineTo(-0.47, -0.18);
    spindleHole.lineTo(-0.3, 0.04);
    spindleHole.closePath();
    spindleShape.holes.push(spindleHole);

    const spindleGeo = new THREE.ExtrudeGeometry(spindleShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    const spindleFrame = new THREE.Mesh(spindleGeo, this.glossBlackMat);
    spindleFrame.position.set(0, 0.44, 2.3);
    this.frontFasciaGroup.add(spindleFrame);

    // Recessed matte cavity + brushed aluminum V8 radiator visible behind alpha-tested spindle mesh!
    const spindleBacking = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.42, 0.14), this.matteBlackMat);
    spindleBacking.position.set(0, 0.44, 2.24);
    this.frontFasciaGroup.add(spindleBacking);

    const v8Radiator = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.34), this.intercoolerMat);
    v8Radiator.position.set(0, 0.44, 2.315);
    v8Radiator.userData.skipCadEdges = true;
    this.frontFasciaGroup.add(v8Radiator);

    const spindleSolidShape = new THREE.Shape();
    spindleSolidShape.moveTo(-0.43, 0.21);
    spindleSolidShape.lineTo(0.43, 0.21);
    spindleSolidShape.lineTo(0.31, 0.04);
    spindleSolidShape.lineTo(0.48, -0.19);
    spindleSolidShape.lineTo(-0.48, -0.19);
    spindleSolidShape.lineTo(-0.31, 0.04);
    spindleSolidShape.closePath();
    const spindleMesh = new THREE.Mesh(new THREE.ShapeGeometry(spindleSolidShape), this.honeycombMat);
    spindleMesh.position.set(0, 0.44, 2.385);
    spindleMesh.userData.skipCadEdges = true;
    this.frontFasciaGroup.add(spindleMesh);

    const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.036, 0.36), this.carbonMat);
    frontSplitter.position.set(0, 0.19, 2.28);
    frontSplitter.castShadow = true;
    this.frontFasciaGroup.add(frontSplitter);

    for (const side of [-1, 1]) {
      // Recessed corner brake-cooling intakes
      this.addRecessedIntake(this.frontFasciaGroup, {
        width: 0.26,
        height: 0.2,
        depth: 0.1,
        position: [side * 0.64, 0.33, 2.24],
        rotation: [0, side * 0.32, 0],
        frameMat: this.carbonMat,
        showCore: true,
      });

      // 3-Layer Optical Lexus Triple-Beam LED + L-Swoosh DRL + Clear Outer Polycarbonate Lens!
      const hl = new THREE.Group();
      hl.userData.interactiveZone = 'front';
      hl.position.set(side * 0.65, 0.66, 2.16);
      hl.rotation.y = side * 0.28;

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.11, 0.24), this.glossBlackMat);
      hl.add(housing);

      const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.075, 0.06), this.matteBlackMat);
      cavity.position.z = 0.095;
      hl.add(cavity);

      for (let i = 0; i < 3; i++) {
        const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 8, 16), this.chromeMat);
        shroud.position.set(side * (-0.08 + i * 0.075), 0.015, 0.116);
        hl.add(shroud);

        const core = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), this.projectorCoreMat);
        core.position.set(side * (-0.08 + i * 0.075), 0.015, 0.11);
        core.userData.keepInXRay = true;
        hl.add(core);
      }

      const swooshA = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.018, 0.025), this.drlMat);
      swooshA.position.set(0, -0.042, 0.122);
      swooshA.rotation.z = side * 0.16;
      swooshA.userData.keepInXRay = true;
      hl.add(swooshA);

      const swooshB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.025), this.drlMat);
      swooshB.position.set(-side * 0.11, -0.018, 0.122);
      swooshB.rotation.z = -side * 0.62;
      swooshB.userData.keepInXRay = true;
      hl.add(swooshB);

      const lensCover = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.105, 0.02), this.clearLensMat);
      lensCover.position.set(0, 0, 0.138);
      lensCover.userData.skipCadEdges = true;
      hl.add(lensCover);

      this.bodyShellGroup.add(hl);
    }

    // 7. Signature Multi-Layer L-Motif LED Taillights + Carbon Rear Diffuser with Aero Fins
    for (const side of [-1, 1]) {
      const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.145, 0.08), this.glossBlackMat);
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

      const tailLens = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.14, 0.02), this.clearLensMat);
      tailLens.position.set(side * 0.6, 0.77, -2.378);
      tailLens.rotation.y = -side * 0.14;
      tailLens.userData.skipCadEdges = true;
      this.rearDiffuserGroup.add(tailLens);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.2, 0.24), this.carbonMat);
    diffuser.position.set(0, 0.28, -2.3);
    this.rearDiffuserGroup.add(diffuser);
    for (const fx of [-0.36, -0.12, 0.12, 0.36]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.16, 0.3), this.carbonMat);
      fin.position.set(fx, 0.25, -2.33);
      this.rearDiffuserGroup.add(fin);
    }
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
