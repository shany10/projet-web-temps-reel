import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type { AuthService } from "../metier/authService.js";
import type { MessageService } from "../metier/messageService.js";
import { sessionToken } from "./authRoutes.js";

export function createSocketServer(httpServer: HttpServer, service: MessageService, auth: AuthService): Server {
  const io = new Server(httpServer, {
    transports: ["websocket"],
    allowRequest: (req, callback) => {
      const origin = req.headers.origin;
      let allowed = !origin;
      if (origin) {
        try {
          const parsed = new URL(origin);
          allowed = (parsed.protocol === "http:" || parsed.protocol === "https:") &&
            (process.env.APP_ORIGIN ? parsed.origin === process.env.APP_ORIGIN : parsed.host === req.headers.host);
        } catch { allowed = false; }
      }
      callback(null, allowed);
    },
  });

  io.use((socket, next) => {
    if (!auth.authenticate(sessionToken(socket.request.headers.cookie))) {
      next(new Error("Connexion requise"));
      return;
    }
    next();
  });

  io.on("connection", socket => {
    const token = sessionToken(socket.request.headers.cookie);
    let dispose = () => {};
    socket.once("disconnect", () => dispose());
    dispose = auth.watchSession(token, () => socket.disconnect(true));
    socket.use((_packet, next) => {
      if (!auth.authenticate(token)) { socket.disconnect(true); return; }
      next();
    });
    socket.on("message", async (payload: unknown) => {
      const user = auth.authenticate(token);
      if (!user) { socket.disconnect(true); return; }
      const text = payload && typeof payload === "object" && "text" in payload ? payload.text : undefined;
      try {
        io.emit("message", await service.add(user, text));
      } catch (error) {
        socket.emit("error", error instanceof Error ? error.message : "Message refusé");
      }
    });
  });
  return io;
}
