# Nestlock

Original browser **steal-and-bank** multiplayer game. Risk a run into guarded nests, carry a clutch home under chase, bank it in your pens for cash/sec, train mobility to open farther zones, and raid rival pens.

Inspired by the Roblox “steal a collectible” genre — **not** a remake. No Roblox assets, trademarks, or copied names.

## Stack

- **Client:** React + Vite + React Three Fiber / drei
- **Server:** Node + Express + WebSocket authoritative room (~20 Hz)
- **Shared:** TypeScript world constants + protocol (`@nestlock/shared`)

## Quick start

```bash
npm install
npm run dev
```

- Client: http://localhost:5173  
- Server health: http://localhost:2567/health  
- WebSocket: `ws://localhost:2567/ws`

Open two browser tabs to verify multiplayer (other players, pen steals, chase/drop).

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Client + server together |
| `npm run dev:client` | Vite only |
| `npm run dev:server` | Game server only |
| `npm run build` | Build shared → server → client |
| `npm start` | Run built server |

Optional: set `VITE_WS_URL` if the client should talk to a non-default WebSocket URL.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Move |
| Shift | Sprint (empty hands) |
| E / Space | Grab nest, deposit at pens, or steal rival pen |
| F | Buy trail boots on the orange trainer pad |
| L | Lock your base for 8 seconds |

## MVP loop (playable)

1. **Meadow** nests (mobility 0) — grab a clutch; guardian chases; carry slows you.
2. Reach **your pens** and deposit → passive **$/sec**.
3. Stand on the **trainer pad**, press **F** → mobility upgrades unlock **Shore** (1) and **Peak** (2).
4. **Raid** unlocked rival pens; owners (and players in risk zones) can **tag** you to force a drop.
5. Caught by a **guardian** while carrying → clutch drops / nest returns.

## Playable vs stubbed

| Feature | Status |
| --- | --- |
| 3D movement + shared world | Playable |
| Other players visible | Playable |
| Bases + pens + cash/sec | Playable |
| 3 risk zones + nests + guardians | Playable |
| Carry slow + drop on catch | Playable |
| Mobility gates + upgrades | Playable |
| Pen steal + chase/tag drop | Playable |
| HUD + toasts | Playable |
| Accounts / persistence | Stubbed (session only) |
| Deep rarity / fusion / cosmetics | Out of scope |

## Room size

Up to **6** players per process (single arena room).
