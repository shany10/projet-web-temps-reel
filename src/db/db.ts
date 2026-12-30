import { JSONFile } from "lowdb/node";
import { Memory } from "lowdb";
import { Low } from "lowdb";
import type { Data } from "./models.js";

export type { Data, User, UserRole, Lot, LotStatus, Bid, Message, LegacyMessage, NewsItem } from "./models.js";

function createDefaultData(): Data {
  return { users: [], lots: [], bids: [], messages: [], news: [] };
}

export async function createDb(file?: string): Promise<Low<Data>> {
  if (file) {
    const db = new Low<Data>(new JSONFile<Data>(file), createDefaultData());
    await db.read();
    // Les bases du prototype ne contiennent que la collection messages.
    db.data = { ...createDefaultData(), ...db.data };
    return db;
  }
  const db = new Low<Data>(new Memory<Data>(), createDefaultData());
  await db.read();
  return db;
}
