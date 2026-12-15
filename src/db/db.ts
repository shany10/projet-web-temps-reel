import { JSONFilePreset } from "lowdb/node";
import { Memory } from "lowdb";
import { Low } from "lowdb";

export interface Message {
  id: number;
  author: string;
  text: string;
  createdAt: string;
}

export interface Data {
  messages: Message[];
}

const defaultData: Data = { messages: [] };

export async function createDb(file?: string): Promise<Low<Data>> {
  if (file) return JSONFilePreset<Data>(file, defaultData);
  const db = new Low<Data>(new Memory<Data>(), structuredClone(defaultData));
  await db.read();
  return db;
}
