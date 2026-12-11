import {
  BASE_SPEED,
  CLUTCHES,
  MOBILITY_UPGRADES,
  PEN_COUNT,
  PLAYER_COLORS,
  WORLD_BOUNDS,
  ZONES,
  baseAnchor,
  type CarryState,
  type NestPublic,
  type PenState,
  type PlayerPublic,
  type WorldSnapshot,
} from "@nestlock/shared";

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function emptyPens(): PenState[] {
  return Array.from({ length: PEN_COUNT }, () => ({ clutch: null }));
}

function speedFor(
  mobility: number,
  carrying: CarryState | null,
  sprint: boolean,
) {
  let speed = BASE_SPEED;
  const up = MOBILITY_UPGRADES.find((u) => u.level === mobility);
  if (up) speed = up.speed;
  else if (mobility > 0) {
    const last = MOBILITY_UPGRADES[MOBILITY_UPGRADES.length - 1]!;
    speed = last.speed + (mobility - last.level) * 0.8;
  }
  if (carrying) speed *= CLUTCHES[carrying.rarity].carrySlow;
  if (sprint && !carrying) speed *= 1.15;
  return speed;
}

function makeNests(): NestPublic[] {
  const nests: NestPublic[] = [];
  for (const zone of ZONES) {
    const spots = [
      { x: -10, z: (zone.minZ + zone.maxZ) / 2 - 4 },
      { x: 8, z: (zone.minZ + zone.maxZ) / 2 + 3 },
    ];
    spots.forEach((s, i) => {
      nests.push({
        id: `${zone.id}-nest-${i}`,
        zoneId: zone.id,
        x: s.x,
        y: 0.4,
        z: s.z,
        rarity: zone.nestRarity,
        available: true,
        respawnAt: 0,
      });
    });
  }
  return nests;
}

function makeGuardians() {
  return ZONES.map((zone) => ({
    id: `guard-${zone.id}`,
    zoneId: zone.id,
    x: 0,
    y: 0,
    z: (zone.minZ + zone.maxZ) / 2,
    targetId: null as string | null,
    alert: false,
  }));
}

/** Client-side solo arena when WebSocket join fails or is unavailable. */
export class SoloArena {
  readonly youId: string;
  private player: PlayerPublic;
  private nests = makeNests();
  private guardians = makeGuardians();
  private input = { dx: 0, dz: 0, sprint: false };
  private lastT = performance.now();

  constructor(name: string) {
    const slot = 0;
    const anchor = baseAnchor(slot);
    this.youId = "solo-local";
    this.player = {
      id: this.youId,
      name: (name.trim() || "Runner").slice(0, 16),
      slot,
      x: anchor.x,
      y: 0,
      z: anchor.z + 2,
      rotY: 0,
      cash: 12,
      mobility: 0,
      speed: BASE_SPEED,
      carrying: null,
      pens: emptyPens(),
      incomePerSec: 0,
      lockUntil: 0,
      color: PLAYER_COLORS[0]!,
    };
  }

  setInput(dx: number, dz: number, sprint: boolean) {
    const len = Math.hypot(dx, dz) || 1;
    this.input = {
      dx: clamp(dx / len, -1, 1),
      dz: clamp(dz / len, -1, 1),
      sprint,
    };
  }

  snapshot(): WorldSnapshot {
    return {
      t: Date.now(),
      players: [this.player],
      nests: this.nests,
      guardians: this.guardians,
      youId: this.youId,
    };
  }

  /** Advance local sim; returns updated snapshot. */
  tick(): WorldSnapshot {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastT) / 1000);
    this.lastT = now;

    const speed = speedFor(
      this.player.mobility,
      this.player.carrying,
      this.input.sprint,
    );
    this.player.speed = speed;
    const moving =
      Math.abs(this.input.dx) > 0.01 || Math.abs(this.input.dz) > 0.01;
    if (moving) {
      this.player.x = clamp(
        this.player.x + this.input.dx * speed * dt,
        WORLD_BOUNDS.minX,
        WORLD_BOUNDS.maxX,
      );
      this.player.z = clamp(
        this.player.z + this.input.dz * speed * dt,
        WORLD_BOUNDS.minZ,
        WORLD_BOUNDS.maxZ,
      );
      this.player.rotY = Math.atan2(this.input.dx, this.input.dz);
    }
    return this.snapshot();
  }
}
