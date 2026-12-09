import * as THREE from 'three';
import { MONUMENT_BY_ID } from '../data/monuments';
import { CameraMode, EnterableBuildingDefinition, MonumentId, TimeOfDay } from '../types';
import { ParisMaterials } from './materials';
import { groundHeightAt } from './terrain';

export interface TimePreset {
  skyColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  nightFactor: number;
  exposure: number;
}

export const TIME_PRESETS: Record<TimeOfDay, TimePreset> = {
  morning: {
    skyColor: new THREE.Color(0xc5d8e8),
    fogColor: new THREE.Color(0xcfdde8),
    fogDensity: 0.0036,
    sunColor: new THREE.Color(0xfff1dc),
    sunIntensity: 2.0,
    sunPos: new THREE.Vector3(75, 85, 65),
    hemiSky: new THREE.Color(0xbcd6ef),
    hemiGround: new THREE.Color(0x6e6659),
    hemiIntensity: 0.95,
    nightFactor: 0.0,
    exposure: 1.08,
  },
  golden: {
    skyColor: new THREE.Color(0xe6b685),
    fogColor: new THREE.Color(0xdfad7c),
    fogDensity: 0.0038,
    sunColor: new THREE.Color(0xffb45c),
    sunIntensity: 2.6,
    sunPos: new THREE.Vector3(-120, 48, 55),
    hemiSky: new THREE.Color(0xffd2a1),
    hemiGround: new THREE.Color(0x52463d),
    hemiIntensity: 0.88,
    nightFactor: 0.18,
    exposure: 1.12,
  },
  twilight: {
    skyColor: new THREE.Color(0x3a4a72),
    fogColor: new THREE.Color(0x465178),
    fogDensity: 0.0042,
    sunColor: new THREE.Color(0xff8e63),
    sunIntensity: 1.15,
    sunPos: new THREE.Vector3(-135, 22, -40),
    hemiSky: new THREE.Color(0x5b70a3),
    hemiGround: new THREE.Color(0x282a38),
    hemiIntensity: 0.72,
    nightFactor: 0.68,
    exposure: 1.05,
  },
  night: {
    skyColor: new THREE.Color(0x0c1324),
    fogColor: new THREE.Color(0x111a2e),
    fogDensity: 0.0046,
    sunColor: new THREE.Color(0x9cb4e8),
    sunIntensity: 0.55,
    sunPos: new THREE.Vector3(60, 95, -50),
    hemiSky: new THREE.Color(0x263963),
    hemiGround: new THREE.Color(0x161822),
    hemiIntensity: 0.58,
    nightFactor: 1.0,
    exposure: 1.06,
  },
};

const _camDesired = new THREE.Vector3();
const _camLookDesired = new THREE.Vector3();
const _shakeVec = new THREE.Vector3();

export interface AtmosphereState {
  currentTimeOfDay: TimeOfDay;
  skyColorCurrent: THREE.Color;
  fogColorCurrent: THREE.Color;
  nightFactorCurrent: number;
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  mats: ParisMaterials;
  eiffelSparkles?: THREE.Points;
  eiffelBeaconLight?: THREE.PointLight;
  eternalFlame?: THREE.Mesh;
}

export function updateAtmosphere(state: AtmosphereState, dt: number, elapsed: number): void {
  const target = TIME_PRESETS[state.currentTimeOfDay];
  const k = 1 - Math.exp(-2.8 * dt);

  state.skyColorCurrent.lerp(target.skyColor, k);
  state.fogColorCurrent.lerp(target.fogColor, k);
  if (state.scene.fog instanceof THREE.FogExp2) {
    state.scene.fog.color.copy(state.fogColorCurrent);
    state.scene.fog.density = THREE.MathUtils.lerp(
      state.scene.fog.density,
      target.fogDensity,
      k
    );
  }

  state.sunLight.color.lerp(target.sunColor, k);
  state.sunLight.intensity = THREE.MathUtils.lerp(
    state.sunLight.intensity,
    target.sunIntensity,
    k
  );
  state.sunLight.position.lerp(target.sunPos, k);

  state.hemiLight.color.lerp(target.hemiSky, k);
  state.hemiLight.groundColor.lerp(target.hemiGround, k);
  state.hemiLight.intensity = THREE.MathUtils.lerp(
    state.hemiLight.intensity,
    target.hemiIntensity,
    k
  );

  state.nightFactorCurrent = THREE.MathUtils.lerp(
    state.nightFactorCurrent,
    target.nightFactor,
    k
  );
  state.mats.setNightFactor(state.nightFactorCurrent);
  state.renderer.toneMappingExposure = THREE.MathUtils.lerp(
    state.renderer.toneMappingExposure,
    target.exposure,
    k
  );

  if (state.eiffelSparkles && state.eiffelBeaconLight) {
    const sMat = state.eiffelSparkles.material as THREE.PointsMaterial;
    const shimmer = 0.55 + 0.45 * Math.sin(elapsed * 5.2);
    sMat.opacity = Math.min(1, state.nightFactorCurrent * shimmer);
    state.eiffelBeaconLight.intensity = state.nightFactorCurrent * 28;
  }

  if (state.eternalFlame) {
    const flicker = 0.85 + Math.sin(elapsed * 14) * 0.18 + Math.cos(elapsed * 23) * 0.1;
    state.eternalFlame.scale.set(1, flicker, 1);
  }
}

export function updateTitleCamera(
  camera: THREE.PerspectiveCamera,
  camCurrentPos: THREE.Vector3,
  camCurrentLook: THREE.Vector3,
  dt: number,
  elapsed: number
): void {
  const t = elapsed * 0.085;
  const radius = 108;
  const centerX = -15;
  const centerZ = -8;
  _camDesired.set(
    centerX + Math.cos(t) * radius,
    36 + Math.sin(elapsed * 0.25) * 6,
    centerZ + Math.sin(t) * radius
  );
  _camLookDesired.set(Math.cos(t + 0.5) * 28, 14, Math.sin(t + 0.5) * 24);

  const k = 1 - Math.exp(-3.0 * dt);
  camCurrentPos.lerp(_camDesired, k);
  camCurrentLook.lerp(_camLookDesired, k);
  camera.position.copy(camCurrentPos);
  camera.lookAt(camCurrentLook);
}

export function updateInspectionCamera(
  camera: THREE.PerspectiveCamera,
  camCurrentPos: THREE.Vector3,
  camCurrentLook: THREE.Vector3,
  monumentId: MonumentId,
  orbitAngle: number,
  isDragging: boolean,
  dt: number
): number {
  const m = MONUMENT_BY_ID[monumentId];
  if (!m) return orbitAngle;

  const nextAngle = isDragging ? orbitAngle : orbitAngle + dt * 0.32;
  const dist = Math.hypot(m.inspectOffset[0], m.inspectOffset[2]);
  _camDesired.set(
    m.position[0] + Math.cos(nextAngle) * dist,
    m.position[1] + m.inspectOffset[1],
    m.position[2] + Math.sin(nextAngle) * dist
  );
  _camLookDesired.set(
    m.position[0],
    m.position[1] + (m.id === 'eiffel' ? 24 : 10),
    m.position[2]
  );

  const k = 1 - Math.exp(-5.0 * dt);
  camCurrentPos.lerp(_camDesired, k);
  camCurrentLook.lerp(_camLookDesired, k);
  camera.position.copy(camCurrentPos);
  camera.lookAt(camCurrentLook);
  return nextAngle;
}

export interface GameplayCameraParams {
  camera: THREE.PerspectiveCamera;
  camCurrentPos: THREE.Vector3;
  camCurrentLook: THREE.Vector3;
  focus: THREE.Vector3;
  inVehicle: boolean;
  speedNorm: number;
  nitroActive?: boolean;
  headingRad?: number;
  travelYawRad?: number;
  cameraMode: CameraMode;
  insideBuilding: EnterableBuildingDefinition | null;
  camYaw: number;
  camPitch: number;
  camDistance: number;
  camShake: number;
  dt: number;
}

export function updateGameplayCamera(params: GameplayCameraParams): number {
  const {
    camera,
    camCurrentPos,
    camCurrentLook,
    focus,
    inVehicle,
    speedNorm,
    nitroActive = false,
    headingRad,
    travelYawRad,
    cameraMode,
    insideBuilding,
    camYaw,
    camPitch,
    camDistance,
    dt,
  } = params;
  let { camShake } = params;

  const desiredFov =
    cameraMode === 'aerial' ? 54 : 54 + speedNorm * 11 + (nitroActive ? 4 : 0);
  if (Math.abs(camera.fov - desiredFov) > 0.05) {
    camera.fov = THREE.MathUtils.damp(camera.fov, desiredFov, 7, dt);
    camera.updateProjectionMatrix();
  }

  if (insideBuilding) {
    const dist = 7.4;
    const horizDist = Math.cos(camPitch * 0.7) * dist;
    const vertDist = Math.min(3.8, Math.sin(camPitch * 0.7) * dist + 2.2);
    const cx = insideBuilding.interiorCenter[0];
    const cz = insideBuilding.interiorCenter[2];
    _camDesired.set(
      THREE.MathUtils.clamp(focus.x + Math.sin(camYaw) * horizDist, cx - 7.1, cx + 7.1),
      focus.y + vertDist,
      THREE.MathUtils.clamp(focus.z + Math.cos(camYaw) * horizDist, cz - 6.1, cz + 6.1)
    );
    _camLookDesired.set(focus.x, focus.y + 1.8, focus.z);
  } else if (cameraMode === 'aerial') {
    _camDesired.set(
      focus.x + Math.sin(camYaw) * 34,
      focus.y + 38,
      focus.z + Math.cos(camYaw) * 34
    );
    _camLookDesired.set(focus.x, focus.y + 2, focus.z);
  } else {
    const dist = inVehicle
      ? Math.max(11.8, camDistance) + speedNorm * 2.1 + (nitroActive ? 1.1 : 0)
      : camDistance;
    const horizDist = Math.cos(camPitch) * dist;
    const vertDist = Math.sin(camPitch) * dist + (inVehicle ? 2.35 + speedNorm * 0.35 : 2.6);
    _camDesired.set(
      focus.x + Math.sin(camYaw) * horizDist,
      focus.y + vertDist,
      focus.z + Math.cos(camYaw) * horizDist
    );
    const camGround = Math.max(0, groundHeightAt(_camDesired.x, _camDesired.z));
    if (_camDesired.y < camGround + 1.5) {
      _camDesired.y = camGround + 1.5;
    }

    const lookYaw = travelYawRad ?? headingRad ?? camYaw + Math.PI;
    const lookAhead = inVehicle ? speedNorm * 2.8 : 0;
    _camLookDesired.set(
      focus.x + Math.sin(lookYaw) * lookAhead,
      focus.y + (inVehicle ? 1.55 : 2.1),
      focus.z + Math.cos(lookYaw) * lookAhead
    );
  }

  const posDamp = inVehicle && cameraMode === 'third-person' ? 8.5 : 10.0;
  const kPos = 1 - Math.exp(-posDamp * dt);
  const kLook = 1 - Math.exp(-11.5 * dt);
  camCurrentPos.lerp(_camDesired, kPos);
  camCurrentLook.lerp(_camLookDesired, kLook);

  if (camShake > 0.001) {
    camShake = Math.max(0, camShake - dt * 2.5);
    _shakeVec.set(
      (Math.random() - 0.5) * camShake,
      (Math.random() - 0.5) * camShake,
      (Math.random() - 0.5) * camShake
    );
    camera.position.copy(camCurrentPos).add(_shakeVec);
  } else {
    camera.position.copy(camCurrentPos);
  }
  camera.lookAt(camCurrentLook);
  return camShake;
}
