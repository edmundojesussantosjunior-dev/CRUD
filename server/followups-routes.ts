// Rotas do acompanhamento (micro-tarefa K4). Contrato em PLAN.md §8.
import type { Express, Response } from "express";
import { HttpError } from "./validation.js";
import {
  createFollowup,
  deleteFollowup,
  listBoard,
  listByPerson,
  moveFollowup,
  restoreFollowup,
  updateFollowup,
  type FollowupStatus,
  FOLLOWUP_STATUSES,
} from "./followups-db.js";

/** `search` que não for texto vira "". */
function parseSearch(raw: unknown): string {
  return typeof raw === "string" ? raw : "";
}

/** `:id` de acompanhamento que não for inteiro positivo → 404. */
function parseFollowupId(raw: string | undefined): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, "Acompanhamento não encontrado.");
  return n;
}

/** `:id` de pessoa que não for inteiro positivo → 400. */
function parsePersonId(raw: string | undefined): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, "Pessoa não encontrada.");
  return n;
}

/** Extrai e valida o corpo de criação/edição de acompanhamento. */
function parseFollowupBody(body: unknown): {
  personId: number;
  title: string;
  notes: string | null;
  dueDate: string | null;
  status: FollowupStatus;
} {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const personIdRaw = b.personId;
  if (typeof personIdRaw !== "number" || !Number.isInteger(personIdRaw) || personIdRaw <= 0) {
    throw new HttpError(400, "Pessoa não encontrada.");
  }
  const personId = personIdRaw;
  const title = b.title;
  if (typeof title !== "string") throw new HttpError(400, "Informe o título.");
  const notesRaw = b.notes;
  let notes: string | null;
  if (notesRaw === undefined || notesRaw === null) notes = null;
  else if (typeof notesRaw === "string") notes = notesRaw;
  else throw new HttpError(400, "A observação aceita até 1000 caracteres.");
  const dueDateRaw = b.dueDate;
  let dueDate: string | null;
  if (dueDateRaw === undefined || dueDateRaw === null) dueDate = null;
  else if (typeof dueDateRaw === "string") dueDate = dueDateRaw;
  else throw new HttpError(400, "Data de retorno inválida.");
  const statusRaw = b.status;
  let status: FollowupStatus = "todo";
  if (statusRaw !== undefined) {
    if (typeof statusRaw !== "string" || !(FOLLOWUP_STATUSES as readonly string[]).includes(statusRaw)) {
      throw new HttpError(400, "Situação inválida.");
    }
    status = statusRaw as FollowupStatus;
  }
  return { personId, title, notes, dueDate, status };
}

/** Extrai e valida o corpo de edição de acompanhamento (sem personId nem status). */
function parseUpdateBody(body: unknown): {
  title: string;
  notes: string | null;
  dueDate: string | null;
} {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const title = b.title;
  if (typeof title !== "string") throw new HttpError(400, "Informe o título.");
  const notesRaw = b.notes;
  let notes: string | null;
  if (notesRaw === undefined || notesRaw === null) notes = null;
  else if (typeof notesRaw === "string") notes = notesRaw;
  else throw new HttpError(400, "A observação aceita até 1000 caracteres.");
  const dueDateRaw = b.dueDate;
  let dueDate: string | null;
  if (dueDateRaw === undefined || dueDateRaw === null) dueDate = null;
  else if (typeof dueDateRaw === "string") dueDate = dueDateRaw;
  else throw new HttpError(400, "Data de retorno inválida.");
  return { title, notes, dueDate };
}

/** Extrai e valida o `status` de movimento. */
function parseMoveStatus(body: unknown): FollowupStatus {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const status = b.status;
  if (typeof status !== "string" || !(FOLLOWUP_STATUSES as readonly string[]).includes(status)) {
    throw new HttpError(400, "Situação inválida.");
  }
  return status as FollowupStatus;
}

/** Rotas de `/api/followups`. */
export function registerFollowupRoutes(app: Express, sendError: (res: Response, err: unknown) => void): void {
  // GET /api/followups?search=
  app.get("/api/followups", (req, res) => {
    try {
      res.json(listBoard(parseSearch(req.query.search)));
    } catch (err) {
      sendError(res, err);
    }
  });

  // GET /api/persons/:id/followups
  app.get("/api/persons/:id/followups", (req, res) => {
    try {
      const personId = parsePersonId(req.params.id);
      res.json({ items: listByPerson(personId) });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/followups → 201
  app.post("/api/followups", (req, res) => {
    try {
      const { personId, title, notes, dueDate, status } = parseFollowupBody(req.body);
      res.status(201).json(createFollowup(personId, title, notes ?? null, dueDate ?? null, status ?? "todo"));
    } catch (err) {
      sendError(res, err);
    }
  });

  // PUT /api/followups/:id → 200
  app.put("/api/followups/:id", (req, res) => {
    try {
      const id = parseFollowupId(req.params.id);
      const { title, notes, dueDate } = parseUpdateBody(req.body);
      res.json(updateFollowup(id, title, notes ?? null, dueDate ?? null));
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/followups/:id/move → 200
  app.post("/api/followups/:id/move", (req, res) => {
    try {
      const id = parseFollowupId(req.params.id);
      const status = parseMoveStatus(req.body);
      res.json(moveFollowup(id, status));
    } catch (err) {
      sendError(res, err);
    }
  });

  // DELETE /api/followups/:id → 204 sem corpo
  app.delete("/api/followups/:id", (req, res) => {
    try {
      const id = parseFollowupId(req.params.id);
      deleteFollowup(id);
      res.status(204).end();
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/followups/:id/restore → 200
  app.post("/api/followups/:id/restore", (req, res) => {
    try {
      const id = parseFollowupId(req.params.id);
      res.json(restoreFollowup(id));
    } catch (err) {
      sendError(res, err);
    }
  });
}
