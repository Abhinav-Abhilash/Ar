import http from "node:http";
import { WebSocketServer } from "ws";
import { RoomManager } from "./RoomManager";

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "0.0.0.0";

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(404);
  res.end();
});

const wss = new WebSocketServer({ server });
const rooms = new RoomManager();

wss.on("connection", (socket) => {
  socket.on("message", (data) => {
    rooms.handleMessage(socket, data.toString());
  });

  socket.on("close", () => {
    rooms.handleDisconnect(socket);
  });

  socket.on("error", () => {
    rooms.handleDisconnect(socket);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`[ar-laser-tag-server] WebSocket relay listening on ws://${HOST}:${PORT}`);
});
