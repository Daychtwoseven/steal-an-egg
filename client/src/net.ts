import type { ClientMessage, ServerMessage, WorldSnapshot } from "@nestlock/shared";

export type NetHandlers = {
  onWelcome: (youId: string, snapshot: WorldSnapshot) => void;
  onState: (snapshot: WorldSnapshot) => void;
  onToast: (message: string) => void;
  onError: (message: string) => void;
  onClose: () => void;
  /** Fired once when join cannot complete (timeout, error, or early close). */
  onJoinFailed: (reason: string) => void;
};

export function wsUrl() {
  const configured = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();
  if (configured) return configured;

  const proto = location.protocol === "https:" ? "wss" : "ws";
  const local =
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1" ||
    location.hostname.endsWith(".local");
  if (local) return `${proto}://${location.hostname}:2567/ws`;

  // Production builds must set VITE_WS_URL (Vercel cannot host the WS game server).
  return `${proto}://${location.host}/ws`;
}

export function hasConfiguredWsUrl() {
  return Boolean((import.meta.env.VITE_WS_URL as string | undefined)?.trim());
}

export class NestlockSocket {
  private ws: WebSocket | null = null;
  private handlers: NetHandlers;
  private joined = false;
  private failed = false;
  private timer: number | null = null;

  constructor(handlers: NetHandlers) {
    this.handlers = handlers;
  }

  connect(name: string, timeoutMs = 2500) {
    const url = wsUrl();
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch (err) {
      this.fail(`WebSocket blocked (${url})`);
      return;
    }
    this.ws = ws;

    this.timer = window.setTimeout(() => {
      if (!this.joined) {
        this.fail(`No game server at ${url}`);
        try {
          ws.close();
        } catch {
          /* ignore */
        }
      }
    }, timeoutMs);

    ws.onopen = () => {
      this.send({ type: "join", name });
    };
    ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data)) as ServerMessage;
      if (msg.type === "welcome") {
        this.joined = true;
        this.clearTimer();
        this.handlers.onWelcome(msg.youId, msg.snapshot);
      } else if (msg.type === "state") this.handlers.onState(msg.snapshot);
      else if (msg.type === "toast") this.handlers.onToast(msg.message);
      else if (msg.type === "error") this.handlers.onError(msg.message);
    };
    ws.onerror = () => {
      if (!this.joined) this.fail(`WebSocket error (${url})`);
    };
    ws.onclose = () => {
      this.clearTimer();
      if (!this.joined) this.fail(`Disconnected before join (${url})`);
      else this.handlers.onClose();
    };
  }

  private fail(reason: string) {
    if (this.failed || this.joined) return;
    this.failed = true;
    this.clearTimer();
    this.handlers.onJoinFailed(reason);
  }

  private clearTimer() {
    if (this.timer != null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  send(msg: ClientMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  close() {
    this.clearTimer();
    this.failed = true; // suppress late onJoinFailed after intentional teardown
    this.ws?.close();
    this.ws = null;
  }
}
