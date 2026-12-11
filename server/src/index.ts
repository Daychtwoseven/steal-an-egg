import cors from "cors";
import express from "express";
import { createServer } from "http";
import { WebSocketServer } from "ws";
import { GameRoom } from "./room.js";

const PORT = Number(process.env.PORT || 2567);
const HOST = process.env.HOST || "0.0.0.0";
const corsOrigin = process.env.CORS_ORIGIN || "*";

const app = express();
app.use(
  cors({
    origin: corsOrigin === "*" ? true : corsOrigin.split(",").map((s) => s.trim()),
  }),
);
app.get("/health", (_req, res) => {
  res.json({ ok: true, game: "Nestlock" });
});

const server = createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });
const room = new GameRoom();
room.start();

wss.on("connection", (ws) => {
  ws.on("message", (data) => {
    room.handleMessage(ws, data.toString());
  });
  ws.on("close", () => room.handleLeave(ws));
  // Client must send join; allow brief window
  setTimeout(() => {
    const known = [...room.players.values()].some((p) => p.ws === ws);
    if (!known && ws.readyState === ws.OPEN) {
      room.handleJoin(ws);
    }
  }, 400);
});

server.listen(PORT, HOST, () => {
  console.log(`Nestlock server on http://${HOST}:${PORT} (ws /ws)`);
});
