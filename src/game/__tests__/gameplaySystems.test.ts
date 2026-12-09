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
import { ParisEngine } from '../three/ParisEngine';
import { seineCenterZ } from '../three/terrain';
import { HudSnapshot } from '../types';

describe('collisionSystem', () => {
  it('blocks players from entering the Seine channel and pushes out of building boxes', () => {
    const riverZ = seineCenterZ(0);
    const blocked = resolveWorldCollisions(0, riverZ, 0, 0.65, 0, riverZ + 22);
    expect(blocked.z).toBe(riverZ + 22);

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
  });
});

describe('missionChallengeSystem', () => {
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
