import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Blocks,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  LayoutGrid,
  Map as MapIcon,
  MessageSquare,
  Moon,
  Plane,
  Sun,
  Sunrise,
  Sunset,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  BlockType,
  CameraMode,
  EmoteType,
  LocalProgress,
  PlayerCosmetics,
  TimeOfDay,
} from './shared/types.ts';
import {
  ACHIEVEMENTS,
  BLOCK_PALETTE,
  LANDMARKS,
  SHIRT_COLORS,
  computeTitle,
  loadProgress,
  saveProgress,
} from './game/campusData.ts';
import { LumsEngine } from './game/LumsEngine.ts';
import { useMultiplayer } from './game/useMultiplayer.ts';
import { soundEngine } from './game/audio.ts';
import { CampusMapModal } from './components/CampusMapModal.tsx';
import { QuestsModal } from './components/QuestsModal.tsx';
import { SocialModal } from './components/SocialModal.tsx';
import { MasterplanEditor } from './components/MasterplanEditor.tsx';

type ActiveModal = 'none' | 'map' | 'quests' | 'rewards' | 'social' | 'blueprint';

interface ToastNote {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'neutral' | 'gold' | 'emerald';
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<LumsEngine | null>(null);

  const [progress, setProgress] = useState<LocalProgress>(() => loadProgress());
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const [started, setStarted] = useState(false);
  const [nameInput, setNameInput] = useState(() => loadProgress().playerName || '');
  const [room] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || 'main').slice(0, 24);
  });

  const [cameraMode, setCameraMode] = useState<CameraMode>('third-person');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('sunset');
  const timeOfDayRef = useRef<TimeOfDay>('sunset');
  timeOfDayRef.current = timeOfDay;

  const [buildMode, setBuildMode] = useState(false);
  const [selectedBlock, setSelectedBlock] = useState<BlockType>('red_brick');
  const [dockOpen, setDockOpen] = useState(true);
  const [muted, setMuted] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [activeZoneId, setActiveZoneId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastNote | null>(null);
  const [webglLost, setWebglLost] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const toastSeqRef = useRef(0);
  const showToast = useCallback((title: string, subtitle?: string, tone: ToastNote['tone'] = 'neutral') => {
    const id = ++toastSeqRef.current;
    setToast({ id, title, subtitle, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  // Listen for Google Maps Platform quota/auth events (Case A Demo Key)
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const cosmetics: PlayerCosmetics = useMemo(
    () => ({
      hat: progress.equippedHat,
      back: progress.equippedBack,
      aura: progress.equippedAura,
      shirtColor: progress.shirtColor,
    }),
    [progress.equippedHat, progress.equippedBack, progress.equippedAura, progress.shirtColor],
  );

  const playerTitle = useMemo(
    () => computeTitle(progress.xp, progress.unlockedAchievements.length),
    [progress.xp, progress.unlockedAchievements.length],
  );

  // Persist local progress whenever it changes
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const sendAchievementRef = useRef<(title: string) => void>(() => {});
  const sendProfileRef = useRef<
    (p: {
      name: string;
      xp: number;
      title: string;
      cosmetics: PlayerCosmetics;
      landmarksCount: number;
      achievementsCount: number;
    }) => void
  >(() => {});
  const placeBlockRef = useRef<(x: number, y: number, z: number, blockType: BlockType) => void>(
    () => {},
  );
  const removeBlockRef = useRef<(id: string) => void>(() => {});
  const sendMoveRef = useRef<
    (x: number, y: number, z: number, yaw: number, moving: boolean, jumping: boolean) => void
  >(() => {});

  const evaluateAchievements = useCallback(
    (next: LocalProgress): LocalProgress => {
      let updated = next;
      const unlocked = new Set(updated.unlockedAchievements);
      const newlyUnlocked: string[] = [];

      const unlock = (id: string) => {
        if (unlocked.has(id)) return;
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (!def) return;
        unlocked.add(id);
        newlyUnlocked.push(def.title);
        updated = {
          ...updated,
          xp: updated.xp + def.xpReward,
          unlockedAchievements: Array.from(unlocked),
        };
        if (def.rewardCosmetic === 'grad_cap' && updated.equippedHat === 'none') {
          updated.equippedHat = 'grad_cap';
        }
        if (def.rewardCosmetic === 'chai_crown') {
          updated.equippedHat = 'chai_crown';
        }
        if (def.rewardCosmetic === 'cyber_visor' && updated.equippedHat === 'none') {
          updated.equippedHat = 'cyber_visor';
        }
        if (def.rewardCosmetic === 'hard_hat' && updated.equippedHat === 'none') {
          updated.equippedHat = 'hard_hat';
        }
        if (def.rewardCosmetic === 'emerald_trail') {
          updated.equippedAura = 'emerald_trail';
        }
        if (def.rewardCosmetic === 'lantern_aura') {
          updated.equippedAura = 'lantern_aura';
        }
        if (def.rewardCosmetic === 'champion_wings') {
          updated.equippedBack = 'champion_wings';
        }
      };

      if (updated.visitedLandmarks.length >= 1) unlock('first_steps');
      if (
        updated.visitedLandmarks.includes('academic_block') &&
        updated.visitedLandmarks.includes('library') &&
        updated.visitedLandmarks.includes('law_school')
      ) {
        unlock('campus_scholar');
      }
      if (updated.collectedChai.length >= 10) unlock('chai_connoisseur');
      if (updated.collectedCrystals.length >= 8) unlock('sse_innovator');
      if (updated.hitSprintRings.length >= 6) unlock('boundary_hitter');
      if (updated.blocksPlaced >= 5) unlock('master_builder');
      if (updated.visitedKhokhaAtNight) unlock('night_owl');

      const otherCount = Array.from(unlocked).filter((id) => id !== 'lums_legend').length;
      if (otherCount >= 6) unlock('lums_legend');

      if (newlyUnlocked.length > 0) {
        soundEngine.playAchievement();
        showToast(
          `Achievement Unlocked`,
          newlyUnlocked[newlyUnlocked.length - 1],
          'gold',
        );
        newlyUnlocked.forEach((t) => sendAchievementRef.current(t));
      }
      return updated;
    },
    [showToast],
  );

  const mutateProgress = useCallback(
    (updater: (prev: LocalProgress) => LocalProgress) => {
      setProgress((prev) => {
        const modified = updater(prev);
        if (modified === prev) return prev;
        return evaluateAchievements(modified);
      });
    },
    [evaluateAchievements],
  );

  // Real-time Multiplayer Hook
  const mp = useMultiplayer(
    started,
    {
      room,
      name: progress.playerName || 'LUMSite',
      xp: progress.xp,
      title: playerTitle,
      cosmetics,
      landmarksCount: progress.visitedLandmarks.length,
      achievementsCount: progress.unlockedAchievements.length,
    },
    {
      onPlayerUpsert: (player) => engineRef.current?.upsertRemotePlayer(player),
      onPlayerRemove: (id) => engineRef.current?.removeRemotePlayer(id),
      onBlocksSync: (blocks) => engineRef.current?.syncPlacedBlocks(blocks),
    },
  );

  sendAchievementRef.current = mp.sendAchievement;
  sendProfileRef.current = mp.sendProfile;
  placeBlockRef.current = mp.placeBlock;
  removeBlockRef.current = mp.removeBlock;
  sendMoveRef.current = mp.sendMove;

  // Broadcast updated profile/cosmetics to multiplayer room
  useEffect(() => {
    if (!started || !mp.connected) return;
    sendProfileRef.current({
      name: progress.playerName || 'LUMSite',
      xp: progress.xp,
      title: playerTitle,
      cosmetics,
      landmarksCount: progress.visitedLandmarks.length,
      achievementsCount: progress.unlockedAchievements.length,
    });
  }, [
    started,
    mp.connected,
    progress.playerName,
    progress.xp,
    playerTitle,
    cosmetics,
    progress.visitedLandmarks.length,
    progress.unlockedAchievements.length,
  ]);

  // Mount Three.js Engine ONCE (strictly isolated ref container)
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const init = progressRef.current;
    const engine = new LumsEngine(
      el,
      {
        hat: init.equippedHat,
        back: init.equippedBack,
        aura: init.equippedAura,
        shirtColor: init.shirtColor,
      },
      {
        onLandmarkEnter: (landmarkId) => {
          setProgress((prev) => {
            const nightBonus = landmarkId === 'khokha' && timeOfDayRef.current === 'night' && !prev.visitedKhokhaAtNight;
            if (prev.visitedLandmarks.includes(landmarkId) && !nightBonus) return prev;
            const lm = LANDMARKS.find((l) => l.id === landmarkId);
            const isNew = !prev.visitedLandmarks.includes(landmarkId);
            if (isNew && lm) {
              soundEngine.playLandmark();
              showToast(`Discovered ${lm.shortName}`, '+20 XP', 'neutral');
            }
            const next: LocalProgress = {
              ...prev,
              visitedLandmarks: isNew
                ? [...prev.visitedLandmarks, landmarkId]
                : prev.visitedLandmarks,
              visitedKhokhaAtNight: prev.visitedKhokhaAtNight || nightBonus,
              xp: prev.xp + (isNew ? 20 : 0),
            };
            return evaluateAchievements(next);
          });
        },
        onActiveZoneChange: (id) => setActiveZoneId(id),
        onCollectChai: (id) => {
          mutateProgress((prev) => {
            if (prev.collectedChai.includes(id)) return prev;
            showToast('Collected Khokha Chai', '+15 XP', 'gold');
            return {
              ...prev,
              collectedChai: [...prev.collectedChai, id],
              xp: prev.xp + 15,
            };
          });
        },
        onCollectCrystal: (id) => {
          mutateProgress((prev) => {
            if (prev.collectedCrystals.includes(id)) return prev;
            showToast('Collected SSE Crystal', '+20 XP', 'emerald');
            return {
              ...prev,
              collectedCrystals: [...prev.collectedCrystals, id],
              xp: prev.xp + 20,
            };
          });
        },
        onHitRing: (id) => {
          mutateProgress((prev) => {
            if (prev.hitSprintRings.includes(id)) return prev;
            showToast('Sprint Ring Cleared', '+20 XP', 'emerald');
            return {
              ...prev,
              hitSprintRings: [...prev.hitSprintRings, id],
              xp: prev.xp + 20,
            };
          });
        },
        onRequestPlaceBlock: (x, y, z, blockType) => {
          placeBlockRef.current(x, y, z, blockType);
          mutateProgress((prev) => ({
            ...prev,
            blocksPlaced: prev.blocksPlaced + 1,
            xp: prev.xp + 5,
          }));
        },
        onRequestRemoveBlock: (id) => {
          removeBlockRef.current(id);
        },
        onLocalMove: (x, y, z, yaw, moving, jumping) => {
          sendMoveRef.current(x, y, z, yaw, moving, jumping);
        },
        onContextLost: () => setWebglLost(true),
      },
    );

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [evaluateAchievements, mutateProgress, showToast]);

  // Sync progress & cosmetics back into 3D scene
  useEffect(() => {
    engineRef.current?.syncLocalProgress(
      progress.visitedLandmarks,
      progress.collectedChai,
      progress.collectedCrystals,
      progress.hitSprintRings,
      cosmetics,
      progress.unlockedAchievements.includes('lums_legend'),
    );
  }, [progress, cosmetics]);

  useEffect(() => {
    engineRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    engineRef.current?.setTimeOfDay(timeOfDay);
    if (timeOfDay === 'night' && activeZoneId === 'khokha') {
      mutateProgress((prev) =>
        prev.visitedKhokhaAtNight ? prev : { ...prev, visitedKhokhaAtNight: true },
      );
    }
  }, [timeOfDay, activeZoneId, mutateProgress]);

  useEffect(() => {
    engineRef.current?.setBuildMode(buildMode);
  }, [buildMode]);

  useEffect(() => {
    engineRef.current?.setSelectedBlockType(selectedBlock);
  }, [selectedBlock]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!started) return;
      if (e.code === 'KeyH') setDockOpen((v) => !v);
      if (e.code === 'KeyB') setBuildMode((v) => !v);
      if (e.code === 'KeyV')
        setCameraMode((m) => (m === 'third-person' ? 'first-person' : 'third-person'));
      if (e.code === 'KeyF') setCameraMode((m) => (m === 'fly' ? 'third-person' : 'fly'));
      if (e.code === 'KeyM') setActiveModal((m) => (m === 'map' ? 'none' : 'map'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started]);

  const handleEnterCampus = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim().slice(0, 20) || 'LUMSite';
    setProgress((prev) => ({ ...prev, playerName: cleaned }));
    setStarted(true);
    engineRef.current?.startGame();
    showToast('Welcome to LUMS Craft', 'Use WASD to walk · Drag to look · Space to jump', 'neutral');
  };

  const handleToggleSound = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.muted = next;
  };

  const handleSendChat = (text: string) => {
    mp.sendChat(text);
    mutateProgress((prev) => (prev.sentGreeting ? prev : { ...prev, sentGreeting: true, xp: prev.xp + 15 }));
  };

  const handleSendEmote = (emote: EmoteType) => {
    mp.sendEmote(emote);
    engineRef.current?.triggerEmote(emote);
    mutateProgress((prev) => (prev.sentGreeting ? prev : { ...prev, sentGreeting: true, xp: prev.xp + 15 }));
  };

  const activeLandmark = useMemo(
    () => LANDMARKS.find((l) => l.id === activeZoneId) ?? null,
    [activeZoneId],
  );

  // Mobile joystick drag state
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const handleJoyPointer = (clientX: number, clientY: number) => {
    const rect = joyBaseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = 30;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    const nx = d > maxR ? (dx / d) * maxR : dx;
    const ny = d > maxR ? (dy / d) * maxR : dy;
    setJoyKnob({ x: nx, y: ny });
    engineRef.current?.setTouchInput(nx / maxR, ny / maxR);
  };
  const resetJoy = () => {
    setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setTouchInput(0, 0);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Dedicated WebGL Mount Container (never unmounted by React UI state) */}
      <div ref={mountRef} className="h-full w-full" />

      {webglLost && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 p-6 text-center">
          <h2 className="font-display text-xl font-bold text-white">3D View Interrupted</h2>
          <p className="mt-2 max-w-sm text-sm text-slate-400">
            Graphics context was lost. Please reload the page to re-enter the LUMS campus.
          </p>
        </div>
      )}

      {/* Demo Key Quota Banner (Section 8 Case A) */}
      {quotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Compact Welcome Entry Card tucked tight in top-left corner */}
      {!started && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-start justify-start p-3">
          <form
            onSubmit={handleEnterCampus}
            className="animate-modal-in pointer-events-auto w-full max-w-[232px] rounded-lg border border-slate-700/75 bg-slate-900/86 p-3 shadow-2xl backdrop-blur-sm"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h1 className="font-display text-lg font-extrabold leading-tight tracking-tight text-white">
                LUMS Craft
              </h1>
              <span className="text-[10px] font-medium text-amber-300/90">Sector U</span>
            </div>
            <p className="mt-0.5 text-[10px] leading-snug text-slate-300/90">
              3D voxel campus · Sunset view
            </p>

            <div className="mt-2.5">
              <label htmlFor="playerName" className="sr-only">
                Explorer Name
              </label>
              <input
                id="playerName"
                type="text"
                maxLength={20}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Your nickname..."
                className="w-full rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-[11px] text-white placeholder-slate-500 outline-none focus:border-[#B44332]"
              />
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[10px] font-medium text-slate-400">Hoodie</span>
              <div className="flex gap-1.5">
                {SHIRT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Hoodie color ${hex}`}
                    onClick={() => setProgress((prev) => ({ ...prev, shirtColor: hex }))}
                    className={`h-5 w-5 rounded border-2 transition-transform ${
                      progress.shirtColor === hex
                        ? 'scale-110 border-white'
                        : 'border-transparent opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="mt-2.5 w-full rounded-md bg-[#B44332] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#993627]"
            >
              Enter Campus
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('blueprint')}
              className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-md border border-amber-600/55 bg-amber-950/45 px-2.5 py-1 text-[10px] font-semibold text-amber-200 transition-colors hover:bg-amber-900/55"
            >
              <LayoutGrid className="h-3 w-3" />
              2D Blueprint Map
            </button>

            <div className="mt-2 flex justify-between text-[9px] text-slate-400/90">
              <span>WASD · Drag · Space</span>
              <span>{room}</span>
            </div>
          </form>
        </div>
      )}

      {/* Active HUD (only shown once inside campus, keeping center 100% clear) */}
      {started && (
        <>
          {/* Top-Left Brand + Quiet Unboxed Inline Stats */}
          <div className="pointer-events-auto fixed left-4 top-4 z-20 flex flex-col gap-1 rounded-lg border border-slate-700/70 bg-slate-900/86 px-3.5 py-2 shadow-lg">
            <div className="flex items-center gap-3">
              <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
                LUMS Craft
              </span>
              <span className="text-xs text-slate-400 font-mono-num whitespace-nowrap">
                {progress.xp} XP · {progress.visitedLandmarks.length}/{LANDMARKS.length} spots ·{' '}
                {mp.players.length || 1} online
              </span>
            </div>
            <div className="text-[11px] text-slate-300">
              {progress.playerName || 'LUMSite'} · {playerTitle}
              {activeLandmark ? ` · Near ${activeLandmark.shortName}` : ''}
            </div>
          </div>

          {/* Top-Right Compact Functional Action Buttons */}
          <div className="pointer-events-auto fixed right-4 top-4 z-20 flex items-center gap-1.5">
            <button
              onClick={() => setActiveModal('blueprint')}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-amber-600/70 bg-amber-950/85 px-3 text-xs font-medium text-amber-200 hover:bg-amber-900/80 whitespace-nowrap"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden sm:inline">Blueprint</span>
            </button>
            <button
              onClick={() => setActiveModal('map')}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/88 px-3 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap"
            >
              <MapIcon className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden sm:inline">Map</span>
            </button>
            <button
              onClick={() => setActiveModal('quests')}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/88 px-3 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Quests</span>
            </button>
            <button
              onClick={() => setActiveModal('rewards')}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/88 px-3 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap"
            >
              <Award className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">Gear</span>
            </button>
            <button
              onClick={() => setActiveModal('social')}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/88 px-3 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap"
            >
              <MessageSquare className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden sm:inline">Chat</span>
            </button>
            <button
              onClick={handleToggleSound}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/88 text-slate-200 hover:bg-slate-800"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          {/* Crisp Floating Notification Toast */}
          {toast && (
            <div
              className={`animate-toast-in pointer-events-none fixed left-1/2 top-20 z-30 rounded-lg border px-4 py-2 text-center shadow-xl ${
                toast.tone === 'gold'
                  ? 'border-amber-400/50 bg-slate-900/95 text-amber-200'
                  : toast.tone === 'emerald'
                    ? 'border-emerald-400/50 bg-slate-900/95 text-emerald-200'
                    : 'border-slate-700 bg-slate-900/94 text-white'
              }`}
            >
              <div className="text-sm font-semibold">{toast.title}</div>
              {toast.subtitle && <div className="text-xs text-slate-300">{toast.subtitle}</div>}
            </div>
          )}

          {/* Mobile Touch Controls (shown only on small touch screens) */}
          <div className="pointer-events-auto fixed bottom-28 left-4 z-20 md:hidden">
            <div
              ref={joyBaseRef}
              onPointerDown={(e) => {
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                handleJoyPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.buttons > 0) handleJoyPointer(e.clientX, e.clientY);
              }}
              onPointerUp={resetJoy}
              onPointerCancel={resetJoy}
              className="relative flex h-20 w-20 items-center justify-center rounded-full border border-white/20 bg-slate-900/60 touch-none"
            >
              <div
                className="h-9 w-9 rounded-full bg-white/80 shadow"
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              />
            </div>
          </div>
          <button
            onClick={() => engineRef.current?.triggerJump()}
            className="pointer-events-auto fixed bottom-32 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full border border-white/20 bg-slate-900/75 text-xs font-semibold text-white md:hidden"
          >
            Jump
          </button>

          {/* Bottom-Center Collapsible Control Dock */}
          <div
            className="pointer-events-auto fixed bottom-4 left-1/2 z-20 flex w-[min(940px,95vw)] -translate-x-1/2 flex-col items-center transition-transform duration-200"
            style={{ transform: dockOpen ? 'translate(-50%, 0)' : 'translate(-50%, calc(100% - 30px))' }}
          >
            <button
              onClick={() => setDockOpen((v) => !v)}
              className="mb-1 flex items-center gap-1 rounded-t-md border border-b-0 border-slate-700/80 bg-slate-900/90 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  Hide Controls
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  Show Controls
                </>
              )}
            </button>

            <div className="w-full rounded-xl border border-slate-700/80 bg-slate-900/92 px-3 py-2 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Camera Mode Switch */}
                <div className="flex items-center gap-1 rounded-lg bg-slate-800 p-0.5 text-xs">
                  <button
                    onClick={() => setCameraMode('third-person')}
                    className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium whitespace-nowrap ${
                      cameraMode === 'third-person' ? 'bg-[#B44332] text-white' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <User className="h-3.5 w-3.5" />
                    Walk
                  </button>
                  <button
                    onClick={() => setCameraMode('first-person')}
                    className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium whitespace-nowrap ${
                      cameraMode === 'first-person' ? 'bg-[#B44332] text-white' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    FPS
                  </button>
                  <button
                    onClick={() => setCameraMode('fly')}
                    className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium whitespace-nowrap ${
                      cameraMode === 'fly' ? 'bg-[#B44332] text-white' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Plane className="h-3.5 w-3.5" />
                    Fly
                  </button>
                </div>

                {/* Lighting Time of Day Switch */}
                <div className="flex items-center gap-1 rounded-lg bg-slate-800 p-0.5 text-xs">
                  {(
                    [
                      { id: 'morning', Icon: Sunrise, label: 'Morning' },
                      { id: 'noon', Icon: Sun, label: 'Noon' },
                      { id: 'sunset', Icon: Sunset, label: 'Sunset' },
                      { id: 'night', Icon: Moon, label: 'Night' },
                    ] as const
                  ).map(({ id, Icon, label }) => (
                    <button
                      key={id}
                      onClick={() => setTimeOfDay(id)}
                      title={label}
                      className={`flex items-center gap-1 rounded-md px-2 py-1.5 font-medium whitespace-nowrap ${
                        timeOfDay === id ? 'bg-amber-600 text-white' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">{label}</span>
                    </button>
                  ))}
                </div>

                {/* Build Mode Toggle */}
                <button
                  onClick={() => setBuildMode((v) => !v)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                    buildMode
                      ? 'border-indigo-400 bg-indigo-600 text-white'
                      : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Blocks className="h-3.5 w-3.5" />
                  {buildMode ? 'Building On' : 'Build Mode'}
                </button>

                {/* Quick Fast-Travel Dropdown */}
                <select
                  aria-label="Fast travel to landmark"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      engineRef.current?.teleportToLandmark(e.target.value);
                    }
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 outline-none focus:border-[#B44332]"
                >
                  <option value="">Jump to Landmark...</option>
                  {LANDMARKS.map((lm) => (
                    <option key={lm.id} value={lm.id}>
                      {lm.shortName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Build Block Palette Strip */}
              {buildMode && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {BLOCK_PALETTE.map((blk) => (
                      <button
                        key={blk.type}
                        onClick={() => setSelectedBlock(blk.type)}
                        className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium whitespace-nowrap ${
                          selectedBlock === blk.type
                            ? 'border-white bg-slate-700 text-white'
                            : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-sm border border-black/30"
                          style={{ backgroundColor: blk.color }}
                        />
                        {blk.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Left-click to place · Right-click to remove
                  </span>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Modals */}
      <CampusMapModal
        open={activeModal === 'map'}
        onClose={() => setActiveModal('none')}
        visitedLandmarks={progress.visitedLandmarks}
        onTeleport={(id) => engineRef.current?.teleportToLandmark(id)}
      />

      <QuestsModal
        key={activeModal}
        open={activeModal === 'quests' || activeModal === 'rewards'}
        initialTab={activeModal === 'rewards' ? 'rewards' : 'challenges'}
        onClose={() => setActiveModal('none')}
        progress={progress}
        onEquipHat={(hat) => setProgress((prev) => ({ ...prev, equippedHat: hat }))}
        onEquipBack={(back) => setProgress((prev) => ({ ...prev, equippedBack: back }))}
        onEquipAura={(aura) => setProgress((prev) => ({ ...prev, equippedAura: aura }))}
        onShirtColorChange={(shirtColor) => setProgress((prev) => ({ ...prev, shirtColor }))}
      />

      <SocialModal
        open={activeModal === 'social'}
        onClose={() => setActiveModal('none')}
        connected={mp.connected}
        room={room}
        players={mp.players}
        messages={mp.messages}
        leaderboard={mp.leaderboard}
        onSendChat={handleSendChat}
        onSendEmote={handleSendEmote}
      />

      <MasterplanEditor
        open={activeModal === 'blueprint'}
        onClose={() => setActiveModal('none')}
      />
    </div>
  );
}
