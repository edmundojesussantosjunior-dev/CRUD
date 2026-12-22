import type express from "express";
import { pendingSummary, listPendingItems, setIgnored, PENDING_KINDS, type PendingKind } from "./pending-db.js";
import { HttpError } from "./validation.js";

type ItemsBody = { items?: unknown };

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function parseKind(raw: unknown): PendingKind {
  if (typeof raw !== "string" || !(PENDING_KINDS as readonly string[]).includes(raw)) {
    throw new HttpError(400, "Tipo de pendência inválido.");
  }
  return raw as PendingKind;
}

function parseIgnored(raw: unknown): boolean {
  if (raw === undefined) return false;
  if (typeof raw !== "string") throw new HttpError(400, "Situação inválida.");
  if (raw === "ignored") return true;
  if (raw === "open") return false;
  throw new HttpError(400, "Situação inválida.");
}

function parsePage(raw: unknown): number {
  if (raw === undefined) return 1;
  const n = typeof raw === "string" ? Number(raw) : Number(raw);
  if (!Number.isInteger(n) || n < 1) return 1;
  return n;
}

function parseItems(body: unknown): { kind: PendingKind; personId: number; fingerprint: string }[] {
  const itemsRaw = isPlainObject(body) ? (body as ItemsBody).items : undefined;
  if (!Array.isArray(itemsRaw) || itemsRaw.length < 1 || itemsRaw.length > 500) {
    throw new HttpError(400, "Escolha de 1 a 500 pendências.");
  }
  return itemsRaw.map((item) => {
    if (!isPlainObject(item)) throw new HttpError(400, "Pendência inválida.");
    const { kind, personId, fingerprint } = item;
    if (typeof kind !== "string" || !(PENDING_KINDS as readonly string[]).includes(kind)) {
      throw new HttpError(400, "Pendência inválida.");
    }
    if (typeof personId !== "number" || !Number.isInteger(personId) || personId <= 0) {
      throw new HttpError(400, "Pendência inválida.");
    }
    if (typeof fingerprint !== "string" || fingerprint.length > 300) {
      throw new HttpError(400, "Pendência inválida.");
    }
    return { kind: kind as PendingKind, personId, fingerprint };
  });
}

/** Rotas de `/api/pending`. */
export function registerPendingRoutes(app: express.Express, sendError: (res: express.Response, err: unknown) => void): void {
  app.get("/api/pending/summary", (req, res) => {
    try { res.json({ items: pendingSummary() }); } catch (err) { sendError(res, err); }
  });

  app.get("/api/pending", (req, res) => {
    try {
      const kind = parseKind(req.query.kind);
      const ignored = parseIgnored(req.query.status);
      const page = parsePage(req.query.page);
      res.json(listPendingItems(kind, ignored, page));
    } catch (err) { sendError(res, err); }
  });

  app.post("/api/pending/ignore", (req, res) => {
    try {
      const items = parseItems(req.body);
      res.json({ changed: setIgnored(items, true) });
    } catch (err) { sendError(res, err); }
  });

  app.post("/api/pending/unignore", (req, res) => {
    try {
      const items = parseItems(req.body);
      res.json({ changed: setIgnored(items, false) });
    } catch (err) { sendError(res, err); }
  });
}
