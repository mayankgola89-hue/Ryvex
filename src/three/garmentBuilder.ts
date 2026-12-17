import * as THREE from 'three';
import type { GarmentModelType } from '../types/store';
import type { ProceduralTextures } from './webglUtils';

export interface BuiltGarment {
  group: THREE.Group;
  setColor: (hex: string) => void;
  dispose: () => void;
}

function createClothMaterial(
  colorHex: string,
  textures: ProceduralTextures,
  isTechnicalNylon = false,
): THREE.MeshPhysicalMaterial {
  const baseColor = new THREE.Color(colorHex);
  const sheenCol = baseColor.clone().lerp(new THREE.Color('#F4F0E8'), 0.25);

  return new THREE.MeshPhysicalMaterial({
    color: baseColor,
    roughness: isTechnicalNylon ? 0.34 : 0.84,
    metalness: isTechnicalNylon ? 0.22 : 0.02,
    clearcoat: isTechnicalNylon ? 0.42 : 0.0,
    clearcoatRoughness: 0.28,
    sheen: isTechnicalNylon ? 0.35 : 0.88,
    sheenRoughness: 0.65,
    sheenColor: sheenCol,
    bumpMap: textures.cottonBump,
    bumpScale: isTechnicalNylon ? 0.004 : 0.015,
  });
}

function createRibMaterial(colorHex: string, textures: ProceduralTextures): THREE.MeshPhysicalMaterial {
  const ribCol = new THREE.Color(colorHex).multiplyScalar(0.9);
  return new THREE.MeshPhysicalMaterial({
    color: ribCol,
    roughness: 0.88,
    metalness: 0.02,
    sheen: 0.75,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color('#B9B9B9'),
    bumpMap: textures.ribBump,
    bumpScale: 0.025,
  });
}

function createHardwareMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#C8C8CC'),
    metalness: 0.94,
    roughness: 0.2,
    anisotropy: 0.75,
    clearcoat: 0.3,
  });
}

function createSleeveTube(
  side: -1 | 1,
  radiusTop: number,
  radiusBot: number,
  mat: THREE.Material,
  ribMat: THREE.Material,
): THREE.Group {
  const sleeveGroup = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.48, 0.36, 0.0),
    new THREE.Vector3(side * 0.74, 0.14, 0.04),
    new THREE.Vector3(side * 0.86, -0.18, 0.1),
    new THREE.Vector3(side * 0.9, -0.44, 0.14),
  ]);

  const tubeGeo = new THREE.TubeGeometry(curve, 24, (radiusTop + radiusBot) * 0.5, 20, false);
  // Subtle taper along sleeve length
  const pos = tubeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp((0.36 - y) / 0.8, 0, 1);
    const scale = THREE.MathUtils.lerp(1.12, 0.78, t);
    const center = curve.getPointAt(t);
    pos.setX(i, center.x + (pos.getX(i) - center.x) * scale);
    pos.setZ(i, center.z + (pos.getZ(i) - center.z) * scale);
  }
  tubeGeo.computeVertexNormals();

  const sleeveMesh = new THREE.Mesh(tubeGeo, mat);
  sleeveMesh.castShadow = true;
  sleeveMesh.receiveShadow = true;
  sleeveGroup.add(sleeveMesh);

  const cuffGeo = new THREE.CylinderGeometry(radiusBot * 0.85, radiusBot * 0.74, 0.11, 20);
  const cuffMesh = new THREE.Mesh(cuffGeo, ribMat);
  cuffMesh.position.set(side * 0.9, -0.47, 0.145);
  cuffMesh.rotation.z = side * 0.14;
  cuffMesh.rotation.x = 0.12;
  cuffMesh.castShadow = true;
  sleeveGroup.add(cuffMesh);

  return sleeveGroup;
}

function createChestCrest(hwMat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-0.085, 0.025);
  shape.lineTo(0.085, 0.025);
  shape.lineTo(0.065, -0.025);
  shape.lineTo(-0.065, -0.025);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  const mesh = new THREE.Mesh(geo, hwMat);
  mesh.position.set(0.18, 0.24, 0.27);
  mesh.rotation.y = 0.16;
  return mesh;
}

export function buildGarmentModel(
  type: GarmentModelType,
  colorHex: string,
  textures: ProceduralTextures,
): BuiltGarment {
  const group = new THREE.Group();
  const isNylon = type === 'bomber';
  const mainMat = createClothMaterial(colorHex, textures, isNylon);
  const ribMat = createRibMaterial(colorHex, textures);
  const hwMat = createHardwareMaterial();

  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = (g: THREE.BufferGeometry) => {
    geometries.push(g);
    return g;
  };

  if (type === 'hoodie') {
    // 1. Sculpted Boxy Torso via LatheGeometry flattened slightly on Z
    const torsoPoints = [
      new THREE.Vector2(0.0, -0.58),
      new THREE.Vector2(0.45, -0.58),
      new THREE.Vector2(0.49, -0.44),
      new THREE.Vector2(0.52, 0.0),
      new THREE.Vector2(0.54, 0.34),
      new THREE.Vector2(0.32, 0.48),
      new THREE.Vector2(0.16, 0.5),
    ];
    const torsoGeo = trackGeo(new THREE.LatheGeometry(torsoPoints, 32));
    torsoGeo.scale(1.0, 1.0, 0.56);
    const torso = new THREE.Mesh(torsoGeo, mainMat);
    torso.castShadow = true;
    torso.receiveShadow = true;
    group.add(torso);

    // 2. Ribbed Waist Hem
    const hemGeo = trackGeo(new THREE.CylinderGeometry(0.465, 0.445, 0.12, 32));
    hemGeo.scale(1.0, 1.0, 0.56);
    const hem = new THREE.Mesh(hemGeo, ribMat);
    hem.position.y = -0.55;
    hem.castShadow = true;
    group.add(hem);

    // 3. Double-Lined Architectural Hood
    const hoodGeo = trackGeo(new THREE.SphereGeometry(0.27, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.72));
    hoodGeo.scale(0.95, 1.18, 1.1);
    const hood = new THREE.Mesh(hoodGeo, mainMat);
    hood.position.set(0, 0.61, -0.06);
    hood.rotation.x = 0.35;
    hood.castShadow = true;
    group.add(hood);

    // 4. Hood Cowl Collar Ring
    const cowlGeo = trackGeo(new THREE.TorusGeometry(0.19, 0.055, 14, 32));
    const cowl = new THREE.Mesh(cowlGeo, mainMat);
    cowl.position.set(0, 0.48, 0.05);
    cowl.rotation.x = Math.PI * 0.42;
    group.add(cowl);

    // 5. Kangaroo Pocket
    const pktShape = new THREE.Shape();
    pktShape.moveTo(-0.24, -0.15);
    pktShape.lineTo(0.24, -0.15);
    pktShape.lineTo(0.19, 0.07);
    pktShape.lineTo(-0.19, 0.07);
    pktShape.closePath();
    const pktGeo = trackGeo(
      new THREE.ExtrudeGeometry(pktShape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.015,
        bevelThickness: 0.015,
      }),
    );
    const pocket = new THREE.Mesh(pktGeo, mainMat);
    pocket.position.set(0, -0.27, 0.25);
    pocket.castShadow = true;
    group.add(pocket);

    // 6. Dropped-Shoulder Sleeves (L + R)
    group.add(createSleeveTube(-1, 0.16, 0.11, mainMat, ribMat));
    group.add(createSleeveTube(1, 0.16, 0.11, mainMat, ribMat));

    // 7. Drawstrings + Brushed Metal Aglets
    [-1, 1].forEach((side) => {
      const cordCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.06, 0.44, 0.19),
        new THREE.Vector3(side * 0.07, 0.28, 0.28),
        new THREE.Vector3(side * 0.065, 0.11, 0.3),
      ]);
      const cordGeo = trackGeo(new THREE.TubeGeometry(cordCurve, 12, 0.01, 8, false));
      group.add(new THREE.Mesh(cordGeo, ribMat));

      const agletGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.045, 12));
      const aglet = new THREE.Mesh(agletGeo, hwMat);
      aglet.position.set(side * 0.065, 0.09, 0.3);
      group.add(aglet);
    });

    // 8. Metallic Sternum Plaque
    group.add(createChestCrest(hwMat));
  } else if (type === 'tee') {
    // 1. Boxy Supima Torso
    const torsoPoints = [
      new THREE.Vector2(0.0, -0.58),
      new THREE.Vector2(0.49, -0.58),
      new THREE.Vector2(0.51, -0.2),
      new THREE.Vector2(0.53, 0.32),
      new THREE.Vector2(0.24, 0.47),
      new THREE.Vector2(0.17, 0.48),
    ];
    const torsoGeo = trackGeo(new THREE.LatheGeometry(torsoPoints, 32));
    torsoGeo.scale(1.0, 1.0, 0.52);
    const torso = new THREE.Mesh(torsoGeo, mainMat);
    torso.castShadow = true;
    torso.receiveShadow = true;
    group.add(torso);

    // 2. High-Set Thick Ribbed Crew Collar
    const collarGeo = trackGeo(new THREE.TorusGeometry(0.18, 0.036, 14, 32));
    const collar = new THREE.Mesh(collarGeo, ribMat);
    collar.position.set(0, 0.48, 0.01);
    collar.rotation.x = Math.PI * 0.46;
    group.add(collar);

    // 3. Dropped Elbow-Length Wide Sleeves
    [-1, 1].forEach((side) => {
      const sCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.47, 0.33, 0.0),
        new THREE.Vector3(side * 0.72, 0.16, 0.02),
        new THREE.Vector3(side * 0.82, 0.02, 0.04),
      ]);
      const sGeo = trackGeo(new THREE.TubeGeometry(sCurve, 16, 0.17, 20, false));
      const sMesh = new THREE.Mesh(sGeo, mainMat);
      sMesh.castShadow = true;
      group.add(sMesh);
    });

    // 4. Metallic Hem Tab
    const tab = createChestCrest(hwMat);
    tab.position.set(-0.32, -0.45, 0.255);
    tab.rotation.y = -0.22;
    group.add(tab);
  } else if (type === 'bomber') {
    // 1. Cropped Flight Jacket Shell
    const torsoPoints = [
      new THREE.Vector2(0.0, -0.46),
      new THREE.Vector2(0.46, -0.46),
      new THREE.Vector2(0.55, -0.1),
      new THREE.Vector2(0.56, 0.34),
      new THREE.Vector2(0.24, 0.49),
      new THREE.Vector2(0.17, 0.5),
    ];
    const torsoGeo = trackGeo(new THREE.LatheGeometry(torsoPoints, 32));
    torsoGeo.scale(1.0, 1.0, 0.62);
    const torso = new THREE.Mesh(torsoGeo, mainMat);
    torso.castShadow = true;
    torso.receiveShadow = true;
    group.add(torso);

    // 2. Ribbed Bomber Stand Collar & Waistband
    const collarGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.19, 0.11, 28, 1, true));
    const collar = new THREE.Mesh(collarGeo, ribMat);
    collar.material.side = THREE.DoubleSide;
    collar.position.set(0, 0.52, 0.01);
    group.add(collar);

    const waistGeo = trackGeo(new THREE.CylinderGeometry(0.47, 0.43, 0.13, 32));
    waistGeo.scale(1.0, 1.0, 0.62);
    const waist = new THREE.Mesh(waistGeo, ribMat);
    waist.position.y = -0.49;
    group.add(waist);

    // 3. Brushed Chrome Center Zipper Track
    const zipGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.94, 0.025));
    const zip = new THREE.Mesh(zipGeo, hwMat);
    zip.position.set(0, 0.01, 0.34);
    group.add(zip);

    const pullGeo = trackGeo(new THREE.BoxGeometry(0.048, 0.075, 0.032));
    const pull = new THREE.Mesh(pullGeo, hwMat);
    pull.position.set(0, 0.38, 0.355);
    group.add(pull);

    // 4. Sculpted Sleeves
    group.add(createSleeveTube(-1, 0.185, 0.12, mainMat, ribMat));
    group.add(createSleeveTube(1, 0.185, 0.12, mainMat, ribMat));

    // 5. Crest
    group.add(createChestCrest(hwMat));
  } else {
    // 'trousers' — Tailored Wide-Leg Cargo Trousers
    const waistGeo = trackGeo(new THREE.CylinderGeometry(0.39, 0.41, 0.14, 32));
    waistGeo.scale(1.0, 1.0, 0.58);
    const waist = new THREE.Mesh(waistGeo, mainMat);
    waist.position.y = 0.48;
    waist.castShadow = true;
    group.add(waist);

    // Metallic Belt D-Ring Hardware
    const dRingGeo = trackGeo(new THREE.TorusGeometry(0.04, 0.008, 10, 20));
    const dRing = new THREE.Mesh(dRingGeo, hwMat);
    dRing.position.set(0.18, 0.48, 0.24);
    group.add(dRing);

    // Wide Architectural Trouser Columns (Left & Right)
    [-1, 1].forEach((side) => {
      const legGeo = trackGeo(new THREE.CylinderGeometry(0.205, 0.22, 1.08, 24));
      legGeo.scale(1.0, 1.0, 0.72);
      const leg = new THREE.Mesh(legGeo, mainMat);
      leg.position.set(side * 0.21, -0.08, 0);
      leg.rotation.z = side * -0.045;
      leg.castShadow = true;
      leg.receiveShadow = true;
      group.add(leg);

      // Gusseted Cargo Pocket
      const cargoGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.24, 0.18));
      const cargo = new THREE.Mesh(cargoGeo, mainMat);
      cargo.position.set(side * 0.4, 0.02, 0.02);
      cargo.rotation.z = side * -0.045;
      cargo.castShadow = true;
      group.add(cargo);

      // Metallic Snap Clasp
      const claspGeo = trackGeo(new THREE.BoxGeometry(0.02, 0.022, 0.06));
      const clasp = new THREE.Mesh(claspGeo, hwMat);
      clasp.position.set(side * 0.455, 0.08, 0.04);
      group.add(clasp);
    });
  }

  return {
    group,
    setColor: (hex: string) => {
      const c = new THREE.Color(hex);
      mainMat.color.copy(c);
      mainMat.sheenColor.copy(c).lerp(new THREE.Color('#F4F0E8'), 0.25);
      ribMat.color.copy(c).multiplyScalar(0.9);
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      mainMat.dispose();
      ribMat.dispose();
      hwMat.dispose();
    },
  };
}
