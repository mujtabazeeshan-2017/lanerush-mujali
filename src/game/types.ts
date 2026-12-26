export type GamePhase = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';

export type TimeOfDay = 'sunset' | 'day' | 'night';

export type DifficultyMode = 'cruise' | 'highway' | 'rush';

export type VehicleKind = 'sedan' | 'hatchback' | 'suv' | 'taxi' | 'van' | 'truck';

export type LaneIndex = -1 | 0 | 1;

export interface VehicleSpec {
  kind: VehicleKind;
  width: number; // world meters
  length: number; // world meters
  height: number; // world meters
  baseSpeedRange: [number, number]; // m/s (forward, same direction)
  weight: number; // spawn weight
}

// Single source of truth shared between physics collisions and canvas rendering
export const ROAD_CONSTANTS = {
  LANE_WIDTH: 3.7, // meters per lane
  SHOULDER_WIDTH: 1.9, // paved shoulder each side
  TOTAL_LANES: 3,
  HALF_ROAD_WIDTH: (3.7 * 3) / 2, // 5.55m
  PLAYER_WIDTH: 1.96, // meters
  PLAYER_LENGTH: 4.55, // meters
  PLAYER_HEIGHT: 1.32, // meters
  PLAYER_Z: 0, // fixed player center z; camera sits behind at -CAMERA_Z_OFFSET
  CAMERA_Z_OFFSET: 9.6, // meters behind player center
  CAMERA_HEIGHT: 4.15, // meters above asphalt
  HORIZON_Z: 215, // meters ahead
  SPAWN_Z_MIN: 185,
  SPAWN_Z_MAX: 212,
  DESPAWN_Z: -12,
  DASH_PERIOD: 10, // meters between lane dash cycles
  DASH_LENGTH: 4.2,
  POST_PERIOD: 16, // guardrail & lamppost spacing
  HITBOX_WIDTH_FORGIVENESS: 0.82, // forgiving lateral hitbox so near-misses feel fair
  HITBOX_LENGTH_FORGIVENESS: 0.84,
  SURVIVAL_DURATION_SEC: 120, // 2-minute survival goal
} as const;

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  sedan: {
    kind: 'sedan',
    width: 1.92,
    length: 4.6,
    height: 1.44,
    baseSpeedRange: [20, 29],
    weight: 30,
  },
  hatchback: {
    kind: 'hatchback',
    width: 1.84,
    length: 4.0,
    height: 1.48,
    baseSpeedRange: [19, 27],
    weight: 22,
  },
  taxi: {
    kind: 'taxi',
    width: 1.92,
    length: 4.65,
    height: 1.5,
    baseSpeedRange: [21, 30],
    weight: 16,
  },
  suv: {
    kind: 'suv',
    width: 2.12,
    length: 5.05,
    height: 1.84,
    baseSpeedRange: [18, 26],
    weight: 20,
  },
  van: {
    kind: 'van',
    width: 2.16,
    length: 5.5,
    height: 2.25,
    baseSpeedRange: [16, 23],
    weight: 10,
  },
  truck: {
    kind: 'truck',
    width: 2.42,
    length: 7.4,
    height: 3.15,
    baseSpeedRange: [14, 20],
    weight: 7,
  },
};

export interface CarPalette {
  body: string;
  bodyDark: string;
  bodyHighlight: string;
  roof: string;
  trim: string;
  plate: string;
}

export interface TrafficCar {
  id: number;
  kind: VehicleKind;
  lane: LaneIndex;
  targetLane: LaneIndex;
  x: number; // world meters from road center
  z: number; // world meters ahead of player center
  speed: number; // current forward m/s
  cruiseSpeed: number; // desired forward m/s
  width: number;
  length: number;
  height: number;
  palette: CarPalette;
  nearMissAwarded: boolean;
  braking: boolean;
  laneRoll: number;
  blinkTimer: number;
  blinkDir: -1 | 0 | 1;
}

export interface CoinToken {
  id: number;
  lane: LaneIndex;
  x: number;
  z: number;
  collected: boolean;
  phase: number;
}

export interface BoosterPickup {
  id: number;
  lane: LaneIndex;
  x: number;
  z: number;
  collected: boolean;
  phase: number;
}

export interface RoadsideProp {
  id: number;
  side: -1 | 1;
  offsetX: number; // distance from road edge
  z: number;
  kind: 'tree_pine' | 'tree_broad' | 'sign_board' | 'billboard' | 'building' | 'bush';
  scale: number;
  colorSeed: number;
}

export interface Particle {
  x: number; // world meters
  y: number; // height meters
  z: number; // world meters
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'smoke' | 'spark' | 'flame' | 'debris';
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  screenXRatio: number; // 0..1
  screenYRatio: number; // 0..1
  life: number;
  maxLife: number;
}

export interface DifficultyConfig {
  id: DifficultyMode;
  label: string;
  description: string;
  baseSpeed: number; // m/s (~km/h = * 3.6)
  maxSpeed: number;
  spawnIntervalMin: number;
  spawnIntervalMax: number;
  doubleCarChance: number;
  scoreMultiplier: number;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyMode, DifficultyConfig> = {
  cruise: {
    id: 'cruise',
    label: 'Cruise',
    description: 'Relaxed spacing · 1 crash ends run',
    baseSpeed: 31,
    maxSpeed: 54,
    spawnIntervalMin: 0.92,
    spawnIntervalMax: 1.5,
    doubleCarChance: 0.25,
    scoreMultiplier: 1,
  },
  highway: {
    id: 'highway',
    label: 'Highway',
    description: 'Standard traffic · 1 crash ends run',
    baseSpeed: 36,
    maxSpeed: 64,
    spawnIntervalMin: 0.72,
    spawnIntervalMax: 1.22,
    doubleCarChance: 0.42,
    scoreMultiplier: 1,
  },
  rush: {
    id: 'rush',
    label: 'Rush Hour',
    description: 'Dense fast traffic · 1 crash ends run',
    baseSpeed: 42,
    maxSpeed: 74,
    spawnIntervalMin: 0.56,
    spawnIntervalMax: 0.96,
    doubleCarChance: 0.58,
    scoreMultiplier: 1,
  },
};

export interface PlayerState {
  lane: LaneIndex;
  x: number; // world meters
  vx: number; // lateral velocity m/s
  roll: number; // visual chassis roll radians
  yaw: number; // subtle turn angle visual
  speed: number; // forward m/s
  braking: boolean;
  boosting: boolean;
  boostCharge: number; // 0..100
  blinkTimer: number;
  blinkDir: -1 | 0 | 1;
  crashed: boolean;
  crashSpin: number;
}

export interface WorldSnapshot {
  phase: GamePhase;
  timeOfDay: TimeOfDay;
  roadOffset: number; // scrolled asphalt distance in meters
  curve: number; // current smooth road curvature (-1..1)
  curveTarget: number;
  player: PlayerState;
  traffic: TrafficCar[];
  coins: CoinToken[];
  boosters: BoosterPickup[];
  props: RoadsideProp[];
  particles: Particle[];
  callouts: FloatingCallout[];
  screenShake: number;
  hitFlash: number;
  boostFlash: number;
  distance: number; // meters
  elapsed: number; // seconds
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  speedKmh: number;
  distanceKm: number;
  coins: number;
  boostersCollected: number;
  nearMisses: number;
  combo: number;
  boostCharge: number;
  boosting: boolean;
  scoreMultiplier: number; // live active multiplier (includes boost bonus)
  timeRemainingSec: number; // counts down from 120 to 0
  survivalDurationSec: number;
  survivedSec: number;
  difficulty: DifficultyMode;
  timeOfDay: TimeOfDay;
  muted: boolean;
  isNewBest: boolean;
  crashReason: string;
}
