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
    // 1. Shrink-Wrapped Longtail Aero Body Loft (14 stations: pinched wheel wells, hollowed side aero channels & creases!)
    const hullStations: ZStation[] = [
      { z: -2.29, profile: [[0.0, 0.24], [0.66, 0.25], [0.92, 0.44], [0.94, 0.74], [0.82, 0.89], [0.0, 0.89]] },
      { z: -1.80, profile: [[0.0, 0.19], [0.76, 0.20], [0.96, 0.42], [0.97, 0.74], [0.85, 0.925], [0.0, 0.935]] },
      // Rear wheel well pinch (z = -1.32): lower well recessed, shrink-wrapped haunch bridges cleanly over arch!
      { z: -1.64, profile: [[0.0, 0.18], [0.60, 0.19], [0.62, 0.45], [0.94, 0.76], [0.86, 0.93], [0.0, 0.94]] },
      { z: -1.32, profile: [[0.0, 0.18], [0.58, 0.19], [0.60, 0.45], [0.95, 0.76], [0.87, 0.93], [0.0, 0.94]] },
      { z: -0.96, profile: [[0.0, 0.18], [0.62, 0.19], [0.65, 0.44], [0.93, 0.74], [0.85, 0.92], [0.0, 0.92]] },
      // Shrink-wrapped double-skin waist & subtly tucked dihedral door bay
      { z: -0.62, profile: [[0.0, 0.17], [0.76, 0.18], [0.90, 0.42], [0.89, 0.72], [0.79, 0.90], [0.0, 0.89]] },
      { z: -0.18, profile: [[0.0, 0.17], [0.75, 0.18], [0.77, 0.39], [0.77, 0.67], [0.78, 0.86], [0.0, 0.85]] },
      { z: 0.48, profile: [[0.0, 0.17], [0.75, 0.18], [0.77, 0.39], [0.77, 0.65], [0.78, 0.80], [0.0, 0.77]] },
      { z: 0.86, profile: [[0.0, 0.17], [0.76, 0.18], [0.91, 0.40], [0.90, 0.68], [0.79, 0.77], [0.0, 0.74]] },
      // Front wheel well pinch (z = +1.34): sculpted McLaren front fender arch bridges over tire!
      { z: 1.04, profile: [[0.0, 0.18], [0.58, 0.19], [0.59, 0.42], [0.88, 0.68], [0.79, 0.735], [0.0, 0.66]] },
      { z: 1.34, profile: [[0.0, 0.18], [0.56, 0.19], [0.58, 0.42], [0.89, 0.67], [0.78, 0.725], [0.0, 0.62]] },
      { z: 1.66, profile: [[0.0, 0.18], [0.61, 0.19], [0.65, 0.39], [0.86, 0.60], [0.72, 0.65], [0.0, 0.57]] },
      { z: 1.88, profile: [[0.0, 0.18], [0.67, 0.19], [0.85, 0.35], [0.82, 0.53], [0.65, 0.59], [0.0, 0.54]] },
      { z: 2.28, profile: [[0.0, 0.19], [0.48, 0.20], [0.68, 0.30], [0.62, 0.42], [0.42, 0.46], [0.0, 0.45]] },
    ];
    const body = new THREE.Mesh(
      buildSymmetricLoft(hullStations, 88, { creaseIndices: [2, 4] }),
      this.paintMat
    );
    body.castShadow = true;
    body.receiveShadow = true;
    this.bodyShellGroup.add(body);

    for (const side of [-1, 1]) {
      this.bodyShellGroup.add(
        createPanelShutlineMesh(
          [
            new THREE.Vector3(side * 0.42, 0.74, 0.96),
            new THREE.Vector3(side * 0.40, 0.635, 1.54),
            new THREE.Vector3(side * 0.34, 0.52, 2.02),
          ],
          this.shutlineMat,
          0.004,
          14
        )
      );
    }

    // 2. Signature McLaren Teardrop Fighter-Jet Wraparound Glass Canopy + Contoured Roof & Pillars
    const canopyStations: ZStation[] = [
      { z: -0.82, profile: [[0.0, 0.93], [0.54, 0.93], [0.42, 1.09], [0.0, 1.12]] },
      { z: 0.12, profile: [[0.0, 0.88], [0.68, 0.89], [0.52, 1.16], [0.0, 1.19]] },
      { z: 1.04, profile: [[0.0, 0.73], [0.64, 0.74], [0.54, 0.82], [0.0, 0.83]] },
    ];
    const canopyGlass = new THREE.Mesh(buildSymmetricLoft(canopyStations, 42), this.glassMat);
    this.roofGlassGroup.add(canopyGlass);

    this.addGreenhouseDetails({
      roofStations: [
        { z: -0.78, profile: [[0, 1.1], [0.42, 1.09], [0.4, 1.115], [0, 1.132]] },
        { z: -0.12, profile: [[0, 1.165], [0.5, 1.155], [0.48, 1.18], [0, 1.202]] },
        { z: 0.24, profile: [[0, 1.155], [0.5, 1.145], [0.48, 1.17], [0, 1.192]] },
      ],
      aPillar: [
        new THREE.Vector3(0.58, 0.78, 1.0),
        new THREE.Vector3(0.55, 1.0, 0.62),
        new THREE.Vector3(0.5, 1.165, 0.22),
      ],
      cPillar: [
        new THREE.Vector3(0.43, 1.1, -0.76),
        new THREE.Vector3(0.5, 1.02, -1.1),
        new THREE.Vector3(0.56, 0.94, -1.46),
      ],
      wiperY: 0.77,
      wiperZ: 0.99,
      cPillarPainted: false,
    });

    // 3. Articulated Rear Lexan + Carbon Mesh Engine Deck (in hoodPivot!)
    const deckFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.035, 1.24), this.carbonMat);
    deckFrame.position.set(0, -0.01, -0.66);
    deckFrame.rotation.x = 0.05;
    deckFrame.castShadow = true;
    this.hoodPivot.add(deckFrame);

    const deckWindow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.98), this.glassMat);
    deckWindow.position.set(0, 0.012, -0.64);
    deckWindow.rotation.x = 0.05;
    this.hoodPivot.add(deckWindow);

    // 4. Sculpted Double-Skin Dihedral Butterfly Doors + Carbon Aero Channel & Teardrop Mirrors
    for (const side of [1, -1] as const) {
      this.addSculptedDoor(side, {
        length: 1.2,
        height: 0.44,
        bulge: 0.06,
        yOffset: 0.03,
        mirrorY: 0.24,
        mirrorZ: -0.16,
        lowerAeroBlade: true,
        bladeHeight: 0.13,
      });
    }

    // 5. Flush Wheel Arches, Slotted Front Fender Louvers & Extended Carbon Side Skirts
    const fArchGeo = createOverfenderGeometry(0.358, 0.415, 0.26, -0.1, Math.PI + 0.1, 28);
    const rArchGeo = createOverfenderGeometry(0.376, 0.445, 0.29, -0.1, Math.PI + 0.1, 28);
    for (const side of [1, -1]) {
      const grp = side > 0 ? this.fendersLeftGroup : this.fendersRightGroup;
      const fArch = new THREE.Mesh(fArchGeo, this.paintMat);
      fArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      fArch.position.set(side * 0.68, 0.335, 1.34);
      fArch.castShadow = true;
      grp.add(fArch);

      // 765LT carbon fender top pressure-relief louver array
      const louverRecess = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.28), this.matteBlackMat);
      louverRecess.position.set(side * 0.72, 0.73, 1.34);
      grp.add(louverRecess);
      for (let lv = 0; lv < 5; lv++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.012, 0.025), this.carbonMat);
        fin.position.set(side * 0.72, 0.739, 1.24 + lv * 0.05);
        fin.rotation.x = -0.34;
        grp.add(fin);
      }

      const rArch = new THREE.Mesh(rArchGeo, this.paintMat);
      rArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      rArch.position.set(side * 0.7, 0.352, -1.32);
      rArch.castShadow = true;
      grp.add(rArch);

      // Deep McLaren side radiator intake tucked flush behind the dihedral door blade
      this.addRecessedIntake(grp, {
        width: 0.4,
        height: 0.3,
        depth: 0.12,
        position: [side * 0.87, 0.53, -0.68],
        rotation: [0, side * (Math.PI / 2 - 0.12), 0],
        frameMat: this.carbonMat,
        showCore: true,
      });

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 1.88), this.carbonMat);
      skirt.position.set(side * 0.88, 0.185, 0.02);
      skirt.castShadow = true;
      grp.add(skirt);
    }

    // 6. Extended Longtail Splitter + Lower Aero Mouths + 3-Layer Recessed "Eye-Socket" Headlights!
    const ltSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.036, 0.44), this.carbonMat);
    ltSplitter.position.set(0, 0.18, 2.2);
    ltSplitter.castShadow = true;
    this.frontFasciaGroup.add(ltSplitter);

    this.addRecessedIntake(this.frontFasciaGroup, {
      width: 0.84,
      height: 0.18,
      depth: 0.13,
      position: [0, 0.275, 2.24],
      frameMat: this.carbonMat,
      showCore: true,
    });

    for (const side of [-1, 1]) {
      // Deep carbon eye-socket recess containing floating horizontal LED blade + chrome projector + clear outer lens!
      const socket = new THREE.Group();
      socket.userData.interactiveZone = 'front';
      socket.position.set(side * 0.62, 0.555, 1.98);
      socket.rotation.set(0.24, side * 0.26, -side * 0.1);

      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.3), this.carbonMat);
      socket.add(bezel);

      const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.13, 0.28), this.matteBlackMat);
      cavity.position.z = 0.02;
      socket.add(cavity);

      const ledBlade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.036), this.drlMat);
      ledBlade.position.set(0, 0.008, 0.145);
      ledBlade.userData.keepInXRay = true;
      socket.add(ledBlade);

      const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.007, 10, 18), this.chromeMat);
      shroud.position.set(side * 0.04, 0.022, 0.125);
      socket.add(shroud);

      const proj = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 12), this.projectorCoreMat);
      proj.position.set(side * 0.04, 0.022, 0.118);
      proj.userData.keepInXRay = true;
      socket.add(proj);

      const socketLens = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.155, 0.02), this.clearLensMat);
      socketLens.position.set(0, 0.005, 0.165);
      socketLens.userData.skipCadEdges = true;
      socket.add(socketLens);

      this.bodyShellGroup.add(socket);
    }

    // 7. Recessed Open Carbon Mesh Rear Engine Bay + Floating Horizontal LED Blade Taillights + Longtail Diffuser!
    this.addRecessedIntake(this.rearDiffuserGroup, {
      width: 1.66,
      height: 0.44,
      depth: 0.14,
      position: [0, 0.56, -2.27],
      rotation: [0, Math.PI, 0],
      frameMat: this.carbonMat,
      showCore: true,
    });

    for (const side of [-1, 1]) {
      const bladeBack = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.044, 0.05), this.glossBlackMat);
      bladeBack.position.set(side * 0.58, 0.78, -2.295);
      bladeBack.rotation.z = side * 0.12;
      this.rearDiffuserGroup.add(bladeBack);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.022, 0.04), this.brakeLightMat);
      blade.position.set(side * 0.58, 0.78, -2.312);
      blade.rotation.z = side * 0.12;
      blade.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(blade);

      const core = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.012, 0.03), this.brakeCoreMat);
      core.position.set(side * 0.58, 0.78, -2.322);
      core.rotation.z = side * 0.12;
      core.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(core);

      const tailLens = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.018), this.clearLensMat);
      tailLens.position.set(side * 0.58, 0.78, -2.332);
      tailLens.rotation.z = side * 0.12;
      tailLens.userData.skipCadEdges = true;
      this.rearDiffuserGroup.add(tailLens);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.22, 0.28), this.carbonMat);
    diffuser.position.set(0, 0.25, -2.25);
    this.rearDiffuserGroup.add(diffuser);
    for (const fx of [-0.6, -0.3, 0, 0.3, 0.6]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.19, 0.36), this.carbonMat);
      fin.position.set(fx, 0.22, -2.29);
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
