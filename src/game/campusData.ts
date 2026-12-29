import type {
  AchievementDef,
  BlockType,
  ChallengeDef,
  LandmarkDef,
  LocalProgress,
} from '../shared/types.ts';

export const CAMPUS_HALF_SIZE = 110;

export const LANDMARKS: LandmarkDef[] = [
  {
    id: 'main_gate',
    name: 'Main Entrance Gate',
    shortName: 'Main Gate',
    zone: 'entry',
    description: 'The iconic red-brick entrance archway and security boulevard opening into Sector U.',
    funFact: 'Students stream through here every morning from opposite Sector U toward the Academic Spine.',
    x: 60,
    z: -62,
    radius: 13,
    yaw: Math.PI * 0.78,
    mapQuery: 'LUMS Main Gate Lahore',
    accent: '#B44332',
  },
  {
    id: 'pdc',
    name: 'Pepsi Dining Centre (PDC)',
    shortName: 'PDC',
    zone: 'social',
    description: 'The bustling campus dining hall with outdoor umbrella seating and late-night snacks.',
    funFact: 'From breakfast parathas to midnight fries, PDC is where friends meet between lectures.',
    x: 34,
    z: -42,
    radius: 13,
    yaw: Math.PI * 0.65,
    mapQuery: 'LUMS Pepsi Dining Centre Lahore',
    accent: '#D97706',
  },
  {
    id: 'khokha',
    name: 'The Khokha',
    shortName: 'Khokha',
    zone: 'social',
    description: 'Legendary cluster of campus tuck shops, chai stalls, string lanterns, and benches.',
    funFact: 'Visit Khokha at Night mode to unlock the glowing Night Owl Lantern Aura!',
    x: 20,
    z: -32,
    radius: 11,
    yaw: Math.PI * 0.55,
    mapQuery: 'LUMS Khokha Lahore',
    accent: '#EA580C',
  },
  {
    id: 'academic_block',
    name: 'Academic Block',
    shortName: 'Acad Block',
    zone: 'academic',
    description: 'Habib Fida Ali’s signature modernist red-brick spine with shaded courtyards and colonnades.',
    funFact: 'Inspired by Old Lahore’s courtyards, the interlocking brick corridors stay breezy all year.',
    x: -4,
    z: -8,
    radius: 16,
    yaw: Math.PI * 0.5,
    mapQuery: 'LUMS Academic Block Lahore',
    accent: '#B44332',
  },
  {
    id: 'library',
    name: 'Gad & Birgit Rausing Library',
    shortName: 'Library',
    zone: 'academic',
    description: 'The central academic heart featuring concrete sun-breaker fins, glass walls, and a reflection pool.',
    funFact: 'Includes the Khalid Ishaque Wing and quiet upper decks overlooking the Central Lawns.',
    x: 0,
    z: 18,
    radius: 13,
    yaw: Math.PI,
    mapQuery: 'Gad and Birgit Rausing Library LUMS Lahore',
    accent: '#0284C7',
  },
  {
    id: 'sdsb',
    name: 'Suleman Dawood School of Business',
    shortName: 'SDSB',
    zone: 'academic',
    description: 'Grand stepped red-brick and soaring glass atrium complex anchored on the western lawn.',
    funFact: 'Case-study amphitheatres and executive lounges sit around a sunlit central atrium.',
    x: -44,
    z: -8,
    radius: 15,
    yaw: -Math.PI * 0.5,
    mapQuery: 'Suleman Dawood School of Business LUMS Lahore',
    accent: '#991B1B',
  },
  {
    id: 'sse',
    name: 'Syed Babar Ali School of Science & Engineering',
    shortName: 'SBASSE / SSE',
    zone: 'academic',
    description: 'Expansive multi-wing science complex with skybridge, solar arrays, and Kaargah makerspace.',
    funFact: 'Houses Computer Science, Physics, Chemistry, Electrical Engineering, and Biology labs.',
    x: -42,
    z: -48,
    radius: 16,
    yaw: -Math.PI * 0.25,
    mapQuery: 'Syed Babar Ali School of Science and Engineering LUMS Lahore',
    accent: '#0891B2',
  },
  {
    id: 'law_school',
    name: 'Shaikh Ahmad Hassan School of Law',
    shortName: 'Law School',
    zone: 'academic',
    description: 'Symmetrical red-brick & cream sandstone courtyard crowned by the moot court rotunda.',
    funFact: 'Features a dedicated mock courtroom and quiet law reading cloisters.',
    x: -28,
    z: 26,
    radius: 13,
    yaw: Math.PI * 0.85,
    mapQuery: 'Shaikh Ahmad Hassan School of Law LUMS Lahore',
    accent: '#7C2D12',
  },
  {
    id: 'mosque',
    name: 'LUMS Campus Mosque',
    shortName: 'Mosque',
    zone: 'spiritual',
    description: 'Serene brick-and-marble sanctuary with a sculpted dome, slender minaret, and ablution courtyard.',
    funFact: 'Flanked by tall cypress trees and reflective water channels right beside the central lawns.',
    x: 24,
    z: 22,
    radius: 13,
    yaw: Math.PI * 0.25,
    mapQuery: 'LUMS Mosque Lahore',
    accent: '#0F766E',
  },
  {
    id: 'redc',
    name: 'Rausing Executive Dev. Centre',
    shortName: 'REDC',
    zone: 'academic',
    description: 'Refined red-brick executive residence and seminar wing surrounded by landscaped palms.',
    funFact: 'Welcomes leadership cohorts from across Pakistan and the region year-round.',
    x: -56,
    z: 36,
    radius: 14,
    yaw: -Math.PI * 0.65,
    mapQuery: 'Rausing Executive Development Centre LUMS Lahore',
    accent: '#854D0E',
  },
  {
    id: 'hostels',
    name: 'Student Hostels (M & F Quads)',
    shortName: 'Hostels',
    zone: 'residential',
    description: 'Red-brick residential quads arranged around green courtyards, balconies, and common rooms.',
    funFact: 'Late-night badminton matches and exam-week tea runs keep these quads buzzing.',
    x: 6,
    z: 62,
    radius: 20,
    yaw: Math.PI,
    mapQuery: 'LUMS Hostels Lahore',
    accent: '#4F46E5',
  },
  {
    id: 'sports_complex',
    name: 'Cricket Ground & Sports Complex',
    shortName: 'Sports',
    zone: 'sports',
    description: 'Lush oval cricket pitch, football field, aquatic centre dome, and floodlit courts.',
    funFact: 'Sprint through all 6 glowing checkpoint rings here to earn the Emerald Speed Trail!',
    x: 56,
    z: 26,
    radius: 20,
    yaw: -Math.PI * 0.5,
    mapQuery: 'LUMS Cricket Ground Lahore',
    accent: '#059669',
  },
];

export interface CollectibleSpawn {
  id: string;
  x: number;
  y: number;
  z: number;
  hint: string;
}

export const CHAI_SPAWNS: CollectibleSpawn[] = [
  { id: 'chai_1', x: 20, y: 1.2, z: -32, hint: 'Center of Khokha' },
  { id: 'chai_2', x: 26, y: 1.2, z: -37, hint: 'Khokha North Stalls' },
  { id: 'chai_3', x: 35, y: 1.2, z: -38, hint: 'PDC Patio' },
  { id: 'chai_4', x: 48, y: 1.2, z: -53, hint: 'Main Gate Boulevard' },
  { id: 'chai_5', x: 6, y: 1.2, z: -18, hint: 'Academic East Courtyard' },
  { id: 'chai_6', x: -12, y: 1.2, z: 6, hint: 'Central Lawn Walk' },
  { id: 'chai_7', x: 0, y: 1.2, z: 29, hint: 'Library Steps' },
  { id: 'chai_8', x: -34, y: 1.2, z: 12, hint: 'SDSB to Law Plaza' },
  { id: 'chai_9', x: 18, y: 1.2, z: 48, hint: 'Hostel Quad' },
  { id: 'chai_10', x: 40, y: 1.2, z: 14, hint: 'Cricket Pavilion Path' },
];

export const CRYSTAL_SPAWNS: CollectibleSpawn[] = [
  { id: 'cry_1', x: -32, y: 1.4, z: -42, hint: 'SSE Atrium Entry' },
  { id: 'cry_2', x: -50, y: 1.4, z: -42, hint: 'Kaargah Makerspace' },
  { id: 'cry_3', x: -46, y: 1.4, z: -58, hint: 'SSE North Garden' },
  { id: 'cry_4', x: -24, y: 1.4, z: -30, hint: 'SSE Skybridge Path' },
  { id: 'cry_5', x: -46, y: 1.4, z: 4, hint: 'SDSB Plaza Fountain' },
  { id: 'cry_6', x: -10, y: 1.4, z: -26, hint: 'Academic North Arch' },
  { id: 'cry_7', x: -30, y: 1.4, z: 36, hint: 'Law Rotunda Lawn' },
  { id: 'cry_8', x: -58, y: 1.4, z: 26, hint: 'REDC Courtyard' },
];

export const SPRINT_RINGS: CollectibleSpawn[] = [
  { id: 'ring_1', x: 56, y: 1.8, z: -6, hint: 'Cricket North Boundary' },
  { id: 'ring_2', x: 74, y: 1.8, z: 10, hint: 'Cricket East Outfield' },
  { id: 'ring_3', x: 60, y: 1.8, z: 26, hint: 'Cricket Pitch Center' },
  { id: 'ring_4', x: 44, y: 1.8, z: 42, hint: 'Aquatic Centre Walk' },
  { id: 'ring_5', x: 66, y: 1.8, z: 54, hint: 'Football Field Kickoff' },
  { id: 'ring_6', x: 42, y: 1.8, z: 62, hint: 'Basketball Court' },
];

export const CHALLENGES: ChallengeDef[] = [
  {
    id: 'tour',
    title: 'Campus Discovery Tour',
    description: 'Walk or fly past all 12 iconic LUMS buildings and courtyards.',
    category: 'explore',
    goal: LANDMARKS.length,
    xpReward: 240,
    badgeColor: '#B44332',
  },
  {
    id: 'chai_run',
    title: 'Khokha Chai Run',
    description: 'Collect 10 steaming golden Chai Cups across campus hangout spots.',
    category: 'collect',
    goal: CHAI_SPAWNS.length,
    xpReward: 150,
    badgeColor: '#D97706',
  },
  {
    id: 'crystal_hunt',
    title: 'SSE Tech Crystal Hunt',
    description: 'Find 8 glowing Science Crystals around SBASSE, SDSB, and Law.',
    category: 'collect',
    goal: CRYSTAL_SPAWNS.length,
    xpReward: 160,
    badgeColor: '#0891B2',
  },
  {
    id: 'sports_sprint',
    title: 'Sports Complex Sprint',
    description: 'Run through all 6 glowing rings on the Cricket & Football grounds.',
    category: 'sports',
    goal: SPRINT_RINGS.length,
    xpReward: 140,
    badgeColor: '#059669',
  },
  {
    id: 'architect',
    title: 'Campus Architect',
    description: 'Switch to Build Mode (B) and place 5 voxel blocks for everyone to see.',
    category: 'build',
    goal: 5,
    xpReward: 100,
    badgeColor: '#4F46E5',
  },
  {
    id: 'social_chai',
    title: 'Campus Greeting',
    description: 'Say salam in chat or send a Wave/Chai emote with multiplayer friends.',
    category: 'social',
    goal: 1,
    xpReward: 60,
    badgeColor: '#EA580C',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_steps',
    title: 'First Steps on Campus',
    description: 'Visit any LUMS landmark for the first time.',
    xpReward: 50,
    rewardLabel: 'Explorer Title',
    accent: '#B44332',
  },
  {
    id: 'campus_scholar',
    title: 'Campus Scholar',
    description: 'Visit the Academic Block, Library, and Law School.',
    xpReward: 120,
    rewardLabel: 'Graduation Cap',
    rewardCosmetic: 'grad_cap',
    accent: '#0284C7',
  },
  {
    id: 'chai_connoisseur',
    title: 'Chai Connoisseur',
    description: 'Collect all 10 steaming Chai Cups.',
    xpReward: 150,
    rewardLabel: 'Golden Chai Crown',
    rewardCosmetic: 'chai_crown',
    accent: '#D97706',
  },
  {
    id: 'sse_innovator',
    title: 'SSE Innovator',
    description: 'Collect all 8 cyan Science Crystals.',
    xpReward: 150,
    rewardLabel: 'Cyber Visor',
    rewardCosmetic: 'cyber_visor',
    accent: '#0891B2',
  },
  {
    id: 'boundary_hitter',
    title: 'Boundary Hitter',
    description: 'Clear all 6 Sports Complex Sprint Rings.',
    xpReward: 140,
    rewardLabel: 'Emerald Speed Trail',
    rewardCosmetic: 'emerald_trail',
    accent: '#059669',
  },
  {
    id: 'master_builder',
    title: 'Master Brick Mason',
    description: 'Place 5 shared voxel blocks anywhere on campus.',
    xpReward: 100,
    rewardLabel: 'Builder Hard Hat',
    rewardCosmetic: 'hard_hat',
    accent: '#4F46E5',
  },
  {
    id: 'night_owl',
    title: 'Night Owl at Khokha',
    description: 'Visit the Khokha while Night lighting is active.',
    xpReward: 100,
    rewardLabel: 'Lantern Aura',
    rewardCosmetic: 'lantern_aura',
    accent: '#EA580C',
  },
  {
    id: 'lums_legend',
    title: 'LUMS Legend',
    description: 'Unlock at least 6 other campus achievements.',
    xpReward: 300,
    rewardLabel: 'Golden Wings + Super Jump',
    rewardCosmetic: 'champion_wings',
    accent: '#CA8A04',
  },
];

export const BLOCK_PALETTE: { type: BlockType; label: string; color: string }[] = [
  { type: 'red_brick', label: 'Red Brick', color: '#A34031' },
  { type: 'concrete', label: 'Concrete', color: '#C2BEB6' },
  { type: 'terracotta', label: 'Paver', color: '#C77856' },
  { type: 'grass', label: 'Turf', color: '#5A8C47' },
  { type: 'glass', label: 'Glass', color: '#6FB3CE' },
  { type: 'wood', label: 'Teak', color: '#8C6239' },
  { type: 'lantern', label: 'Lantern', color: '#F59E0B' },
  { type: 'gold_trophy', label: 'Gold', color: '#EAB308' },
];

export const SHIRT_COLORS = [
  '#B44332', // LUMS Brick Red
  '#0284C7', // SSE Blue
  '#059669', // Pakistan Emerald
  '#D97706', // Chai Gold
  '#4F46E5', // Hostel Indigo
  '#0F766E', // Mosque Teal
];

export function computeTitle(xp: number, achievementsCount: number): string {
  if (achievementsCount >= 7 || xp >= 900) return 'LUMS Legend';
  if (xp >= 550) return 'Senior Fellow';
  if (xp >= 320) return 'Campus Guide';
  if (xp >= 150) return 'Sophomore';
  return 'Freshman';
}

export const PROGRESS_STORAGE_KEY = 'lums_craft_progress_v1';

export function defaultProgress(): LocalProgress {
  return {
    playerName: '',
    shirtColor: '#B44332',
    visitedLandmarks: [],
    collectedChai: [],
    collectedCrystals: [],
    hitSprintRings: [],
    blocksPlaced: 0,
    visitedKhokhaAtNight: false,
    sunsetPhotoTaken: false,
    sentGreeting: false,
    unlockedAchievements: [],
    equippedHat: 'none',
    equippedBack: 'none',
    equippedAura: 'none',
    xp: 0,
  };
}

export function loadProgress(): LocalProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return defaultProgress();
    const parsed = JSON.parse(raw) as Partial<LocalProgress>;
    return {
      ...defaultProgress(),
      ...parsed,
      visitedLandmarks: Array.isArray(parsed.visitedLandmarks) ? parsed.visitedLandmarks : [],
      collectedChai: Array.isArray(parsed.collectedChai) ? parsed.collectedChai : [],
      collectedCrystals: Array.isArray(parsed.collectedCrystals) ? parsed.collectedCrystals : [],
      hitSprintRings: Array.isArray(parsed.hitSprintRings) ? parsed.hitSprintRings : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
    };
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(p: LocalProgress) {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Ignore storage quota errors
  }
}
