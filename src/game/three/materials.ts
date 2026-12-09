import * as THREE from 'three';
import { ParisTextures } from './textures';

export interface ParisMaterials {
  cobble: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  limestone: THREE.MeshStandardMaterial;
  whiteTravertine: THREE.MeshStandardMaterial;
  haussmannFacade: THREE.MeshStandardMaterial;
  zincRoof: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
  eiffelIron: THREE.MeshStandardMaterial;
  eiffelLattice: THREE.MeshStandardMaterial;
  brushedGold: THREE.MeshPhysicalMaterial;
  louvreGlass: THREE.MeshPhysicalMaterial;
  steelFrame: THREE.MeshStandardMaterial;
  pinkGranite: THREE.MeshStandardMaterial;
  roseGlass: THREE.MeshStandardMaterial;
  lawn: THREE.MeshStandardMaterial;
  seineWater: THREE.MeshPhysicalMaterial;
  riverBed: THREE.MeshStandardMaterial;
  missionGuide: THREE.MeshBasicMaterial;
  foliage: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  medallionGold: THREE.MeshPhysicalMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  terracottaChimney: THREE.MeshStandardMaterial;
  sidewalkStone: THREE.MeshStandardMaterial;
  waterUniforms: { uTime: { value: number } };
  setNightFactor: (nightFactor: number) => void;
  dispose: () => void;
}

export function createParisMaterials(
  textures: ParisTextures,
  isSoftwareGl: boolean
): ParisMaterials {
  const all: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    all.push(m);
    return m;
  };

  const cobble = reg(
    new THREE.MeshStandardMaterial({
      map: textures.cobbleMap,
      roughness: 0.82,
      metalness: 0.04,
    })
  );

  const asphalt = reg(
    new THREE.MeshStandardMaterial({
      color: 0x3b3d42,
      roughness: 0.88,
      metalness: 0.05,
    })
  );

  const limestone = reg(
    new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      color: 0xe6dac4,
      roughness: 0.78,
      metalness: 0.02,
    })
  );

  const whiteTravertine = reg(
    new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      color: 0xf6f3eb,
      roughness: 0.68,
      metalness: 0.03,
    })
  );

  const haussmannFacade = reg(
    new THREE.MeshStandardMaterial({
      map: textures.haussmannMap,
      emissiveMap: textures.haussmannEmissiveMap,
      emissive: new THREE.Color(0xffb95e),
      emissiveIntensity: 0.0,
      roughness: 0.74,
      metalness: 0.05,
    })
  );

  const zincRoof = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5d6770,
      roughness: 0.44,
      metalness: 0.42,
    })
  );

  const slateRoof = reg(
    new THREE.MeshStandardMaterial({
      color: 0x39414a,
      roughness: 0.56,
      metalness: 0.22,
    })
  );

  const eiffelIron = reg(
    new THREE.MeshStandardMaterial({
      color: 0x6f5848,
      roughness: 0.52,
      metalness: 0.58,
    })
  );

  const eiffelLattice = reg(
    new THREE.MeshStandardMaterial({
      map: textures.eiffelLatticeMap,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.48,
      metalness: 0.62,
    })
  );

  const brushedGold = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4c254,
      roughness: 0.18,
      metalness: 0.94,
      anisotropy: isSoftwareGl ? 0 : 0.75,
      clearcoat: 0.4,
    })
  );

  const louvreGlass = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbe8f5,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.82,
      transparent: true,
      opacity: isSoftwareGl ? 0.55 : 1.0,
      ior: 1.52,
      thickness: 0.9,
      clearcoat: 1.0,
      envMapIntensity: 1.4,
    })
  );

  const steelFrame = reg(
    new THREE.MeshStandardMaterial({
      color: 0x9fa7b0,
      roughness: 0.26,
      metalness: 0.88,
    })
  );

  const pinkGranite = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc89a87,
      roughness: 0.65,
      metalness: 0.06,
    })
  );

  const roseGlass = reg(
    new THREE.MeshStandardMaterial({
      map: textures.roseWindowMap,
      emissiveMap: textures.roseWindowMap,
      emissive: new THREE.Color(0xffdfa8),
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.1,
    })
  );

  const lawn = reg(
    new THREE.MeshStandardMaterial({
      map: textures.lawnMap,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const waterUniforms = { uTime: { value: 0 } };
  const seineWater = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0x1a5f78,
      roughness: 0.14,
      metalness: 0.16,
      normalMap: textures.waterNormalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.91,
      envMapIntensity: 1.45,
    })
  );

  seineWater.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed.y += sin(position.x * 0.18 + uTime * 1.4) * 0.06
                        + cos(position.z * 0.25 + uTime * 1.1) * 0.04;`
      );
  };

  const riverBed = reg(
    new THREE.MeshStandardMaterial({
      color: 0x0b1e28,
      roughness: 0.95,
      metalness: 0.02,
    })
  );

  const missionGuide = reg(
    new THREE.MeshBasicMaterial({
      map: textures.guideArrowMap,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  const foliage = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4f7842,
      roughness: 0.86,
      metalness: 0.0,
    })
  );

  const bark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5c4a3b,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const lampGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: new THREE.Color(0xffbd59),
      emissiveIntensity: 0.3,
      roughness: 0.2,
    })
  );

  const medallionGold = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xffd25a,
      emissive: new THREE.Color(0xc98312),
      emissiveIntensity: 0.32,
      roughness: 0.15,
      metalness: 0.95,
      clearcoat: 0.8,
    })
  );

  const wroughtIron = reg(
    new THREE.MeshStandardMaterial({
      color: 0x1d2228,
      roughness: 0.42,
      metalness: 0.72,
    })
  );

  const terracottaChimney = reg(
    new THREE.MeshStandardMaterial({
      color: 0xb56747,
      roughness: 0.84,
      metalness: 0.04,
    })
  );

  const sidewalkStone = reg(
    new THREE.MeshStandardMaterial({
      color: 0x9b958b,
      roughness: 0.86,
      metalness: 0.04,
    })
  );

  const setNightFactor = (nightFactor: number) => {
    haussmannFacade.emissiveIntensity = THREE.MathUtils.lerp(0.05, 1.15, nightFactor);
    lampGlow.emissiveIntensity = THREE.MathUtils.lerp(0.25, 2.6, nightFactor);
    roseGlass.emissiveIntensity = THREE.MathUtils.lerp(0.3, 1.6, nightFactor);
  };

  return {
    cobble,
    asphalt,
    limestone,
    whiteTravertine,
    haussmannFacade,
    zincRoof,
    slateRoof,
    eiffelIron,
    eiffelLattice,
    brushedGold,
    louvreGlass,
    steelFrame,
    pinkGranite,
    roseGlass,
    lawn,
    seineWater,
    riverBed,
    missionGuide,
    foliage,
    bark,
    lampGlow,
    medallionGold,
    wroughtIron,
    terracottaChimney,
    sidewalkStone,
    waterUniforms,
    setNightFactor,
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}
