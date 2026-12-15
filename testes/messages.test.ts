import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createDb } from "../src/db/db.js";
import { MessageService } from "../src/metier/messageService.js";

async function setup() {
  const service = new MessageService(await createDb());
  return createApp(service);
}

describe("API messages", () => {
  it("crée puis liste un message", async () => {
    const app = await setup();
    const res = await request(app)
      .post("/api/messages")
      .send({ author: "A", text: "salut" });
    expect(res.status).toBe(201);
    const list = await request(app).get("/api/messages");
    expect(list.body).toHaveLength(1);
  });

  it("refuse un message invalide", async () => {
    const app = await setup();
    const res = await request(app).post("/api/messages").send({});
    expect(res.status).toBe(400);
  });
});
