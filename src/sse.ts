import type { Response } from "express";

export interface SseEvent {
  event: string;
  data: unknown;
  id?: string;
}

export class SseServer {
  private clients = new Map<Response, number>();

  get clientCount(): number {
    return this.clients.size;
  }

  connect(response: Response, userId: number): void {
    if (response.destroyed || response.writableEnded || this.clients.has(response)) return;
    response.status(200);
    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.setHeader("Cache-Control", "no-cache, no-store, no-transform");
    response.setHeader("Connection", "keep-alive");
    response.setHeader("X-Accel-Buffering", "no");
    const remove = () => {
      this.clients.delete(response);
      response.off("close", remove);
      response.off("error", fail);
    };
    const fail = () => { remove(); response.destroy(); };
    this.clients.set(response, userId);
    response.once("close", remove);
    response.once("error", fail);
    try {
      response.flushHeaders();
      this.write(response, "event: ready\ndata: {}\n\n");
    } catch { fail(); }
  }

  publish(message: SseEvent, userId?: number): void {
    if (!message.event || /[\r\n\0]/.test(message.event) ||
        message.id !== undefined && /[\r\n\0]/.test(message.id)) {
      throw new Error("Événement SSE invalide");
    }
    const data = JSON.stringify(message.data);
    if (data === undefined) throw new Error("Données SSE invalides");
    const frame = `${message.id === undefined ? "" : `id: ${message.id}\n`}event: ${message.event}\ndata: ${data}\n\n`;
    for (const [response, clientUserId] of this.clients) {
      if (userId === undefined || clientUserId === userId) this.write(response, frame);
    }
  }

  close(): void {
    for (const response of this.clients.keys()) response.end();
    this.clients.clear();
  }

  private write(response: Response, frame: string): void {
    if (response.destroyed || response.writableEnded) {
      this.clients.delete(response);
      return;
    }
    try {
      if (!response.write(frame)) {
        this.clients.delete(response);
        response.destroy();
      }
    } catch {
      this.clients.delete(response);
      response.destroy();
    }
  }
}
