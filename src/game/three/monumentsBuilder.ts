import * as THREE from 'three';
import { ParisMaterials } from './materials';

export interface MonumentBuildResult {
  group: THREE.Group;
  eiffelSparkles?: THREE.Points;
  eiffelBeacon?: THREE.Mesh;
  eternalFlame?: THREE.Mesh;
  beaconLight?: THREE.PointLight;
}

function addShadow(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

// 1. LA TOUR EIFFEL (-88, 0, 56)
export function buildEiffelTower(mats: ParisMaterials): {
  group: THREE.Group;
  sparkles: THREE.Points;
  beaconLight: THREE.PointLight;
} {
  const group = new THREE.Group();
  group.name = 'monument-eiffel';

  // 4 Stone masonry pedestals at corners
  const pedGeo = new THREE.BoxGeometry(5.2, 2.2, 5.2);
  const corners: [number, number][] = [
    [-7.5, 7.5],
    [7.5, 7.5],
    [-7.5, -7.5],
    [7.5, -7.5],
  ];
  for (const [cx, cz] of corners) {
    const ped = new THREE.Mesh(pedGeo, mats.limestone);
    ped.position.set(cx, 1.1, cz);
    group.add(ped);
  }

  // 4 Sweeping curved lower legs using TubeGeometry along CatmullRomCurve3
  for (const [cx, cz] of corners) {
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, 1.8, cz),
      new THREE.Vector3(cx * 0.72, 11, cz * 0.72),
      new THREE.Vector3(cx * 0.48, 22, cz * 0.48),
      new THREE.Vector3(cx * 0.34, 34, cz * 0.34),
    ]);
    const legGeo = new THREE.TubeGeometry(legCurve, 16, 1.15, 6, false);
    const leg = new THREE.Mesh(legGeo, mats.eiffelIron);
    group.add(leg);

    // Inner diagonal cross-brace strut
    const innerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx * 0.85, 2.0, cz * 0.85),
      new THREE.Vector3(cx * 0.54, 14, cz * 0.54),
    ]);
    const innerGeo = new THREE.TubeGeometry(innerCurve, 8, 0.45, 5, false);
    group.add(new THREE.Mesh(innerGeo, mats.eiffelIron));
  }

  // Decorative iron arches connecting the 4 legs at y ~ 9
  const archGeo = new THREE.TorusGeometry(4.6, 0.35, 6, 18, Math.PI);
  const archOffsets: [number, number, number][] = [
    [0, 6.2, 5.4],
    [0, 6.2, -5.4],
    [5.4, 6.2, 0],
    [-5.4, 6.2, 0],
  ];
  archOffsets.forEach(([ax, ay, az], idx) => {
    const arch = new THREE.Mesh(archGeo, mats.eiffelLattice);
    arch.position.set(ax, ay, az);
    if (idx >= 2) arch.rotation.y = Math.PI / 2;
    group.add(arch);
  });

  // First Observation Deck (y = 14)
  const deck1 = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.4, 11.6), mats.eiffelIron);
  deck1.position.y = 14;
  group.add(deck1);
  const deck1Trim = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.35, 12.2), mats.brushedGold);
  deck1Trim.position.y = 14.8;
  group.add(deck1Trim);

  // Tapered Lattice Body (First -> Second Deck)
  const midLattice = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 5.2, 18, 4, 1, true),
    mats.eiffelLattice
  );
  midLattice.rotation.y = Math.PI / 4;
  midLattice.position.y = 24;
  group.add(midLattice);

  // Second Observation Deck (y = 33.5)
  const deck2 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.2, 6.8), mats.eiffelIron);
  deck2.position.y = 33.5;
  group.add(deck2);

  // Upper Tapered Spire (Second -> Summit Deck)
  const upperSpire = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 2.9, 32, 4, 1, true),
    mats.eiffelLattice
  );
  upperSpire.rotation.y = Math.PI / 4;
  upperSpire.position.y = 50;
  group.add(upperSpire);

  // Third Summit Deck (y = 66)
  const deck3 = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.6, 1.8, 8), mats.eiffelIron);
  deck3.position.y = 66;
  group.add(deck3);

  // Lantern Cupola & Radio Antenna Spire (to y = 78)
  const cupola = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 8), mats.brushedGold);
  cupola.position.y = 67.6;
  group.add(cupola);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.32, 10, 8), mats.steelFrame);
  antenna.position.y = 73;
  group.add(antenna);

  // Night sparkle point cloud along the tower silhouette
  const sparkleCount = 260;
  const positions = new Float32Array(sparkleCount * 3);
  for (let i = 0; i < sparkleCount; i++) {
    const h = 3 + Math.random() * 64;
    const halfSpan = h < 14 ? 7.2 - (h / 14) * 2.5 : h < 34 ? 4.8 - ((h - 14) / 20) * 1.8 : 2.8 - ((h - 34) / 34) * 1.8;
    const side = i % 4;
    const along = (Math.random() * 2 - 1) * halfSpan;
    positions[i * 3] = side < 2 ? along : side === 2 ? halfSpan : -halfSpan;
    positions[i * 3 + 1] = h;
    positions[i * 3 + 2] = side < 2 ? (side === 0 ? halfSpan : -halfSpan) : along;
  }
  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const sparkleMat = new THREE.PointsMaterial({
    color: 0xffe49e,
    size: 0.75,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
  group.add(sparkles);

  const beaconLight = new THREE.PointLight(0xffcb6b, 0, 95, 1.6);
  beaconLight.position.set(0, 68, 0);
  group.add(beaconLight);

  addShadow(group, true, true);
  sparkles.castShadow = false;
  return { group, sparkles, beaconLight };
}

// 2. L'ARC DE TRIOMPHE (-95, 0, -68)
export function buildArcDeTriomphe(mats: ParisMaterials): {
  group: THREE.Group;
  flame: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.name = 'monument-arc';

  // Circular raised stone island plaza
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(16, 16.4, 0.35, 32), mats.cobble);
  plaza.position.y = 0.17;
  group.add(plaza);

  // Left & Right monumental piers (with central walkable arch!)
  const pierGeo = new THREE.BoxGeometry(5.2, 13.5, 9.6);
  const leftPier = new THREE.Mesh(pierGeo, mats.limestone);
  leftPier.position.set(-5.2, 6.75, 0);
  group.add(leftPier);

  const rightPier = new THREE.Mesh(pierGeo, mats.limestone);
  rightPier.position.set(5.2, 6.75, 0);
  group.add(rightPier);

  // Sculpted pedestal reliefs & pilasters on piers
  const reliefGeo = new THREE.BoxGeometry(1.4, 4.2, 0.5);
  [-5.2, 5.2].forEach((px) => {
    [-4.95, 4.95].forEach((pz) => {
      const relief = new THREE.Mesh(reliefGeo, mats.whiteTravertine);
      relief.position.set(px, 4.2, pz);
      group.add(relief);
    });
  });

  // Central vaulted arch spandrel & entablature
  const topBlock = new THREE.Mesh(new THREE.BoxGeometry(15.8, 4.6, 9.8), mats.limestone);
  topBlock.position.y = 15.8;
  group.add(topBlock);

  // Extruded Arch crown
  const archShape = new THREE.Shape();
  archShape.moveTo(-7.8, 0);
  archShape.lineTo(7.8, 0);
  archShape.lineTo(7.8, 5.0);
  archShape.lineTo(-7.8, 5.0);
  archShape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 2.75, 0, Math.PI, false);
  archShape.holes.push(hole);
  const archExtrude = new THREE.ExtrudeGeometry(archShape, {
    depth: 9.6,
    bevelEnabled: true,
    bevelThickness: 0.15,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  archExtrude.translate(0, 0, -4.8);
  const archMesh = new THREE.Mesh(archExtrude, mats.limestone);
  archMesh.position.y = 8.6;
  group.add(archMesh);

  // Cornice & Attic Frieze
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.9, 10.6), mats.whiteTravertine);
  cornice.position.y = 13.8;
  group.add(cornice);

  const attic = new THREE.Mesh(new THREE.BoxGeometry(16.2, 2.2, 10.0), mats.limestone);
  attic.position.y = 18.6;
  group.add(attic);

  const topBalustrade = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.7, 10.4), mats.whiteTravertine);
  topBalustrade.position.y = 20.0;
  group.add(topBalustrade);

  // Tomb of the Unknown Soldier & Eternal Flame under the arch
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 1.8), mats.pinkGranite);
  slab.position.set(0, 0.42, 0);
  group.add(slab);

  const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.4, 0.25, 16), mats.brushedGold);
  brazier.position.set(0, 0.65, 0);
  group.add(brazier);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff9d2e });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.75, 10), flameMat);
  flame.position.set(0, 1.1, 0);
  group.add(flame);

  addShadow(group, true, true);
  flame.castShadow = false;
  return { group, flame };
}

// 3. LE PALAIS & LA PYRAMIDE DU LOUVRE (36, 0, -34)
export function buildLouvre(mats: ParisMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'monument-louvre';

  // Cour Napoléon paved plaza
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(46, 0.25, 42), mats.cobble);
  plaza.position.y = 0.12;
  group.add(plaza);

  // Reflecting water basins flanking the Pyramid
  const basinGeo = new THREE.BoxGeometry(10, 0.18, 10);
  const basinPositions: [number, number][] = [
    [-9.5, -8.5],
    [9.5, -8.5],
    [-9.5, 8.5],
    [9.5, 8.5],
  ];
  for (const [bx, bz] of basinPositions) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.35, 10.8), mats.limestone);
    rim.position.set(bx, 0.2, bz);
    group.add(rim);
    const water = new THREE.Mesh(basinGeo, mats.seineWater);
    water.position.set(bx, 0.34, bz);
    group.add(water);
  }

  // Main Louvre Glass Pyramid (4-sided cone)
  const pyrGeo = new THREE.ConeGeometry(8.2, 7.6, 4, 1);
  pyrGeo.rotateY(Math.PI / 4);
  const pyramid = new THREE.Mesh(pyrGeo, mats.louvreGlass);
  pyramid.position.y = 4.05;
  pyramid.renderOrder = 2;
  group.add(pyramid);

  // Brushed steel structural wireframe lattice over the pyramid
  const pyrEdges = new THREE.EdgesGeometry(pyrGeo);
  const pyrFrame = new THREE.LineSegments(
    pyrEdges,
    new THREE.LineBasicMaterial({ color: 0xbac4ce })
  );
  pyrFrame.position.copy(pyramid.position);
  group.add(pyrFrame);

  // 3 Mini flanking Pyramidions
  const miniGeo = new THREE.ConeGeometry(2.1, 2.0, 4);
  miniGeo.rotateY(Math.PI / 4);
  const miniCoords: [number, number][] = [
    [-9.5, 0],
    [9.5, 0],
    [0, -10.5],
  ];
  for (const [mx, mz] of miniCoords) {
    const mini = new THREE.Mesh(miniGeo, mats.louvreGlass);
    mini.position.set(mx, 1.25, mz);
    group.add(mini);
  }

  // Three Classical Palace Wings (North, East, South forming Cour Napoléon U-shape)
  const buildWing = (w: number, d: number, x: number, z: number) => {
    const wing = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 10.5, d), mats.haussmannFacade);
    body.position.y = 5.25;
    wing.add(body);

    // Mansard slate roof (trapezoidal prism via CylinderGeometry 4-sided)
    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, d) * 0.36, Math.min(w, d) * 0.68, 3.2, 4),
      mats.slateRoof
    );
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(w / Math.min(w, d), 1, d / Math.min(w, d));
    roof.position.y = 12.1;
    wing.add(roof);

    // Central pavilion pediment
    const pav = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w, 8), 12.2, Math.min(d, 8) + 0.8), mats.limestone);
    pav.position.y = 6.1;
    wing.add(pav);

    wing.position.set(x, 0, z);
    return wing;
  };

  group.add(buildWing(38, 8.5, 0, -17.5)); // North wing
  group.add(buildWing(38, 8.5, 0, 17.5));  // South wing
  group.add(buildWing(8.5, 43, 18.5, 0));  // East wing

  addShadow(group, true, true);
  pyramid.castShadow = false;
  return group;
}

// 4. CATHÉDRALE NOTRE-DAME DE PARIS (86, 0, 12)
export function buildNotreDame(mats: ParisMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'monument-notredame';

  // Main Nave & Choir body
  const nave = new THREE.Mesh(new THREE.BoxGeometry(24, 12.5, 11.5), mats.limestone);
  nave.position.set(2, 6.25, 0);
  group.add(nave);

  // Steep pitched Gothic lead roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-5.9, 0);
  roofShape.lineTo(5.9, 0);
  roofShape.lineTo(0, 5.0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 22, bevelEnabled: false });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-9, 12.5, 0);
  const roof = new THREE.Mesh(roofGeo, mats.slateRoof);
  group.add(roof);

  // Twin Gothic West Bell Towers (facing -X towards the Parvis)
  const towerGeo = new THREE.BoxGeometry(5.0, 21, 4.4);
  [-3.8, 3.8].forEach((tz) => {
    const tower = new THREE.Mesh(towerGeo, mats.limestone);
    tower.position.set(-10.5, 10.5, tz);
    group.add(tower);

    // Belfry louvered arches
    const belfry = new THREE.Mesh(new THREE.BoxGeometry(5.25, 4.5, 2.2), mats.slateRoof);
    belfry.position.set(-10.5, 16.8, tz);
    group.add(belfry);

    // Crown balustrade
    const crown = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.8, 4.8), mats.whiteTravertine);
    crown.position.set(-10.5, 21.2, tz);
    group.add(crown);
  });

  // Central West Facade Gallery & Triple Portals
  const westGallery = new THREE.Mesh(new THREE.BoxGeometry(4.6, 13.5, 3.6), mats.limestone);
  westGallery.position.set(-10.5, 6.75, 0);
  group.add(westGallery);

  // Glowing Rose Window (Rosace) on West Facade
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.35, 24), mats.roseGlass);
  rose.rotation.z = Math.PI / 2;
  rose.position.set(-12.9, 9.8, 0);
  group.add(rose);

  // Side Rose Windows on Transept
  [-6.0, 6.0].forEach((tz) => {
    const sideRose = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.35, 20), mats.roseGlass);
    sideRose.rotation.x = Math.PI / 2;
    sideRose.position.set(-1, 9.4, tz);
    group.add(sideRose);
  });

  // Flying Buttresses along both sides of the Nave
  const buttressGeo = new THREE.BoxGeometry(1.2, 9.0, 1.4);
  const flyerGeo = new THREE.BoxGeometry(0.7, 0.7, 3.2);
  for (let bx = -5; bx <= 10; bx += 3.6) {
    [-6.9, 6.9].forEach((bz) => {
      const pier = new THREE.Mesh(buttressGeo, mats.limestone);
      pier.position.set(bx, 4.5, bz);
      group.add(pier);

      const flyer = new THREE.Mesh(flyerGeo, mats.limestone);
      flyer.position.set(bx, 9.2, bz * 0.84);
      flyer.rotation.x = bz > 0 ? 0.45 : -0.45;
      group.add(flyer);
    });
  }

  // Reconstructed Gothic Flèche (Spire) at the crossing
  const flecheBase = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 4.5, 8), mats.slateRoof);
  flecheBase.position.set(-1, 18.2, 0);
  group.add(flecheBase);

  const flecheSpire = new THREE.Mesh(new THREE.ConeGeometry(0.85, 13.5, 8), mats.brushedGold);
  flecheSpire.position.set(-1, 26.8, 0);
  group.add(flecheSpire);

  addShadow(group, true, true);
  return group;
}

// 5. BASILIQUE DU SACRÉ-CŒUR (56, 8.5, -108)
export function buildSacreCoeur(mats: ParisMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'monument-sacrecoeur';

  // Parvis stone terrace plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(24, 0.8, 28), mats.whiteTravertine);
  plinth.position.y = 0.4;
  group.add(plinth);

  // Main Romano-Byzantine Basilica Body
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(18, 10.5, 20), mats.whiteTravertine);
  mainBody.position.set(0, 5.6, -2);
  group.add(mainBody);

  // Triple Portico Arched Entrance (South facing +Z)
  const portico = new THREE.Mesh(new THREE.BoxGeometry(12, 7.2, 3.6), mats.whiteTravertine);
  portico.position.set(0, 4.0, 9.2);
  group.add(portico);

  // Central Great Ovoid Dome (LatheGeometry for authentic ovoid profile!)
  const domePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(4.4, 0),
    new THREE.Vector2(4.4, 4.0),
    new THREE.Vector2(4.0, 7.5),
    new THREE.Vector2(2.6, 10.5),
    new THREE.Vector2(1.0, 12.2),
    new THREE.Vector2(0, 12.6),
  ];
  const domeGeo = new THREE.LatheGeometry(domePts, 24);
  const centralDome = new THREE.Mesh(domeGeo, mats.whiteTravertine);
  centralDome.position.set(0, 10.8, -1.5);
  group.add(centralDome);

  // Dome Lantern & Golden Cross
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 3.2, 12), mats.whiteTravertine);
  lantern.position.set(0, 24.4, -1.5);
  group.add(lantern);

  const domeTip = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 12), mats.brushedGold);
  domeTip.position.set(0, 27.0, -1.5);
  group.add(domeTip);

  // Flanking Side Domes
  const sideDomeGeo = new THREE.LatheGeometry(
    domePts.map((p) => new THREE.Vector2(p.x * 0.52, p.y * 0.56)),
    16
  );
  const sideDomeCoords: [number, number][] = [
    [-5.8, 5.2],
    [5.8, 5.2],
    [-5.8, -6.8],
    [5.8, -6.8],
  ];
  for (const [sx, sz] of sideDomeCoords) {
    const sd = new THREE.Mesh(sideDomeGeo, mats.whiteTravertine);
    sd.position.set(sx, 10.8, sz);
    group.add(sd);
  }

  // Tall North Campanile Bell Tower (housing La Savoyarde)
  const campanile = new THREE.Mesh(new THREE.BoxGeometry(5.2, 22, 5.2), mats.whiteTravertine);
  campanile.position.set(0, 11.4, -12.5);
  group.add(campanile);

  const campDome = new THREE.Mesh(sideDomeGeo, mats.whiteTravertine);
  campDome.position.set(0, 22.4, -12.5);
  group.add(campDome);

  addShadow(group, true, true);
  return group;
}

// 6. PLACE DE LA CONCORDE & OBÉLISQUE DE LOUXOR (-26, 0, -24)
export function buildConcorde(mats: ParisMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'monument-concorde';

  // Octagonal plaza carpet
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(21, 21.4, 0.18, 8), mats.cobble);
  plaza.position.y = 0.09;
  group.add(plaza);

  // Granite Pedestal of the Obelisk
  const base1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.4, 3.8), mats.limestone);
  base1.position.y = 0.8;
  group.add(base1);
  const base2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.0, 2.6), mats.pinkGranite);
  base2.position.y = 3.0;
  group.add(base2);

  // Luxor Obelisk Shaft (tapered 4-sided stone monolith)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.15, 13.5, 4), mats.pinkGranite);
  shaft.rotation.y = Math.PI / 4;
  shaft.position.y = 11.2;
  group.add(shaft);

  // Gilded Golden Pyramidion Cap
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.9, 4), mats.brushedGold);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 18.9;
  group.add(cap);

  // Twin Classical Fountains (North & South of the Obelisk)
  const buildFountain = (fz: number) => {
    const fGroup = new THREE.Group();
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.7, 20), mats.limestone);
    basin.position.y = 0.45;
    fGroup.add(basin);

    const waterDisk = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.1, 20), mats.seineWater);
    waterDisk.position.y = 0.82;
    fGroup.add(waterDisk);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 2.6, 12), mats.steelFrame);
    stem.position.y = 1.9;
    fGroup.add(stem);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 0.4, 0.55, 16), mats.steelFrame);
    bowl.position.y = 2.9;
    fGroup.add(bowl);

    fGroup.position.set(0, 0, fz);
    return fGroup;
  };

  group.add(buildFountain(-12));
  group.add(buildFountain(12));

  addShadow(group, true, true);
  return group;
}
