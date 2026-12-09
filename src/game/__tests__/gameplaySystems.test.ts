import * as THREE from 'three';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FirstDeliveryModal } from '../../components/FirstDeliveryModal';
import { GameHud } from '../../components/GameHud';
import { GarageModal } from '../../components/GarageModal';
import { MonumentCodexModal } from '../../components/MonumentCodexModal';
import { TitleScreen } from '../../components/TitleScreen';
import { SoundEngine } from '../audio/soundEngine';
import {
  computeMissionDurationRange,
  MEDALLIONS,
  MISSIONS,
} from '../data/monuments';
import {
  createDefaultGarageSave,
  GARAGE_CATALOG,
  getAffordableGarageRecommendation,
  getUpgradeCost,
} from '../data/persistence';
import { resolveWorldCollisions } from '../three/collisionSystem';
import { buildMinimapBlips } from '../three/minimapBuilder';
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

function createStubCallbacks() {
  return {
    onHudUpdate: vi.fn(),
    onMonumentDiscovered: vi.fn(),
    onMedallionCollected: vi.fn(),
    onToast: vi.fn(),
    onInteractMonument: vi.fn(),
    onToggleCodex: vi.fn(),
    onToggleGarage: vi.fn(),
    onTogglePause: vi.fn(),
    onToggleHud: vi.fn(),
    onToggleMute: vi.fn(),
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
    car.yaw = 0.2;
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

describe('missionChallengeSystem & durations', () => {
  it('computes the mission duration range directly from MISSIONS', () => {
    const range = computeMissionDurationRange(MISSIONS);
    expect(range).toEqual({ minSec: 65, maxSec: 120, label: '65 à 120 s' });

    const zone93 = MISSIONS.filter((m) => m.zoneId === '93');
    expect(zone93.length).toBeGreaterThan(0);
    expect(computeMissionDurationRange(zone93).minSec).toBe(70);
  });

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
    expect(onIntroCompleted).toHaveBeenCalledWith(700);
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

describe('Garage progression & Tour Eiffel medallion integrity', () => {
  it('keeps total medallions at 18 and guides discretely toward Tour Eiffel medallion via minimap blips', () => {
    expect(MEDALLIONS).toHaveLength(18);
    const eiffelMed = MEDALLIONS.find((m) => m.id === 'med-eiffel-1');
    expect(eiffelMed?.position).toEqual([-88, 1.4, 56]);

    const blips = buildMinimapBlips({
      vehicles: [],
      activeVehicle: null,
      roadblocks: [],
      helicopter: null,
      wantedStars: 0,
      activeMissionId: null,
      activeMissionStepIndex: 0,
      completedMissions: new Set(['mission-intro-coursier']),
      playerX: -88,
      playerZ: 60,
      collectedMedallions: new Set(),
    });
    expect(blips.some((b) => b.kind === 'medallion' && b.x === -88 && b.z === 56)).toBe(true);
  });

  it('recommends a real purchasable garage vehicle or upgrade using garage pricing rules', () => {
    const garageAfterIntro = createDefaultGarageSave();
    garageAfterIntro.cash = 1350; // 650 € initial + 700 € Premier Colis
    const recVehicle = getAffordableGarageRecommendation(garageAfterIntro);
    expect(recVehicle?.kind).toBe('vehicle');
    expect(recVehicle?.title).toBe('Fourgonnette Paname Express');
    expect(recVehicle?.price).toBe(
      GARAGE_CATALOG.find((c) => c.id === 'van')?.price
    );

    const garageUpgradeOnly = createDefaultGarageSave();
    garageUpgradeOnly.cash = 700; // below 1200 € van, enough for 600 € Lv1 upgrade
    const recUpgrade = getAffordableGarageRecommendation(garageUpgradeOnly);
    expect(recUpgrade?.kind).toBe('upgrade');
    expect(recUpgrade?.price).toBe(getUpgradeCost(0));
  });
});

describe('ParisEngine WebGL readiness & non-3D fallback', () => {
  it('stays on current screen, blocks 3D launches, and keeps non-3D codex/garage accessible without WebGL', () => {
    const snapshots: HudSnapshot[] = [];
    const fakeContainer = { clientWidth: 800, clientHeight: 600 } as unknown as HTMLElement;
    const sound = new SoundEngine();

    const callbacks = {
      ...createStubCallbacks(),
      onHudUpdate: (snap: HudSnapshot) => snapshots.push(snap),
    };
    const engine = new ParisEngine(fakeContainer, sound, callbacks);

    expect(snapshots[0].sceneStatus).toBe('unavailable');
    expect(snapshots[0].webglError).toBeTruthy();
    expect(engine.isSceneReady()).toBe(false);

    // 3D actions return false and keep phase at 'title'
    expect(engine.startCourierCampaign()).toBe(false);
    expect(engine.startExploring()).toBe(false);
    expect(engine.startMission('mission-intro-coursier', true)).toBe(false);
    expect(engine.teleportToMonument('eiffel')).toBe(false);
    expect(engine.inspectMonument('eiffel')).toBe(false);
    expect(engine.setPhase('playing')).toBe(false);
    expect(snapshots[snapshots.length - 1].phase).toBe('title');

    // Non-3D screens & garage management remain functional
    expect(engine.setPhase('codex')).toBe(true);
    expect(snapshots[snapshots.length - 1].phase).toBe('codex');

    expect(engine.setPhase('garage')).toBe(true);
    expect(snapshots[snapshots.length - 1].phase).toBe('garage');

    engine.grantRewardedCash(600);
    engine.unlockGarageVehicle('van');
    engine.selectGarageVehicle('van');
    const lastSnap = snapshots[snapshots.length - 1];
    expect(lastSnap.garage.unlockedVehicles).toContain('van');
    expect(lastSnap.garage.selectedVehicle).toBe('van');
    expect(engine.deliverGarageVehicle()).toBe(false);

    expect(() => engine.dispose()).not.toThrow();
  });

  it('allows launches when the 3D scene is ready', () => {
    const snapshots: HudSnapshot[] = [];
    const fakeContainer = { clientWidth: 800, clientHeight: 600 } as unknown as HTMLElement;
    const sound = new SoundEngine();
    const engine = new ParisEngine(fakeContainer, sound, {
      ...createStubCallbacks(),
      onHudUpdate: (snap) => snapshots.push(snap),
    });

    // Simulate a ready WebGL context on the engine instance to verify the ready gate directly
    const internal = engine as unknown as {
      webglReady: boolean;
      sceneStatus: 'loading' | 'ready' | 'unavailable';
      scene: THREE.Scene | null;
      camera: THREE.PerspectiveCamera | null;
      renderer: THREE.WebGLRenderer | null;
      player: { root: THREE.Group } | null;
      webglErrorMessage: string | null;
    };
    internal.webglReady = true;
    internal.sceneStatus = 'ready';
    internal.webglErrorMessage = null;
    internal.scene = new THREE.Scene();
    internal.camera = new THREE.PerspectiveCamera();
    internal.renderer = { dispose: vi.fn() } as unknown as THREE.WebGLRenderer;
    internal.player = { root: new THREE.Group() };

    expect(engine.isSceneReady()).toBe(true);
    expect(engine.startExploring()).toBe(true);
    expect(snapshots[snapshots.length - 1].phase).toBe('playing');
    expect(engine.teleportToMonument('louvre')).toBe(true);
    expect(engine.inspectMonument('eiffel')).toBe(true);
    expect(snapshots[snapshots.length - 1].inspectingMonumentId).toBe('eiffel');
    engine.dispose();
  });
});

describe('UI components & mobile touch HUD', () => {
  it('renders TitleScreen initiation badge and inline WebGL blocked message', () => {
    const html = renderToStaticMarkup(
      React.createElement(TitleScreen, {
        introCompleted: false,
        sceneStatus: 'unavailable',
        sceneError: 'WebGL indisponible',
        blockedActionMessage: 'Rendu 3D indisponible pour Premier Colis.',
        onStartCourierCampaign: vi.fn(),
        onStartFreeMode: vi.fn(),
        onStartChallengesMode: vi.fn(),
        onOpenGarage: vi.fn(),
      })
    );
    expect(html).toContain('Mission d’initiation');
    expect(html).toContain('Premier Colis à Paname');
    expect(html).toContain('Rendu 3D indisponible');
    expect(html).toContain('Rendu 3D indisponible pour Premier Colis.');
    expect(html).toContain('Contrats, Records &amp; Monuments');
    expect(html).toContain('Garage');
  });

  it('renders MonumentCodexModal with computed duration range, sector 93 contracts, and GarageModal rules', () => {
    const codexHtml = renderToStaticMarkup(
      React.createElement(MonumentCodexModal, {
        initialMonumentId: null,
        sceneStatus: 'unavailable',
        sceneError: 'WebGL indisponible',
        discoveredMonuments: ['eiffel'],
        collectedMedallions: [],
        solvedQuizzes: [],
        completedMissions: [],
        activeMissionId: null,
        records: createDefaultGarageSave().records,
        onClose: vi.fn(),
        onTeleport: () => false,
        onInspect: () => false,
        onSolveQuiz: vi.fn(),
        onQuizAttemptSound: vi.fn(),
        onStartMission: () => false,
      })
    );
    expect(codexHtml).toContain('65 à 120 s');
    expect(codexHtml).toContain('Mission d’initiation');
    expect(codexHtml).toContain('Secteur 93');
    expect(codexHtml).toContain('Portes Nord &amp; Canal');
    expect(codexHtml).toContain('Livraison Express Portes Nord (93)');

    const garageHtml = renderToStaticMarkup(
      React.createElement(GarageModal, {
        garage: createDefaultGarageSave(),
        sceneStatus: 'unavailable',
        sceneError: 'WebGL indisponible',
        onClose: vi.fn(),
        onUnlockVehicle: vi.fn(),
        onSelectVehicle: vi.fn(),
        onSelectPaint: vi.fn(),
        onBuyUpgrade: vi.fn(),
        onDeliverVehicle: () => false,
        onWatchSponsorAd: vi.fn(),
      })
    );
    expect(garageHtml).toContain('Fourgonnette Paname Express');
    expect(garageHtml).toContain('1 200 €');
    expect(garageHtml).toContain('Livrer et conduire');
  });

  it('renders FirstDeliveryModal and GameHud with mobile radar and touch button discoverability', () => {
    const garage = createDefaultGarageSave();
    garage.cash = 1350;
    const modalHtml = renderToStaticMarkup(
      React.createElement(FirstDeliveryModal, {
        summary: {
          missionTitle: 'Premier Colis à Paname',
          rewardCash: 700,
          newBalance: 1350,
          nearbyEiffelMedallionId: 'med-eiffel-1',
          nearbyEiffelMedallionHint: 'Sous la grande arche de la Tour Eiffel',
        },
        garage,
        onOpenGarage: vi.fn(),
        onContinue: vi.fn(),
      })
    );
    expect(modalHtml).toContain('+700 €');
    expect(modalHtml).toContain('1 350 €');
    expect(modalHtml).toContain('Fourgonnette Paname Express');
    expect(modalHtml).toContain('Aller au Garage');
    expect(modalHtml).toContain('Sous la grande arche de la Tour Eiffel');

    const hudHtml = renderToStaticMarkup(
      React.createElement(GameHud, {
        hud: {
          phase: 'playing',
          sceneStatus: 'ready',
          currentDistrict: 'Champ-de-Mars · VIIe',
          nearbyMonumentId: 'eiffel',
          nearbyVehicleName: 'Scooter Paname 300',
          nearbyMissionId: null,
          nearbyMetroName: null,
          nearbyNpcLabel: null,
          nearbyBuildingLabel: null,
          nearbyBuildingAction: null,
          insideBuildingName: null,
          discoveredMonuments: ['eiffel'],
          collectedMedallions: [],
          solvedQuizzes: [],
          completedMissions: [],
          activeMissionId: 'mission-intro-coursier',
          activeMissionStepIndex: 0,
          activeMissionLabel: 'Enfourchez le Scooter Paname garé devant vous',
          activeMissionControlHint: 'Touchez « Monter » (ou appuyez sur F)',
          activeMissionTimer: 118,
          activeChallengeProgress: null,
          suggestGarageUpgrade: false,
          introCompletionSummary: null,
          timeOfDay: 'golden',
          cameraMode: 'third-person',
          inspectingMonumentId: null,
          playerHeadingRad: Math.PI,
          playerX: -88,
          playerZ: 82,
          isSprinting: false,
          isBraking: false,
          inVehicle: false,
          inBoat: false,
          inBike: false,
          vehicleName: null,
          vehicleHealth: 100,
          speedKmh: 0,
          nitroCharge: 1,
          nitroActive: false,
          driftComboScore: 0,
          playerHealth: 100,
          cash: 650,
          wantedStars: 0,
          wantedEvadeProgress: 0,
          roadblockCount: 0,
          helicopterActive: false,
          inHeliSpotlight: false,
          bustedReason: null,
          canSecondWind: true,
          radioStation: 'frenchtouch',
          radioHeadline: null,
          streetChatter: null,
          activeDialog: null,
          garage,
          blips: [{ x: -88, z: 56, kind: 'medallion' }],
          webglError: null,
        },
        muted: false,
        dockCollapsed: true,
        toastText: null,
        onToggleDock: vi.fn(),
        onToggleMute: vi.fn(),
        onOpenCodex: vi.fn(),
        onOpenGarage: vi.fn(),
        onDismissGarageSuggestion: vi.fn(),
        onOpenPause: vi.fn(),
        onChangeTime: vi.fn(),
        onChangeCamera: vi.fn(),
        onTeleport: vi.fn(),
        onStopInspection: vi.fn(),
        onToggleVehicle: vi.fn(),
        onStartMission: vi.fn(),
        onCycleRadio: vi.fn(),
        onUseMetro: vi.fn(),
        onTalkNpc: vi.fn(),
        onBuildingInteract: vi.fn(),
        onPunch: vi.fn(),
        onTouchControl: vi.fn(),
      })
    );
    expect(hudHtml).toContain('Tactile');
    expect(hudHtml).toContain('aria-label="Radar de Paris"');
    expect(hudHtml).not.toContain('hidden sm:flex flex-col items-center p-1');
    expect(hudHtml).toContain('Monter ·');
    expect(hudHtml).toContain('Scooter Paname 300');
  });
});

describe('Seine river & mission ground guidance', () => {
  it('keeps the Seine open under bridges except on bridge decks and Île de la Cité', () => {
    expect(isInSeineWater(-40, 6)).toBe(false);
    expect(isInSeineWater(-62, 6)).toBe(true);
    expect(isInSeineWater(86, 12)).toBe(false);
  });

  it('routes ground guidance across the nearest bridge when crossing the Seine on land, and directly when in a boat', () => {
    const landCross = computeGuidedWaypoints(-66, 62, -4, -61, false);
    expect(landCross.length).toBe(4);
    expect(landCross[1].x).toBe(-40);

    const sameSide = computeGuidedWaypoints(-88, 82, -66, 62, false);
    expect(sameSide).toHaveLength(2);

    const toIsland = computeGuidedWaypoints(36, -24, 68, 12, false);
    expect(toIsland.length).toBe(4);
    expect(toIsland[1].x).toBe(62);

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


