import { Router } from "express";
import type { MessageService } from "../metier/messageService.js";

export function messageRoutes(service: MessageService): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    res.json(service.list());
  });

  return router;
}
