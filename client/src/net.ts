import type { ClientMessage, ServerMessage, WorldSnapshot } from "@nestlock/shared";

export type NetHandlers = {
  onWelcome: (youId: string, snapshot: WorldSnapshot) => void;
  onState: (snapshot: WorldSnapshot) => void;
  onToast: (message: string) => void;
  onError: (message: string) => void;
  onClose: () => void;
};

function wsUrl() {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL as string;
  return `${proto}://${location.hostname}:2567/ws`;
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
