import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createDb } from "../src/db/db.js";
import { createApp } from "../src/app.js";
import { AuthService, hashPassword } from "../src/metier/authService.js";
import { MessageService } from "../src/metier/messageService.js";
import { requireRoles } from "../src/routes/authRoutes.js";

const credentials = { email: "user@example.com", displayName: "User", password: "un-mot-de-passe-solide" };

async function setup() {
  const db = await createDb();
  const auth = new AuthService(db);
  const app = createApp(new MessageService(db), undefined, auth);
  app.get("/admin-test", requireRoles(auth, "admin"), (_req, res) => res.sendStatus(204));
  return { db, auth, app, agent: request.agent(app) };
}

describe("Authentification", () => {
  it("inscrit un user sans accepter le rôle client et sans exposer son hash", async () => {
    const { db, app } = await setup();
    const result = await request(app).post("/api/auth/register").send({ ...credentials, role: "admin" });
    expect(result.status).toBe(201);
    expect(result.body.user.role).toBe("user");
    expect(result.body.user).not.toHaveProperty("passwordHash");
    expect(db.data.users[0].passwordHash).toMatch(/^scrypt:/);
    expect(db.data.users[0].passwordHash).not.toContain(credentials.password);
    expect((await request(app).post("/api/auth/register").send(credentials)).status).toBe(409);
  });

  it("connecte, protège les rôles et invalide la session à la déconnexion", async () => {
    const { app, agent } = await setup();
    expect((await agent.get("/api/auth/me")).status).toBe(401);
    await agent.post("/api/auth/register").send(credentials);
    const login = await agent.post("/api/auth/login").send(credentials);
    expect(login.status).toBe(200);
    expect(login.headers["set-cookie"][0]).toContain("HttpOnly");
    expect(login.headers["set-cookie"][0]).toContain("SameSite=Strict");
    expect((await agent.get("/api/auth/me")).body.user.email).toBe(credentials.email);
    expect((await agent.get("/admin-test")).status).toBe(403);
    expect((await request(app).get("/admin-test")).status).toBe(401);
    const cookie = login.headers["set-cookie"][0].split(";")[0];
    expect((await agent.post("/api/auth/logout")).status).toBe(204);
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).status).toBe(401);
  });

  it("autorise un admin dont le rôle est stocké en base", async () => {
    const { db, agent } = await setup();
    db.data.users.push({ id: 1, ...credentials, passwordHash: await hashPassword(credentials.password), role: "admin", createdAt: new Date().toISOString() });
    expect((await agent.post("/api/auth/login").send(credentials)).status).toBe(200);
    expect((await agent.get("/admin-test")).status).toBe(204);
  });

  it("refuse les identifiants invalides et limite les tentatives", async () => {
    const { app } = await setup();
    for (let i = 0; i < 10; i++) {
      expect((await request(app).post("/api/auth/login").send(credentials)).status).toBe(401);
    }
    expect((await request(app).post("/api/auth/login").send(credentials)).status).toBe(429);
    expect((await request(app).post("/api/auth/register").send({ ...credentials, password: "court" })).status).toBe(400);
  });

  it("expire les sessions après huit heures", async () => {
    const { auth } = await setup();
    await auth.register(credentials.email, credentials.displayName, credentials.password, "test");
    const { token } = await auth.login(credentials.email, credentials.password, "test");
    const now = Date.now();
    const spy = vi.spyOn(Date, "now").mockReturnValue(now + auth.sessionDurationMs + 1);
    try { expect(auth.authenticate(token)).toBeUndefined(); }
    finally { spy.mockRestore(); }
  });
});
