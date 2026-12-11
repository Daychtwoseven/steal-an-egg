import {
  BASE_LOCK_MS,
  BASE_SPEED,
  CATCH_RANGE,
  CLUTCHES,
  INTERACT_RANGE,
  MAX_PLAYERS,
  MOBILITY_UPGRADES,
  NEST_RESPAWN_MS,
  PEN_COUNT,
  PLAYER_COLORS,
  PVP_TAG_RANGE,
  TICK_MS,
  WORLD_BOUNDS,
  ZONES,
  baseAnchor,
  trainerPad,
  type CarryState,
  type ClientMessage,
  type GuardianPublic,
  type NestPublic,
  type PenState,
  type PlayerPublic,
  type Rarity,
  type ServerMessage,
  type WorldSnapshot,
} from "@nestlock/shared";
import type { WebSocket } from "ws";

interface Player {
  id: string;
  name: string;
  slot: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  cash: number;
  mobility: number;
  carrying: CarryState | null;
  pens: PenState[];
  lockUntil: number;
  color: string;
  input: { dx: number; dz: number; sprint: boolean };
  ws: WebSocket;
  incomeAcc: number;
}

interface Nest {
  id: string;
  zoneId: string;
  x: number;
  y: number;
  z: number;
  rarity: Rarity;
  available: boolean;
  respawnAt: number;
}

interface Guardian {
  id: string;
  zoneId: string;
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  targetId: string | null;
  alert: boolean;
  patrolT: number;
}

function dist2(ax: number, az: number, bx: number, bz: number) {
  const dx = ax - bx;
  const dz = az - bz;
  return Math.hypot(dx, dz);
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function emptyPens(): PenState[] {
  return Array.from({ length: PEN_COUNT }, () => ({ clutch: null }));
}

function incomeOf(pens: PenState[]) {
  return pens.reduce((s, p) => s + (p.clutch?.incomePerSec ?? 0), 0);
}

function speedFor(mobility: number, carrying: CarryState | null, sprint: boolean) {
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

function zoneAt(z: number, x: number) {
  return ZONES.find(
    (zone) =>
      z >= zone.minZ &&
      z <= zone.maxZ &&
      x >= zone.minX &&
      x <= zone.maxX,
  );
}

function makeNests(): Nest[] {
  const nests: Nest[] = [];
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

function makeGuardians(): Guardian[] {
  return ZONES.map((zone) => ({
    id: `guard-${zone.id}`,
    zoneId: zone.id,
    homeX: 0,
    homeZ: (zone.minZ + zone.maxZ) / 2,
    x: 0,
    y: 0,
    z: (zone.minZ + zone.maxZ) / 2,
    targetId: null,
    alert: false,
    patrolT: Math.random() * Math.PI * 2,
  }));
}

export class GameRoom {
  players = new Map<string, Player>();
  nests = makeNests();
  guardians = makeGuardians();
  private slots = new Array<string | null>(MAX_PLAYERS).fill(null);
  private tickTimer: NodeJS.Timeout | null = null;
  private now = Date.now();

  start() {
    if (this.tickTimer) return;
    this.tickTimer = setInterval(() => this.tick(), TICK_MS);
  }

  stop() {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
  }

  private send(ws: WebSocket, msg: ServerMessage) {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  }

  private toast(player: Player, message: string) {
    this.send(player.ws, { type: "toast", message });
  }

  private snapshotFor(youId: string): WorldSnapshot {
    return {
      t: this.now,
      youId,
      players: [...this.players.values()].map((p) => this.toPublic(p)),
      nests: this.nests.map(
        (n): NestPublic => ({
          id: n.id,
          zoneId: n.zoneId,
          x: n.x,
          y: n.y,
          z: n.z,
          rarity: n.rarity,
          available: n.available,
          respawnAt: n.respawnAt,
        }),
      ),
      guardians: this.guardians.map(
        (g): GuardianPublic => ({
          id: g.id,
          zoneId: g.zoneId,
          x: g.x,
          y: g.y,
          z: g.z,
          targetId: g.targetId,
          alert: g.alert,
        }),
      ),
    };
  }

  private toPublic(p: Player): PlayerPublic {
    return {
      id: p.id,
      name: p.name,
      slot: p.slot,
      x: p.x,
      y: p.y,
      z: p.z,
      rotY: p.rotY,
      cash: Math.floor(p.cash),
      mobility: p.mobility,
      speed: speedFor(p.mobility, p.carrying, p.input.sprint),
      carrying: p.carrying,
      pens: p.pens.map((pen) => ({
        clutch: pen.clutch
          ? {
              ...pen.clutch,
            }
          : null,
      })),
      incomePerSec: incomeOf(p.pens),
      lockUntil: p.lockUntil,
      color: p.color,
    };
  }

  private broadcast() {
    for (const p of this.players.values()) {
      this.send(p.ws, { type: "state", snapshot: this.snapshotFor(p.id) });
    }
  }

  handleJoin(ws: WebSocket, name?: string) {
    const slot = this.slots.findIndex((s) => s === null);
    if (slot < 0) {
      this.send(ws, { type: "error", message: "Room full (max 6)." });
      ws.close();
      return;
    }
    const id = `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e3)}`;
    const anchor = baseAnchor(slot);
    const player: Player = {
      id,
      name: (name?.trim() || `Runner ${slot + 1}`).slice(0, 16),
      slot,
      x: anchor.x,
      y: 0,
      z: anchor.z + 2,
      rotY: 0,
      cash: 12,
      mobility: 0,
      carrying: null,
      pens: emptyPens(),
      lockUntil: 0,
      color: PLAYER_COLORS[slot % PLAYER_COLORS.length]!,
      input: { dx: 0, dz: 0, sprint: false },
      ws,
      incomeAcc: 0,
    };
    this.slots[slot] = id;
    this.players.set(id, player);
    this.send(ws, {
      type: "welcome",
      youId: id,
      snapshot: this.snapshotFor(id),
    });
    this.toast(player, "Welcome to Nestlock. Grab a Meadow clutch and bank it.");
    this.broadcast();
  }

  handleMessage(ws: WebSocket, raw: string) {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw) as ClientMessage;
    } catch {
      return;
    }
    if (msg.type === "join") {
      this.handleJoin(ws, msg.name);
      return;
    }
    const player = [...this.players.values()].find((p) => p.ws === ws);
    if (!player) return;

    switch (msg.type) {
      case "input": {
        const len = Math.hypot(msg.dx, msg.dz) || 1;
        player.input = {
          dx: clamp(msg.dx / len, -1, 1),
          dz: clamp(msg.dz / len, -1, 1),
          sprint: Boolean(msg.sprint),
        };
        break;
      }
      case "interact":
        this.interact(player);
        break;
      case "upgrade":
        this.upgrade(player);
        break;
      case "lock":
        this.lockBase(player);
        break;
    }
  }

  handleLeave(ws: WebSocket) {
    const player = [...this.players.values()].find((p) => p.ws === ws);
    if (!player) return;
    if (player.carrying?.source === "pen" && player.carrying.fromPlayerId != null) {
      this.returnStolen(player);
    }
    this.players.delete(player.id);
    this.slots[player.slot] = null;
    for (const g of this.guardians) {
      if (g.targetId === player.id) {
        g.targetId = null;
        g.alert = false;
      }
    }
    this.broadcast();
  }

  private lockBase(player: Player) {
    if (this.now < player.lockUntil) {
      this.toast(player, "Base already locked.");
      return;
    }
    player.lockUntil = this.now + BASE_LOCK_MS;
    this.toast(player, "Base locked for 8s.");
  }

  private upgrade(player: Player) {
    const pad = trainerPad();
    if (dist2(player.x, player.z, pad.x, pad.z) > INTERACT_RANGE + 1.5) {
      this.toast(player, "Stand on the trainer pad to upgrade.");
      return;
    }
    const next = MOBILITY_UPGRADES.find((u) => u.level === player.mobility + 1);
    if (!next) {
      this.toast(player, "Max trail boots for MVP.");
      return;
    }
    if (player.cash < next.cost) {
      this.toast(player, `Need $${next.cost} for ${next.label}.`);
      return;
    }
    player.cash -= next.cost;
    player.mobility = next.level;
    this.toast(player, `${next.label} equipped. New zones unlock.`);
  }

  private interact(player: Player) {
    if (player.carrying) {
      this.tryDeposit(player);
      return;
    }

    // Steal from another player's pen first if in range
    for (const other of this.players.values()) {
      if (other.id === player.id) continue;
      if (this.now < other.lockUntil) continue;
      const anchor = baseAnchor(other.slot);
      for (let i = 0; i < other.pens.length; i++) {
        const pen = other.pens[i]!;
        if (!pen.clutch) continue;
        const penPos = penWorld(anchor, i);
        if (dist2(player.x, player.z, penPos.x, penPos.z) <= INTERACT_RANGE) {
          player.carrying = {
            rarity: pen.clutch.rarity,
            source: "pen",
            fromPlayerId: other.id,
            fromPenIndex: i,
          };
          pen.clutch = null;
          this.toast(player, `Stole ${CLUTCHES[player.carrying.rarity].label}! Flee home.`);
          this.toast(other, `${player.name} is raiding your pens!`);
          this.aggroNearestGuardian(player);
          return;
        }
      }
    }

    // Pick nest
    for (const nest of this.nests) {
      if (!nest.available) continue;
      if (dist2(player.x, player.z, nest.x, nest.z) > INTERACT_RANGE) continue;
      const zone = ZONES.find((z) => z.id === nest.zoneId)!;
      if (player.mobility < zone.mobilityGate) {
        this.toast(
          player,
          `Need mobility ${zone.mobilityGate} for ${zone.name} (train at hub).`,
        );
        return;
      }
      nest.available = false;
      nest.respawnAt = this.now + NEST_RESPAWN_MS;
      player.carrying = { rarity: nest.rarity, source: "nest", nestId: nest.id };
      this.toast(player, `Carrying ${CLUTCHES[nest.rarity].label}. Reach your pens!`);
      const guard = this.guardians.find((g) => g.zoneId === nest.zoneId);
      if (guard) {
        guard.targetId = player.id;
        guard.alert = true;
      }
      return;
    }

    this.toast(player, "Nothing to grab here. Find a nest or open pen.");
  }

  private tryDeposit(player: Player) {
    if (!player.carrying) return;
    const anchor = baseAnchor(player.slot);
    // Must be near own base
    if (dist2(player.x, player.z, anchor.x, anchor.z) > 6) {
      this.toast(player, "Get closer to your base pens to deposit.");
      return;
    }
    const empty = player.pens.findIndex((p) => !p.clutch);
    if (empty < 0) {
      this.toast(player, "All pens full. Stealers can empty slots for you…");
      return;
    }
    const def = CLUTCHES[player.carrying.rarity];
    player.pens[empty] = { clutch: { ...def } };
    player.carrying = null;
    // Clear guardian aggro if this was the target
    for (const g of this.guardians) {
      if (g.targetId === player.id) {
        g.targetId = null;
        g.alert = false;
      }
    }
    player.cash += 5;
    this.toast(player, `Banked ${def.label} (+$${def.incomePerSec}/s).`);
  }

  private returnStolen(player: Player) {
    const c = player.carrying;
    if (!c || c.source !== "pen" || c.fromPlayerId == null || c.fromPenIndex == null)
      return;
    const owner = this.players.get(c.fromPlayerId);
    if (owner && !owner.pens[c.fromPenIndex]?.clutch) {
      owner.pens[c.fromPenIndex] = { clutch: { ...CLUTCHES[c.rarity] } };
    }
    player.carrying = null;
  }

  private dropCarry(player: Player, reason: string) {
    if (!player.carrying) return;
    if (player.carrying.source === "pen") {
      this.returnStolen(player);
    } else if (player.carrying.nestId) {
      const nest = this.nests.find((n) => n.id === player.carrying?.nestId);
      if (nest) {
        nest.available = true;
        nest.respawnAt = 0;
      }
    }
    player.carrying = null;
    for (const g of this.guardians) {
      if (g.targetId === player.id) {
        g.targetId = null;
        g.alert = false;
      }
    }
    this.toast(player, reason);
  }

  private aggroNearestGuardian(player: Player) {
    let best: Guardian | null = null;
    let bestD = Infinity;
    for (const g of this.guardians) {
      const d = dist2(g.x, g.z, player.x, player.z);
      if (d < bestD) {
        bestD = d;
        best = g;
      }
    }
    if (best) {
      best.targetId = player.id;
      best.alert = true;
    }
  }

  private enforceMobilityGate(player: Player) {
    const zone = zoneAt(player.z, player.x);
    if (!zone) return;
    if (player.mobility >= zone.mobilityGate) return;
    // Soft push back toward hub
    player.z = Math.min(player.z, zone.minZ - 0.5);
    if (Math.random() < 0.05) {
      this.toast(player, `${zone.name} needs mobility ${zone.mobilityGate}.`);
    }
  }

  private tick() {
    this.now = Date.now();
    const dt = TICK_MS / 1000;

    // Nest respawns
    for (const nest of this.nests) {
      if (!nest.available && this.now >= nest.respawnAt) {
        nest.available = true;
        nest.respawnAt = 0;
      }
    }

    // Players move + income
    for (const player of this.players.values()) {
      const speed = speedFor(player.mobility, player.carrying, player.input.sprint);
      const moving =
        Math.abs(player.input.dx) > 0.01 || Math.abs(player.input.dz) > 0.01;
      if (moving) {
        player.x += player.input.dx * speed * dt;
        player.z += player.input.dz * speed * dt;
        player.rotY = Math.atan2(player.input.dx, player.input.dz);
      }
      player.x = clamp(player.x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
      player.z = clamp(player.z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
      this.enforceMobilityGate(player);

      const income = incomeOf(player.pens);
      player.incomeAcc += income * dt;
      if (player.incomeAcc >= 1) {
        const add = Math.floor(player.incomeAcc);
        player.cash += add;
        player.incomeAcc -= add;
      }

      // Safe hub: clear guardian if deep in hub without carry from that zone
      if (!player.carrying && player.z < 12) {
        for (const g of this.guardians) {
          if (g.targetId === player.id) {
            g.targetId = null;
            g.alert = false;
          }
        }
      }
    }

    // PvP tag: owner (or anyone) can force drop if carrying stolen loot
    for (const thief of this.players.values()) {
      if (!thief.carrying) continue;
      for (const chaser of this.players.values()) {
        if (chaser.id === thief.id) continue;
        if (dist2(chaser.x, chaser.z, thief.x, thief.z) <= PVP_TAG_RANGE) {
          // Prefer owner tagging stolen goods; anyone can tag nest carriers too
          const isOwner =
            thief.carrying.source === "pen" &&
            thief.carrying.fromPlayerId === chaser.id;
          const canTag = isOwner || thief.carrying.source === "nest";
          if (canTag && chaser.z < 16 && thief.carrying.source === "nest") {
            // in hub, nest carriers are safe from random tags — only guardians
            continue;
          }
          if (isOwner || (thief.carrying.source === "pen" && chaser.z > -12)) {
            this.dropCarry(thief, `${chaser.name} tagged you — clutch dropped!`);
            break;
          }
          if (thief.carrying.source === "nest" && chaser.carrying == null) {
            // other players can also slap nest carriers in risk zones
            const zone = zoneAt(thief.z, thief.x);
            if (zone) {
              this.dropCarry(thief, `${chaser.name} tagged you — clutch dropped!`);
              break;
            }
          }
        }
      }
    }

    // Guardians
    for (const g of this.guardians) {
      const zone = ZONES.find((z) => z.id === g.zoneId)!;
      let tx = g.homeX;
      let tz = g.homeZ;
      g.patrolT += dt;

      if (g.targetId) {
        const target = this.players.get(g.targetId);
        if (!target || !target.carrying || target.z < 10) {
          g.targetId = null;
          g.alert = false;
        } else {
          tx = target.x;
          tz = target.z;
          g.alert = true;
          if (dist2(g.x, g.z, target.x, target.z) <= CATCH_RANGE) {
            this.dropCarry(target, "Guardian caught you — clutch lost!");
            g.targetId = null;
            g.alert = false;
          }
        }
      }

      if (!g.alert) {
        tx = g.homeX + Math.cos(g.patrolT) * 6;
        tz = g.homeZ + Math.sin(g.patrolT * 0.7) * 4;
        // Opportunistic aggro on carriers in zone
        for (const p of this.players.values()) {
          if (!p.carrying) continue;
          if (p.z < zone.minZ - 2 || p.z > zone.maxZ + 2) continue;
          if (dist2(g.x, g.z, p.x, p.z) < 10) {
            g.targetId = p.id;
            g.alert = true;
            break;
          }
        }
      }

      const spd = g.alert ? zone.guardianSpeed : zone.guardianSpeed * 0.45;
      const d = dist2(g.x, g.z, tx, tz) || 1;
      g.x += ((tx - g.x) / d) * spd * dt;
      g.z += ((tz - g.z) / d) * spd * dt;
      g.x = clamp(g.x, zone.minX, zone.maxX);
      g.z = clamp(g.z, zone.minZ, zone.maxZ);
    }

    this.broadcast();
  }
}

function penWorld(anchor: { x: number; z: number }, index: number) {
  const col = index % 2;
  const row = Math.floor(index / 2);
  return {
    x: anchor.x - 1.6 + col * 3.2,
    z: anchor.z - 2.2 - row * 2.4,
  };
}
