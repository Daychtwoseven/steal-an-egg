/** Nestlock shared protocol + world constants */

export const TICK_HZ = 20;
export const TICK_MS = 1000 / TICK_HZ;
export const MAX_PLAYERS = 6;
export const PEN_COUNT = 4;
export const INTERACT_RANGE = 2.4;
export const CATCH_RANGE = 1.55;
export const PVP_TAG_RANGE = 1.7;
export const NEST_RESPAWN_MS = 75_000;
export const BASE_LOCK_MS = 8_000;

export type Vec3 = { x: number; y: number; z: number };

export type Rarity = "common" | "rare" | "epic";

export interface ClutchDef {
  id: string;
  rarity: Rarity;
  label: string;
  incomePerSec: number;
  carrySlow: number; // multiplicative speed factor while carrying
  color: string;
}

export const CLUTCHES: Record<Rarity, ClutchDef> = {
  common: {
    id: "pebble-clutch",
    rarity: "common",
    label: "Pebble Clutch",
    incomePerSec: 2,
    carrySlow: 0.72,
    color: "#c4b5a0",
  },
  rare: {
    id: "tide-clutch",
    rarity: "rare",
    label: "Tide Clutch",
    incomePerSec: 6,
    carrySlow: 0.58,
    color: "#4ea8de",
  },
  epic: {
    id: "summit-clutch",
    rarity: "epic",
    label: "Summit Clutch",
    incomePerSec: 14,
    carrySlow: 0.45,
    color: "#e8a838",
  },
};

export interface ZoneDef {
  id: string;
  name: string;
  /** Min mobility required to enter / interact */
  mobilityGate: number;
  minZ: number;
  maxZ: number;
  minX: number;
  maxX: number;
  color: string;
  guardianSpeed: number;
  nestRarity: Rarity;
}

export const ZONES: ZoneDef[] = [
  {
    id: "meadow",
    name: "Meadow",
    mobilityGate: 0,
    minZ: 18,
    maxZ: 38,
    minX: -22,
    maxX: 22,
    color: "#6f9f5a",
    guardianSpeed: 4.2,
    nestRarity: "common",
  },
  {
    id: "shore",
    name: "Shore",
    mobilityGate: 1,
    minZ: 44,
    maxZ: 64,
    minX: -22,
    maxX: 22,
    color: "#3d8ea8",
    guardianSpeed: 5.4,
    nestRarity: "rare",
  },
  {
    id: "peak",
    name: "Peak",
    mobilityGate: 2,
    minZ: 70,
    maxZ: 92,
    minX: -22,
    maxX: 22,
    color: "#8b6a4a",
    guardianSpeed: 6.6,
    nestRarity: "epic",
  },
];

export const MOBILITY_UPGRADES = [
  { level: 1, cost: 25, speed: 7.2, label: "Trail Boots I" },
  { level: 2, cost: 120, speed: 8.6, label: "Trail Boots II" },
  { level: 3, cost: 280, speed: 10.0, label: "Trail Boots III" },
];

export const BASE_SPEED = 5.6;
export const WORLD_BOUNDS = { minX: -28, maxX: 28, minZ: -14, maxZ: 98 };

/** Hub bases along -Z strip */
export function baseAnchor(slot: number): Vec3 {
  const spacing = 8;
  const startX = -((MAX_PLAYERS - 1) * spacing) / 2;
  return { x: startX + slot * spacing, y: 0, z: -4 };
}

export function trainerPad(): Vec3 {
  return { x: 0, y: 0, z: 6 };
}

export interface CarryState {
  rarity: Rarity;
  source: "nest" | "pen";
  nestId?: string;
  fromPlayerId?: string;
  fromPenIndex?: number;
}

export interface PenState {
  clutch: ClutchDef | null;
}

export interface PlayerPublic {
  id: string;
  name: string;
  slot: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  cash: number;
  mobility: number;
  speed: number;
  carrying: CarryState | null;
  pens: PenState[];
  incomePerSec: number;
  lockUntil: number;
  color: string;
}

export interface NestPublic {
  id: string;
  zoneId: string;
  x: number;
  y: number;
  z: number;
  rarity: Rarity;
  available: boolean;
  respawnAt: number;
}

export interface GuardianPublic {
  id: string;
  zoneId: string;
  x: number;
  y: number;
  z: number;
  targetId: string | null;
  alert: boolean;
}

export interface WorldSnapshot {
  t: number;
  players: PlayerPublic[];
  nests: NestPublic[];
  guardians: GuardianPublic[];
  youId: string;
}

export type ClientMessage =
  | { type: "join"; name?: string }
  | { type: "input"; dx: number; dz: number; sprint?: boolean }
  | { type: "interact" }
  | { type: "upgrade" }
  | { type: "lock" };

export type ServerMessage =
  | { type: "welcome"; youId: string; snapshot: WorldSnapshot }
  | { type: "state"; snapshot: WorldSnapshot }
  | { type: "toast"; message: string }
  | { type: "error"; message: string };

export const PLAYER_COLORS = [
  "#3da9fc",
  "#5ec8ff",
  "#2f80ed",
  "#56ccf2",
  "#4ea8de",
  "#70d6ff",
];
