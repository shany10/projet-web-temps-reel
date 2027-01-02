import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createDb } from "../src/db/db.js";
import { MessageService } from "../src/metier/messageService.js";
import { AuthService } from "../src/metier/authService.js";

async function setup() {
  const db = await createDb();
  const auth = new AuthService(db);
  const service = new MessageService(db);
  const app = createApp(service, auth);
  const user = await auth.register("user@example.com", "A", "un-mot-de-passe-solide", "test");
  const { token } = await auth.login(user.email, "un-mot-de-passe-solide", "test");
  return { app, service, user, cookie: `wtr_session=${token}` };
}

describe("Messages authentifiés", () => {
  it("crée un message métier puis liste l'historique avec authentification", async () => {
    const { app, service, user, cookie } = await setup();
    await service.add(user, "salut");
    expect((await request(app).get("/api/messages")).status).toBe(401);
    const list = await request(app).get("/api/messages").set("Cookie", cookie);
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ author: "A", authorUserId: user.id });
  });

  it("réserve l'envoi au WebSocket et refuse les messages invalides", async () => {
    const { app, service, user, cookie } = await setup();
    expect((await request(app).post("/api/messages").set("Cookie", cookie).send({ author: "Admin", text: "salut" })).status).toBe(404);
    for (const text of [undefined, null, {}, 12, " ", "x".repeat(2001)]) {
      await expect(service.add(user, text)).rejects.toThrow();
    }
    expect(service.list()).toEqual([]);
  });
});
