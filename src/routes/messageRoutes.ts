import { Router } from "express";
import type { Server } from "socket.io";
import type { MessageService } from "../metier/messageService.js";

export function messageRoutes(service: MessageService, io?: Server): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    res.json(service.list());
  });

  router.post("/", async (req, res) => {
    try {
      const message = await service.add(req.body?.author, req.body?.text);
      io?.emit("message", message);
      res.status(201).json(message);
    } catch (e) {
      res.status(400).json({ error: (e as Error).message });
    }
  });

  return router;
}
