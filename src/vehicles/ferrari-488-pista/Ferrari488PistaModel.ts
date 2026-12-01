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
    // 1. Sensual Italian Mid-Engine Body Loft (14 stations: pinched wheel wells, sculpted waist & haunch crease!)
    const stations: ZStation[] = [
      { z: -2.29, profile: [[0.0, 0.24], [0.70, 0.25], [0.95, 0.45], [0.96, 0.76], [0.84, 0.92], [0.0, 0.90]] },
      { z: -1.80, profile: [[0.0, 0.19], [0.79, 0.20], [0.99, 0.44], [0.99, 0.78], [0.88, 0.955], [0.0, 0.945]] },
      // Rear wheel well pinch (z = -1.31): lower well recessed, upper haunch wraps seamlessly over wheel!
      { z: -1.64, profile: [[0.0, 0.18], [0.62, 0.19], [0.64, 0.46], [0.95, 0.77], [0.89, 0.96], [0.0, 0.95]] },
      { z: -1.31, profile: [[0.0, 0.18], [0.60, 0.19], [0.62, 0.46], [0.96, 0.78], [0.90, 0.96], [0.0, 0.95]] },
      { z: -0.94, profile: [[0.0, 0.18], [0.63, 0.19], [0.66, 0.45], [0.94, 0.76], [0.88, 0.94], [0.0, 0.93]] },
      // Scalloped waist & subtly recessed door bay
      { z: -0.62, profile: [[0.0, 0.17], [0.78, 0.18], [0.94, 0.43], [0.93, 0.75], [0.83, 0.91], [0.0, 0.90]] },
      { z: -0.18, profile: [[0.0, 0.17], [0.76, 0.18], [0.79, 0.39], [0.79, 0.68], [0.80, 0.87], [0.0, 0.86]] },
      { z: 0.48, profile: [[0.0, 0.17], [0.76, 0.18], [0.79, 0.39], [0.79, 0.66], [0.80, 0.82], [0.0, 0.78]] },
      { z: 0.86, profile: [[0.0, 0.17], [0.78, 0.18], [0.94, 0.41], [0.93, 0.70], [0.82, 0.80], [0.0, 0.75]] },
      // Front wheel well pinch (z = +1.34): sculpted Italian front fender arch bridges over tire!
      { z: 1.04, profile: [[0.0, 0.18], [0.60, 0.19], [0.61, 0.43], [0.90, 0.70], [0.82, 0.755], [0.0, 0.68]] },
      { z: 1.34, profile: [[0.0, 0.18], [0.58, 0.19], [0.60, 0.43], [0.91, 0.69], [0.80, 0.745], [0.0, 0.63]] },
      { z: 1.66, profile: [[0.0, 0.18], [0.63, 0.19], [0.67, 0.40], [0.88, 0.62], [0.75, 0.67], [0.0, 0.56]] },
      { z: 1.90, profile: [[0.0, 0.18], [0.69, 0.19], [0.88, 0.36], [0.85, 0.55], [0.66, 0.61], [0.0, 0.52]] },
      { z: 2.30, profile: [[0.0, 0.19], [0.54, 0.20], [0.74, 0.31], [0.68, 0.45], [0.46, 0.49], [0.0, 0.44]] },
    ];
    // Sensual flowing Italian Pininfarina surfaces (smooth curved shoulder transitions!)
    const body = new THREE.Mesh(
      buildSymmetricLoft(stations, 88),
      this.paintMat
    );
    body.castShadow = true;
    body.receiveShadow = true;
    this.bodyShellGroup.add(body);

    for (const side of [-1, 1]) {
      this.bodyShellGroup.add(
        createPanelShutlineMesh(
          [
            new THREE.Vector3(side * 0.44, 0.745, 0.96),
            new THREE.Vector3(side * 0.42, 0.645, 1.54),
            new THREE.Vector3(side * 0.36, 0.535, 2.02),
          ],
          this.shutlineMat,
          0.004,
          14
        )
      );
    }

    // 2. Sculpted Mid-Engine Canopy + Contoured Roof, Pillars & Pista Livery Stripe!
    const cabinStations: ZStation[] = [
      { z: -0.78, profile: [[0.0, 0.94], [0.62, 0.94], [0.5, 1.13], [0.0, 1.16]] },
      { z: 0.16, profile: [[0.0, 0.89], [0.7, 0.9], [0.55, 1.18], [0.0, 1.21]] },
      { z: 1.05, profile: [[0.0, 0.74], [0.68, 0.75], [0.58, 0.83], [0.0, 0.84]] },
    ];
    const glass = new THREE.Mesh(buildSymmetricLoft(cabinStations, 42), this.glassMat);
    this.roofGlassGroup.add(glass);

    this.addGreenhouseDetails({
      roofStations: [
        { z: -0.76, profile: [[0, 1.13], [0.49, 1.12], [0.47, 1.145], [0, 1.165]] },
        { z: -0.14, profile: [[0, 1.175], [0.53, 1.165], [0.51, 1.192], [0, 1.214]] },
        { z: 0.24, profile: [[0, 1.17], [0.53, 1.16], [0.51, 1.185], [0, 1.206]] },
      ],
      aPillar: [
        new THREE.Vector3(0.62, 0.79, 1.02),
        new THREE.Vector3(0.58, 1.02, 0.62),
        new THREE.Vector3(0.52, 1.18, 0.22),
      ],
      cPillar: [
        new THREE.Vector3(0.5, 1.135, -0.74),
        new THREE.Vector3(0.56, 1.04, -1.08),
        new THREE.Vector3(0.6, 0.95, -1.44),
      ],
      wiperY: 0.79,
      wiperZ: 1.0,
    });

    // Signature 488 Pista F1 S-Duct Recessed Nose Channel + Silver/Blue Center Livery Stripe!
    this.addRecessedIntake(this.bodyShellGroup, {
      width: 0.6,
      height: 0.14,
      depth: 0.16,
      position: [0, 0.545, 1.88],
      rotation: [-Math.PI * 0.34, 0, 0],
      frameMat: this.carbonMat,
      showCore: false,
    });

    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.65,
      roughness: 0.22,
    });
    const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.68), stripeMat);
    noseStripe.position.set(0, 0.685, 1.38);
    noseStripe.rotation.x = 0.18;
    this.bodyShellGroup.add(noseStripe);

    const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.92), stripeMat);
    roofStripe.position.set(0, 1.216, -0.18);
    this.roofGlassGroup.add(roofStripe);

    // 3. Articulated Clear Lexan Rear Engine Deck (in hoodPivot!) with Flying Buttresses
    for (const side of [-1, 1]) {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.28), this.paintMat);
      buttress.position.set(side * 0.54, 0.0, -0.68);
      buttress.rotation.x = 0.06;
      buttress.castShadow = true;
      this.hoodPivot.add(buttress);
    }
    const lexan = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.018, 1.24), this.glassMat);
    lexan.position.set(0, 0.01, -0.68);
    lexan.rotation.x = 0.06;
    this.hoodPivot.add(lexan);

    // 4. Sculpted Doors + Painted Teardrop Aero Mirrors
    for (const side of [1, -1] as const) {
      this.addSculptedDoor(side, {
        length: 1.2,
        height: 0.46,
        bulge: 0.056,
        yOffset: 0.01,
        mirrorY: 0.25,
        mirrorZ: -0.16,
        mirrorPainted: true,
      });
    }

    const fArchGeo = createOverfenderGeometry(0.36, 0.418, 0.26, -0.1, Math.PI + 0.1, 28);
    const rArchGeo = createOverfenderGeometry(0.378, 0.448, 0.29, -0.1, Math.PI + 0.1, 28);
    for (const side of [1, -1]) {
      const grp = side > 0 ? this.fendersLeftGroup : this.fendersRightGroup;
      const fArch = new THREE.Mesh(fArchGeo, this.paintMat);
      fArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      fArch.position.set(side * 0.7, 0.338, 1.34);
      fArch.castShadow = true;
      grp.add(fArch);

      const rArch = new THREE.Mesh(rArchGeo, this.paintMat);
      rArch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      rArch.position.set(side * 0.72, 0.354, -1.31);
      rArch.castShadow = true;
      grp.add(rArch);

      // Iconic Ferrari 488 split recessed side intercooler scoop tucked flush into haunch
      this.addRecessedIntake(grp, {
        width: 0.48,
        height: 0.3,
        depth: 0.13,
        position: [side * 0.9, 0.56, -0.58],
        rotation: [0, side * (Math.PI / 2 - 0.12), 0],
        frameMat: this.carbonMat,
        showCore: true,
        horizontalBlade: true,
        bladeMat: this.paintMat,
      });

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.052, 1.84), this.carbonMat);
      skirt.position.set(side * 0.9, 0.185, 0.02);
      skirt.castShadow = true;
      grp.add(skirt);
    }

    // 5. F1 Front Wing Splitter + Recessed Radiator Mouths + 3-Layer Vertical Boomerang Ferrari Headlights!
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.036, 0.4), this.carbonMat);
    splitter.position.set(0, 0.185, 2.2);
    splitter.castShadow = true;
    this.frontFasciaGroup.add(splitter);

    for (const side of [-1, 1]) {
      this.addRecessedIntake(this.frontFasciaGroup, {
        width: 0.54,
        height: 0.22,
        depth: 0.14,
        position: [side * 0.56, 0.3, 2.21],
        rotation: [0, side * 0.24, 0],
        frameMat: this.carbonMat,
        showCore: true,
        horizontalBlade: true,
        bladeMat: this.carbonMat,
      });

      // 3-Layer Vertical Swept Ferrari Boomerang Headlight with Chrome Shroud & Clear Lens Dome!
      const hl = new THREE.Group();
      hl.userData.interactiveZone = 'front';
      hl.position.set(side * 0.67, 0.612, 1.82);
      hl.rotation.set(0.32, side * 0.16, -side * 0.18);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.53), this.glossBlackMat);
      hl.add(housing);

      const innerCavity = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.48), this.matteBlackMat);
      innerCavity.position.y = 0.024;
      hl.add(innerCavity);

      const drlStrip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.46), this.drlMat);
      drlStrip.position.set(side * 0.04, 0.033, 0);
      drlStrip.userData.keepInXRay = true;
      hl.add(drlStrip);

      const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 10, 20), this.chromeMat);
      shroud.rotation.x = Math.PI / 2;
      shroud.position.set(-side * 0.02, 0.032, 0.1);
      hl.add(shroud);

      const proj = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), this.projectorCoreMat);
      proj.position.set(-side * 0.02, 0.028, 0.1);
      proj.userData.keepInXRay = true;
      hl.add(proj);

      const lensDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
        this.clearLensMat
      );
      lensDome.scale.set(0.82, 0.36, 2.25);
      lensDome.position.set(0, 0.028, 0);
      lensDome.userData.skipCadEdges = true;
      hl.add(lensDome);

      this.bodyShellGroup.add(hl);
    }

    // 6. Recessed Rear Heat-Extractor Grille + Multi-Layer Twin Ferrari Halo LED Taillights + F1 Diffuser!
    this.addRecessedIntake(this.rearDiffuserGroup, {
      width: 1.74,
      height: 0.3,
      depth: 0.12,
      position: [0, 0.68, -2.27],
      rotation: [0, Math.PI, 0],
      frameMat: this.glossBlackMat,
      showCore: true,
    });

    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.118, 0.06, 24), this.glossBlackMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(side * 0.64, 0.72, -2.285);
      this.rearDiffuserGroup.add(pod);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 14, 32), this.brakeLightMat);
      ring.position.set(side * 0.64, 0.72, -2.31);
      ring.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(ring);

      const innerCore = new THREE.Mesh(new THREE.CircleGeometry(0.056, 20), this.brakeCoreMat);
      innerCore.rotation.y = Math.PI;
      innerCore.position.set(side * 0.64, 0.72, -2.307);
      innerCore.userData.keepInXRay = true;
      this.rearDiffuserGroup.add(innerCore);

      const tailLens = new THREE.Mesh(
        new THREE.SphereGeometry(0.108, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
        this.clearLensMat
      );
      tailLens.rotation.x = -Math.PI / 2;
      tailLens.scale.set(1, 0.42, 1);
      tailLens.position.set(side * 0.64, 0.72, -2.312);
      tailLens.userData.skipCadEdges = true;
      this.rearDiffuserGroup.add(tailLens);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.24, 0.28), this.carbonMat);
    diffuser.position.set(0, 0.26, -2.26);
    this.rearDiffuserGroup.add(diffuser);
    for (const fx of [-0.66, -0.33, 0, 0.33, 0.66]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.21, 0.36), this.carbonMat);
      fin.position.set(fx, 0.23, -2.3);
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
