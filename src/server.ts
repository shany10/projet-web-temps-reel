import http from "node:http";
import { Server } from "socket.io";
import { createApp } from "./app.js";
import { createDb } from "./db/db.js";
import { MessageService } from "./metier/messageService.js";
import { AuthService } from "./metier/authService.js";

const db = await createDb("data/db.json");
const service = new MessageService(db);
const auth = new AuthService(db);

const httpServer = http.createServer();
const io = new Server(httpServer);
httpServer.on("request", createApp(service, io, auth));

io.on("connection", (socket) => {
  socket.on("message", async (payload: { author: string; text: string }) => {
    try {
      io.emit("message", await service.add(payload.author, payload.text));
    } catch (e) {
      socket.emit("error", (e as Error).message);
    }
  });
});

const port = Number(process.env.PORT ?? 3000);
httpServer.listen(port, () => console.log(`http://localhost:${port}`));
