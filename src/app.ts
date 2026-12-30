import express from "express";
import type { Server } from "socket.io";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { MessageService } from "./metier/messageService.js";
import { messageRoutes } from "./routes/messageRoutes.js";
import type { AuthService } from "./metier/authService.js";
import { authRoutes } from "./routes/authRoutes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(service: MessageService, io?: Server, auth?: AuthService) {
  const app = express();
  app.use(express.json());
  if (auth) app.use("/api/auth", authRoutes(auth));
  app.use(express.static(path.join(__dirname, "..", "public")));
  app.use("/api/messages", messageRoutes(service, io));
  return app;
}
