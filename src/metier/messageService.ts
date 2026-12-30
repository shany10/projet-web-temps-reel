import type { Low } from "lowdb";
import type { Data, LegacyMessage } from "../db/db.js";

export class MessageService {
  constructor(private db: Low<Data>) {}

  list(): Data["messages"] {
    return this.db.data.messages;
  }

  async add(author: string, text: string): Promise<LegacyMessage> {
    if (!author?.trim() || !text?.trim()) {
      throw new Error("author et text sont requis");
    }
    const messages = this.db.data.messages;
    const message: LegacyMessage = {
      id: (messages.at(-1)?.id ?? 0) + 1,
      author: author.trim(),
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    messages.push(message);
    await this.db.write();
    return message;
  }
}
