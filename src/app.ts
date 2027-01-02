import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { MessageService } from "./metier/messageService.js";
import { messageRoutes } from "./routes/messageRoutes.js";
import type { AuthService } from "./metier/authService.js";
import { authRoutes, requireRoles, requireSseRoles } from "./routes/authRoutes.js";
import { SseServer } from "./sse.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(service: MessageService, auth: AuthService, sse = new SseServer()) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes(auth));
  app.get("/api/events", requireSseRoles(auth), (_req, res) => {
    sse.connect(res, res.locals.user.id);
  });
  app.use(express.static(path.join(__dirname, "..", "dist", "public")));
  app.use(express.static(path.join(__dirname, "..", "public")));
  app.use("/api/messages", requireRoles(auth), messageRoutes(service));
  return app;
}
