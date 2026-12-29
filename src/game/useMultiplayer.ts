import { useCallback, useEffect, useRef, useState } from 'react';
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
} from '../shared/types.ts';

interface JoinProfile {
  room: string;
  name: string;
  xp: number;
  title: string;
  cosmetics: PlayerCosmetics;
  landmarksCount: number;
  achievementsCount: number;
}

export function useMultiplayer(
  enabled: boolean,
  profile: JoinProfile,
  callbacks: {
    onPlayerUpsert: (player: RemotePlayer) => void;
    onPlayerRemove: (playerId: string) => void;
    onBlocksSync: (blocks: PlacedBlock[]) => void;
  },
) {
  const [connected, setConnected] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [players, setPlayers] = useState<RemotePlayer[]>([]);
  const [blocks, setBlocks] = useState<PlacedBlock[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const closedByUnmountRef = useRef(false);
  const profileRef = useRef(profile);
  const cbRef = useRef(callbacks);
  const localIdRef = useRef<string | null>(null);
  const blocksRef = useRef<PlacedBlock[]>([]);

  profileRef.current = profile;
  cbRef.current = callbacks;

  const send = useCallback((msg: ClientToServerMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    closedByUnmountRef.current = false;

    const connect = () => {
      if (closedByUnmountRef.current) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        const p = profileRef.current;
        ws.send(
          JSON.stringify({
            type: 'join',
            room: p.room,
            name: p.name,
            x: 60,
            y: 0,
            z: -58,
            yaw: Math.PI,
            xp: p.xp,
            title: p.title,
            cosmetics: p.cosmetics,
            landmarksCount: p.landmarksCount,
            achievementsCount: p.achievementsCount,
          } satisfies ClientToServerMessage),
        );
      };

      ws.onmessage = (evt) => {
        let msg: ServerToClientMessage;
        try {
          msg = JSON.parse(String(evt.data)) as ServerToClientMessage;
        } catch {
          return;
        }

        if (msg.type === 'init') {
          localIdRef.current = msg.playerId;
          setPlayerId(msg.playerId);
          const others = msg.players.filter((pl) => pl.id !== msg.playerId);
          setPlayers(msg.players);
          others.forEach((pl) => cbRef.current.onPlayerUpsert(pl));
          blocksRef.current = msg.blocks;
          setBlocks(msg.blocks);
          cbRef.current.onBlocksSync(msg.blocks);
          setMessages(msg.messages);
          setLeaderboard(msg.leaderboard);
          return;
        }

        if (msg.type === 'player:join' || msg.type === 'player:update') {
          if (msg.player.id !== localIdRef.current) {
            cbRef.current.onPlayerUpsert(msg.player);
          }
          setPlayers((prev) => {
            const idx = prev.findIndex((p) => p.id === msg.player.id);
            if (idx >= 0) {
              const next = prev.slice();
              next[idx] = msg.player;
              return next;
            }
            return [...prev, msg.player];
          });
          return;
        }

        if (msg.type === 'player:leave') {
          cbRef.current.onPlayerRemove(msg.playerId);
          setPlayers((prev) => prev.filter((p) => p.id !== msg.playerId));
          return;
        }

        if (msg.type === 'block:placed') {
          const existsIdx = blocksRef.current.findIndex((b) => b.id === msg.block.id);
          const next =
            existsIdx >= 0
              ? blocksRef.current.map((b, i) => (i === existsIdx ? msg.block : b))
              : [...blocksRef.current, msg.block];
          blocksRef.current = next;
          setBlocks(next);
          cbRef.current.onBlocksSync(next);
          return;
        }

        if (msg.type === 'block:removed') {
          const next = blocksRef.current.filter((b) => b.id !== msg.blockId);
          blocksRef.current = next;
          setBlocks(next);
          cbRef.current.onBlocksSync(next);
          return;
        }

        if (msg.type === 'chat:message') {
          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.message.id)) return prev;
            return [...prev.slice(-59), msg.message];
          });
          return;
        }

        if (msg.type === 'leaderboard:update') {
          setLeaderboard(msg.leaderboard);
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!closedByUnmountRef.current) {
          reconnectTimerRef.current = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      closedByUnmountRef.current = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [enabled]);

  const sendMove = useCallback(
    (x: number, y: number, z: number, yaw: number, moving: boolean, jumping: boolean) => {
      send({ type: 'move', x, y, z, yaw, moving, jumping });
    },
    [send],
  );

  const sendProfile = useCallback(
    (p: Omit<JoinProfile, 'room'>) => {
      send({ type: 'profile', ...p });
    },
    [send],
  );

  const sendChat = useCallback(
    (text: string) => {
      send({ type: 'chat', text });
    },
    [send],
  );

  const sendEmote = useCallback(
    (emote: EmoteType) => {
      send({ type: 'emote', emote });
    },
    [send],
  );

  const sendAchievement = useCallback(
    (achievementTitle: string) => {
      send({ type: 'achievement', achievementTitle });
    },
    [send],
  );

  const placeBlock = useCallback(
    (x: number, y: number, z: number, blockType: BlockType) => {
      send({ type: 'block:place', x, y, z, blockType });
    },
    [send],
  );

  const removeBlock = useCallback(
    (blockId: string) => {
      send({ type: 'block:remove', blockId });
    },
    [send],
  );

  return {
    connected,
    playerId,
    players,
    blocks,
    messages,
    leaderboard,
    sendMove,
    sendProfile,
    sendChat,
    sendEmote,
    sendAchievement,
    placeBlock,
    removeBlock,
  };
}
