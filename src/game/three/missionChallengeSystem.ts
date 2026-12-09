import * as THREE from 'three';
import { SoundEngine } from '../audio/soundEngine';
import { MISSIONS } from '../data/monuments';
import { saveGarageData } from '../data/persistence';
import { GarageSaveData, MissionDefinition } from '../types';
import { BuiltVehicle } from './vehiclesBuilder';

export interface MissionRuntimeState {
  activeMissionId: string | null;
  activeMissionStepIndex: number;
  activeMissionTimer: number;
  challengeJumps: number;
  challengeRadars: number;
  challengeDriftScore: number;
  challengeEvadeClock: number;
  wantedStars: number;
  wantedEvadeTimer: number;
  policeSpawnTimer: number;
  inHeliSpotlight: boolean;
}

export interface MissionUpdateCallbacks {
  vehicles: BuiltVehicle[];
  activeVehicle: BuiltVehicle | null;
  playerPos: THREE.Vector3;
  completedMissions: Set<string>;
  garageSave: GarageSaveData;
  sound: SoundEngine;
  onSpawnPoliceBackup: () => void;
  onAddCash: (delta: number) => void;
  onPersistProgress: () => void;
  onUpdateCheckpointVisual: () => void;
  onSpawnBurst: (x: number, y: number, z: number, colorHex: number, count: number) => void;
  onToast: (msg: string) => void;
  onIntroCompleted?: (rewardCash: number) => void;
}

export function computeChallengeCompletionScore(
  mission: MissionDefinition,
  timeLeftSec: number,
  vehicleHealth: number | null,
  challengeDriftScore: number,
  challengeJumps: number
): { intactBonus: number; totalReward: number; score: number } {
  const intactBonus =
    mission.minVehicleHealthPct &&
    vehicleHealth !== null &&
    vehicleHealth >= mission.minVehicleHealthPct
      ? 400
      : 0;
  const totalReward = mission.rewardCash + intactBonus;
  const score =
    totalReward +
    timeLeftSec * 20 +
    Math.round(challengeDriftScore * 0.5) +
    challengeJumps * 150;
  return { intactBonus, totalReward, score };
}

export function computeActiveMissionLabel(
  mission: MissionDefinition | undefined | null,
  stepIndex: number,
  wantedStars: number,
  challengeRadars: number,
  challengeJumps: number,
  challengeDriftScore: number
): string | null {
  if (!mission) return null;
  if (mission.challengeKind === 'stunt-radar') {
    return `Radars ${Math.min(challengeRadars, mission.targetRadars ?? 2)}/${
      mission.targetRadars ?? 2
    } · Tremplin ${Math.min(challengeJumps, mission.targetJumps ?? 1)}/${
      mission.targetJumps ?? 1
    } · Drift ${Math.min(Math.round(challengeDriftScore), mission.targetDriftPts ?? 200)}/${
      mission.targetDriftPts ?? 200
    }`;
  }
  if (mission.challengeKind === 'evasion-survive') {
    return wantedStars > 0
      ? `Évasion ${wantedStars} ★ · Tenez bon ou semez les patrouilles !`
      : 'Police semée !';
  }
  return mission.steps[stepIndex]?.label ?? null;
}

export function updateWantedAndMissionsState(
  state: MissionRuntimeState,
  cb: MissionUpdateCallbacks,
  dt: number
): void {
  const playerRef = cb.activeVehicle ? cb.activeVehicle.pos : cb.playerPos;

  // Police pursuit audio & spawn escalation
  if (state.wantedStars > 0) {
    cb.sound.updatePoliceSiren(state.wantedStars);
    state.policeSpawnTimer += dt;
    if (state.policeSpawnTimer >= 4.0) {
      state.policeSpawnTimer = 0;
      cb.onSpawnPoliceBackup();
    }

    let closestCop = Infinity;
    for (const v of cb.vehicles) {
      if (!v.isPolice) continue;
      const d = Math.hypot(v.pos.x - playerRef.x, v.pos.z - playerRef.z);
      if (d < closestCop) closestCop = d;
    }
    if (closestCop > 46 && !state.inHeliSpotlight) {
      state.wantedEvadeTimer += dt;
      if (state.wantedEvadeTimer >= 10) {
        state.wantedStars = 0;
        state.wantedEvadeTimer = 0;
        cb.onAddCash(500);
        cb.sound.playMissionComplete();
        cb.onToast('Police semée ! +500 €');
      }
    } else {
      state.wantedEvadeTimer = state.inHeliSpotlight
        ? 0
        : Math.max(0, state.wantedEvadeTimer - dt * 1.5);
    }
  }

  // Active Mission / Express Challenge Logic & Records
  if (!state.activeMissionId) return;
  const mission = MISSIONS.find((m) => m.id === state.activeMissionId);
  if (!mission) return;

  state.activeMissionTimer -= dt;
  state.challengeEvadeClock += dt;

  const finishMission = () => {
    cb.completedMissions.add(mission.id);
    const timeLeft = Math.max(0, Math.ceil(state.activeMissionTimer));
    const { totalReward, score } = computeChallengeCompletionScore(
      mission,
      timeLeft,
      cb.activeVehicle ? cb.activeVehicle.health : null,
      state.challengeDriftScore,
      state.challengeJumps
    );
    cb.onAddCash(totalReward);

    const prev = cb.garageSave.records.challengesById[mission.id];
    cb.garageSave.records.challengesById[mission.id] = {
      bestTimeRemainingSec: Math.max(prev?.bestTimeRemainingSec ?? 0, timeLeft),
      bestScore: Math.max(prev?.bestScore ?? 0, score),
      completions: (prev?.completions ?? 0) + 1,
    };
    cb.onPersistProgress();
    saveGarageData(cb.garageSave);

    state.activeMissionId = null;
    cb.onUpdateCheckpointVisual();
    cb.sound.playMissionComplete();
    if (mission.isIntro) {
      cb.onIntroCompleted?.(totalReward);
      cb.onToast(
        `Première livraison réussie ! +${totalReward} € · Passez au Garage pour améliorer votre monture !`
      );
    } else {
      cb.onToast(`Défi réussi : ${mission.title} ! +${totalReward} € (Score ${score})`);
    }
  };

  if (mission.challengeKind === 'evasion-survive') {
    if (state.wantedStars === 0 || state.activeMissionTimer <= 0) {
      state.wantedStars = 0;
      state.wantedEvadeTimer = 0;
      finishMission();
    }
    return;
  }

  if (mission.challengeKind === 'stunt-radar') {
    const radarsOk = state.challengeRadars >= (mission.targetRadars ?? 2);
    const jumpsOk = state.challengeJumps >= (mission.targetJumps ?? 1);
    const driftOk = state.challengeDriftScore >= (mission.targetDriftPts ?? 200);
    if (radarsOk && jumpsOk && driftOk) {
      finishMission();
      return;
    }
    if (state.activeMissionTimer <= 0) {
      state.activeMissionId = null;
      cb.onUpdateCheckpointVisual();
      cb.onToast(`Défi échoué : temps écoulé (${mission.title})`);
    }
    return;
  }

  if (state.activeMissionTimer <= 0) {
    state.activeMissionId = null;
    cb.onUpdateCheckpointVisual();
    cb.onToast(`Contrat échoué : temps écoulé (${mission.title})`);
    return;
  }

  const step = mission.steps[state.activeMissionStepIndex];
  if (step) {
    const mountedMotorVehicle = Boolean(cb.activeVehicle && !cb.activeVehicle.isBike);
    const d = Math.hypot(playerRef.x - step.target[0], playerRef.z - step.target[2]);
    const stepComplete = step.requireVehicleMount
      ? mountedMotorVehicle && d <= Math.max(step.radius, 18)
      : d <= step.radius;

    if (stepComplete) {
      state.activeMissionStepIndex++;
      cb.sound.playMedallion();
      cb.onSpawnBurst(step.target[0], step.target[1] + 2, step.target[2], 0x38bdf8, 24);
      if (state.activeMissionStepIndex >= mission.steps.length) {
        finishMission();
      } else {
        cb.onUpdateCheckpointVisual();
        const nextStep = mission.steps[state.activeMissionStepIndex];
        cb.onToast(step.narrativeLine ?? nextStep.label);
      }
    }
  }
}
