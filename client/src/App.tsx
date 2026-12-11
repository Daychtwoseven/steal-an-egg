import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import type { WorldSnapshot } from "@nestlock/shared";
import { CLUTCHES, MOBILITY_UPGRADES } from "@nestlock/shared";
import { NestlockSocket, hasConfiguredWsUrl, wsUrl } from "./net";
import { GameWorld } from "./world/GameWorld";
import { useKeyboard } from "./useKeyboard";

const isLocalHost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname.endsWith(".local"));

type Toast = { id: number; message: string };

export function App() {
  const [name, setName] = useState("");
  const [joined, setJoined] = useState(false);
  const [youId, setYouId] = useState<string | null>(null);
  const [snap, setSnap] = useState<WorldSnapshot | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [status, setStatus] = useState("Ready");
  const socketRef = useRef<NestlockSocket | null>(null);
  const keys = useKeyboard(joined);

  const pushToast = (message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-4), { id, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  };

  useEffect(() => {
    if (!joined) return;
    const socket = new NestlockSocket({
      onWelcome: (id, snapshot) => {
        setYouId(id);
        setSnap(snapshot);
        setStatus("Connected");
      },
      onState: (snapshot) => setSnap(snapshot),
      onToast: pushToast,
      onError: (message) => {
        setStatus(message);
        pushToast(message);
      },
      onClose: () => setStatus("Disconnected"),
    });
    socketRef.current = socket;
    socket.connect(name || "Runner");
    return () => socket.close();
  }, [joined, name]);

  useEffect(() => {
    if (!joined) return;
    const id = window.setInterval(() => {
      let dx = 0;
      let dz = 0;
      if (keys.current.KeyW || keys.current.ArrowUp) dz -= 1;
      if (keys.current.KeyS || keys.current.ArrowDown) dz += 1;
      if (keys.current.KeyA || keys.current.ArrowLeft) dx -= 1;
      if (keys.current.KeyD || keys.current.ArrowRight) dx += 1;
      socketRef.current?.send({
        type: "input",
        dx,
        dz,
        sprint: Boolean(keys.current.ShiftLeft || keys.current.ShiftRight),
      });
    }, 50);
    return () => clearInterval(id);
  }, [joined, keys]);

  useEffect(() => {
    if (!joined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "KeyE" || e.code === "Space") {
        e.preventDefault();
        socketRef.current?.send({ type: "interact" });
      }
      if (e.code === "KeyF") socketRef.current?.send({ type: "upgrade" });
      if (e.code === "KeyL") socketRef.current?.send({ type: "lock" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [joined]);

  const me = useMemo(
    () => snap?.players.find((p) => p.id === youId) ?? null,
    [snap, youId],
  );

  const nextUpgrade = MOBILITY_UPGRADES.find(
    (u) => u.level === (me?.mobility ?? 0) + 1,
  );
  const connected = status === "Connected";

  if (!joined) {
    return (
      <div className="boot">
        <form
          className="boot-card"
          onSubmit={(e) => {
            e.preventDefault();
            setJoined(true);
          }}
        >
          <div className="boot-brand">
            <div className="boot-mark" aria-hidden />
            <div>
              <h1>Nestlock</h1>
              <p className="boot-tag">Steal · Bank · Raid</p>
            </div>
          </div>
          <p>
            Grab a glowing clutch from the wilds, outrun the wardens, and bank it
            in your pens. Grow trail boots. Raid rivals. Keep Nestlock yours.
          </p>
          {!isLocalHost && !hasConfiguredWsUrl() && (
            <p className="boot-warn">
              No <code>VITE_WS_URL</code> on this build — multiplayer needs a
              separate game server. Would try <code>{wsUrl()}</code>.
            </p>
          )}
          <label htmlFor="name">Callsign</label>
          <input
            id="name"
            maxLength={16}
            placeholder="Runner"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <button type="submit">Enter arena</button>
        </form>
      </div>
    );
  }

  return (
    <div className="game-shell">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [0, 26, 16], fov: 48, near: 0.1, far: 200 }}
        gl={{ antialias: true }}
      >
        <GameWorld snapshot={snap} youId={youId} />
      </Canvas>

      <div className="hud">
        <div className="hud-brand">
          <div className="hud-brand-mark" aria-hidden />
          <strong>Nestlock</strong>
          <span>
            <i
              className={`status-dot ${connected ? "" : "warn"}`}
              aria-hidden
            />
            {status}
          </span>
        </div>

        <div className="hud-top">
          <div className="hud-panel">
            <h2>Runner sheet</h2>
            <div className="stat-grid">
              <div className="stat-chip cash">
                <span>Cash</span>
                <strong>${me?.cash ?? 0}</strong>
              </div>
              <div className="stat-chip good">
                <span>Income</span>
                <strong>${me?.incomePerSec ?? 0}/s</strong>
              </div>
              <div className="stat-chip">
                <span>Mobility</span>
                <strong>{me?.mobility ?? 0}</strong>
              </div>
              <div className="stat-chip">
                <span>Speed</span>
                <strong>{(me?.speed ?? 0).toFixed(1)}</strong>
              </div>
              <div className={`stat-chip carry`} style={{ gridColumn: "1 / -1" }}>
                <span>Carry</span>
                <strong>
                  {me?.carrying
                    ? CLUTCHES[me.carrying.rarity].label
                    : "Hands free"}
                </strong>
              </div>
            </div>
          </div>

          <div className="hud-panel">
            <h2>Your pens</h2>
            <div className="pen-grid">
              {(me?.pens ?? []).map((pen, i) => (
                <div
                  className={`pen-slot ${pen.clutch ? "filled" : ""}`}
                  key={i}
                >
                  <em>Pen {i + 1}</em>
                  {pen.clutch ? (
                    <>
                      <strong>{pen.clutch.label}</strong>
                      <div className="income">${pen.clutch.incomePerSec}/s</div>
                    </>
                  ) : (
                    <strong>Empty stall</strong>
                  )}
                </div>
              ))}
            </div>
            {me && me.lockUntil > Date.now() && (
              <div className="lock-banner">
                Base locked ·{" "}
                {Math.max(0, Math.ceil((me.lockUntil - Date.now()) / 1000))}s
              </div>
            )}
          </div>
        </div>

        <div className="toast-stack">
          {toasts.map((t) => (
            <div className="toast" key={t.id}>
              {t.message}
            </div>
          ))}
        </div>

        <div className="hud-bottom">
          <div className="hints">
            <kbd>WASD</kbd> move · <kbd>Shift</kbd> sprint · <kbd>E</kbd> grab /
            bank / steal · <kbd>F</kbd> trail boots on the clay pad ·{" "}
            <kbd>L</kbd> lock base.
            {nextUpgrade
              ? ` Next: ${nextUpgrade.label} ($${nextUpgrade.cost}).`
              : " Trail boots maxed."}{" "}
            Zones: Meadow 0 · Shore 1 · Peak 2.
          </div>
          <div className="actions">
            <button
              type="button"
              onClick={() => socketRef.current?.send({ type: "interact" })}
            >
              Grab / Bank
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => socketRef.current?.send({ type: "upgrade" })}
            >
              Boots
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => socketRef.current?.send({ type: "lock" })}
            >
              Lock
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
