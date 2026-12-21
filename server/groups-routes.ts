import type express from "express";
import { HttpError } from "./validation.js";
import {
  listGroups,
  createGroup,
  updateGroup,
  deleteGroup,
  restoreGroup,
  listGroupPeople,
  addMembers,
  removeMembers,
} from "./groups-db.js";

/** Extrai `{ name, description? }` do corpo; `name` precisa ser texto, `description` ausente/null vira null. */
function parseGroupBody(body: unknown): { name: string; description: string | null } {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const name = b.name;
  if (typeof name !== "string") throw new HttpError(400, "Informe o nome do grupo.");
  const desc = b.description;
  if (desc === undefined || desc === null) return { name, description: null };
  if (typeof desc !== "string") throw new HttpError(400, "Descrição inválida.");
  return { name, description: desc };
}

/** `:id` que não for inteiro positivo → 404. */
function parseGroupId(raw: string | undefined): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, "Grupo não encontrado.");
  return n;
}

/** `page` ausente, zero, negativa ou não inteira vira 1. */
function parsePage(raw: unknown): number {
  const n = typeof raw === "string" || typeof raw === "number" ? Number(raw) : Number.NaN;
  if (!Number.isInteger(n) || n <= 0) return 1;
  return n;
}

/** `search` que não for texto vira "". */
function parseSearch(raw: unknown): string {
  return typeof raw === "string" ? raw : "";
}

/** `personIds` precisa ser lista de 1 a 500 inteiros positivos. */
function parsePersonIds(body: unknown): number[] {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const raw = b.personIds;
  if (!Array.isArray(raw)) throw new HttpError(400, "Escolha de 1 a 500 pessoas.");
  if (raw.length === 0 || raw.length > 500) throw new HttpError(400, "Escolha de 1 a 500 pessoas.");
  for (const v of raw) {
    if (typeof v !== "number" || !Number.isInteger(v) || v <= 0) {
      throw new HttpError(400, "Escolha de 1 a 500 pessoas.");
    }
  }
  return raw;
}

/** Rotas de `/api/groups`. */
export function registerGroupRoutes(app: express.Express, sendError: (res: express.Response, err: unknown) => void): void {
  // GET /api/groups (com ?deleted=1 lista os excluídos)
  app.get("/api/groups", (req, res) => {
    try {
      const deleted = req.query.deleted === "1";
      res.json({ items: listGroups(deleted) });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/groups → 201
  app.post("/api/groups", (req, res) => {
    try {
      const { name, description } = parseGroupBody(req.body);
      res.status(201).json(createGroup(name, description));
    } catch (err) {
      sendError(res, err);
    }
  });

  // PUT /api/groups/:id → 200
  app.put("/api/groups/:id", (req, res) => {
    try {
      const id = parseGroupId(req.params.id);
      const { name, description } = parseGroupBody(req.body);
      res.json(updateGroup(id, name, description));
    } catch (err) {
      sendError(res, err);
    }
  });

  // DELETE /api/groups/:id → 204 sem corpo
  app.delete("/api/groups/:id", (req, res) => {
    try {
      const id = parseGroupId(req.params.id);
      deleteGroup(id);
      res.status(204).end();
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/groups/:id/restore → 200 (caminho fixo, antes das demais por clareza)
  app.post("/api/groups/:id/restore", (req, res) => {
    try {
      const id = parseGroupId(req.params.id);
      res.json(restoreGroup(id));
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/groups/:id/members/remove → 200 (mais específico, antes de members)
  app.post("/api/groups/:id/members/remove", (req, res) => {
    try {
      const id = parseGroupId(req.params.id);
      const personIds = parsePersonIds(req.body);
      res.json(removeMembers(id, personIds));
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/groups/:id/members → 200
  app.post("/api/groups/:id/members", (req, res) => {
    try {
      const id = parseGroupId(req.params.id);
      const personIds = parsePersonIds(req.body);
      res.json(addMembers(id, personIds));
    } catch (err) {
      sendError(res, err);
    }
  });

  // GET /api/groups/:id/members?search=&page= → 200 (participantes)
  app.get("/api/groups/:id/members", (req, res) => {
    try {
      const id = parseGroupId(req.params.id);
      res.json(listGroupPeople(id, true, parseSearch(req.query.search), parsePage(req.query.page)));
    } catch (err) {
      sendError(res, err);
    }
  });

  // GET /api/groups/:id/candidates?search=&page= → 200 (pessoas fora do grupo)
  app.get("/api/groups/:id/candidates", (req, res) => {
    try {
      const id = parseGroupId(req.params.id);
      res.json(listGroupPeople(id, false, parseSearch(req.query.search), parsePage(req.query.page)));
    } catch (err) {
      sendError(res, err);
    }
  });
}
