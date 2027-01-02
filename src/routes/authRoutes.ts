import { Router, type RequestHandler } from "express";
import { AuthError, type AuthService } from "../metier/authService.js";
import type { UserRole } from "../db/models.js";

const cookieName = "wtr_session";

export function sessionToken(cookie: string | undefined): string | undefined {
  return cookie?.split(";").map(part => part.trim()).find(part => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
}

export function requireRoles(auth: AuthService, ...roles: UserRole[]): RequestHandler {
  return (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    const user = auth.authenticate(sessionToken(req.headers.cookie));
    if (!user) { res.status(401).json({ error: "Connexion requise" }); return; }
    if (roles.length && !roles.includes(user.role)) { res.status(403).json({ error: "Accès interdit" }); return; }
    res.locals.user = user;
    next();
  };
}

export function requireSseRoles(auth: AuthService, ...roles: UserRole[]): RequestHandler {
  const authorize = requireRoles(auth, ...roles);
  return (req, res, next) => {
    authorize(req, res, () => {
      res.setHeader("Cache-Control", "no-store");
      const dispose = auth.watchSession(sessionToken(req.headers.cookie), () => res.end());
      res.once("close", dispose);
      if (!res.writableEnded) next();
    });
  };
}

export function authRoutes(auth: AuthService): Router {
  const router = Router();
  const cookieOptions = {
    httpOnly: true, sameSite: "strict" as const, path: "/",
    secure: process.env.COOKIE_SECURE === "true",
  };
  router.use((_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
  router.post("/register", async (req, res, next) => {
    try {
      res.status(201).json({ user: await auth.register(req.body?.email, req.body?.displayName, req.body?.password, req.ip ?? "unknown") });
    } catch (error) { next(error); }
  });
  router.post("/login", async (req, res, next) => {
    try {
      const { token, user } = await auth.login(req.body?.email, req.body?.password, req.ip ?? "unknown");
      auth.logout(sessionToken(req.headers.cookie));
      res.cookie(cookieName, token, { ...cookieOptions, maxAge: auth.sessionDurationMs });
      res.json({ user });
    } catch (error) { next(error); }
  });
  router.get("/me", requireRoles(auth), (_req, res) => { res.json({ user: res.locals.user }); });
  router.post("/logout", (req, res) => {
    auth.logout(sessionToken(req.headers.cookie));
    res.clearCookie(cookieName, cookieOptions);
    res.sendStatus(204);
  });
  router.use((error: unknown, _req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) => {
    if (error instanceof AuthError) { res.status(error.status).json({ error: error.message }); return; }
    next(error);
  });
  return router;
}
