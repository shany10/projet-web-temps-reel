import { EventEmitter } from "node:events";
import type { Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { SseServer } from "../src/sse.js";

function client() {
  const connection = Object.assign(new EventEmitter(), {
    destroyed: false,
    writableEnded: false,
    status: vi.fn(),
    setHeader: vi.fn(),
    flushHeaders: vi.fn(),
    write: vi.fn(() => true),
    end: vi.fn(() => connection.emit("close")),
    destroy: vi.fn(() => connection.emit("close")),
  });
  return { connection, response: connection as unknown as Response };
}

describe("Serveur SSE", () => {
  it("ouvre le flux et diffuse des événements JSON sans injecter de trames", () => {
    const sse = new SseServer();
    const { connection, response } = client();
    sse.connect(response, 1);
    expect(connection.setHeader).toHaveBeenCalledWith("Content-Type", "text/event-stream; charset=utf-8");
    expect(connection.flushHeaders).toHaveBeenCalledOnce();
    expect(connection.write).toHaveBeenCalledWith("event: ready\ndata: {}\n\n");
    sse.publish({ event: "news", id: "42", data: { text: "bonjour\ndata: autre" } });
    expect(connection.write).toHaveBeenLastCalledWith('id: 42\nevent: news\ndata: {"text":"bonjour\\ndata: autre"}\n\n');
    expect(() => sse.publish({ event: "news\ndata: faux", data: {} })).toThrow();
    expect(() => sse.publish({ event: "news", id: "42\n", data: {} })).toThrow();
  });

  it("cible tous les onglets d'un utilisateur sans envoyer aux autres", () => {
    const sse = new SseServer();
    const clients = [client(), client(), client()];
    clients.forEach(({ response }, index) => sse.connect(response, index === 2 ? 2 : 1));
    sse.publish({ event: "notification", data: { text: "bonjour" } }, 1);
    expect(clients.map(({ connection }) => connection.write.mock.calls.length)).toEqual([2, 2, 1]);
    sse.publish({ event: "news", data: {} });
    expect(clients.map(({ connection }) => connection.write.mock.calls.length)).toEqual([3, 3, 2]);
  });

  it("nettoie les déconnexions, erreurs et clients lents puis ferme les flux", () => {
    const sse = new SseServer();
    const clients = [client(), client(), client(), client()];
    clients.forEach(({ response }) => sse.connect(response, 1));
    clients[0].connection.emit("close");
    clients[1].connection.emit("error", new Error("connexion perdue"));
    clients[2].connection.write.mockReturnValue(false);
    sse.publish({ event: "news", data: {} });
    expect(sse.clientCount).toBe(1);
    expect(clients[2].connection.destroy).toHaveBeenCalledOnce();
    expect(clients[0].connection.listenerCount("close")).toBe(0);
    sse.close();
    expect(clients[3].connection.end).toHaveBeenCalledOnce();
    expect(sse.clientCount).toBe(0);
  });
});
