import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  BlockType,
  ChatMessage,
  ClientToServerMessage,
  EmoteType,
  LeaderboardEntry,
  PlacedBlock,
  PlayerCosmetics,
  RemotePlayer,
  ServerToClientMessage,
} from './src/shared/types.ts';

const PORT = Number(process.env.PORT || 3000);
const MAX_BLOCKS = 500;
const MAX_CHAT_HISTORY = 60;
const MAX_LEADERBOARD = 25;
const WORLD_DIR = path.resolve(process.cwd(), '.data');
const WORLD_FILE = path.join(WORLD_DIR, 'world.json');

const ALLOWED_BLOCK_TYPES = new Set<BlockType>([
  'red_brick',
  'concrete',
  'terracotta',
  'grass',
  'glass',
  'gold_trophy',
  'lantern',
  'wood',
]);

const ALLOWED_EMOTES = new Set<EmoteType>(['wave', 'chai', 'cheer']);
const ALLOWED_HATS = new Set<PlayerCosmetics['hat']>([
  'none',
  'chai_crown',
  'grad_cap',
  'cyber_visor',
  'hard_hat',
]);
const ALLOWED_BACKS = new Set<PlayerCosmetics['back']>(['none', 'champion_wings']);
const ALLOWED_AURAS = new Set<PlayerCosmetics['aura']>([
  'none',
  'emerald_trail',
  'lantern_aura',
]);

interface PersistedWorld {
  blocks: PlacedBlock[];
  leaderboard: LeaderboardEntry[];
}

function loadWorld(): PersistedWorld {
  try {
    if (!fs.existsSync(WORLD_FILE)) {
      return { blocks: [], leaderboard: [] };
    }
    const raw = fs.readFileSync(WORLD_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedWorld>;
    return {
      blocks: Array.isArray(parsed.blocks) ? parsed.blocks.slice(-MAX_BLOCKS) : [],
      leaderboard: Array.isArray(parsed.leaderboard)
        ? parsed.leaderboard.slice(0, MAX_LEADERBOARD)
        : [],
    };
  } catch {
    return { blocks: [], leaderboard: [] };
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      if (!fs.existsSync(WORLD_DIR)) {
        fs.mkdirSync(WORLD_DIR, { recursive: true });
      }
      const data: PersistedWorld = {
        blocks: placedBlocks,
        leaderboard: leaderboardHistory,
      };
      fs.writeFileSync(WORLD_FILE, JSON.stringify(data), 'utf-8');
    } catch {
      // Ignore write failures on read-only filesystems
    }
  }, 1500);
}

const persisted = loadWorld();
const placedBlocks: PlacedBlock[] = persisted.blocks;
let leaderboardHistory: LeaderboardEntry[] = persisted.leaderboard.map((entry) => ({
  ...entry,
  online: false,
}));

interface ClientSession {
  ws: WebSocket;
  player: RemotePlayer;
  lastChatAt: number;
}

const sessions = new Map<string, ClientSession>();
const roomMessages = new Map<string, ChatMessage[]>();

function sanitizeRoom(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : 'main';
  const cleaned = s.replace(/[^a-z0-9_-]/g, '').slice(0, 24);
  return cleaned || 'main';
}

function sanitizeName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  const cleaned = s.replace(/[^\w\s-]/g, '').trim().slice(0, 20);
  return cleaned || 'LUMSite';
}

function sanitizeColor(raw: unknown): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw)) {
    return raw;
  }
  return '#B44332';
}

function sanitizeCosmetics(raw: unknown): PlayerCosmetics {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const hat = ALLOWED_HATS.has(obj.hat as PlayerCosmetics['hat'])
    ? (obj.hat as PlayerCosmetics['hat'])
    : 'none';
  const back = ALLOWED_BACKS.has(obj.back as PlayerCosmetics['back'])
    ? (obj.back as PlayerCosmetics['back'])
    : 'none';
  const aura = ALLOWED_AURAS.has(obj.aura as PlayerCosmetics['aura'])
    ? (obj.aura as PlayerCosmetics['aura'])
    : 'none';
  return {
    hat,
    back,
    aura,
    shirtColor: sanitizeColor(obj.shirtColor),
  };
}

function clamp(n: unknown, min: number, max: number, fallback = 0): number {
  const val = typeof n === 'number' && Number.isFinite(n) ? n : fallback;
  return Math.max(min, Math.min(max, val));
}

function getRoomHistory(room: string): ChatMessage[] {
  let list = roomMessages.get(room);
  if (!list) {
    list = [];
    roomMessages.set(room, list);
  }
  return list;
}

function pushMessage(room: string, message: ChatMessage) {
  const list = getRoomHistory(room);
  list.push(message);
  if (list.length > MAX_CHAT_HISTORY) {
    list.splice(0, list.length - MAX_CHAT_HISTORY);
  }
  broadcastToRoom(room, { type: 'chat:message', message });
}

function sendJson(ws: WebSocket, payload: ServerToClientMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastToRoom(room: string, payload: ServerToClientMessage, excludeId?: string) {
  const serialized = JSON.stringify(payload);
  for (const session of sessions.values()) {
    if (session.player.room !== room) continue;
    if (excludeId && session.player.id === excludeId) continue;
    if (session.ws.readyState === WebSocket.OPEN) {
      session.ws.send(serialized);
    }
  }
}

function broadcastAll(payload: ServerToClientMessage) {
  const serialized = JSON.stringify(payload);
  for (const session of sessions.values()) {
    if (session.ws.readyState === WebSocket.OPEN) {
      session.ws.send(serialized);
    }
  }
}

function updateLeaderboard(player: RemotePlayer, online: boolean) {
  const existingIdx = leaderboardHistory.findIndex((e) => e.id === player.id);
  const entry: LeaderboardEntry = {
    id: player.id,
    name: player.name,
    xp: player.xp,
    title: player.title,
    landmarksCount: player.landmarksCount,
    achievementsCount: player.achievementsCount,
    shirtColor: player.cosmetics.shirtColor,
    online,
  };
  if (existingIdx >= 0) {
    leaderboardHistory[existingIdx] = entry;
  } else {
    leaderboardHistory.push(entry);
  }
  leaderboardHistory.sort((a, b) => b.xp - a.xp || b.achievementsCount - a.achievementsCount);
  leaderboardHistory = leaderboardHistory.slice(0, MAX_LEADERBOARD);
  scheduleSave();
}

function getPlayersInRoom(room: string): RemotePlayer[] {
  const list: RemotePlayer[] = [];
  for (const session of sessions.values()) {
    if (session.player.room === room) {
      list.push(session.player);
    }
  }
  return list;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      playersOnline: sessions.size,
      blocksCount: placedBlocks.length,
    });
  });

  app.get('/api/leaderboard', (_req, res) => {
    res.json({ leaderboard: leaderboardHistory.slice(0, 15) });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const playerId = crypto.randomUUID();
    let joined = false;

    ws.on('message', (rawData) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(rawData)) as ClientToServerMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

      if (msg.type === 'join') {
        const room = sanitizeRoom(msg.room);
        const player: RemotePlayer = {
          id: playerId,
          name: sanitizeName(msg.name),
          x: clamp(msg.x, -225, 255, -46),
          y: clamp(msg.y, 0, 95, 0),
          z: clamp(msg.z, -225, 195, 80),
          yaw: clamp(msg.yaw, -Math.PI * 4, Math.PI * 4, 0),
          moving: false,
          jumping: false,
          xp: Math.floor(clamp(msg.xp, 0, 50000, 0)),
          title: typeof msg.title === 'string' ? msg.title.slice(0, 28) : 'Freshman',
          cosmetics: sanitizeCosmetics(msg.cosmetics),
          landmarksCount: Math.floor(clamp(msg.landmarksCount, 0, 20, 0)),
          achievementsCount: Math.floor(clamp(msg.achievementsCount, 0, 20, 0)),
          room,
          updatedAt: Date.now(),
        };

        sessions.set(playerId, { ws, player, lastChatAt: 0 });
        joined = true;
        updateLeaderboard(player, true);

        sendJson(ws, {
          type: 'init',
          playerId,
          room,
          players: getPlayersInRoom(room),
          blocks: placedBlocks,
          messages: getRoomHistory(room),
          leaderboard: leaderboardHistory.slice(0, 15),
        });

        broadcastToRoom(room, { type: 'player:join', player }, playerId);
        broadcastAll({ type: 'leaderboard:update', leaderboard: leaderboardHistory.slice(0, 15) });

        pushMessage(room, {
          id: crypto.randomUUID(),
          playerId: 'system',
          playerName: 'Campus',
          shirtColor: '#64748B',
          text: `${player.name} entered LUMS Campus`,
          kind: 'system',
          timestamp: Date.now(),
        });
        return;
      }

      if (!joined) return;
      const session = sessions.get(playerId);
      if (!session) return;
      const { player } = session;

      if (msg.type === 'move') {
        player.x = clamp(msg.x, -225, 255, player.x);
        player.y = clamp(msg.y, 0, 95, player.y);
        player.z = clamp(msg.z, -225, 195, player.z);
        player.yaw = clamp(msg.yaw, -Math.PI * 4, Math.PI * 4, player.yaw);
        player.moving = Boolean(msg.moving);
        player.jumping = Boolean(msg.jumping);
        player.updatedAt = Date.now();
        broadcastToRoom(player.room, { type: 'player:update', player }, playerId);
        return;
      }

      if (msg.type === 'profile') {
        player.name = sanitizeName(msg.name);
        player.xp = Math.floor(clamp(msg.xp, 0, 50000, player.xp));
        player.title = typeof msg.title === 'string' ? msg.title.slice(0, 28) : player.title;
        player.cosmetics = sanitizeCosmetics(msg.cosmetics);
        player.landmarksCount = Math.floor(clamp(msg.landmarksCount, 0, 20, player.landmarksCount));
        player.achievementsCount = Math.floor(
          clamp(msg.achievementsCount, 0, 20, player.achievementsCount),
        );
        player.updatedAt = Date.now();
        updateLeaderboard(player, true);
        broadcastToRoom(player.room, { type: 'player:update', player }, playerId);
        broadcastAll({ type: 'leaderboard:update', leaderboard: leaderboardHistory.slice(0, 15) });
        return;
      }

      if (msg.type === 'emote') {
        if (!ALLOWED_EMOTES.has(msg.emote)) return;
        player.emote = msg.emote;
        player.emoteAt = Date.now();
        broadcastToRoom(player.room, { type: 'player:update', player }, playerId);
        const label =
          msg.emote === 'wave'
            ? 'waves hello!'
            : msg.emote === 'chai'
              ? 'raises a cup of Khokha chai!'
              : 'cheers loudly!';
        pushMessage(player.room, {
          id: crypto.randomUUID(),
          playerId: player.id,
          playerName: player.name,
          shirtColor: player.cosmetics.shirtColor,
          text: `${player.name} ${label}`,
          kind: 'emote',
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'chat') {
        const now = Date.now();
        if (now - session.lastChatAt < 400) return;
        const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 180) : '';
        if (!text) return;
        session.lastChatAt = now;
        pushMessage(player.room, {
          id: crypto.randomUUID(),
          playerId: player.id,
          playerName: player.name,
          shirtColor: player.cosmetics.shirtColor,
          text,
          kind: 'chat',
          timestamp: now,
        });
        return;
      }

      if (msg.type === 'achievement') {
        const title =
          typeof msg.achievementTitle === 'string' ? msg.achievementTitle.trim().slice(0, 60) : '';
        if (!title) return;
        pushMessage(player.room, {
          id: crypto.randomUUID(),
          playerId: player.id,
          playerName: player.name,
          shirtColor: '#D97706',
          text: `${player.name} unlocked "${title}"`,
          kind: 'achievement',
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'block:place') {
        if (!ALLOWED_BLOCK_TYPES.has(msg.blockType)) return;
        const bx = Math.round(clamp(msg.x, -210, 240, 0));
        const by = Math.round(clamp(msg.y, 0.5, 28.5, 0.5) * 2) / 2;
        const bz = Math.round(clamp(msg.z, -210, 180, 0));
        const key = `${bx}:${by}:${bz}`;
        const existing = placedBlocks.find((b) => `${b.x}:${b.y}:${b.z}` === key);
        if (existing) {
          existing.type = msg.blockType;
          existing.placedBy = player.id;
          existing.placedByName = player.name;
          existing.createdAt = Date.now();
          scheduleSave();
          broadcastAll({ type: 'block:placed', block: existing });
          return;
        }
        const block: PlacedBlock = {
          id: crypto.randomUUID(),
          x: bx,
          y: by,
          z: bz,
          type: msg.blockType,
          placedBy: player.id,
          placedByName: player.name,
          createdAt: Date.now(),
        };
        placedBlocks.push(block);
        if (placedBlocks.length > MAX_BLOCKS) {
          const removed = placedBlocks.shift();
          if (removed) {
            broadcastAll({ type: 'block:removed', blockId: removed.id });
          }
        }
        scheduleSave();
        broadcastAll({ type: 'block:placed', block });
        return;
      }

      if (msg.type === 'block:remove') {
        if (typeof msg.blockId !== 'string') return;
        const idx = placedBlocks.findIndex((b) => b.id === msg.blockId);
        if (idx >= 0) {
          const [removed] = placedBlocks.splice(idx, 1);
          scheduleSave();
          broadcastAll({ type: 'block:removed', blockId: removed.id });
        }
      }
    });

    ws.on('close', () => {
      const session = sessions.get(playerId);
      if (!session) return;
      sessions.delete(playerId);
      updateLeaderboard(session.player, false);
      broadcastToRoom(session.player.room, { type: 'player:leave', playerId });
      broadcastAll({ type: 'leaderboard:update', leaderboard: leaderboardHistory.slice(0, 15) });
      pushMessage(session.player.room, {
        id: crypto.randomUUID(),
        playerId: 'system',
        playerName: 'Campus',
        shirtColor: '#64748B',
        text: `${session.player.name} left campus`,
        kind: 'system',
        timestamp: Date.now(),
      });
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`LUMS Craft server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
