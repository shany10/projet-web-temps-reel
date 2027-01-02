import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Low } from "lowdb";
import type { Data, User } from "../db/models.js";

const deriveKey = promisify(scrypt);
export type PublicUser = Omit<User, "passwordHash">;

export function publicUser(user: User): PublicUser {
  const { passwordHash: _hash, ...result } = user;
  return result;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const key = await deriveKey(password, salt, 64) as Buffer;
  return `scrypt:${salt}:${key.toString("hex")}`;
}

async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const [algorithm, salt, encoded] = hash.split(":");
  if (algorithm !== "scrypt" || !salt || !encoded || !/^[a-f0-9]{128}$/.test(encoded)) return false;
  const key = await deriveKey(password, salt, 64) as Buffer;
  return timingSafeEqual(key, Buffer.from(encoded, "hex"));
}

export class AuthError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export class AuthService {
  private sessions = new Map<string, { userId: number; expiresAt: number }>();
  private sessionListeners = new Map<string, Set<() => void>>();
  private attempts = new Map<string, { count: number; expiresAt: number }>();
  private dummyHash = hashPassword(randomBytes(32).toString("hex"));
  readonly sessionDurationMs = 8 * 60 * 60 * 1000;

  constructor(private db: Low<Data>) {}

  private cleanExpired() {
    const now = Date.now();
    for (const [token, session] of this.sessions) if (session.expiresAt <= now) this.logout(token);
    for (const [key, attempt] of this.attempts) if (attempt.expiresAt <= now) this.attempts.delete(key);
  }

  private limit(key: string) {
    this.cleanExpired();
    const attempt = this.attempts.get(key) ?? { count: 0, expiresAt: Date.now() + 15 * 60 * 1000 };
    if (attempt.count >= 10 || this.attempts.size >= 10000 && !this.attempts.has(key)) {
      throw new AuthError("Trop de tentatives, réessayez plus tard", 429);
    }
    attempt.count++;
    this.attempts.set(key, attempt);
  }

  async register(email: unknown, displayName: unknown, password: unknown, clientKey: string): Promise<PublicUser> {
    this.limit(`register:${clientKey}`);
    if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
        typeof displayName !== "string" || !displayName.trim() || displayName.trim().length > 80 ||
        typeof password !== "string" || password.length < 12 || password.length > 128) {
      throw new AuthError("Email, nom (1 à 80 caractères) et mot de passe (12 à 128 caractères) requis", 400);
    }
    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await hashPassword(password);
    if (this.db.data.users.some(user => user.email === normalizedEmail)) throw new AuthError("Inscription impossible avec cet email", 409);
    const user: User = {
      id: Math.max(0, ...this.db.data.users.map(user => user.id)) + 1,
      email: normalizedEmail, displayName: displayName.trim(), passwordHash,
      role: "user", createdAt: new Date().toISOString(),
    };
    this.db.data.users.push(user);
    await this.db.write();
    return publicUser(user);
  }

  async login(email: unknown, password: unknown, clientKey: string): Promise<{ token: string; user: PublicUser }> {
    this.limit(`login:${clientKey}`);
    if (typeof email !== "string" || email.length > 254 || typeof password !== "string" || password.length > 128) {
      throw new AuthError("Identifiants invalides", 401);
    }
    const user = this.db.data.users.find(user => user.email === email.trim().toLowerCase());
    const valid = await verifyPassword(password, user?.passwordHash ?? await this.dummyHash);
    if (!user || !valid) throw new AuthError("Identifiants invalides", 401);
    if (this.sessions.size >= 10000) throw new AuthError("Trop de sessions actives", 503);
    const token = randomBytes(32).toString("hex");
    this.sessions.set(token, { userId: user.id, expiresAt: Date.now() + this.sessionDurationMs });
    return { token, user: publicUser(user) };
  }

  authenticate(token: string | undefined): PublicUser | undefined {
    this.cleanExpired();
    if (!token) return undefined;
    const session = this.sessions.get(token);
    const user = session && this.db.data.users.find(user => user.id === session.userId);
    if (!user) this.logout(token);
    return user ? publicUser(user) : undefined;
  }

  watchSession(token: string | undefined, onInvalid: () => void): () => void {
    if (!token || !this.authenticate(token)) {
      onInvalid();
      return () => {};
    }
    const session = this.sessions.get(token)!;
    const listeners = this.sessionListeners.get(token) ?? new Set<() => void>();
    const dispose = () => {
      clearTimeout(timer);
      listeners.delete(invalidate);
      if (!listeners.size) this.sessionListeners.delete(token);
    };
    const invalidate = () => { dispose(); onInvalid(); };
    const timer = setTimeout(() => this.logout(token), Math.max(0, session.expiresAt - Date.now()));
    timer.unref();
    listeners.add(invalidate);
    this.sessionListeners.set(token, listeners);
    return dispose;
  }

  logout(token: string | undefined) {
    if (!token) return;
    this.sessions.delete(token);
    for (const invalidate of [...this.sessionListeners.get(token) ?? []]) invalidate();
  }
}
