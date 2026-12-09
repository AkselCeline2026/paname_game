import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GarageModal } from './components/GarageModal';
import { MonumentCodexModal } from './components/MonumentCodexModal';
import { NpcDialogueModal } from './components/NpcDialogueModal';
import { PauseVictoryModal } from './components/PauseVictoryModal';
import { RewardedAdModal } from './components/RewardedAdModal';
import { TitleScreen } from './components/TitleScreen';
import { SoundEngine } from './game/audio/soundEngine';
import { MISSIONS, MONUMENTS, MONUMENT_BY_ID } from './game/data/monuments';
import { createDefaultGarageSave } from './game/data/persistence';
import { ParisEngine } from './game/three/ParisEngine';
import { CameraMode, HudSnapshot, MonumentId, TimeOfDay } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  currentDistrict: 'Champ-de-Mars · VIIe',
  nearbyMonumentId: null,
  nearbyVehicleName: null,
  nearbyMissionId: null,
  nearbyMetroName: null,
  nearbyNpcLabel: null,
  nearbyBuildingLabel: null,
  nearbyBuildingAction: null,
  insideBuildingName: null,
  discoveredMonuments: [],
  collectedMedallions: [],
  solvedQuizzes: [],
  completedMissions: [],
  activeMissionId: null,
  activeMissionStepIndex: 0,
  activeMissionLabel: null,
  activeMissionControlHint: null,
  activeMissionTimer: 0,
  activeChallengeProgress: null,
  suggestGarageUpgrade: false,
  timeOfDay: 'golden',
  cameraMode: 'third-person',
  inspectingMonumentId: null,
  playerHeadingRad: Math.PI,
  playerX: -88,
  playerZ: 86,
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
  garage: createDefaultGarageSave(),
  blips: [],
  webglError: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ParisEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const victoryShownRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [codexMonumentId, setCodexMonumentId] = useState<MonumentId | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const [adContext, setAdContext] = useState<'second-wind' | 'garage-bonus' | null>(null);

  const showToast = useCallback((message: string) => {
    setToastText(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
    }, 3600);
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const sound = new SoundEngine();
    soundRef.current = sound;

    const engine = new ParisEngine(mount, sound, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
        if (
          !victoryShownRef.current &&
          snapshot.discoveredMonuments.length === MONUMENTS.length &&
          snapshot.completedMissions.length === MISSIONS.length &&
          snapshot.phase === 'playing'
        ) {
          victoryShownRef.current = true;
          engine.setPhase('victory');
        }
      },
      onMonumentDiscovered: (id) => {
        const m = MONUMENT_BY_ID[id];
        if (m) {
          showToast(`Monument découvert : ${m.name} (+250 €)`);
        }
      },
      onMedallionCollected: (_id, total) => {
        showToast(`Médaillon recueilli (${total}/18) · +300 €`);
      },
      onToast: (msg) => {
        showToast(msg);
      },
      onInteractMonument: (id) => {
        setCodexMonumentId(id);
        engine.setPhase('codex');
      },
      onToggleCodex: () => {
        setHud((prev) => {
          if (prev.phase === 'codex') {
            engine.setPhase('playing');
          } else if (prev.phase === 'playing' || prev.phase === 'garage') {
            setCodexMonumentId(prev.nearbyMonumentId);
            engine.setPhase('codex');
          }
          return prev;
        });
      },
      onToggleGarage: () => {
        setHud((prev) => {
          if (prev.phase === 'garage') {
            engine.setPhase('playing');
          } else if (prev.phase === 'playing' || prev.phase === 'codex') {
            engine.setPhase('garage');
          }
          return prev;
        });
      },
      onTogglePause: () => {
        setHud((prev) => {
          if (prev.phase === 'playing') {
            engine.setPhase('paused');
          } else if (
            prev.phase === 'paused' ||
            prev.phase === 'codex' ||
            prev.phase === 'garage' ||
            prev.phase === 'victory'
          ) {
            engine.setPhase('playing');
          }
          return prev;
        });
      },
      onToggleHud: () => {
        setDockCollapsed((c) => !c);
      },
      onToggleMute: () => {
        setMuted((prev) => {
          const next = !prev;
          sound.setMuted(next);
          return next;
        });
      },
    });
    engineRef.current = engine;

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      engine.dispose();
      sound.dispose();
      engineRef.current = null;
      soundRef.current = null;
    };
  }, [showToast]);

  const handleStartCourierCampaign = () => {
    engineRef.current?.startCourierCampaign();
  };

  const handleStartFreeMode = () => {
    engineRef.current?.startExploring();
  };

  const handleStartChallengesMode = () => {
    engineRef.current?.startExploring();
    setCodexMonumentId(null);
    engineRef.current?.setPhase('codex');
  };

  const handleOpenGarageFromTitle = () => {
    engineRef.current?.startExploring();
    engineRef.current?.setPhase('garage');
  };

  const handleOpenCodex = (monumentId?: MonumentId) => {
    setCodexMonumentId(monumentId || hud.nearbyMonumentId || null);
    engineRef.current?.setPhase('codex');
  };

  const handleCloseCodex = () => {
    engineRef.current?.setPhase('playing');
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundRef.current?.setMuted(next);
      return next;
    });
  };

  const handleChangeTime = (tod: TimeOfDay) => {
    engineRef.current?.setTimeOfDay(tod);
  };

  const handleChangeCamera = (mode: CameraMode) => {
    engineRef.current?.setCameraMode(mode);
  };

  const handleTeleport = (id: MonumentId) => {
    engineRef.current?.teleportToMonument(id);
  };

  const handleInspect = (id: MonumentId) => {
    engineRef.current?.inspectMonument(id);
  };

  const handleStopInspection = () => {
    engineRef.current?.stopInspection();
  };

  const handleSolveQuiz = (id: MonumentId) => {
    engineRef.current?.markQuizSolved(id);
    const m = MONUMENT_BY_ID[id];
    if (m) {
      showToast(`Sceau d’Histoire obtenu : ${m.shortName} (+400 €)`);
    }
  };

  const handleRestart = () => {
    victoryShownRef.current = false;
    engineRef.current?.resetGame();
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#111318]">
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {hud.webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#14161C] p-6 text-center">
          <div className="max-w-md rounded-xl border border-white/12 bg-[#1B1E26] p-6">
            <h2 className="font-display text-2xl font-semibold text-[#F8F5EE]">
              Rendu 3D indisponible
            </h2>
            <p className="mt-2 text-sm text-[#D5CFC2]">{hud.webglError}</p>
          </div>
        </div>
      )}

      {hud.phase === 'title' && (
        <TitleScreen
          introCompleted={hud.completedMissions.includes('mission-intro-coursier')}
          onStartCourierCampaign={handleStartCourierCampaign}
          onStartFreeMode={handleStartFreeMode}
          onStartChallengesMode={handleStartChallengesMode}
          onOpenGarage={handleOpenGarageFromTitle}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          muted={muted}
          dockCollapsed={dockCollapsed}
          toastText={toastText}
          onToggleDock={() => setDockCollapsed((c) => !c)}
          onToggleMute={handleToggleMute}
          onOpenCodex={handleOpenCodex}
          onOpenGarage={() => engineRef.current?.setPhase('garage')}
          onDismissGarageSuggestion={() => engineRef.current?.dismissGarageSuggestion()}
          onOpenPause={() => engineRef.current?.setPhase('paused')}
          onChangeTime={handleChangeTime}
          onChangeCamera={handleChangeCamera}
          onTeleport={handleTeleport}
          onStopInspection={handleStopInspection}
          onToggleVehicle={() => engineRef.current?.handleVehicleToggle()}
          onStartMission={(id) => engineRef.current?.startMission(id)}
          onCycleRadio={() => engineRef.current?.cycleRadioStation()}
          onUseMetro={() => engineRef.current?.useMetroStation()}
          onTalkNpc={() => engineRef.current?.openNpcDialogue()}
          onBuildingInteract={() => engineRef.current?.triggerBuildingInteract()}
          onPunch={() => engineRef.current?.performPunch()}
          onTouchControl={(key, active) => engineRef.current?.setTouchControl(key, active)}
        />
      )}

      {hud.phase === 'dialogue' && hud.activeDialog && (
        <NpcDialogueModal
          dialog={hud.activeDialog}
          onChooseOption={(optId) => engineRef.current?.chooseDialogOption(optId)}
          onClose={() => engineRef.current?.closeDialogue()}
        />
      )}

      {hud.phase === 'garage' && (
        <GarageModal
          garage={hud.garage}
          onClose={() => engineRef.current?.setPhase('playing')}
          onUnlockVehicle={(kind) => engineRef.current?.unlockGarageVehicle(kind)}
          onSelectVehicle={(kind) => engineRef.current?.selectGarageVehicle(kind)}
          onSelectPaint={(hex) => engineRef.current?.setGaragePaint(hex)}
          onBuyUpgrade={(kind) => engineRef.current?.buyGarageUpgrade(kind)}
          onDeliverVehicle={() => engineRef.current?.deliverGarageVehicle()}
          onWatchSponsorAd={() => setAdContext('garage-bonus')}
        />
      )}

      {hud.phase === 'codex' && (
        <MonumentCodexModal
          initialMonumentId={codexMonumentId}
          discoveredMonuments={hud.discoveredMonuments}
          collectedMedallions={hud.collectedMedallions}
          solvedQuizzes={hud.solvedQuizzes}
          completedMissions={hud.completedMissions}
          activeMissionId={hud.activeMissionId}
          records={hud.garage.records}
          onClose={handleCloseCodex}
          onTeleport={handleTeleport}
          onInspect={handleInspect}
          onSolveQuiz={handleSolveQuiz}
          onQuizAttemptSound={(ok) => soundRef.current?.playQuizResult(ok)}
          onStartMission={(id, instantDeploy) =>
            engineRef.current?.startMission(id, instantDeploy)
          }
        />
      )}

      {(hud.phase === 'paused' || hud.phase === 'victory' || hud.phase === 'busted') && (
        <PauseVictoryModal
          phase={hud.phase}
          bustedReason={hud.bustedReason}
          canSecondWind={hud.canSecondWind}
          discoveredCount={hud.discoveredMonuments.length}
          medallionsCount={hud.collectedMedallions.length}
          completedMissionsCount={hud.completedMissions.length}
          cash={hud.cash}
          onResume={() => engineRef.current?.setPhase('playing')}
          onRespawn={() => engineRef.current?.respawnAfterBusted()}
          onSecondWindAd={() => setAdContext('second-wind')}
          onRestart={handleRestart}
          onOpenCodex={() => handleOpenCodex()}
          onOpenGarage={() => engineRef.current?.setPhase('garage')}
        />
      )}

      {adContext && (
        <RewardedAdModal
          rewardTitle={
            adContext === 'second-wind'
              ? 'Second souffle · Repartir au même endroit'
              : 'Prime Sponsor · +500 € immédiats'
          }
          rewardSubtitle={
            adContext === 'second-wind'
              ? 'Véhicule réparé à 100 %, Nitro chargée et police repoussée.'
              : 'Crédités directement sur votre cagnotte pour vos prochains achats.'
          }
          onComplete={() => {
            const ctx = adContext;
            setAdContext(null);
            if (ctx === 'second-wind') {
              engineRef.current?.reviveInPlace();
            } else {
              engineRef.current?.grantRewardedCash(500);
            }
          }}
          onCancel={() => setAdContext(null)}
        />
      )}
    </main>
  );
}
