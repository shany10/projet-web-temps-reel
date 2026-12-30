import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { createDb } from "../src/db/db.js";

describe("Base de données partagée", () => {
  it("complète une ancienne base sans perdre ses messages", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "wtr-db-"));
    try {
      const file = path.join(directory, "db.json");
      const message = {
        id: 1, author: "A", text: "salut", createdAt: "2026-01-01T00:00:00.000Z",
      };
      await writeFile(file, JSON.stringify({ messages: [message] }));
      const db = await createDb(file);
      expect(db.data).toEqual({
        users: [], lots: [], bids: [], messages: [message], news: [],
      });
      await db.write();
      expect((await createDb(file)).data).toEqual(db.data);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("isole les collections de deux bases en mémoire", async () => {
    const first = await createDb();
    first.data.messages.push({ id: 1, author: "A", text: "salut", createdAt: "2026-01-01T00:00:00.000Z" });
    expect((await createDb()).data.messages).toEqual([]);
  });
});
