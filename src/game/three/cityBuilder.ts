import * as THREE from 'three';
import { MEDALLIONS } from '../data/monuments';
import { ParisMaterials } from './materials';
import {
  BRIDGES,
  groundHeightAt,
  isInSeineWater,
  isOnIleDeLaCite,
  seineCenterZ,
} from './terrain';

export interface CityBuildResult {
  group: THREE.Group;
  medallionMeshes: Map<string, THREE.Group>;
  bateaux: { mesh: THREE.Group; speed: number; baseX: number; dir: 1 | -1 }[];
  discoveryRings: Map<string, THREE.Mesh>;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function buildParisCity(mats: ParisMaterials): CityBuildResult {
  const group = new THREE.Group();
  group.name = 'paris-city';

  // 1. Extended Terrain Floor (Cobblestone & Grassy Parks)
  const groundGeo = new THREE.PlaneGeometry(520, 520, 1, 1);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, mats.cobble);
  ground.position.y = 0;
  ground.receiveShadow = true;
  group.add(ground);

  // Champ de Mars green park strip (Eiffel area)
  const champDeMars = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 72), mats.lawn);
  champDeMars.position.set(-88, 0.04, 78);
  champDeMars.receiveShadow = true;
  group.add(champDeMars);

  // Jardin des Tuileries between Concorde and Louvre
  const tuileries = new THREE.Mesh(new THREE.BoxGeometry(32, 0.08, 28), mats.lawn);
  tuileries.position.set(2, 0.04, -30);
  tuileries.receiveShadow = true;
  group.add(tuileries);

  // Butte Montmartre elevated plateau & Grand Staircase
  const butteGroup = new THREE.Group();
  const plateau = new THREE.Mesh(new THREE.BoxGeometry(50, 8.5, 52), mats.lawn);
  plateau.position.set(56, 4.25, -109);
  plateau.receiveShadow = true;
  plateau.castShadow = true;
  butteGroup.add(plateau);

  // Stone retaining walls + Grand Staircase steps
  const stepsCount = 24;
  const stepGeo = new THREE.BoxGeometry(20, 0.4, 1.05);
  for (let i = 0; i < stepsCount; i++) {
    const t = i / (stepsCount - 1);
    const step = new THREE.Mesh(stepGeo, mats.whiteTravertine);
    step.position.set(56, 0.2 + t * 8.15, -62.5 - t * 21.5);
    step.receiveShadow = true;
    step.castShadow = true;
    butteGroup.add(step);
  }
  group.add(butteGroup);

  // 2. The Winding Seine River Plane (below y = 0)
  const riverGeo = new THREE.PlaneGeometry(520, 96, 120, 16);
  riverGeo.rotateX(-Math.PI / 2);
  const river = new THREE.Mesh(riverGeo, mats.seineWater);
  river.position.set(0, -1.65, 12);
  river.receiveShadow = true;
  group.add(river);

  // Stone Embankments (Quais de Seine) along North and South riverbanks
  const quayPointsNorth: THREE.Vector3[] = [];
  const quayPointsSouth: THREE.Vector3[] = [];
  for (let x = -220; x <= 220; x += 10) {
    const cz = seineCenterZ(x);
    const islandWiden =
      x > 48 && x < 124 ? Math.sin(((x - 48) / 76) * Math.PI) * 11.5 : 0;
    const hw = 11.5 + islandWiden;
    quayPointsNorth.push(new THREE.Vector3(x, -0.3, cz - hw));
    quayPointsSouth.push(new THREE.Vector3(x, -0.3, cz + hw));
  }
  const northQuayGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(quayPointsNorth),
    70,
    1.1,
    4,
    false
  );
  const southQuayGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(quayPointsSouth),
    70,
    1.1,
    4,
    false
  );
  const nQuay = new THREE.Mesh(northQuayGeo, mats.limestone);
  const sQuay = new THREE.Mesh(southQuayGeo, mats.limestone);
  nQuay.receiveShadow = true;
  sQuay.receiveShadow = true;
  group.add(nQuay, sQuay);

  // Île de la Cité stone island platform
  const ileGeo = new THREE.CylinderGeometry(1, 1, 2.2, 32);
  ileGeo.scale(30, 1, 14);
  const ile = new THREE.Mesh(ileGeo, mats.cobble);
  ile.position.set(86, -0.9, 12);
  ile.receiveShadow = true;
  group.add(ile);

  const ileWallGeo = new THREE.CylinderGeometry(1.01, 1.03, 1.9, 32, 1, true);
  ileWallGeo.scale(30, 1, 14);
  const ileWall = new THREE.Mesh(ileWallGeo, mats.limestone);
  ileWall.position.set(86, -0.95, 12);
  group.add(ileWall);

  // 3. Parisian Bridges across the Seine
  for (const b of BRIDGES) {
    const bridgeGroup = new THREE.Group();
    const span = b.zEnd - b.zStart;
    const segments = 12;
    const segLen = span / segments;
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const tMid = (t0 + t1) * 0.5;
      const y = 0.25 + Math.sin(tMid * Math.PI) * b.archHeight;
      const dy = (Math.sin(t1 * Math.PI) - Math.sin(t0 * Math.PI)) * b.archHeight;
      const slopeAngle = Math.atan2(dy, segLen);

      const deckSeg = new THREE.Mesh(
        new THREE.BoxGeometry(b.width, 0.55, segLen + 0.2),
        mats.limestone
      );
      deckSeg.position.set(b.x, y - 0.27, b.zStart + tMid * span);
      deckSeg.rotation.x = -slopeAngle;
      deckSeg.receiveShadow = true;
      deckSeg.castShadow = true;
      bridgeGroup.add(deckSeg);

      // Parapet railings
      [-b.width * 0.46, b.width * 0.46].forEach((rx) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.75, segLen + 0.1),
          b.ornate ? mats.steelFrame : mats.limestone
        );
        rail.position.set(b.x + rx, y + 0.38, b.zStart + tMid * span);
        rail.rotation.x = -slopeAngle;
        bridgeGroup.add(rail);
      });
    }

    // Pont Alexandre III iconic 4 gilded pylon columns
    if (b.ornate) {
      const pylonOffsets: [number, number][] = [
        [b.x - b.width * 0.52, b.zStart + 1.2],
        [b.x + b.width * 0.52, b.zStart + 1.2],
        [b.x - b.width * 0.52, b.zEnd - 1.2],
        [b.x + b.width * 0.52, b.zEnd - 1.2],
      ];
      for (const [px, pz] of pylonOffsets) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.5, 7.2, 1.5), mats.whiteTravertine);
        col.position.set(px, 3.6, pz);
        col.castShadow = true;
        bridgeGroup.add(col);
        const pegasus = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), mats.brushedGold);
        pegasus.position.set(px, 7.8, pz);
        bridgeGroup.add(pegasus);
      }
    }
    group.add(bridgeGroup);
  }

  // 4. Champs-Élysées & Main Boulevards (offset +0.025 on Y to prevent Z-fighting)
  const champsRoad = new THREE.Mesh(new THREE.BoxGeometry(12, 0.05, 86), mats.asphalt);
  champsRoad.position.set(-60, 0.03, -46);
  champsRoad.rotation.y = Math.atan2(-69, 44); // Connecting Arc to Concorde
  champsRoad.receiveShadow = true;
  group.add(champsRoad);

  const rivoliRoad = new THREE.Mesh(new THREE.BoxGeometry(170, 0.05, 9), mats.asphalt);
  rivoliRoad.position.set(22, 0.03, -58);
  rivoliRoad.receiveShadow = true;
  group.add(rivoliRoad);

  // 5. Instanced Haussmannian City Blocks (background urban fabric around monuments)
  const buildingSpots: { x: number; z: number; w: number; h: number; d: number; rotY: number }[] = [];
  const keepClear = [
    { x: -88, z: 56, r: 42 },  // Eiffel + Champ de Mars
    { x: -88, z: 95, r: 25 },
    { x: -95, z: -68, r: 34 }, // Arc de Triomphe
    { x: -26, z: -24, r: 32 }, // Concorde
    { x: 36, z: -34, r: 40 },  // Louvre
    { x: 2, z: -30, r: 22 },   // Tuileries
    { x: 86, z: 12, r: 36 },   // Notre-Dame / Ile de la Cite
    { x: 56, z: -108, r: 36 }, // Montmartre
    { x: 56, z: -72, r: 16 },  // Montmartre stairs
    // Road corridors
    { x: -60, z: -46, r: 16 },
    { x: -40, z: 4, r: 16 },
    { x: -88, z: 6, r: 16 },
    { x: 16, z: 14, r: 16 },
    { x: 62, z: 12, r: 16 },
    // Enterable storefront footprints
    { x: -4, z: -68, r: 16 },
    { x: 34, z: -73, r: 16 },
  ];

  // Deterministic grid of Parisian blocks
  for (let gx = -165; gx <= 165; gx += 22) {
    for (let gz = -155; gz <= 135; gz += 22) {
      const jitterX = Math.sin(gx * 0.7 + gz * 0.3) * 2.5;
      const jitterZ = Math.cos(gx * 0.4 - gz * 0.8) * 2.5;
      const bx = gx + jitterX;
      const bz = gz + jitterZ;

      if (isInSeineWater(bx, bz) || isOnIleDeLaCite(bx, bz)) continue;
      if (Math.abs(bz - seineCenterZ(bx)) < 20) continue;
      if (Math.abs(bz + 58) < 10 && bx > -65 && bx < 110) continue; // Rue de Rivoli

      let blocked = false;
      for (const k of keepClear) {
        const dx = bx - k.x;
        const dz = bz - k.z;
        if (dx * dx + dz * dz < k.r * k.r) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const h = 11 + ((Math.abs(gx * 7 + gz * 13) % 5) * 1.4);
      const w = 12 + (Math.abs(gx + gz) % 4);
      const d = 12 + (Math.abs(gx - gz) % 4);
      buildingSpots.push({ x: bx, z: bz, w, h, d, rotY: 0 });
    }
  }

  const hausBodyGeo = new THREE.BoxGeometry(1, 1, 1);
  const hausRoofGeo = new THREE.CylinderGeometry(0.45, 0.72, 1, 4);
  hausRoofGeo.rotateY(Math.PI / 4);

  const hausBodies = new THREE.InstancedMesh(hausBodyGeo, mats.haussmannFacade, buildingSpots.length);
  const hausRoofs = new THREE.InstancedMesh(hausRoofGeo, mats.zincRoof, buildingSpots.length);
  hausBodies.castShadow = true;
  hausBodies.receiveShadow = true;
  hausRoofs.castShadow = true;

  buildingSpots.forEach((b, idx) => {
    const gy = groundHeightAt(b.x, b.z);
    _dummy.position.set(b.x, gy + b.h * 0.5, b.z);
    _dummy.rotation.set(0, b.rotY, 0);
    _dummy.scale.set(b.w, b.h, b.d);
    _dummy.updateMatrix();
    hausBodies.setMatrixAt(idx, _dummy.matrix);

    const tint = 0.94 + (idx % 5) * 0.025;
    _color.setRGB(tint, tint * 0.98, tint * 0.95);
    hausBodies.setColorAt(idx, _color);

    _dummy.position.set(b.x, gy + b.h + 1.4, b.z);
    _dummy.scale.set(b.w * 0.98, 2.8, b.d * 0.98);
    _dummy.updateMatrix();
    hausRoofs.setMatrixAt(idx, _dummy.matrix);
  });
  hausBodies.instanceMatrix.needsUpdate = true;
  if (hausBodies.instanceColor) hausBodies.instanceColor.needsUpdate = true;
  hausRoofs.instanceMatrix.needsUpdate = true;
  hausBodies.computeBoundingSphere();
  hausRoofs.computeBoundingSphere();
  group.add(hausBodies, hausRoofs);

  // 6. Instanced Parisian Chestnut Trees (Champs-Élysées, Champ-de-Mars, Quais, Tuileries)
  const treeCoords: [number, number][] = [];
  // Champ de Mars avenues
  for (let z = 32; z <= 108; z += 11) {
    treeCoords.push([-109, z], [-67, z]);
  }
  // Champs-Élysées tree lines
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const cx = THREE.MathUtils.lerp(-80, -34, t);
    const cz = THREE.MathUtils.lerp(-58, -32, t);
    treeCoords.push([cx - 8, cz + 11], [cx + 8, cz - 11]);
  }
  // Tuileries grove
  for (let tx = -12; tx <= 14; tx += 9) {
    treeCoords.push([tx, -42], [tx, -18]);
  }
  // Quais de Seine trees
  for (let qx = -120; qx <= 120; qx += 18) {
    const rz = seineCenterZ(qx);
    if (!isInSeineWater(qx, rz - 15)) treeCoords.push([qx, rz - 15]);
    if (!isInSeineWater(qx, rz + 15)) treeCoords.push([qx, rz + 15]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.8, 7);
  const crownGeo = new THREE.DodecahedronGeometry(2.1, 1);
  const trunks = new THREE.InstancedMesh(trunkGeo, mats.bark, treeCoords.length);
  const crowns = new THREE.InstancedMesh(crownGeo, mats.foliage, treeCoords.length);
  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  treeCoords.forEach(([tx, tz], i) => {
    const gy = Math.max(0, groundHeightAt(tx, tz));
    const s = 0.85 + ((i * 7) % 5) * 0.08;
    _dummy.position.set(tx, gy + 1.4 * s, tz);
    _dummy.rotation.set(0, i * 0.9, 0);
    _dummy.scale.set(s, s, s);
    _dummy.updateMatrix();
    trunks.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(tx, gy + 3.6 * s, tz);
    _dummy.scale.set(s * 1.1, s * 1.2, s * 1.1);
    _dummy.updateMatrix();
    crowns.setMatrixAt(i, _dummy.matrix);

    const gShift = 0.88 + ((i * 3) % 4) * 0.06;
    _color.setRGB(gShift * 0.9, gShift, gShift * 0.85);
    crowns.setColorAt(i, _color);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);

  // 7. Instanced Belle Époque Streetlamps (Réverbères)
  const lampCoords: [number, number][] = [];
  for (let lx = -110; lx <= 105; lx += 16) {
    const rz = seineCenterZ(lx);
    lampCoords.push([lx, rz - 13.5], [lx, rz + 13.5]);
  }
  for (let lz = 36; lz <= 102; lz += 16) {
    lampCoords.push([-104, lz], [-72, lz]);
  }
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.16, 4.2, 7);
  const bulbGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const poles = new THREE.InstancedMesh(poleGeo, mats.eiffelIron, lampCoords.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, mats.lampGlow, lampCoords.length);

  lampCoords.forEach(([lx, lz], i) => {
    const gy = Math.max(0, groundHeightAt(lx, lz));
    _dummy.position.set(lx, gy + 2.1, lz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    poles.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(lx, gy + 4.35, lz);
    _dummy.updateMatrix();
    bulbs.setMatrixAt(i, _dummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  bulbs.computeBoundingSphere();
  group.add(poles, bulbs);

  // 8. Bateaux-Mouches gliding along the Seine
  const bateaux: CityBuildResult['bateaux'] = [];
  const boatConfigs: { baseX: number; speed: number; dir: 1 | -1; zOff: number }[] = [
    { baseX: -70, speed: 4.5, dir: 1, zOff: -3.5 },
    { baseX: 20, speed: 3.8, dir: -1, zOff: 3.5 },
  ];
  for (const cfg of boatConfigs) {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.9, 2.6), mats.whiteTravertine);
    hull.position.y = 0.2;
    boat.add(hull);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.0, 2.1), mats.louvreGlass);
    cabin.position.y = 1.0;
    boat.add(cabin);
    const bowLight = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mats.lampGlow);
    bowLight.position.set(cfg.dir * 4.3, 0.7, 0);
    boat.add(bowLight);
    boat.position.set(cfg.baseX, -1.45, seineCenterZ(cfg.baseX) + cfg.zOff);
    group.add(boat);
    bateaux.push({ mesh: boat, speed: cfg.speed, baseX: cfg.baseX, dir: cfg.dir });
  }

  // 9. Collectible Golden Heritage Medallions (18 Médaillons d'Or)
  const medallionMeshes = new Map<string, THREE.Group>();
  const coinGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.16, 20);
  coinGeo.rotateX(Math.PI / 2);
  const ringGeo = new THREE.TorusGeometry(0.95, 0.07, 8, 24);
  for (const med of MEDALLIONS) {
    const mGroup = new THREE.Group();
    const coin = new THREE.Mesh(coinGeo, mats.medallionGold);
    const halo = new THREE.Mesh(ringGeo, mats.brushedGold);
    mGroup.add(coin, halo);
    mGroup.position.set(med.position[0], med.position[1], med.position[2]);
    group.add(mGroup);
    medallionMeshes.set(med.id, mGroup);
  }

  // 10. Monument Discovery Ground Rings
  const discoveryRings = new Map<string, THREE.Mesh>();
  const ringMatBase = new THREE.MeshBasicMaterial({
    color: 0xe7b85a,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const monumentRingPositions: [string, number, number, number, number][] = [
    ['eiffel', -88, 0.08, 56, 15],
    ['arc', -95, 0.38, -68, 17],
    ['concorde', -26, 0.22, -24, 15],
    ['louvre', 36, 0.28, -34, 16],
    ['notredame', 86, 0.26, 12, 18],
    ['sacrecoeur', 56, 8.58, -108, 17],
  ];
  for (const [id, rx, ry, rz, rad] of monumentRingPositions) {
    const rMesh = new THREE.Mesh(
      new THREE.RingGeometry(rad - 0.45, rad, 48),
      ringMatBase.clone()
    );
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.position.set(rx, ry, rz);
    group.add(rMesh);
    discoveryRings.set(id, rMesh);
  }

  return { group, medallionMeshes, bateaux, discoveryRings };
}
