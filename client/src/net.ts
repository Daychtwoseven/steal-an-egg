import type { ClientMessage, ServerMessage, WorldSnapshot } from "@nestlock/shared";

export type NetHandlers = {
  onWelcome: (youId: string, snapshot: WorldSnapshot) => void;
  onState: (snapshot: WorldSnapshot) => void;
  onToast: (message: string) => void;
  onError: (message: string) => void;
  onClose: () => void;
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

  constructor(handlers: NetHandlers) {
    this.handlers = handlers;
  }

  connect(name: string) {
    this.ws = new WebSocket(wsUrl());
    this.ws.onopen = () => {
      this.send({ type: "join", name });
    };
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data)) as ServerMessage;
      if (msg.type === "welcome") this.handlers.onWelcome(msg.youId, msg.snapshot);
      else if (msg.type === "state") this.handlers.onState(msg.snapshot);
      else if (msg.type === "toast") this.handlers.onToast(msg.message);
      else if (msg.type === "error") this.handlers.onError(msg.message);
    };
    this.ws.onclose = () => this.handlers.onClose();
  }

  send(msg: ClientMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  close() {
    this.ws?.close();
  }
}
