import { useState } from 'react';
import { Award, Check, Compass, Lock, X } from 'lucide-react';
import type { LocalProgress, PlayerCosmetics } from '../shared/types.ts';
import { ACHIEVEMENTS, CHALLENGES, SHIRT_COLORS } from '../game/campusData.ts';

interface QuestsModalProps {
  open: boolean;
  initialTab: 'challenges' | 'rewards';
  onClose: () => void;
  progress: LocalProgress;
  onEquipHat: (hat: PlayerCosmetics['hat']) => void;
  onEquipBack: (back: PlayerCosmetics['back']) => void;
  onEquipAura: (aura: PlayerCosmetics['aura']) => void;
  onShirtColorChange: (color: string) => void;
}

export function QuestsModal({
  open,
  initialTab,
  onClose,
  progress,
  onEquipHat,
  onEquipBack,
  onEquipAura,
  onShirtColorChange,
}: QuestsModalProps) {
  const [tab, setTab] = useState<'challenges' | 'rewards'>(initialTab);

  if (!open) return null;

  const getChallengeProgress = (id: string): number => {
    switch (id) {
      case 'tour':
        return progress.visitedLandmarks.length;
      case 'chai_run':
        return progress.collectedChai.length;
      case 'crystal_hunt':
        return progress.collectedCrystals.length;
      case 'sports_sprint':
        return progress.hitSprintRings.length;
      case 'architect':
        return Math.min(5, progress.blocksPlaced);
      case 'social_chai':
        return progress.sentGreeting ? 1 : 0;
      default:
        return 0;
    }
  };

  const hasAchievement = (id: string) => progress.unlockedAchievements.includes(id);

  const hatOptions: { id: PlayerCosmetics['hat']; label: string; req?: string }[] = [
    { id: 'none', label: 'No Hat' },
    { id: 'grad_cap', label: 'Graduation Cap', req: 'campus_scholar' },
    { id: 'chai_crown', label: 'Golden Chai Crown', req: 'chai_connoisseur' },
    { id: 'cyber_visor', label: 'Cyber Visor', req: 'sse_innovator' },
    { id: 'hard_hat', label: 'Builder Hard Hat', req: 'master_builder' },
  ];

  const backOptions: { id: PlayerCosmetics['back']; label: string; req?: string }[] = [
    { id: 'none', label: 'Standard Backpack' },
    { id: 'champion_wings', label: 'Golden Wings', req: 'lums_legend' },
  ];

  const auraOptions: { id: PlayerCosmetics['aura']; label: string; req?: string }[] = [
    { id: 'none', label: 'None' },
    { id: 'emerald_trail', label: 'Emerald Speed Ring', req: 'boundary_hitter' },
    { id: 'lantern_aura', label: 'Lantern Glow Ring', req: 'night_owl' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="animate-modal-in flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold text-white">Campus Progress</h2>
            <div className="flex rounded-lg bg-slate-800 p-0.5 text-xs">
              <button
                onClick={() => setTab('challenges')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                  tab === 'challenges' ? 'bg-[#B44332] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                Challenges
              </button>
              <button
                onClick={() => setTab('rewards')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                  tab === 'rewards' ? 'bg-[#B44332] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                Achievements & Gear
              </button>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close progress window"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="lums-scroll flex-1 overflow-y-auto p-5">
          {tab === 'challenges' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {CHALLENGES.map((ch) => {
                const current = getChallengeProgress(ch.id);
                const done = current >= ch.goal;
                const pct = Math.min(100, Math.round((current / ch.goal) * 100));
                return (
                  <div
                    key={ch.id}
                    className={`rounded-lg border p-4 ${
                      done ? 'border-emerald-700/60 bg-emerald-950/25' : 'border-slate-800 bg-slate-800/45'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-white">{ch.title}</div>
                        <div className="mt-0.5 text-xs text-slate-400">{ch.description}</div>
                      </div>
                      {done && <Check className="h-4 w-4 shrink-0 text-emerald-400" />}
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-300">
                      <span className="font-mono-num">
                        {current} / {ch.goal}
                      </span>
                      <span className="font-mono-num text-amber-300">+{ch.xpReward} XP</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: done ? '#10b981' : ch.badgeColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Wearable Cosmetics */}
              <section className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">Avatar Appearance</h3>
                  <p className="text-xs text-slate-400">
                    Unlocked gear attaches directly to your 3D character and shows for everyone in multiplayer.
                  </p>
                </div>

                <div>
                  <div className="mb-2 text-xs text-slate-400">Hoodie Color</div>
                  <div className="flex flex-wrap gap-2">
                    {SHIRT_COLORS.map((hex) => (
                      <button
                        key={hex}
                        onClick={() => onShirtColorChange(hex)}
                        aria-label={`Select hoodie color ${hex}`}
                        className={`h-8 w-8 rounded-md border-2 transition-transform ${
                          progress.shirtColor === hex ? 'scale-110 border-white' : 'border-transparent opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <div className="mb-2 text-xs text-slate-400">Headwear</div>
                    <div className="flex flex-col gap-1.5">
                      {hatOptions.map((opt) => {
                        const unlocked = !opt.req || hasAchievement(opt.req);
                        const active = progress.equippedHat === opt.id;
                        return (
                          <button
                            key={opt.id}
                            disabled={!unlocked}
                            onClick={() => onEquipHat(opt.id)}
                            className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                              active
                                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                : unlocked
                                  ? 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-slate-500'
                                  : 'cursor-not-allowed border-slate-800 bg-slate-900 text-slate-500'
                            }`}
                          >
                            <span className="truncate">{opt.label}</span>
                            {!unlocked && <Lock className="h-3 w-3 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-xs text-slate-400">Back Accessory</div>
                    <div className="flex flex-col gap-1.5">
                      {backOptions.map((opt) => {
                        const unlocked = !opt.req || hasAchievement(opt.req);
                        const active = progress.equippedBack === opt.id;
                        return (
                          <button
                            key={opt.id}
                            disabled={!unlocked}
                            onClick={() => onEquipBack(opt.id)}
                            className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                              active
                                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                : unlocked
                                  ? 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-slate-500'
                                  : 'cursor-not-allowed border-slate-800 bg-slate-900 text-slate-500'
                            }`}
                          >
                            <span className="truncate">{opt.label}</span>
                            {!unlocked && <Lock className="h-3 w-3 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-xs text-slate-400">Aura Ring</div>
                    <div className="flex flex-col gap-1.5">
                      {auraOptions.map((opt) => {
                        const unlocked = !opt.req || hasAchievement(opt.req);
                        const active = progress.equippedAura === opt.id;
                        return (
                          <button
                            key={opt.id}
                            disabled={!unlocked}
                            onClick={() => onEquipAura(opt.id)}
                            className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                              active
                                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                : unlocked
                                  ? 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-slate-500'
                                  : 'cursor-not-allowed border-slate-800 bg-slate-900 text-slate-500'
                            }`}
                          >
                            <span className="truncate">{opt.label}</span>
                            {!unlocked && <Lock className="h-3 w-3 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>

              {/* Achievements List */}
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">Achievements</h3>
                  <span className="font-mono-num text-xs text-slate-400">
                    {progress.unlockedAchievements.length} / {ACHIEVEMENTS.length} unlocked
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {ACHIEVEMENTS.map((ach) => {
                    const unlocked = hasAchievement(ach.id);
                    return (
                      <div
                        key={ach.id}
                        className={`rounded-lg border p-3.5 ${
                          unlocked ? 'border-amber-500/40 bg-amber-950/20' : 'border-slate-800 bg-slate-800/30 opacity-80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-semibold text-white">{ach.title}</div>
                          <span className="font-mono-num shrink-0 text-xs text-amber-300">
                            +{ach.xpReward} XP
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">{ach.description}</p>
                        <div className="mt-2 text-[11px] text-slate-300">
                          {unlocked ? 'Unlocked' : 'Locked'} · Reward: {ach.rewardLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
