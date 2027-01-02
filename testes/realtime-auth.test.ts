import http from "node:http";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { WebSocket } from "ws";
import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createDb } from "../src/db/db.js";
import { AuthService } from "../src/metier/authService.js";
import { MessageService } from "../src/metier/messageService.js";
import { createSocketServer } from "../src/routes/socketRoutes.js";
import { requireSseRoles } from "../src/routes/authRoutes.js";

async function setup() {
  const db = await createDb();
  const auth = new AuthService(db);
  const service = new MessageService(db);
  const app = createApp(service, auth);
  app.get("/test-stream", requireSseRoles(auth), (_req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.write("data: ready\n\n");
  });
  app.get("/test-admin-stream", requireSseRoles(auth, "admin"), (_req, res) => res.sendStatus(204));
  const server = http.createServer();
  const io = createSocketServer(server, service, auth);
  server.on("request", app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const user = await auth.register("user@example.com", "Vrai auteur", "un-mot-de-passe-solide", "test");
  const { token } = await auth.login(user.email, "un-mot-de-passe-solide", "test");
  const cookie = `wtr_session=${token}`;
  const sockets: WebSocket[] = [];

  function connect(sessionCookie?: string, origin?: string) {
    const socket = new WebSocket(`${base.replace("http", "ws")}/socket.io/?EIO=4&transport=websocket`, {
      headers: { ...(sessionCookie ? { Cookie: sessionCookie } : {}), ...(origin ? { Origin: origin } : {}) },
    });
    sockets.push(socket);
    return socket;
  }

  async function close() {
    for (const socket of sockets) socket.terminate();
    await new Promise<void>(resolve => io.close(() => resolve()));
  }
  return { app, auth, db, service, token, cookie, base, user, connect, close };
}

function frame(socket: WebSocket): Promise<string> {
  return once(socket, "message").then(([data]) => String(data));
}

describe("Authentification temps réel", () => {
  it("refuse une connexion WebSocket sans session ou avec une session falsifiée", async () => {
    const context = await setup();
    try {
      for (const cookie of [undefined, "wtr_session=invalide"]) {
        const socket = context.connect(cookie);
        expect(await frame(socket)).toMatch(/^0/);
        const rejected = frame(socket);
        socket.send("40");
        expect(await rejected).toContain("Connexion requise");
      }
    } finally { await context.close(); }
  });

  it("utilise l'auteur authentifié et ferme tous les onglets à la déconnexion", async () => {
    const context = await setup();
    try {
      const sockets: WebSocket[] = [];
      for (let index = 0; index < 2; index++) {
        const socket = context.connect(context.cookie);
        await frame(socket);
        const connected = frame(socket);
        socket.send("40");
        expect(await connected).toMatch(/^40/);
        sockets.push(socket);
      }
      const received = sockets.map(socket => frame(socket));
      sockets[0].send('42["message",{"text":"salut","author":"Admin","authorUserId":999,"role":"admin"}]');
      for (const result of await Promise.all(received)) {
        expect(JSON.parse(result.slice(2))[1]).toMatchObject({ author: context.user.displayName, authorUserId: context.user.id, text: "salut" });
      }
      const invalid = frame(sockets[0]);
      sockets[0].send('42["message",null]');
      expect(await invalid).toContain("Le message doit contenir");
      expect(context.service.list()).toHaveLength(1);
      const closed = sockets.map(socket => once(socket, "close"));
      expect((await request(context.app).post("/api/auth/logout").set("Cookie", context.cookie)).status).toBe(204);
      await Promise.all(closed);
      const revoked = context.connect(context.cookie);
      await frame(revoked);
      const rejected = frame(revoked);
      revoked.send("40");
      expect(await rejected).toContain("Connexion requise");
    } finally { await context.close(); }
  });

  it("refuse les origines étrangères et le transport polling", async () => {
    const context = await setup();
    try {
      const socket = context.connect(context.cookie, "https://foreign.example");
      expect((await once(socket, "error"))[0].message).toContain("Unexpected server response: 400");
      expect((await request(context.base).get("/socket.io/?EIO=4&transport=polling")).status).toBe(400);
    } finally { await context.close(); }
  });

  it("protège les flux SSE par session et rôle, puis ferme le flux révoqué", async () => {
    const context = await setup();
    try {
      expect((await request(context.app).get("/test-stream")).status).toBe(401);
      expect((await request(context.app).get("/test-stream").set("Cookie", "wtr_session=invalide")).status).toBe(401);
      expect((await request(context.app).get("/test-admin-stream").set("Cookie", context.cookie)).status).toBe(403);
      context.db.data.users[0].role = "admin";
      expect((await request(context.app).get("/test-admin-stream").set("Cookie", context.cookie)).status).toBe(204);
      const response = await fetch(`${context.base}/test-stream`, { headers: { Cookie: context.cookie } });
      expect(response.status).toBe(200);
      const reader = response.body!.getReader();
      expect(new TextDecoder().decode((await reader.read()).value)).toContain("data: ready");
      context.auth.logout(context.token);
      expect((await reader.read()).done).toBe(true);
    } finally { await context.close(); }
  });

  it("révoque les abonnements à l'expiration sans requête supplémentaire", async () => {
    const context = await setup();
    try {
      vi.useFakeTimers();
      const invalidated = vi.fn();
      const dispose = context.auth.watchSession(context.token, invalidated);
      vi.advanceTimersByTime(context.auth.sessionDurationMs);
      expect(invalidated).toHaveBeenCalledTimes(1);
      expect(context.auth.authenticate(context.token)).toBeUndefined();
      dispose();
    } finally { vi.useRealTimers(); await context.close(); }
  });
});
