import * as THREE from 'three';
import {
  buildSymmetricLoft,
  createOverfenderGeometry,
  createPipeMesh,
  ZStation,
} from '../shared/geometryUtils';
import { ProceduralSupercarBase, SupercarLayoutConfig } from '../shared/ProceduralSupercarBase';
import { CalloutAnchorSpec, PaintOption, TrimOption } from '../types';

const MCLAREN_LAYOUT: SupercarLayoutConfig = {
  doorStyle: 'dihedral',
  engineLayout: 'mid',
  isLhd: true,
  wheelSpecs: [
    { x: 0.855, z: 1.34, width: 0.265, radius: 0.335, camber: -0.036, isFront: true, isLeft: true },
    { x: -0.855, z: 1.34, width: 0.265, radius: 0.335, camber: 0.036, isFront: true, isLeft: false },
    { x: 0.875, z: -1.32, width: 0.325, radius: 0.352, camber: -0.048, isFront: false, isLeft: true },
    { x: -0.875, z: -1.32, width: 0.325, radius: 0.352, camber: 0.048, isFront: false, isLeft: false },
  ],
  cockpitZOffset: 0.22,
  cockpitYOffset: -0.04,
  wingZ: -2.2,
  wingY: 0.98,
  wingSpan: 1.82,
  // Signature McLaren 765LT Quad Top-Center Titanium Exhaust Array!
  exhaustPositions: [
    [0.24, 0.72, -2.31],
    [0.08, 0.72, -2.32],
    [-0.08, 0.72, -2.32],
    [-0.24, 0.72, -2.31],
  ],
  headlightBeamX: 0.64,
  headlightBeamY: 0.56,
  headlightBeamZ: 2.22,
  hoodHingePos: [0, 0.94, -0.54],
  hoodOpenAxisAngle: 0.72, // Rear Lexan engine deck tilts up!
  doorHingePos: [0.84, 0.56, 0.78],
  frontPlatePos: [0, 0.27, 2.285],
  rearPlatePos: [0, 0.44, -2.295],
  defaultPlateHeader: 'WOKING MSO',
  defaultPlateCode: '765 LT',
  engineAccentHex: 0xea630a,
};

export class McLaren765ltModel extends ProceduralSupercarBase {
  constructor(initialPaint: PaintOption, initialTrim: TrimOption) {
    super(MCLAREN_LAYOUT, initialPaint, initialTrim);
    this.root.name = 'mclaren765ltRoot';
  }

  protected buildBodyAndExterior(): void {
    // 1. Sculpted Organic Teardrop Aero Body Loft (Shrink-Wrapped Longtail!)
    const hullStations: ZStation[] = [
      {
        z: -2.29,
        profile: [
          [0.0, 0.24],
          [0.66, 0.25],
          [0.92, 0.44],
          [0.94, 0.74],
          [0.82, 0.89],
          [0.0, 0.89],
        ],
      },
      {
        z: -1.42,
        profile: [
          [0.0, 0.18],
          [0.78, 0.19],
          [0.98, 0.42],
          [0.98, 0.74],
          [0.85, 0.93],
          [0.0, 0.94],
        ],
      },
      {
        z: -0.35,
        profile: [
          [0.0, 0.17],
          [0.76, 0.18],
          [0.89, 0.42],
          [0.88, 0.72],
          [0.78, 0.89],
          [0.0, 0.88],
        ],
      },
      {
        z: 0.78,
        profile: [
          [0.0, 0.17],
          [0.76, 0.18],
          [0.92, 0.4],
          [0.91, 0.67],
          [0.78, 0.79],
          [0.0, 0.76],
        ],
      },
      {
        z: 1.72,
        profile: [
          [0.0, 0.18],
          [0.68, 0.19],
          [0.88, 0.36],
          [0.86, 0.56],
          [0.68, 0.62],
          [0.0, 0.57],
        ],
      },
      {
        z: 2.28,
        profile: [
          [0.0, 0.19],
          [0.48, 0.2],
          [0.68, 0.3],
          [0.62, 0.42],
          [0.42, 0.46],
          [0.0, 0.45],
        ],
      },
    ];
    const body = new THREE.Mesh(buildSymmetricLoft(hullStations, 56), this.paintMat);
    body.castShadow = true;
    body.receiveShadow = true;
    this.bodyShellGroup.add(body);

    // 2. Signature McLaren Teardrop Fighter-Jet Wraparound Glass Canopy
    const canopyStations: ZStation[] = [
      {
        z: -0.82,
        profile: [
          [0.0, 0.93],
          [0.54, 0.93],
          [0.42, 1.09],
          [0.0, 1.12],
        ],
      },
      {
        z: 0.12,
        profile: [
          [0.0, 0.88],
          [0.68, 0.89],
          [0.52, 1.16],
          [0.0, 1.19],
        ],
      },
      {
        z: 1.04,
        profile: [
          [0.0, 0.73],
          [0.64, 0.74],
          [0.54, 0.82],
          [0.0, 0.83],
        ],
      },
    ];
    const canopyGlass = new THREE.Mesh(buildSymmetricLoft(canopyStations, 42), this.glassMat);
    this.roofGlassGroup.add(canopyGlass);

    const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.036, 0.86), this.roofMat);
    roofScoop.position.set(0, 1.17, -0.14);
    roofScoop.castShadow = true;
    this.roofGlassGroup.add(roofScoop);

    // 3. Articulated Rear Lexan + Carbon Mesh Engine Deck (in hoodPivot!)
    const deckFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.035, 1.24), this.carbonMat);
    deckFrame.position.set(0, -0.01, -0.66);
    deckFrame.rotation.x = 0.05;
    this.hoodPivot.add(deckFrame);

    const deckWindow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.98), this.glassMat);
    deckWindow.position.set(0, 0.012, -0.64);
    deckWindow.rotation.x = 0.05;
    this.hoodPivot.add(deckWindow);

    // 4. Sculpted Double-Skin Dihedral Butterfly Doors (swing upward & outward!)
    for (const side of [1, -1]) {
      const pivot = side > 0 ? this.doorPivotL : this.doorPivotR;
      const doorUpper = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 1.18), this.paintMat);
      doorUpper.position.set(side * 0.03, 0.06, -0.58);
      doorUpper.castShadow = true;
      pivot.add(doorUpper);

      // Iconic McLaren hollowed-out double-skin aero air channel!
      const aeroBlade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 1.06), this.carbonMat);
      aeroBlade.position.set(side * 0.05, -0.14, -0.6);
      pivot.add(aeroBlade);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.12), this.carbonMat);
      mirror.position.set(side * 0.18, 0.25, -0.14);
      pivot.add(mirror);
    }

    // 5. Wheel Arches, Front Fender Louvers & Extended Carbon Side Skirts
    const fArchGeo = createOverfenderGeometry(0.36, 0.455, 0.1, -0.1, Math.PI + 0.1, 26);
    const rArchGeo = createOverfenderGeometry(0.378, 0.49, 0.13, -0.1, Math.PI + 0.1, 26);
    for (const side of [1, -1]) {
      const grp = side > 0 ? this.fendersLeftGroup : this.fendersRightGroup;
      const fArch = new THREE.Mesh(fArchGeo, this.paintMat);
      fArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      fArch.position.set(side * 0.84, 0.335, 1.34);
      grp.add(fArch);

      // 765LT carbon fender top pressure-relief louvers
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.24), this.carbonMat);
      louver.position.set(side * 0.74, 0.72, 1.34);
      grp.add(louver);

      const rArch = new THREE.Mesh(rArchGeo, this.paintMat);
      rArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      rArch.position.set(side * 0.86, 0.352, -1.32);
      grp.add(rArch);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 1.88), this.carbonMat);
      skirt.position.set(side * 0.88, 0.185, 0.02);
      grp.add(skirt);
    }

    // 6. Iconic McLaren Recessed "Eye-Socket" Headlights + Extended Longtail Front Splitter!
    const ltSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.036, 0.42), this.carbonMat);
    ltSplitter.position.set(0, 0.18, 2.2);
    ltSplitter.castShadow = true;
    this.frontFasciaGroup.add(ltSplitter);

    for (const side of [-1, 1]) {
      // Deep carbon eye-socket recess containing floating horizontal LED blade!
      const socket = new THREE.Group();
      socket.userData.interactiveZone = 'front';
      socket.position.set(side * 0.62, 0.56, 1.98);
      socket.rotation.set(0.24, side * 0.26, -side * 0.1);

      const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.28), this.matteBlackMat);
      socket.add(cavity);

      const ledBlade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.04), this.drlMat);
      ledBlade.position.set(0, 0.01, 0.13);
      ledBlade.userData.keepInXRay = true;
      socket.add(ledBlade);

      const proj = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), this.projectorCoreMat);
      proj.position.set(side * 0.04, 0.02, 0.1);
      proj.userData.keepInXRay = true;
      socket.add(proj);
      this.bodyShellGroup.add(socket);
    }

    // 7. Ultra-Slim Floating Horizontal LED Blade Taillights + Open Carbon Mesh Rear Fascia!
    const rearMesh = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.44, 0.06), this.honeycombMat);
    rearMesh.position.set(0, 0.56, -2.28);
    this.rearDiffuserGroup.add(rearMesh);

    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.022, 0.04), this.brakeLightMat);
      blade.position.set(side * 0.58, 0.78, -2.31);
      blade.rotation.z = side * 0.12;
      blade.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(blade);

      const core = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.012, 0.03), this.brakeCoreMat);
      core.position.set(side * 0.58, 0.78, -2.32);
      core.rotation.z = side * 0.12;
      core.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(core);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.22, 0.28), this.carbonMat);
    diffuser.position.set(0, 0.25, -2.25);
    this.rearDiffuserGroup.add(diffuser);
    for (const fx of [-0.6, -0.3, 0, 0.3, 0.6]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.18, 0.34), this.carbonMat);
      fin.position.set(fx, 0.22, -2.28);
      this.rearDiffuserGroup.add(fin);
    }
  }

  protected buildEngineBay(): void {
    // Mid-mounted 4.0L Twin-Turbo M840T Flat-Plane V8 with Papaya Orange Cam Covers!
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.3, 0.76), this.castAlumMat);
    block.position.set(0, 0.46, -1.14);
    this.engineGroup.add(block);

    for (const side of [-1, 1]) {
      const camCover = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.72), this.engineAccentMat);
      camCover.position.set(side * 0.22, 0.64, -1.14);
      camCover.rotation.z = -side * 0.4;
      this.engineGroup.add(camCover);

      const turbo = new THREE.Mesh(
        new THREE.TorusGeometry(0.072, 0.034, 12, 20),
        this.polishedAlumMat
      );
      turbo.position.set(side * 0.28, 0.62, -1.62);
      this.engineGroup.add(turbo);

      const pipe = createPipeMesh(
        [
          new THREE.Vector3(side * 0.28, 0.66, -1.58),
          new THREE.Vector3(side * 0.16, 0.74, -1.86),
          new THREE.Vector3(side * 0.16, 0.72, -2.26),
        ],
        0.026,
        this.titaniumMat,
        14,
        8
      );
      this.engineGroup.add(pipe);
    }

    const plenum = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.62), this.carbonMat);
    plenum.position.set(0, 0.72, -1.14);
    this.engineGroup.add(plenum);
  }

  protected getCustomCalloutSpecs(): CalloutAnchorSpec[] {
    return [
      {
        id: 'engine',
        label: '4.0L TWIN-TURBO M840T V8',
        detail: '755 HP Flat-Plane V8 · Ultra-Low Inertia Twin-Scroll Turbos',
        object: this.engineGroup,
        localOffset: new THREE.Vector3(0, 0.76, -1.14),
      },
      {
        id: 'doors',
        label: 'DIHEDRAL BUTTERFLY DOORS',
        detail: 'Double-Skin Aero Air Channels & Carbon MonoCage II',
        object: this.doorAssemblyL,
        localOffset: new THREE.Vector3(0.9, 0.72, 0.2),
      },
      {
        id: 'exhaust',
        label: 'QUAD TOP-EXIT TITANIUM PIPES',
        detail: 'Full-Titanium Thin-Wall Exhaust Under Longtail Wing',
        object: this.rearDiffuserGroup,
        localOffset: new THREE.Vector3(0, 0.74, -2.32),
      },
      {
        id: 'front',
        label: 'EYE-SOCKET LED & LT SPLITTER',
        detail: 'Integrated Air Intakes & Extended Longtail Front Aero',
        object: this.frontFasciaGroup,
        localOffset: new THREE.Vector3(0, 0.44, 2.22),
      },
      {
        id: 'wheels',
        label: 'ULTRA-LIGHT FORGED RIMS',
        detail: 'Senna Carbon-Ceramic Brakes & Titanium Lug Bolts',
        object: this.wheels[0].knuckle,
        localOffset: new THREE.Vector3(0.18, 0.12, 0),
      },
    ];
  }
}
