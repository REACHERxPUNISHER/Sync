import type { McCormickArea, ProgramSession } from './types.ts';
import { inferMcCormickArea } from './mascon.ts';

export type MapBuilding =
  | 'North Level 4'
  | 'North Level 3 · Hall B'
  | 'North Level 2 · Daycare'
  | 'North Level 1 · School'
  | 'South Level 5 · Young Youth'
  | 'South Level 4 · Young Youth'
  | 'South Level 3 · Hall A'
  | 'South Level 1 · Parallels & Tracks'
  | 'Central Concourse & Lobby'
  | 'Hyatt Hotel & Transit';

export type MapLandmarkIcon =
  | 'info'
  | 'bazaar'
  | 'food'
  | 'stage'
  | 'art'
  | 'youth'
  | 'kids'
  | 'doors'
  | 'classroom'
  | 'coffee'
  | 'escalator'
  | 'stairs'
  | 'elevator'
  | 'prayer'
  | 'restroom'
  | 'medical'
  | 'scooter'
  | 'parking'
  | 'hotel'
  | 'train'
  | 'nursing'
  | 'lost';

export type MapCategoryFilter =
  | 'all'
  | 'halls'
  | 'youth'
  | 'rooms'
  | 'services'
  | 'food'
  | 'restroom'
  | 'elevator'
  | 'escalator'
  | 'stairs';

export type RouteAccessMode = 'fastest' | 'elevator-only' | 'no-escalators' | 'no-stairs';

export type EdgeObstacleType = 'escalator' | 'stairs' | 'elevator';

export interface FloorMapNode {
  id: string;
  label: string;
  shortLabel: string;
  building: MapBuilding;
  levelLabel: string;
  x: number;
  y: number;
  kind: 'destination' | 'corridor' | 'landmark';
  icon?: MapLandmarkIcon;
  area?: McCormickArea;
  visualCue?: string;
  matchKeywords?: string[];
  selectable?: boolean;
  category?: Exclude<MapCategoryFilter, 'all'>;
}

export interface FloorMapEdge {
  from: string;
  to: string;
  minutes: number;
  feet: number;
  obstacle?: EdgeObstacleType;
  cue?: string;
  landmark?: string;
}

export interface FloorMapRouteStep {
  instruction: string;
  nodeId: string;
  landmark: string;
  building: MapBuilding;
  feetFromPrev?: number;
  obstacle?: EdgeObstacleType;
}

export interface FloorMapRoute {
  from: FloorMapNode;
  to: FloorMapNode;
  mode: RouteAccessMode;
  pathNodes: FloorMapNode[];
  svgPath: string;
  totalMinutes: number;
  totalFeet: number;
  accessibleNote: string;
  obstaclesOnRoute: EdgeObstacleType[];
  nearbyBathroom?: string;
  steps: FloorMapRouteStep[];
  spokenText: string;
}

export const FLOOR_MAP_WIDTH = 1120;
export const FLOOR_MAP_HEIGHT = 760;

/**
 * Node graph faithfully mirroring the official MASCON 2026 McCormick Place Venue Map:
 * - Left (North Building): Level 4 (MUHSEN N427, Youth N426), Level 3 (Hall B Bazaar & Stage),
 *   Level 2 (Daycare N226–N231), Level 1 (School N126–N140), Hyatt Hotel.
 * - Center (Concourse Spine): Elevators (L1–L5), Escalators & Stairs, Level 2.5 (First Aid, Nursing),
 *   Level 1 Lobby / Main Entrance / Gate 3 / Scooter Rental / Info / Transit.
 * - Right (South Building): Level 5 (S501–S505), Level 4 (S401–S406 Vista), Level 3 (Hall A Prayer),
 *   Level 1 (Grand Ballroom S100BC/A, S101–S106 Parallels & Tracks).
 */
export const FLOOR_MAP_NODES: FloorMapNode[] = [
  // ========== NORTH LEVEL 4 (MUHSEN & YOUTH) ==========
  {
    id: 'muhsen_n427',
    label: 'MUHSEN (N427 ABC)',
    shortLabel: 'MUHSEN N427',
    building: 'North Level 4',
    levelLabel: 'North Level 4',
    x: 195,
    y: 162,
    kind: 'destination',
    icon: 'info',
    category: 'youth',
    area: 'Youth Area',
    visualCue: 'Green wing on North Level 4 right next to Youth N426 ABC.',
    matchKeywords: ['muhsen', 'n427'],
    selectable: true,
  },
  {
    id: 'youth_n426',
    label: 'Youth (N426 ABC)',
    shortLabel: 'Youth N426',
    building: 'North Level 4',
    levelLabel: 'North Level 4',
    x: 325,
    y: 162,
    kind: 'destination',
    icon: 'youth',
    category: 'youth',
    area: 'Youth Area',
    visualCue: 'Green Youth lounge on North Level 4 right beside MUHSEN.',
    matchKeywords: ['n426', 'youth lounge', 'youth', 'teen', 'campus', 'trivia', 'makers'],
    selectable: true,
  },

  // ========== NORTH LEVEL 3 (HALL B · BAZAAR & MAIN STAGE) ==========
  {
    id: 'hall_b_food',
    label: 'Hall B Food Outlets (Shawarma, Pizza, Bawadi)',
    shortLabel: 'Food Outlets',
    building: 'North Level 3 · Hall B',
    levelLabel: 'North Level 3 · Hall B',
    x: 318,
    y: 266,
    kind: 'destination',
    icon: 'food',
    category: 'food',
    area: 'Bazaar (North Building Hall B1)',
    visualCue: 'Follow the food icons inside the east side of red Hall B: Hello Shawarma, Connie’s Pizza & Bawadi.',
    matchKeywords: ['shawarma', 'pizza', 'bawadi', 'concession', 'food', 'sweet', 'snack'],
    selectable: true,
  },
  {
    id: 'hall_b_bazaar',
    label: 'Hall B — Bazaar & Main Stage',
    shortLabel: 'Hall B Bazaar',
    building: 'North Level 3 · Hall B',
    levelLabel: 'North Level 3',
    x: 205,
    y: 292,
    kind: 'destination',
    icon: 'bazaar',
    category: 'halls',
    area: 'Bazaar (North Building Hall B1)',
    visualCue: 'The giant red Hall B packed with 750+ Bazaar booths, Main Stage & hanging banners.',
    matchKeywords: ['hall b', 'bazaar', 'stage', 'booth', 'market', 'modest', 'calligraphy', 'studio'],
    selectable: true,
  },
  {
    id: 'hall_b_info',
    label: 'Convention Info & Lost & Found (Hall B)',
    shortLabel: 'Conv. Info / L&F',
    building: 'North Level 3 · Hall B',
    levelLabel: 'North Level 3 · Hall B',
    x: 334,
    y: 332,
    kind: 'landmark',
    icon: 'lost',
    category: 'services',
    area: 'Bazaar (North Building Hall B1)',
    visualCue: 'Purple service markers E & F at the south-east entrance of red Hall B.',
    matchKeywords: ['lost', 'found', 'convention info'],
    selectable: true,
  },
  {
    id: 'restrooms_hall_b',
    label: 'North Level 3 Bathrooms (Hall B)',
    shortLabel: 'N3 Bathrooms',
    building: 'North Level 3 · Hall B',
    levelLabel: 'North Level 3',
    x: 112,
    y: 312,
    kind: 'landmark',
    icon: 'restroom',
    category: 'restroom',
    area: 'Bazaar (North Building Hall B1)',
    visualCue: 'Blue restroom bay on the west wall inside Hall B.',
    matchKeywords: ['hall b bathroom', 'north bathroom', 'n3 restroom'],
    selectable: true,
  },

  // ========== NORTH LEVEL 2 (DAYCARE N226–N231) ==========
  {
    id: 'daycare_n226',
    label: 'Daycare (N226–N231)',
    shortLabel: 'Daycare N226–N231',
    building: 'North Level 2 · Daycare',
    levelLabel: 'North Level 2',
    x: 215,
    y: 422,
    kind: 'destination',
    icon: 'kids',
    category: 'youth',
    area: 'Youth Area',
    visualCue: 'Lavender-blue Daycare wing on North Level 2 right below Hall B.',
    matchKeywords: ['daycare', 'n226', 'n227', 'n228', 'n229', 'n230', 'n231', 'kids', 'story carpet', 'puppet'],
    selectable: true,
  },
  {
    id: 'restrooms_daycare',
    label: 'Near Daycare Bathrooms (North Level 2)',
    shortLabel: 'N2 Bathrooms',
    building: 'North Level 2 · Daycare',
    levelLabel: 'North Level 2',
    x: 342,
    y: 428,
    kind: 'landmark',
    icon: 'restroom',
    category: 'restroom',
    visualCue: 'Family & kid-friendly bathrooms right outside Daycare on North Level 2.',
    matchKeywords: ['daycare bathroom', 'n2 bathroom'],
    selectable: true,
  },

  // ========== NORTH LEVEL 1 (SCHOOL N126–N140) ==========
  {
    id: 'school_n126',
    label: 'School (N126–N140)',
    shortLabel: 'School N126–N140',
    building: 'North Level 1 · School',
    levelLabel: 'North Level 1',
    x: 230,
    y: 528,
    kind: 'destination',
    icon: 'classroom',
    category: 'youth',
    area: 'Youth Area',
    visualCue: 'Blue School wing on North Level 1 directly under Daycare.',
    matchKeywords: ['school', 'n126', 'n128', 'n130', 'n140'],
    selectable: true,
  },

  // ========== HYATT HOTEL & TRANSIT (BOTTOM LEFT / RIGHT) ==========
  {
    id: 'hyatt_hotel',
    label: 'Hyatt Regency Hotel & Food Outlets',
    shortLabel: 'Hyatt Hotel',
    building: 'Hyatt Hotel & Transit',
    levelLabel: 'West Connector',
    x: 345,
    y: 636,
    kind: 'destination',
    icon: 'hotel',
    category: 'food',
    visualCue: 'Connected via enclosed bridge to Lobby Level 1 — Sixes & Eights, Third Star, Arc Bar & Market.',
    matchKeywords: ['hyatt', 'hotel', 'sixes', 'third star', 'arc bar', 'market'],
    selectable: true,
  },
  {
    id: 'metra_train',
    label: 'Metra Train Station',
    shortLabel: 'Metra Train',
    building: 'Hyatt Hotel & Transit',
    levelLabel: 'Level 1 Transit',
    x: 742,
    y: 642,
    kind: 'landmark',
    icon: 'train',
    category: 'services',
    visualCue: 'Red transit marker H on the far east side of the Main Entrance plaza.',
    matchKeywords: ['metra', 'train', 'station', 'transit'],
    selectable: true,
  },

  // ========== CENTRAL CONCOURSE SPINE (LEVELS 5 → 1, ELEVATORS, ESCALATORS & STAIRS) ==========
  {
    id: 'elev_l5',
    label: 'North Elevator (Level 5)',
    shortLabel: 'Elev L5',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 5',
    x: 410,
    y: 94,
    kind: 'corridor',
    icon: 'elevator',
    category: 'elevator',
    visualCue: 'Step-free glass elevator linking Level 5 Young Youth down to every level.',
  },
  {
    id: 'esc_l5',
    label: 'Escalator & Stairs (Level 5)',
    shortLabel: 'Esc/Stairs L5',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 5',
    x: 500,
    y: 94,
    kind: 'corridor',
    icon: 'escalator',
    category: 'escalator',
    visualCue: 'Long moving escalator & stairs connecting Level 5 to Level 4.',
  },
  {
    id: 'elev_l4',
    label: 'Elevator (Level 4)',
    shortLabel: 'Elev L4',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 4',
    x: 410,
    y: 176,
    kind: 'landmark',
    icon: 'elevator',
    category: 'elevator',
    visualCue: 'Step-free elevator between MUHSEN/Youth (North L4) and S400s (South L4).',
    selectable: true,
  },
  {
    id: 'esc_l4',
    label: 'Escalator & Stairs (Level 4)',
    shortLabel: 'Esc/Stairs L4',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 4',
    x: 500,
    y: 176,
    kind: 'landmark',
    icon: 'escalator',
    category: 'escalator',
    visualCue: 'Central Level 4 escalator hub overlooking the concourse.',
    selectable: true,
  },
  {
    id: 'stairs_l4',
    label: 'Stairs (Level 4)',
    shortLabel: 'Stairs L4',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 4',
    x: 572,
    y: 176,
    kind: 'landmark',
    icon: 'stairs',
    category: 'stairs',
    visualCue: 'Side staircase running right alongside the central escalators.',
    selectable: true,
  },
  {
    id: 'elev_l3',
    label: 'Elevator (Level 3 · Hall A / Hall B)',
    shortLabel: 'Elev L3',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 3',
    x: 410,
    y: 292,
    kind: 'landmark',
    icon: 'elevator',
    category: 'elevator',
    visualCue: 'Main step-free elevator between Hall B Bazaar and Hall A Prayer.',
    selectable: true,
  },
  {
    id: 'esc_l3',
    label: 'Escalators (Level 3 Concourse)',
    shortLabel: 'Esc L3',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 3',
    x: 500,
    y: 292,
    kind: 'landmark',
    icon: 'escalator',
    category: 'escalator',
    visualCue: 'Wide concourse escalators between Hall B (west) and Hall A (east).',
    selectable: true,
  },
  {
    id: 'stairs_l3',
    label: 'Stairs (Level 3 Concourse)',
    shortLabel: 'Stairs L3',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 3',
    x: 572,
    y: 292,
    kind: 'landmark',
    icon: 'stairs',
    category: 'stairs',
    visualCue: 'Central staircase running next to the Hall A / Hall B escalators.',
    selectable: true,
  },
  {
    id: 'first_aid_l25',
    label: 'First Aid & Nursing Station (Level 2.5)',
    shortLabel: 'First Aid / Nursing',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 2.5',
    x: 518,
    y: 418,
    kind: 'landmark',
    icon: 'medical',
    category: 'services',
    visualCue: 'Level 2.5 purple markers C & D for First Aid and private Nursing Station.',
    matchKeywords: ['first aid', 'nursing', 'medical', 'baby'],
    selectable: true,
  },
  {
    id: 'elev_l2',
    label: 'Elevator (Level 2 · Daycare & L2.5)',
    shortLabel: 'Elev L2',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 2 / 2.5',
    x: 410,
    y: 422,
    kind: 'landmark',
    icon: 'elevator',
    category: 'elevator',
    visualCue: 'Stroller-friendly elevator right outside Daycare N226–N231.',
    selectable: true,
  },
  {
    id: 'restrooms_l25',
    label: 'Level 2.5 Concourse Bathrooms',
    shortLabel: 'L2.5 Bathrooms',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 2.5',
    x: 598,
    y: 418,
    kind: 'landmark',
    icon: 'restroom',
    category: 'restroom',
    visualCue: 'Central bathrooms on Level 2.5 near First Aid & Nursing Station.',
    selectable: true,
  },
  {
    id: 'esc_l2',
    label: 'Escalators (Level 2 ↔ Level 1)',
    shortLabel: 'Esc L2–L1',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 2',
    x: 472,
    y: 492,
    kind: 'corridor',
    icon: 'escalator',
    category: 'escalator',
    visualCue: 'Escalator bank dropping into the main McCormick Place Lobby.',
  },
  {
    id: 'elev_l1',
    label: 'Lobby Elevator (Level 1)',
    shortLabel: 'Elev L1',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 1 Lobby',
    x: 410,
    y: 528,
    kind: 'landmark',
    icon: 'elevator',
    category: 'elevator',
    visualCue: 'Ground-floor elevator bank between School (N1) and the Lobby.',
    selectable: true,
  },
  {
    id: 'lobby_info',
    label: 'McCormick Place Lobby & Info Desk',
    shortLabel: 'Lobby Info Desk',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 1 · Main Lobby',
    x: 526,
    y: 594,
    kind: 'destination',
    icon: 'info',
    category: 'services',
    visualCue: 'Bright central Lobby desk (marker A) just inside the Main Entrance.',
    matchKeywords: ['lobby', 'info', 'welcome', 'concourse'],
    selectable: true,
  },
  {
    id: 'scooter_rental',
    label: 'Main Entrance, Gate 3 & Scooter Rental',
    shortLabel: 'Main Entrance',
    building: 'Central Concourse & Lobby',
    levelLabel: 'Level 1 · Gate 3',
    x: 642,
    y: 626,
    kind: 'destination',
    icon: 'scooter',
    category: 'services',
    visualCue: 'Main Entrance & Gate 3 drop-off with Scooter Rental desk right inside (marker B).',
    matchKeywords: ['entrance', 'gate 3', 'scooter', 'wheelchair', 'drop off'],
    selectable: true,
  },

  // ========== SOUTH LEVEL 5 (YOUNG YOUTH · S501–S505) ==========
  {
    id: 's501_503',
    label: 'Young Youth Rooms (S501–S503)',
    shortLabel: 'S501–S503',
    building: 'South Level 5 · Young Youth',
    levelLabel: 'South Level 5',
    x: 720,
    y: 94,
    kind: 'destination',
    icon: 'youth',
    category: 'youth',
    area: 'Youth Area',
    visualCue: 'Gold top-level row: S501A/BC/D, S502A/B, S503A/B.',
    matchKeywords: ['s501', 's502', 's503', 'young youth'],
    selectable: true,
  },
  {
    id: 's504_505',
    label: 'Young Youth Rooms (S504–S505)',
    shortLabel: 'S504–S505',
    building: 'South Level 5 · Young Youth',
    levelLabel: 'South Level 5',
    x: 928,
    y: 94,
    kind: 'destination',
    icon: 'youth',
    category: 'youth',
    area: 'Youth Area',
    visualCue: 'Far-east end of the gold Level 5 Young Youth wing.',
    matchKeywords: ['s504', 's505'],
    selectable: true,
  },

  // ========== SOUTH LEVEL 4 (YOUNG YOUTH · S401–S406 VISTA) ==========
  {
    id: 's401_403',
    label: 'Young Youth Rooms (S401–S403)',
    shortLabel: 'S401–S403',
    building: 'South Level 4 · Young Youth',
    levelLabel: 'South Level 4',
    x: 720,
    y: 176,
    kind: 'destination',
    icon: 'youth',
    category: 'youth',
    area: 'Youth Area',
    visualCue: 'Gold Level 4 rooms right below Level 5: S401A/BC/D, S402A/B, S403A/B.',
    matchKeywords: ['s401', 's402', 's403'],
    selectable: true,
  },
  {
    id: 's404_vista',
    label: 'Rooms S404–S405 & Vista S406',
    shortLabel: 'S404–Vista S406',
    building: 'South Level 4 · Young Youth',
    levelLabel: 'South Level 4',
    x: 938,
    y: 176,
    kind: 'destination',
    icon: 'classroom',
    category: 'youth',
    area: 'Lecture Rooms',
    visualCue: 'End of gold Level 4 hallway overlooking the lake — Vista S406.',
    matchKeywords: ['s404', 's405', 's406', 'vista'],
    selectable: true,
  },

  // ========== SOUTH LEVEL 3 (HALL A · PRAYER) ==========
  {
    id: 'hall_a_prayer',
    label: 'Hall A — Main Hall & Prayer',
    shortLabel: 'Hall A · Prayer',
    building: 'South Level 3 · Hall A',
    levelLabel: 'South Level 3',
    x: 825,
    y: 292,
    kind: 'destination',
    icon: 'prayer',
    category: 'halls',
    area: 'Main Hall',
    visualCue: 'Huge emerald-green Hall A with geometric wall art — main prayer & plenary hall.',
    matchKeywords: ['hall a', 'main hall', 'prayer', 'musalla', 'salah', 'keynote', 'plenary'],
    selectable: true,
  },
  {
    id: 'restrooms_hall_a',
    label: 'South Level 3 Bathrooms & Wudu (Hall A)',
    shortLabel: 'S3 WC / Wudu',
    building: 'South Level 3 · Hall A',
    levelLabel: 'South Level 3',
    x: 970,
    y: 320,
    kind: 'landmark',
    icon: 'restroom',
    category: 'restroom',
    visualCue: 'Bathrooms and Wudu area along the far-east edge of green Hall A.',
    matchKeywords: ['wudu', 'hall a bathroom', 's3 restroom'],
    selectable: true,
  },

  // ========== SOUTH LEVEL 1 (PARALLELS & TRACKS · S100–S106) ==========
  {
    id: 'ballroom_s100',
    label: 'Grand Ballroom S100BC / S100A',
    shortLabel: 'Ballroom S100',
    building: 'South Level 1 · Parallels & Tracks',
    levelLabel: 'South Level 1',
    x: 682,
    y: 492,
    kind: 'destination',
    icon: 'stage',
    category: 'halls',
    area: 'Main Hall',
    visualCue: 'Two huge blue Ballroom doors (S100BC & S100A) just past the South Lobby.',
    matchKeywords: ['s100', 'grand ballroom', 'ballroom', 'nasheed', 'closing', 'evening'],
    selectable: true,
  },
  {
    id: 'room_s101_102',
    label: 'Rooms S101 AB & S102 ABCD',
    shortLabel: 'S101 · S102',
    building: 'South Level 1 · Parallels & Tracks',
    levelLabel: 'South Level 1',
    x: 808,
    y: 472,
    kind: 'destination',
    icon: 'classroom',
    category: 'rooms',
    area: 'Lecture Rooms',
    visualCue: 'Sky-blue Parallels & Tracks wing: S101 AB and S102 ABCD.',
    matchKeywords: ['s101', 's102'],
    selectable: true,
  },
  {
    id: 'room_s103_104',
    label: 'Rooms S103 ABCD & S104 AB',
    shortLabel: 'S103 · S104',
    building: 'South Level 1 · Parallels & Tracks',
    levelLabel: 'South Level 1',
    x: 912,
    y: 472,
    kind: 'destination',
    icon: 'classroom',
    category: 'rooms',
    area: 'Lecture Rooms',
    visualCue: 'Middle of the blue South Level 1 row: S103 ABCD and S104 AB.',
    matchKeywords: ['s103', 's104'],
    selectable: true,
  },
  {
    id: 'room_s105_106',
    label: 'Rooms S105 AB & S106 AB',
    shortLabel: 'S105 · S106',
    building: 'South Level 1 · Parallels & Tracks',
    levelLabel: 'South Level 1',
    x: 1004,
    y: 528,
    kind: 'destination',
    icon: 'classroom',
    category: 'rooms',
    area: 'Lecture Rooms',
    visualCue: 'Far-right blue rooms S105 AB and S106 AB at the end of South Level 1.',
    matchKeywords: ['s105', 's106'],
    selectable: true,
  },
];

export const FLOOR_MAP_EDGES: FloorMapEdge[] = [
  // ---- Level 5 & Level 4 Flat Connections ----
  { from: 'elev_l5', to: 'esc_l5', minutes: 1, feet: 85, cue: 'Walk between the Level 5 elevator and escalators' },
  { from: 'esc_l5', to: 's501_503', minutes: 1, feet: 155, cue: 'Walk east into the gold Level 5 Young Youth corridor (S501–S503)' },
  { from: 's501_503', to: 's504_505', minutes: 1, feet: 170, cue: 'Continue down the gold hallway to S504–S505' },

  { from: 'muhsen_n427', to: 'youth_n426', minutes: 1, feet: 95, cue: 'Walk between MUHSEN N427 and Youth N426' },
  { from: 'youth_n426', to: 'elev_l4', minutes: 1, feet: 85, cue: 'Step straight to the Level 4 elevators' },
  { from: 'elev_l4', to: 'esc_l4', minutes: 1, feet: 80, cue: 'Pass the Level 4 elevators to the central escalators' },
  { from: 'esc_l4', to: 'stairs_l4', minutes: 1, feet: 65, cue: 'Walk right beside the Level 4 escalators to the stairs' },
  { from: 'esc_l4', to: 's401_403', minutes: 1, feet: 165, cue: 'Head east into the gold Level 4 wing (S401–S403)' },
  { from: 'stairs_l4', to: 's401_403', minutes: 1, feet: 110, cue: 'Walk east straight into S401–S403' },
  { from: 's401_403', to: 's404_vista', minutes: 1, feet: 175, cue: 'Continue down to S404–S405 & Vista S406' },

  // ---- North Level 3 (Hall B) Flat Connections ----
  { from: 'restrooms_hall_b', to: 'hall_b_bazaar', minutes: 1, feet: 95, cue: 'Walk into red Hall B Bazaar from the bathrooms' },
  { from: 'hall_b_bazaar', to: 'hall_b_food', minutes: 1, feet: 110, cue: 'Walk east across Hall B to the Food Outlets (Shawarma, Pizza, Bawadi)' },
  { from: 'hall_b_bazaar', to: 'hall_b_info', minutes: 1, feet: 120, cue: 'Head to the south-east side of Hall B for Convention Info & Lost & Found' },
  { from: 'hall_b_food', to: 'elev_l3', minutes: 1, feet: 85, cue: 'Exit Hall B straight to the Level 3 elevators' },
  { from: 'hall_b_info', to: 'elev_l3', minutes: 1, feet: 75, cue: 'Step out of Hall B right beside the Level 3 elevators' },
  { from: 'elev_l3', to: 'esc_l3', minutes: 1, feet: 85, cue: 'Walk sideways along the Level 3 bridge to the escalators' },
  { from: 'esc_l3', to: 'stairs_l3', minutes: 1, feet: 65, cue: 'Walk right beside the Level 3 escalators to the stairs' },

  // ---- South Level 3 (Hall A) Flat Connections ----
  { from: 'esc_l3', to: 'hall_a_prayer', minutes: 2, feet: 195, cue: 'Cross straight east into the big green Hall A (Prayer)' },
  { from: 'stairs_l3', to: 'hall_a_prayer', minutes: 1, feet: 165, cue: 'Enter green Hall A straight from the stairs landing' },
  { from: 'hall_a_prayer', to: 'restrooms_hall_a', minutes: 1, feet: 130, cue: 'Walk to the far east wall of Hall A for Bathrooms & Wudu' },

  // ---- North Level 2 (Daycare) & Level 2.5 Flat Connections ----
  { from: 'daycare_n226', to: 'restrooms_daycare', minutes: 1, feet: 110, cue: 'Step outside Daycare toward the Level 2 bathrooms' },
  { from: 'restrooms_daycare', to: 'elev_l2', minutes: 1, feet: 65, cue: 'Walk straight to the Level 2 elevators' },
  { from: 'elev_l2', to: 'esc_l2', minutes: 1, feet: 70, cue: 'Walk east past the elevator doors to the escalators' },
  { from: 'elev_l2', to: 'first_aid_l25', minutes: 1, feet: 105, cue: 'Walk east on Level 2.5 to First Aid & Nursing Station' },
  { from: 'first_aid_l25', to: 'restrooms_l25', minutes: 1, feet: 80, cue: 'Walk right past First Aid to the Level 2.5 bathrooms' },

  // ---- North Level 1 (School), Lobby & South Level 1 (Parallels & Tracks) ----
  { from: 'school_n126', to: 'elev_l1', minutes: 1, feet: 155, cue: 'Exit the blue School wing straight to the Lobby elevators' },
  { from: 'school_n126', to: 'hyatt_hotel', minutes: 2, feet: 145, cue: 'Walk south along the connector toward the Hyatt Hotel' },
  { from: 'elev_l1', to: 'esc_l2', minutes: 1, feet: 65 },
  { from: 'elev_l1', to: 'lobby_info', minutes: 1, feet: 115, cue: 'Walk into McCormick Place Lobby toward the Info Desk (marker A)' },
  { from: 'hyatt_hotel', to: 'lobby_info', minutes: 2, feet: 160, cue: 'Walk through the Hyatt glass bridge into the main Lobby' },
  { from: 'lobby_info', to: 'scooter_rental', minutes: 1, feet: 115, cue: 'Head east toward Main Entrance Gate 3 & Scooter Rental (marker B)' },
  { from: 'scooter_rental', to: 'metra_train', minutes: 1, feet: 95, cue: 'Exit east past Gate 3 toward the Metra Train station' },
  { from: 'lobby_info', to: 'ballroom_s100', minutes: 2, feet: 145, cue: 'Walk north-east from the Lobby into the blue Grand Ballroom S100' },
  { from: 'ballroom_s100', to: 'room_s101_102', minutes: 1, feet: 120, cue: 'Walk east past Ballroom S100A to Rooms S101 AB & S102 ABCD' },
  { from: 'room_s101_102', to: 'room_s103_104', minutes: 1, feet: 105, cue: 'Continue east along the blue hallway to S103 ABCD & S104 AB' },
  { from: 'room_s103_104', to: 'room_s105_106', minutes: 1, feet: 105, cue: 'Follow the curve south-east to Rooms S105 AB & S106 AB' },

  // ---- VERTICAL ELEVATOR SHAFT (Step-Free: Level 5 ↔ Level 4 ↔ Level 3 ↔ Level 2 ↔ Level 1) ----
  { from: 'elev_l5', to: 'elev_l4', minutes: 2, feet: 85, obstacle: 'elevator', cue: 'Take the Elevator down from Level 5 to Level 4 (step-free!)', landmark: 'Elevator' },
  { from: 'elev_l4', to: 'elev_l3', minutes: 2, feet: 105, obstacle: 'elevator', cue: 'Take the Elevator between Level 4 and Level 3 (Hall B / Hall A)', landmark: 'Elevator' },
  { from: 'elev_l3', to: 'elev_l2', minutes: 2, feet: 115, obstacle: 'elevator', cue: 'Take the Elevator between Level 3 and Level 2 (Daycare / L2.5)', landmark: 'Elevator' },
  { from: 'elev_l2', to: 'elev_l1', minutes: 2, feet: 100, obstacle: 'elevator', cue: 'Take the Elevator between Level 2 and Level 1 Lobby', landmark: 'Elevator' },

  // ---- VERTICAL ESCALATOR & STAIRS SPINE ----
  { from: 'esc_l5', to: 'esc_l4', minutes: 1, feet: 90, obstacle: 'escalator', cue: 'Ride the long Escalator between Level 5 and Level 4', landmark: 'Escalator' },
  { from: 'esc_l4', to: 'esc_l3', minutes: 1, feet: 115, obstacle: 'escalator', cue: 'Ride the main Escalator between Level 4 and Level 3 (Hall B / Hall A)', landmark: 'Escalator' },
  { from: 'esc_l3', to: 'first_aid_l25', minutes: 1, feet: 110, obstacle: 'escalator', cue: 'Ride the Escalator down to Level 2.5 (First Aid & Nursing)', landmark: 'Escalator' },
  { from: 'first_aid_l25', to: 'esc_l2', minutes: 1, feet: 85, obstacle: 'escalator', cue: 'Ride the Escalator from Level 2.5 toward Level 1 Lobby', landmark: 'Escalator' },
  { from: 'esc_l2', to: 'lobby_info', minutes: 1, feet: 95, obstacle: 'escalator', cue: 'Step off the Escalators right into McCormick Place Lobby', landmark: 'Lobby Escalators' },

  // ---- PARALLEL STAIRS (for No-Escalator routes!) ----
  { from: 'stairs_l4', to: 'stairs_l3', minutes: 2, feet: 115, obstacle: 'stairs', cue: 'Take the side Stairs between Level 4 and Level 3', landmark: 'Stairs' },
  { from: 'stairs_l3', to: 'restrooms_l25', minutes: 2, feet: 115, obstacle: 'stairs', cue: 'Take the Stairs between Level 3 and Level 2.5', landmark: 'Stairs' },
  { from: 'restrooms_l25', to: 'ballroom_s100', minutes: 2, feet: 120, obstacle: 'stairs', cue: 'Take the South Stairs right down to Grand Ballroom S100', landmark: 'South Stairs' },
  { from: 'esc_l5', to: 'stairs_l4', minutes: 2, feet: 100, obstacle: 'stairs', cue: 'Take the Stairs next to the Level 5 escalators down to Level 4', landmark: 'Stairs' },
];

const NODE_BY_ID = new Map<string, FloorMapNode>(FLOOR_MAP_NODES.map((n) => [n.id, n]));

export const SELECTABLE_MAP_NODES = FLOOR_MAP_NODES.filter((n) => n.selectable);

export function getMapNode(id: string): FloorMapNode {
  return NODE_BY_ID.get(id) ?? NODE_BY_ID.get('lobby_info')!;
}

/**
 * Matches any MASCON 2026 session room, title, or track to the exact real room
 * block on the official McCormick Place Venue Map.
 */
export function resolveMapNodeForSession(
  session?: Pick<ProgramSession, 'room' | 'title' | 'track'> | null
): string {
  if (!session) return 'lobby_info';
  const hay = `${session.room} ${session.title} ${session.track ?? ''}`.toLowerCase();

  if (/\bs50[1-3]\b/.test(hay)) return 's501_503';
  if (/\bs50[4-5]\b/.test(hay)) return 's504_505';
  if (/\bs40[1-3]\b/.test(hay)) return 's401_403';
  if (/\bs40[4-6]\b|vista/.test(hay)) return 's404_vista';
  if (/\bs100\b|ballroom/.test(hay)) return 'ballroom_s100';
  if (/\bs10[12]\b/.test(hay)) return 'room_s101_102';
  if (/\bs10[34]\b/.test(hay)) return 'room_s103_104';
  if (/\bs10[56]\b/.test(hay)) return 'room_s105_106';
  if (/muhsen|n427/.test(hay)) return 'muhsen_n427';
  if (/n426/.test(hay)) return 'youth_n426';
  if (/daycare|n22[6-9]|n23[01]/.test(hay)) return 'daycare_n226';
  if (/school|n12[6-9]|n13\d|n140/.test(hay)) return 'school_n126';

  for (const node of SELECTABLE_MAP_NODES) {
    if (node.matchKeywords?.some((kw) => hay.includes(kw))) {
      return node.id;
    }
  }

  const area = inferMcCormickArea(session);
  if (area === 'Bazaar (North Building Hall B1)') return 'hall_b_bazaar';
  if (area === 'Youth Area') return 'youth_n426';
  if (area === 'Main Hall') return 'hall_a_prayer';
  return 'room_s101_102';
}

export function resolveMapNodeForRoomLabel(roomLabel?: string | null): string {
  if (!roomLabel) return 'lobby_info';
  return resolveMapNodeForSession({ room: roomLabel, title: roomLabel });
}

interface AdjEdge {
  to: string;
  edge: FloorMapEdge;
}

const ADJACENCY = new Map<string, AdjEdge[]>();
for (const node of FLOOR_MAP_NODES) {
  ADJACENCY.set(node.id, []);
}
for (const edge of FLOOR_MAP_EDGES) {
  ADJACENCY.get(edge.from)?.push({ to: edge.to, edge });
  ADJACENCY.get(edge.to)?.push({ to: edge.from, edge });
}

function getEdgeCost(edge: FloorMapEdge, mode: RouteAccessMode): number {
  const base = edge.minutes * 100 + edge.feet * 0.25;
  if (!edge.obstacle) return base;

  if (mode === 'elevator-only') {
    if (edge.obstacle === 'stairs' || edge.obstacle === 'escalator') return 999999;
    return base;
  }
  if (mode === 'no-escalators') {
    if (edge.obstacle === 'escalator') return 999999;
    return base;
  }
  if (mode === 'no-stairs') {
    if (edge.obstacle === 'stairs') return 999999;
    return base;
  }
  return base;
}

export function computeFloorRoute(
  fromId: string,
  toId: string,
  mode: RouteAccessMode = 'fastest'
): FloorMapRoute {
  const from = getMapNode(fromId);
  const to = getMapNode(toId);

  if (from.id === to.id) {
    return {
      from,
      to,
      mode,
      pathNodes: [from],
      svgPath: `M ${from.x} ${from.y}`,
      totalMinutes: 0,
      totalFeet: 0,
      accessibleNote: 'Already here · Flat floor',
      obstaclesOnRoute: [],
      steps: [
        {
          instruction: `You are already at ${from.label}!`,
          nodeId: from.id,
          landmark: from.shortLabel,
          building: from.building,
        },
      ],
      spokenText: `You are already right at ${from.label}.`,
    };
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, { nodeId: string; edge: FloorMapEdge }>();
  const unvisited = new Set<string>(FLOOR_MAP_NODES.map((n) => n.id));
  for (const id of unvisited) dist.set(id, Infinity);
  dist.set(from.id, 0);

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        curr = id;
      }
    }
    if (!curr || curr === to.id || best === Infinity) break;
    unvisited.delete(curr);

    for (const n of ADJACENCY.get(curr) ?? []) {
      if (!unvisited.has(n.to)) continue;
      const alt = best + getEdgeCost(n.edge, mode);
      if (alt < (dist.get(n.to) ?? Infinity)) {
        dist.set(n.to, alt);
        prev.set(n.to, { nodeId: curr, edge: n.edge });
      }
    }
  }

  const pathIds: string[] = [];
  const usedEdges: FloorMapEdge[] = [];
  let trace = to.id;
  while (trace !== from.id) {
    pathIds.unshift(trace);
    const p = prev.get(trace);
    if (!p) break;
    usedEdges.unshift(p.edge);
    trace = p.nodeId;
  }
  pathIds.unshift(from.id);

  const pathNodes = pathIds.map((id) => getMapNode(id));
  const totalMinutes = Math.max(
    1,
    Math.round(usedEdges.reduce((sum, e) => sum + e.minutes, 0))
  );
  const totalFeet = usedEdges.reduce((sum, e) => sum + e.feet, 0);

  const obstaclesOnRoute = Array.from(
    new Set(
      usedEdges
        .map((e) => e.obstacle)
        .filter((o): o is EdgeObstacleType => Boolean(o))
    )
  );

  let accessibleNote = 'Flat hallway · Step-free';
  if (
    obstaclesOnRoute.includes('elevator') &&
    !obstaclesOnRoute.includes('stairs') &&
    !obstaclesOnRoute.includes('escalator')
  ) {
    accessibleNote = 'Step-free · Elevators only';
  } else if (obstaclesOnRoute.length > 0) {
    accessibleNote = `Uses ${obstaclesOnRoute.join(' & ')}`;
  }

  let nearbyBathroom: string | undefined;
  if (to.building.includes('Hall B')) nearbyBathroom = 'Nearest WC: Hall B west wall (N3)';
  else if (to.building.includes('Hall A')) nearbyBathroom = 'Nearest WC: Hall A east wall (S3)';
  else if (to.building.includes('Daycare')) nearbyBathroom = 'Nearest WC: Near Daycare (N2)';
  else nearbyBathroom = 'Nearest WC: Level 2.5 Concourse';

  const svgPath = pathNodes
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');

  const steps: FloorMapRouteStep[] = [
    {
      instruction: `Start at ${from.label} (pulsing blue dot).`,
      nodeId: from.id,
      landmark: from.shortLabel,
      building: from.building,
    },
  ];

  for (let i = 0; i < usedEdges.length; i += 1) {
    const nextNode = pathNodes[i + 1];
    const edge = usedEdges[i];
    const isFinal = i === usedEdges.length - 1;
    const isObstacle = Boolean(edge.obstacle);
    const isBuildingChange = i > 0 && pathNodes[i].building !== nextNode.building;

    if (isFinal) {
      steps.push({
        instruction: `Arrive at ${to.label} (${to.levelLabel}). ${to.visualCue ?? ''}`.trim(),
        nodeId: to.id,
        landmark: to.shortLabel,
        building: to.building,
        feetFromPrev: edge.feet,
        obstacle: edge.obstacle,
      });
    } else if (isObstacle || isBuildingChange) {
      const text =
        edge.from === pathNodes[i].id && edge.cue
          ? `${edge.cue}.`
          : edge.obstacle === 'elevator'
          ? `Take the Elevator (step-free!) to ${nextNode.levelLabel}.`
          : edge.obstacle === 'stairs'
          ? `Take the Stairs to ${nextNode.levelLabel}.`
          : edge.obstacle === 'escalator'
          ? `Ride the Escalator to ${nextNode.levelLabel}.`
          : `Head toward ${nextNode.shortLabel}.`;
      if (steps[steps.length - 1]?.nodeId !== nextNode.id) {
        steps.push({
          instruction: text,
          nodeId: nextNode.id,
          landmark: nextNode.shortLabel,
          building: nextNode.building,
          feetFromPrev: edge.feet,
          obstacle: edge.obstacle,
        });
      }
    }
  }

  const spokenText = `About a ${totalMinutes} minute, ${totalFeet} foot walk from ${from.shortLabel} to ${to.label}. ${steps
    .slice(1)
    .map((s) => s.instruction)
    .join(' ')}`;

  return {
    from,
    to,
    mode,
    pathNodes,
    svgPath,
    totalMinutes,
    totalFeet,
    accessibleNote,
    obstaclesOnRoute,
    nearbyBathroom,
    steps,
    spokenText,
  };
}
