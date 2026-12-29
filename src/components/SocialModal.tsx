import { useEffect, useRef, useState } from 'react';
import { Coffee, Copy, Hand, MessageSquare, Send, Sparkles, Trophy, Users, X } from 'lucide-react';
import type {
  ChatMessage,
  EmoteType,
  LeaderboardEntry,
  RemotePlayer,
} from '../shared/types.ts';

interface SocialModalProps {
  open: boolean;
  onClose: () => void;
  connected: boolean;
  room: string;
  players: RemotePlayer[];
  messages: ChatMessage[];
  leaderboard: LeaderboardEntry[];
  onSendChat: (text: string) => void;
  onSendEmote: (emote: EmoteType) => void;
}

export function SocialModal({
  open,
  onClose,
  connected,
  room,
  players,
  messages,
  leaderboard,
  onSendChat,
  onSendEmote,
}: SocialModalProps) {
  const [tab, setTab] = useState<'chat' | 'leaderboard'>('chat');
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && tab === 'chat') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, tab, messages.length]);

  if (!open) return null;

  const copyInvite = () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(room)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendChat(draft.trim());
    setDraft('');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="animate-modal-in flex h-[78vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold text-white">Multiplayer</h2>
            <div className="flex rounded-lg bg-slate-800 p-0.5 text-xs">
              <button
                onClick={() => setTab('chat')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium whitespace-nowrap ${
                  tab === 'chat' ? 'bg-[#B44332] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chat & Players
              </button>
              <button
                onClick={() => setTab('leaderboard')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium whitespace-nowrap ${
                  tab === 'leaderboard' ? 'bg-[#B44332] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                Leaderboard
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={copyInvite}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? 'Copied Link' : 'Invite Friends'}
            </button>
            <button
              onClick={onClose}
              aria-label="Close multiplayer window"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="border-b border-slate-800 bg-slate-900 px-5 py-2 text-xs text-slate-400">
          {connected ? 'Connected' : 'Reconnecting'} · Room: {room} · {players.length} explorer
          {players.length === 1 ? '' : 's'} online
        </div>

        {tab === 'chat' ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="lums-scroll flex-1 space-y-2.5 overflow-y-auto px-5 py-4">
              {messages.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  No messages yet. Say salam to fellow explorers or send an emote below.
                </div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="text-sm leading-relaxed">
                    {m.kind === 'system' ? (
                      <div className="text-xs text-slate-500">{m.text}</div>
                    ) : m.kind === 'achievement' ? (
                      <div className="rounded-md bg-amber-950/40 px-3 py-1.5 text-xs font-medium text-amber-200">
                        {m.text}
                      </div>
                    ) : m.kind === 'emote' ? (
                      <div className="text-xs italic text-slate-300">{m.text}</div>
                    ) : (
                      <div>
                        <span className="font-semibold" style={{ color: m.shirtColor }}>
                          {m.playerName}
                        </span>
                        <span className="mx-1.5 text-slate-600">:</span>
                        <span className="text-slate-200">{m.text}</span>
                      </div>
                    )}
                  </div>
                ))
              )}
              <div ref={bottomRef} />
            </div>

            <div className="border-t border-slate-800 bg-slate-900 p-4">
              <div className="mb-2.5 flex flex-wrap gap-2">
                <button
                  onClick={() => onSendEmote('wave')}
                  className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                >
                  <Hand className="h-3.5 w-3.5 text-amber-300" />
                  Wave
                </button>
                <button
                  onClick={() => onSendEmote('chai')}
                  className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                >
                  <Coffee className="h-3.5 w-3.5 text-amber-400" />
                  Chai Toast
                </button>
                <button
                  onClick={() => onSendEmote('cheer')}
                  className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  Cheer
                </button>
              </div>
              <form onSubmit={handleSubmit} className="flex gap-2">
                <input
                  type="text"
                  maxLength={180}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Say salam or ask friends to meet at Khokha..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-[#B44332]"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-lg bg-[#B44332] px-4 py-2 text-sm font-medium text-white hover:bg-[#993627]"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="lums-scroll flex-1 overflow-y-auto p-5">
            {leaderboard.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                Explore campus landmarks to claim the top spot on the leaderboard.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-num w-6 text-right text-xs text-slate-400">
                        {idx + 1}.
                      </span>
                      <span
                        className="h-3 w-3 shrink-0 rounded-sm"
                        style={{ backgroundColor: entry.shirtColor }}
                      />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">{entry.name}</div>
                        <div className="text-xs text-slate-400">
                          {entry.title} · {entry.landmarksCount} landmarks ·{' '}
                          {entry.achievementsCount} badges{entry.online ? ' · Online' : ''}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono-num shrink-0 font-semibold text-amber-300">
                      {entry.xp} XP
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-5 rounded-lg border border-slate-800 bg-slate-800/35 p-3.5 text-xs text-slate-400">
              <div className="flex items-center gap-2 font-medium text-slate-200">
                <Users className="h-3.5 w-3.5" />
                Currently in Room
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {players.map((p) => (
                  <span key={p.id}>
                    {p.name} <span className="text-slate-500">({p.title})</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
