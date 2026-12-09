import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { SoundEngine } from '../audio/soundEngine';
import { MISSIONS } from '../data/monuments';
import { createDefaultGarageSave } from '../data/persistence';
import { resolveWorldCollisions } from '../three/collisionSystem';
import {
  computeActiveMissionLabel,
  computeChallengeCompletionScore,
  MissionRuntimeState,
  updateWantedAndMissionsState,
} from '../three/missionChallengeSystem';
import {
  computeGuidedWaypoints,
  resolveMissionGuideTarget,
} from '../three/missionGuide';
import { ParisEngine } from '../three/ParisEngine';
import {
  DrivingRuntimeState,
  TouchInputState,
  updateDrivenVehicleState,
} from '../three/playerVehicleController';
import { isInSeineWater, seineCenterZ } from '../three/terrain';
import { createVehicleMesh, VEHICLE_SPECS } from '../three/vehiclesBuilder';
import { HudSnapshot } from '../types';

const NO_TOUCH: TouchInputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  brake: false,
  nitro: false,
};

function createDrvState(): DrivingRuntimeState {
  return {
    nitroCharge: 1,
    nitroActive: false,
    nitroWasActive: false,
    driftComboScore: 0,
    driftActive: false,
    driftSlipAngle: 0,
    isBraking: false,
    challengeJumps: 0,
    challengeRadars: 0,
    challengeDriftScore: 0,
    vehicleAirTimer: 0,
    stuntCooldown: 0,
    garageCooldown: 0,
    wantedStars: 0,
    wantedEvadeTimer: 0,
    camYaw: 0,
  };
}

describe('collisionSystem', () => {
  it('blocks players from entering the Seine channel and returns push-out normals on building boxes', () => {
    const riverZ = seineCenterZ(0);
    const blocked = resolveWorldCollisions(0, riverZ, 0, 0.65, 0, riverZ + 22);
    expect(blocked.z).toBe(riverZ + 22);
    expect(blocked.hit).toBe(true);

    const resolvedBox = resolveWorldCollisions(
      0,
      0,
      0,
      0.5,
      -5,
      0,
      [{ minX: -2, maxX: 2, minZ: -2, maxZ: 2 }]
    );
    expect(resolvedBox.x).toBe(-2.5);
    expect(resolvedBox.hit).toBe(true);
    expect(resolvedBox.normalX).toBe(-1);
    expect(resolvedBox.normalZ).toBe(0);
  });
});

describe('driving physics & vehicle differentiation', () => {
  it('differentiates scooter, vintage2cv, and sport handling profiles', () => {
    expect(VEHICLE_SPECS.scooter.handling.rollFactor).toBeGreaterThan(
      VEHICLE_SPECS.sport.handling.rollFactor
    );
    expect(VEHICLE_SPECS.vintage2cv.handling.rollFactor).toBeGreaterThan(
      VEHICLE_SPECS.sport.handling.rollFactor
    );
    expect(VEHICLE_SPECS.sport.handling.maxSlipRad).toBeGreaterThan(
      VEHICLE_SPECS.scooter.handling.maxSlipRad
    );
    expect(VEHICLE_SPECS.sport.handling.brakeDecel).toBeGreaterThan(
      VEHICLE_SPECS.vintage2cv.handling.brakeDecel
    );
  });

  it('brakes smoothly before reversing and slides along walls on shallow scrapes', () => {
    const sound = new SoundEngine();
    const garageSave = createDefaultGarageSave();
    const car = createVehicleMesh('test-sport', 'sport', 0, 0, -58, 0, 'parked');
    car.speed = 20;
    const drv = createDrvState();

    // Pressing backward while moving forward triggers braking rather than immediate negative speed
    updateDrivenVehicleState(
      drv,
      {
        vehicle: car,
        heldKeys: new Set(['KeyS']),
        touchKeys: NO_TOUCH,
        garageSave,
        storefrontColliders: [],
        radarFlashes: new Map(),
        radarFlashTimers: new Map(),
        radarCooldowns: new Map(),
        isDragging: false,
        elapsedTime: 1,
        sound,
        onAddCash: vi.fn(),
        onAddWantedStar: vi.fn(),
        onToast: vi.fn(),
        onSpawnBurst: vi.fn(),
        onCamShake: vi.fn(),
        onSyncPlayerPos: vi.fn(),
        onWrecked: vi.fn(),
      },
      0.1
    );
    expect(drv.isBraking).toBe(true);
    expect(car.speed).toBeGreaterThan(0);
    expect(car.speed).toBeLessThan(20);

    // Shallow graze along a wall parallel to travel direction (Z-axis) slides instead of bouncing backwards
    const wallCollider = [{ minX: 1.0, maxX: 6.0, minZ: -80, maxZ: -40 }];
    car.pos.set(-0.4, 0, -58);
    car.yaw = 0.2; // Slight angle toward wall at X=1.0
    car.speed = 18;
    updateDrivenVehicleState(
      drv,
      {
        vehicle: car,
        heldKeys: new Set(['KeyW']),
        touchKeys: NO_TOUCH,
        garageSave,
        storefrontColliders: wallCollider,
        radarFlashes: new Map(),
        radarFlashTimers: new Map(),
        radarCooldowns: new Map(),
        isDragging: false,
        elapsedTime: 1.1,
        sound,
        onAddCash: vi.fn(),
        onAddWantedStar: vi.fn(),
        onToast: vi.fn(),
        onSpawnBurst: vi.fn(),
        onCamShake: vi.fn(),
        onSyncPlayerPos: vi.fn(),
        onWrecked: vi.fn(),
      },
      0.05
    );
    expect(car.speed).toBeGreaterThan(10);
  });
});

describe('missionChallengeSystem', () => {
  it('completes guided intro vehicle-mount step only on motorized vehicle and triggers onIntroCompleted', () => {
    const garageSave = createDefaultGarageSave();
    const completedMissions = new Set<string>();
    const sound = new SoundEngine();
    const onIntroCompleted = vi.fn();
    const scooter = createVehicleMesh('intro-scoot', 'scooter', -88, 0, 79, Math.PI, 'parked');

    const state: MissionRuntimeState = {
      activeMissionId: 'mission-intro-coursier',
      activeMissionStepIndex: 0,
      activeMissionTimer: 120,
      challengeJumps: 0,
      challengeRadars: 0,
      challengeDriftScore: 0,
      challengeEvadeClock: 0,
      wantedStars: 0,
      wantedEvadeTimer: 0,
      policeSpawnTimer: 0,
      inHeliSpotlight: false,
    };

    // On foot right at scooter spot: Step 0 must NOT complete yet
    updateWantedAndMissionsState(
      state,
      {
        vehicles: [scooter],
        activeVehicle: null,
        playerPos: new THREE.Vector3(-88, 0, 79),
        completedMissions,
        garageSave,
        sound,
        onSpawnPoliceBackup: vi.fn(),
        onAddCash: vi.fn(),
        onPersistProgress: vi.fn(),
        onUpdateCheckpointVisual: vi.fn(),
        onSpawnBurst: vi.fn(),
        onToast: vi.fn(),
        onIntroCompleted,
      },
      0.016
    );
    expect(state.activeMissionStepIndex).toBe(0);

    // Mounted on scooter: Step 0 advances to Step 1
    updateWantedAndMissionsState(
      state,
      {
        vehicles: [scooter],
        activeVehicle: scooter,
        playerPos: new THREE.Vector3(-88, 0, 79),
        completedMissions,
        garageSave,
        sound,
        onSpawnPoliceBackup: vi.fn(),
        onAddCash: vi.fn(),
        onPersistProgress: vi.fn(),
        onUpdateCheckpointVisual: vi.fn(),
        onSpawnBurst: vi.fn(),
        onToast: vi.fn(),
        onIntroCompleted,
      },
      0.016
    );
    expect(state.activeMissionStepIndex).toBe(1);

    // Arrive at Bistrot Le Zinc -> Step 2, then Tour Eiffel -> completes & fires onIntroCompleted
    scooter.pos.set(-66, 0, 62);
    updateWantedAndMissionsState(
      state,
      {
        vehicles: [scooter],
        activeVehicle: scooter,
        playerPos: new THREE.Vector3(-66, 0, 62),
        completedMissions,
        garageSave,
        sound,
        onSpawnPoliceBackup: vi.fn(),
        onAddCash: vi.fn(),
        onPersistProgress: vi.fn(),
        onUpdateCheckpointVisual: vi.fn(),
        onSpawnBurst: vi.fn(),
        onToast: vi.fn(),
        onIntroCompleted,
      },
      0.016
    );
    expect(state.activeMissionStepIndex).toBe(2);

    scooter.pos.set(-88, 0, 56);
    updateWantedAndMissionsState(
      state,
      {
        vehicles: [scooter],
        activeVehicle: scooter,
        playerPos: new THREE.Vector3(-88, 0, 56),
        completedMissions,
        garageSave,
        sound,
        onSpawnPoliceBackup: vi.fn(),
        onAddCash: vi.fn(),
        onPersistProgress: vi.fn(),
        onUpdateCheckpointVisual: vi.fn(),
        onSpawnBurst: vi.fn(),
        onToast: vi.fn(),
        onIntroCompleted,
      },
      0.016
    );
    expect(completedMissions.has('mission-intro-coursier')).toBe(true);
    expect(onIntroCompleted).toHaveBeenCalledTimes(1);
  });

  it('computes intact vehicle bonus and completion score accurately', () => {
    const livraison = MISSIONS.find((m) => m.id === 'mission-rive-gauche')!;
    const withBonus = computeChallengeCompletionScore(livraison, 25, 92, 120, 2);
    const withoutBonus = computeChallengeCompletionScore(livraison, 25, 25, 120, 2);

    expect(withBonus.intactBonus).toBe(400);
    expect(withoutBonus.intactBonus).toBe(0);
    expect(withBonus.totalReward - withoutBonus.totalReward).toBe(400);
  });

  it('completes stunt-radar express challenge when radar, jump, and drift goals are met', () => {
    const garageSave = createDefaultGarageSave();
    const completedMissions = new Set<string>();
    const sound = new SoundEngine();
    let earned = 0;
    let persisted = false;
    const toasts: string[] = [];

    const state: MissionRuntimeState = {
      activeMissionId: 'mission-radar-cascades',
      activeMissionStepIndex: 0,
      activeMissionTimer: 42,
      challengeJumps: 2,
      challengeRadars: 2,
      challengeDriftScore: 500,
      challengeEvadeClock: 18,
      wantedStars: 1,
      wantedEvadeTimer: 0,
      policeSpawnTimer: 0,
      inHeliSpotlight: false,
    };

    const label = computeActiveMissionLabel(
      MISSIONS.find((m) => m.id === 'mission-radar-cascades'),
      0,
      1,
      2,
      2,
      500
    );
    expect(label).toContain('Radars 2/2');

    updateWantedAndMissionsState(
      state,
      {
        vehicles: [],
        activeVehicle: null,
        playerPos: new THREE.Vector3(),
        completedMissions,
        garageSave,
        sound,
        onSpawnPoliceBackup: vi.fn(),
        onAddCash: (d) => {
          earned += d;
        },
        onPersistProgress: () => {
          persisted = true;
        },
        onUpdateCheckpointVisual: vi.fn(),
        onSpawnBurst: vi.fn(),
        onToast: (m) => toasts.push(m),
      },
      0.016
    );

    expect(completedMissions.has('mission-radar-cascades')).toBe(true);
    expect(state.activeMissionId).toBeNull();
    expect(earned).toBeGreaterThan(0);
    expect(persisted).toBe(true);
    expect(garageSave.records.challengesById['mission-radar-cascades']?.completions).toBe(1);
    expect(toasts.some((t) => t.includes('Défi réussi'))).toBe(true);
  });
});

describe('ParisEngine WebGL failure resilience', () => {
  it('handles missing WebGL gracefully without throwing or starting an uninitialized loop', () => {
    const snapshots: HudSnapshot[] = [];
    const fakeContainer = { clientWidth: 800, clientHeight: 600 } as unknown as HTMLElement;
    const sound = new SoundEngine();

    const engine = new ParisEngine(fakeContainer, sound, {
      onHudUpdate: (snap) => snapshots.push(snap),
      onMonumentDiscovered: vi.fn(),
      onMedallionCollected: vi.fn(),
      onToast: vi.fn(),
      onInteractMonument: vi.fn(),
      onToggleCodex: vi.fn(),
      onToggleGarage: vi.fn(),
      onTogglePause: vi.fn(),
      onToggleHud: vi.fn(),
      onToggleMute: vi.fn(),
    });

    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].webglError).toBeTruthy();
    expect(() => engine.dispose()).not.toThrow();
  });
});

describe('Seine river & mission ground guidance', () => {
  it('keeps the Seine open under bridges except on bridge decks and Île de la Cité', () => {
    expect(isInSeineWater(-40, 6)).toBe(false); // On Pont Alexandre III deck
    expect(isInSeineWater(-62, 6)).toBe(true); // Open Seine water between bridges
    expect(isInSeineWater(86, 12)).toBe(false); // On Île de la Cité
  });

  it('routes ground guidance across the nearest bridge when crossing the Seine on land, and directly when in a boat', () => {
    // From Champ-de-Mars (south bank) to Rue de Rivoli (north bank) on scooter -> uses Pont Alexandre III or Pont d'Iéna
    const landCross = computeGuidedWaypoints(-66, 62, -4, -61, false);
    expect(landCross.length).toBe(4);
    expect(landCross[1].x).toBe(-40); // Pont Alexandre III

    // Same-side destination stays direct
    const sameSide = computeGuidedWaypoints(-88, 82, -66, 62, false);
    expect(sameSide).toHaveLength(2);

    // North bank to Île de la Cité routes via Pont au Change
    const toIsland = computeGuidedWaypoints(36, -24, 68, 12, false);
    expect(toIsland.length).toBe(4);
    expect(toIsland[1].x).toBe(62);

    // Speedboat mission routes directly over the Seine water
    const boatRoute = computeGuidedWaypoints(-80, 16, 62, 2, true);
    expect(boatRoute).toHaveLength(2);
  });

  it('resolves active step targets, stunt-radar targets, and null for free-roam evasion', () => {
    const introTarget = resolveMissionGuideTarget('mission-intro-coursier', 1, 0, 0, -88, 79);
    expect(introTarget).toEqual({ x: -66, y: 0, z: 62 });

    const radarTarget = resolveMissionGuideTarget('mission-radar-cascades', 0, 0, 0, -60, -42);
    expect(radarTarget).toEqual({ x: -56, y: 0, z: -40 });

    const rampTarget = resolveMissionGuideTarget('mission-radar-cascades', 0, 2, 0, -42, -22);
    expect(rampTarget).toEqual({ x: -46, y: 0, z: -24 });

    const evasionTarget = resolveMissionGuideTarget('mission-evasion-etoile', 0, 0, 0, -82, -56);
    expect(evasionTarget).toBeNull();
  });
});

