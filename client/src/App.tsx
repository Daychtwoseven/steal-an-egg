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
      onClose: () => setStatus("Disconnected — refresh to rejoin"),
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

  const nextUpgrade = MOBILITY_UPGRADES.find((u) => u.level === (me?.mobility ?? 0) + 1);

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
          <h1>Nestlock</h1>
          <p>
            Risk a run, bank the clutch, grow your trail boots, raid rival pens.
            Original multiplayer steal-and-bank — no Roblox assets.
          </p>
          {!isLocalHost && !hasConfiguredWsUrl() && (
            <p style={{ color: "#f0b429" }}>
              This build has no <code>VITE_WS_URL</code>. Multiplayer needs a
              separate Node WebSocket server — set that env on Vercel and
              redeploy. Target would be <code>{wsUrl()}</code>.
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
        camera={{ position: [0, 28, 18], fov: 50, near: 0.1, far: 200 }}
      >
        <GameWorld snapshot={snap} youId={youId} />
      </Canvas>

      <div className="hud">
        <div className="hud-top">
          <div className="hud-panel">
            <h2>Nestlock · {status}</h2>
            <div className="stat-row">
              <span>Cash</span>
              <strong>${me?.cash ?? 0}</strong>
            </div>
            <div className="stat-row">
              <span>Income</span>
              <strong>${me?.incomePerSec ?? 0}/s</strong>
            </div>
            <div className="stat-row">
              <span>Mobility</span>
              <strong>{me?.mobility ?? 0}</strong>
            </div>
            <div className="stat-row">
              <span>Speed</span>
              <strong>{(me?.speed ?? 0).toFixed(1)}</strong>
            </div>
            <div className={`stat-row ${me?.carrying ? "carry" : ""}`}>
              <span>Carry</span>
              <strong>
                {me?.carrying
                  ? CLUTCHES[me.carrying.rarity].label
                  : "empty"}
              </strong>
            </div>
          </div>

          <div className="hud-panel">
            <h2>Your pens</h2>
            <ul className="pen-list">
              {(me?.pens ?? []).map((pen, i) => (
                <li key={i}>
                  <span>Pen {i + 1}</span>
                  <span>
                    {pen.clutch
                      ? `${pen.clutch.label} · $${pen.clutch.incomePerSec}/s`
                      : "empty"}
                  </span>
                </li>
              ))}
            </ul>
            {me && me.lockUntil > Date.now() && (
              <div className="stat-row">
                <span>Lock</span>
                <strong>
                  {Math.max(0, Math.ceil((me.lockUntil - Date.now()) / 1000))}s
                </strong>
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
            <kbd>WASD</kbd> move · <kbd>Shift</kbd> sprint · <kbd>E</kbd> /
            <kbd>Space</kbd> grab / deposit / steal · <kbd>F</kbd> buy trail boots
            on trainer pad · <kbd>L</kbd> lock base 8s.
            {nextUpgrade
              ? ` Next: ${nextUpgrade.label} ($${nextUpgrade.cost}).`
              : " Trail boots maxed for MVP."}{" "}
            Zones: Meadow 0 · Shore 1 · Peak 2.
          </div>
          <div className="actions">
            <button type="button" onClick={() => socketRef.current?.send({ type: "interact" })}>
              Interact
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => socketRef.current?.send({ type: "upgrade" })}
            >
              Upgrade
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
