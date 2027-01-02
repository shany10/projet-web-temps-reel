import type { Low } from "lowdb";
import type { Data, LegacyMessage } from "../db/db.js";
import type { PublicUser } from "./authService.js";

export class MessageService {
  constructor(private db: Low<Data>) {}

  list(): Data["messages"] {
    return this.db.data.messages;
  }

  async add(user: PublicUser, text: unknown): Promise<LegacyMessage> {
    if (typeof text !== "string" || !text.trim() || text.length > 2000) {
      throw new Error("Le message doit contenir entre 1 et 2000 caractères");
    }
    const messages = this.db.data.messages;
    const message: LegacyMessage = {
      id: (messages.at(-1)?.id ?? 0) + 1,
      author: user.displayName,
      authorUserId: user.id,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    messages.push(message);
    await this.db.write();
    return message;
  }
}
