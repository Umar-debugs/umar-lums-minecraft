import type {
  AchievementDef,
  BlockType,
  ChallengeDef,
  LandmarkDef,
  LocalProgress,
} from '../shared/types.ts';

export const CAMPUS_HALF_SIZE = 235;
export const KHOKHA_SPAWN = { x: -42, z: 80, yaw: -Math.PI * 0.5 }; // Facing East straight at Academic Block (B)

export const LANDMARKS: LandmarkDef[] = [
  {
    id: 'khokha',
    name: 'LUMS Square (Khokha · PDC · Baradari)',
    shortName: 'Khokha / Sq',
    zone: 'social',
    description: 'The iconic student hub combining EDC (H), PDC, bustling Khokha chai stalls, Baradari, and Super Store/ATM (L).',
    funFact: 'Every player spawns right here at Khokha. Visit in Night mode to unlock the glowing Lantern Aura!',
    x: -42,
    z: 80,
    radius: 18,
    yaw: -Math.PI * 0.5,
    mapQuery: 'LUMS Khokha Lahore',
    accent: '#EA580C',
  },
  {
    id: 'academic_block',
    name: 'Academic Block (HSS / VC Office)',
    shortName: 'Acad Block (B)',
    zone: 'academic',
    description: 'Habib Fida Ali’s massive octagonal red-brick courtyard cluster with 4 cardinal wings, solar bays, and golden entrance portal.',
    funFact: 'Houses the Mushtaq Ahmad Gurmani School of Humanities & Social Sciences and the VC Office.',
    x: -6,
    z: 80,
    radius: 26,
    yaw: -Math.PI * 0.5,
    mapQuery: 'LUMS Academic Block Lahore',
    accent: '#B44332',
  },
  {
    id: 'library',
    name: 'Gad & Birgit Rausing Library (G/E)',
    shortName: 'Library (G/E)',
    zone: 'academic',
    description: 'Iconic ivy-clad octagonal brick tower with 4 circular porthole windows, shared with the School of Education.',
    funFact: 'Connected straight to the newly completed School of Education / Library Extension.',
    x: 84,
    z: 66,
    radius: 19,
    yaw: -Math.PI * 0.5,
    mapQuery: 'Gad and Birgit Rausing Library LUMS Lahore',
    accent: '#0284C7',
  },
  {
    id: 'new_soe',
    name: 'New School of Education & Library Ext.',
    shortName: 'New SoE Ext',
    zone: 'academic',
    description: 'Completed modern wing featuring stepped terracotta roof, skylight box, green rooftop terrace, and sweeping glass atrium.',
    funFact: 'Bridges seamlessly between Rausing Library (G/E), Academic Block (B), and SAHSOL (D).',
    x: 84,
    z: 108,
    radius: 19,
    yaw: -Math.PI * 0.5,
    mapQuery: 'LUMS School of Education Lahore',
    accent: '#0F766E',
  },
  {
    id: 'law_school',
    name: 'Shaikh Ahmad Hassan School of Law (D)',
    shortName: 'SAHSOL (D)',
    zone: 'academic',
    description: 'Clean rectilinear 3-story red-brick block with tight paired narrow windows, breezeway, and slanted concrete sign.',
    funFact: 'Sits directly south across the main road beside the Out Gate (Z).',
    x: 52,
    z: 132,
    radius: 20,
    yaw: Math.PI,
    mapQuery: 'Shaikh Ahmad Hassan School of Law LUMS Lahore',
    accent: '#7C2D12',
  },
  {
    id: 'sse',
    name: 'Syed Babar Ali School of Science & Eng. (C)',
    shortName: 'SSE (C)',
    zone: 'academic',
    description: 'Monumental western science complex with 6-pillar cream limestone colonnade, red-brick panels, and crimson flower beds.',
    funFact: 'Overlooks the sweeping west green lawn across from LUMS Square.',
    x: -128,
    z: 82,
    radius: 22,
    yaw: -Math.PI * 0.5,
    mapQuery: 'Syed Babar Ali School of Science and Engineering LUMS Lahore',
    accent: '#0891B2',
  },
  {
    id: 'redc',
    name: 'Rausing Executive Dev. Centre (F)',
    shortName: 'REDC (F)',
    zone: 'academic',
    description: 'Cross-shaped executive complex with east-west brick wings and a signature octagonal north pavilion facing the grand lawn.',
    funFact: 'Anchors the heart of campus between the Sports Complex and Academic Block.',
    x: 24,
    z: 28,
    radius: 22,
    yaw: 0,
    mapQuery: 'Rausing Executive Development Centre LUMS Lahore',
    accent: '#854D0E',
  },
  {
    id: 'sdsb',
    name: 'Suleman Dawood School of Business (A)',
    shortName: 'SDSB (A)',
    zone: 'academic',
    description: '4-story solar-roofed red-brick complex with a soaring curved central tower, top sky cutout, and black granite monument sign.',
    funFact: 'Faces South across the emerald Mosque lawn toward Masjid-e-LUMS.',
    x: 112,
    z: -48,
    radius: 22,
    yaw: Math.PI,
    mapQuery: 'Suleman Dawood School of Business LUMS Lahore',
    accent: '#991B1B',
  },
  {
    id: 'mosque',
    name: 'Masjid-e-LUMS (I)',
    shortName: 'Mosque (I)',
    zone: 'spiritual',
    description: 'Serene brick-and-marble sanctuary angled toward Qibla with a white central dome, twin slender minarets, and cypresses.',
    funFact: 'Sits between SDSB (A) and Rausing Library (G/E) overlooking the wide east lawn.',
    x: 88,
    z: 0,
    radius: 20,
    yaw: -Math.PI * 0.45,
    mapQuery: 'LUMS Mosque Lahore',
    accent: '#0F766E',
  },
  {
    id: 'sports_complex',
    name: 'Sports Complex & Aquatic Centre (O/Q/P)',
    shortName: 'Sports (O/Q)',
    zone: 'sports',
    description: 'Giant octagonal Sports Complex (O), white pyramidal Coca-Cola Aquatic Centre (Q), Cricket Oval (P), Volleyball (N), Basketball, and Tennis (M).',
    funFact: 'Sprint through all 6 glowing checkpoint rings here to earn the Emerald Speed Trail!',
    x: -16,
    z: -102,
    radius: 28,
    yaw: Math.PI * 0.85,
    mapQuery: 'LUMS Cricket Ground Lahore',
    accent: '#059669',
  },
  {
    id: 'hostels',
    name: 'Male Hostels Quad (J)',
    shortName: 'Male Hostels (J)',
    zone: 'residential',
    description: 'M1–M4 courtyard quad, twin H-shaped brick wings, and the tall I-shaped hostel tower beside the blue tennis courts.',
    funFact: 'Steps away from Free Car Parking (S) and late-night runs to Khokha.',
    x: -108,
    z: -46,
    radius: 26,
    yaw: Math.PI * 0.5,
    mapQuery: 'LUMS Hostels Lahore',
    accent: '#4F46E5',
  },
  {
    id: 'female_hostels',
    name: 'Female Hostels & VC House (K/W)',
    shortName: 'F-Hostels (K)',
    zone: 'residential',
    description: 'Lush residential belt along the east & southeast campus edge alongside VC House (W) and Daycare Centre (X).',
    funFact: 'Wrapped in shady trees and courtyard lawns right beside Library/SoE and SAHSOL.',
    x: 164,
    z: 108,
    radius: 26,
    yaw: Math.PI * 0.5,
    mapQuery: 'LUMS Hostels Lahore',
    accent: '#6366F1',
  },
  {
    id: 'main_gate',
    name: 'In Gate & Out Gate (Y/Z)',
    shortName: 'Gates (Y/Z)',
    zone: 'entry',
    description: 'South entry boulevard connecting In Gate (Y), Vigilance Office (R), Visitor Parking (T), and Out Gate (Z).',
    funFact: 'The circular cul-de-sac drop-off sits right between the south avenue and Academic Block.',
    x: -128,
    z: 148,
    radius: 22,
    yaw: 0,
    mapQuery: 'LUMS Main Gate Lahore',
    accent: '#B44332',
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
  { id: 'chai_1', x: -46, y: 1.2, z: 72, hint: 'Khokha North Stalls' },
  { id: 'chai_2', x: -46, y: 1.2, z: 88, hint: 'Baradari Patio' },
  { id: 'chai_3', x: -44, y: 1.2, z: 52, hint: 'EDC Terrace (H)' },
  { id: 'chai_4', x: -96, y: 1.2, z: 80, hint: 'SSE–LUMS Square Lawn' },
  { id: 'chai_5', x: -32, y: 1.2, z: 80, hint: 'Academic Brick Spine' },
  { id: 'chai_6', x: 24, y: 1.2, z: 80, hint: 'Academic Central Courtyard' },
  { id: 'chai_7', x: 78, y: 1.2, z: 88, hint: 'Library to New SoE Walk' },
  { id: 'chai_8', x: 78, y: 1.2, z: 32, hint: 'Central Boulevard East' },
  { id: 'chai_9', x: 112, y: 1.2, z: -38, hint: 'SDSB–Mosque Lawn' },
  { id: 'chai_10', x: 158, y: 1.2, z: 120, hint: 'Female Hostel Quad (K)' },
];

export const CRYSTAL_SPAWNS: CollectibleSpawn[] = [
  { id: 'cry_1', x: -124, y: 1.4, z: 62, hint: 'SSE Colonnade North' },
  { id: 'cry_2', x: -124, y: 1.4, z: 102, hint: 'SSE Colonnade South' },
  { id: 'cry_3', x: -102, y: 1.4, z: 32, hint: 'West Avenue Corner' },
  { id: 'cry_4', x: 108, y: 1.4, z: 126, hint: 'New SoE / Library Plaza' },
  { id: 'cry_5', x: 108, y: 1.4, z: 42, hint: 'Library Porthole Lawn' },
  { id: 'cry_6', x: 24, y: 1.4, z: -38, hint: 'REDC North Lawn' },
  { id: 'cry_7', x: 52, y: 1.4, z: 128, hint: 'SAHSOL Monument Forecourt' },
  { id: 'cry_8', x: 112, y: 1.4, z: -50, hint: 'SDSB Curved Tower Plaza' },
];

export const SPRINT_RINGS: CollectibleSpawn[] = [
  { id: 'ring_1', x: -20, y: 1.8, z: -120, hint: 'Cricket Oval South' },
  { id: 'ring_2', x: -62, y: 1.8, z: -136, hint: 'Cricket West Boundary' },
  { id: 'ring_3', x: 22, y: 1.8, z: -136, hint: 'Cricket East Boundary' },
  { id: 'ring_4', x: -44, y: 1.8, z: -182, hint: 'Football Field (U)' },
  { id: 'ring_5', x: 78, y: 1.8, z: -176, hint: 'Hockey Ground (V)' },
  { id: 'ring_6', x: -30, y: 1.8, z: -56, hint: 'Volleyball & Basketball Walk' },
];

export const CHALLENGES: ChallengeDef[] = [
  {
    id: 'tour',
    title: 'Campus Discovery Tour',
    description: 'Walk or fly past all 13 iconic LUMS buildings and quads.',
    category: 'explore',
    goal: LANDMARKS.length,
    xpReward: 260,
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
    title: 'SSE & SoE Crystal Hunt',
    description: 'Find 8 glowing crystals around SSE, New SoE, Library, SDSB & SAHSOL.',
    category: 'collect',
    goal: CRYSTAL_SPAWNS.length,
    xpReward: 160,
    badgeColor: '#0891B2',
  },
  {
    id: 'sports_sprint',
    title: 'Sports Complex Sprint',
    description: 'Run through all 6 glowing rings on Cricket, Football, Hockey & Tennis grounds.',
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
    title: 'First Steps at Khokha',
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
    title: 'SSE & SoE Innovator',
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
  '#B44332',
  '#0284C7',
  '#059669',
  '#D97706',
  '#4F46E5',
  '#0F766E',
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
