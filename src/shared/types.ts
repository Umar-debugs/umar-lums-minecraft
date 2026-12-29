export type TimeOfDay = 'morning' | 'noon' | 'sunset' | 'night';

export type CameraMode = 'third-person' | 'first-person' | 'fly';

export type CosmeticId =
  | 'none'
  | 'lums_hoodie'
  | 'chai_crown'
  | 'grad_cap'
  | 'cyber_visor'
  | 'hard_hat'
  | 'emerald_trail'
  | 'lantern_aura'
  | 'champion_wings';

export type BlockType =
  | 'red_brick'
  | 'concrete'
  | 'terracotta'
  | 'grass'
  | 'glass'
  | 'gold_trophy'
  | 'lantern'
  | 'wood';

export type EmoteType = 'wave' | 'chai' | 'cheer';

export interface PlacedBlock {
  id: string;
  x: number;
  y: number;
  z: number;
  type: BlockType;
  placedBy: string;
  placedByName: string;
  createdAt: number;
}

export interface PlayerCosmetics {
  hat: 'none' | 'chai_crown' | 'grad_cap' | 'cyber_visor' | 'hard_hat';
  back: 'none' | 'champion_wings';
  aura: 'none' | 'emerald_trail' | 'lantern_aura';
  shirtColor: string;
}

export interface RemotePlayer {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  moving: boolean;
  jumping: boolean;
  xp: number;
  title: string;
  cosmetics: PlayerCosmetics;
  emote?: EmoteType | null;
  emoteAt?: number;
  landmarksCount: number;
  achievementsCount: number;
  room: string;
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  shirtColor: string;
  text: string;
  kind: 'chat' | 'system' | 'achievement' | 'emote';
  timestamp: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  xp: number;
  title: string;
  landmarksCount: number;
  achievementsCount: number;
  shirtColor: string;
  online: boolean;
}

export interface LandmarkDef {
  id: string;
  name: string;
  shortName: string;
  zone: 'academic' | 'social' | 'spiritual' | 'residential' | 'sports' | 'entry';
  description: string;
  funFact: string;
  /** Spawn / discovery target coordinate on campus */
  x: number;
  z: number;
  /** Radius for automatic visit discovery */
  radius: number;
  /** Camera elevation hint for overview / teleport */
  yaw: number;
  /** Search keyword for Google Maps live drawer */
  mapQuery: string;
  accent: string;
}

export interface ChallengeDef {
  id: string;
  title: string;
  description: string;
  category: 'explore' | 'collect' | 'sports' | 'build' | 'social';
  goal: number;
  xpReward: number;
  badgeColor: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  rewardLabel: string;
  rewardCosmetic?: CosmeticId;
  accent: string;
}

export interface LocalProgress {
  playerName: string;
  shirtColor: string;
  visitedLandmarks: string[];
  collectedChai: string[];
  collectedCrystals: string[];
  hitSprintRings: string[];
  blocksPlaced: number;
  visitedKhokhaAtNight: boolean;
  sunsetPhotoTaken: boolean;
  sentGreeting: boolean;
  unlockedAchievements: string[];
  equippedHat: PlayerCosmetics['hat'];
  equippedBack: PlayerCosmetics['back'];
  equippedAura: PlayerCosmetics['aura'];
  xp: number;
}

export type ServerToClientMessage =
  | {
      type: 'init';
      playerId: string;
      room: string;
      players: RemotePlayer[];
      blocks: PlacedBlock[];
      messages: ChatMessage[];
      leaderboard: LeaderboardEntry[];
    }
  | {
      type: 'player:join';
      player: RemotePlayer;
    }
  | {
      type: 'player:update';
      player: RemotePlayer;
    }
  | {
      type: 'player:leave';
      playerId: string;
    }
  | {
      type: 'block:placed';
      block: PlacedBlock;
    }
  | {
      type: 'block:removed';
      blockId: string;
    }
  | {
      type: 'chat:message';
      message: ChatMessage;
    }
  | {
      type: 'leaderboard:update';
      leaderboard: LeaderboardEntry[];
    };

export type ClientToServerMessage =
  | {
      type: 'join';
      room: string;
      name: string;
      x: number;
      y: number;
      z: number;
      yaw: number;
      xp: number;
      title: string;
      cosmetics: PlayerCosmetics;
      landmarksCount: number;
      achievementsCount: number;
    }
  | {
      type: 'move';
      x: number;
      y: number;
      z: number;
      yaw: number;
      moving: boolean;
      jumping: boolean;
    }
  | {
      type: 'profile';
      name: string;
      xp: number;
      title: string;
      cosmetics: PlayerCosmetics;
      landmarksCount: number;
      achievementsCount: number;
    }
  | {
      type: 'emote';
      emote: EmoteType;
    }
  | {
      type: 'chat';
      text: string;
    }
  | {
      type: 'achievement';
      achievementTitle: string;
    }
  | {
      type: 'block:place';
      x: number;
      y: number;
      z: number;
      blockType: BlockType;
    }
  | {
      type: 'block:remove';
      blockId: string;
    };
