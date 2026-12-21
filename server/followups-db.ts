// Acompanhamento de contatos (follow-up com kanban). Contrato em PLAN.md §8.
// Os corpos são preenchidos pelas micro-tarefas K1–K3; assinaturas fixas.

import { db, logAudit, nowLocalTimestamp, todayLocalIso, withTransaction } from "./db.js";
import { HttpError, normalizeText } from "./validation.js";
import { randomUUID } from "node:crypto";

export type FollowupStatus = "todo" | "doing" | "waiting" | "done";
export const FOLLOWUP_STATUSES: FollowupStatus[] = ["todo", "doing", "waiting", "done"];

export interface FollowupItem {
  id: number;
  personId: number;
  personName: string;
  title: string;
  notes: string | null;
  status: FollowupStatus;
  dueDate: string | null; // AAAA-MM-DD
  overdue: boolean;
  updatedAt: string;
}

export interface BoardColumn { status: FollowupStatus; total: number; items: FollowupItem[] }

const pendente = (nome: string): never => { throw new Error(`${nome}: não implementado`); };

interface FollowupRow {
  Id: number;
  PersonId: number;
  PersonName: string;
  Title: string;
  Notes: string | null;
  Status: FollowupStatus;
  DueDate: string | null;
  CreatedAt: string;
  UpdatedAt: string;
  DoneAt: string | null;
  IsDeleted: number;
}

function validateTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed === "") throw new HttpError(400, "Informe o título.");
  if (trimmed.length > 120) throw new HttpError(400, "O título aceita até 120 caracteres.");
  return trimmed;
}

function validateNotes(notes: string | null): string | null {
  if (notes === null) return null;
  const trimmed = notes.trim();
  if (trimmed === "") return null;
  if (trimmed.length > 1000) throw new HttpError(400, "A observação aceita até 1000 caracteres.");
  return trimmed;
}

function validateDueDate(dueDate: string | null): string | null {
  if (dueDate === null) return null;
  const t = dueDate.trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) throw new HttpError(400, "Data de retorno inválida.");
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    throw new HttpError(400, "Data de retorno inválida.");
  }
  return t;
}

function validateStatus(status: FollowupStatus): FollowupStatus {
  if (!FOLLOWUP_STATUSES.includes(status)) throw new HttpError(400, "Situação inválida.");
  return status;
}

function getFollowupRow(id: number): FollowupRow | undefined {
  return db
    .prepare(
      `SELECT f.Id, f.PersonId, p.Name AS PersonName, f.Title, f.Notes, f.Status, f.DueDate,
              f.CreatedAt, f.UpdatedAt, f.DoneAt, f.IsDeleted
         FROM Followups f JOIN Persons p ON p.Id = f.PersonId
        WHERE f.Id = ?`,
    )
    .get(id) as unknown as FollowupRow | undefined;
}

function requireActiveFollowup(id: number): FollowupRow {
  const f = getFollowupRow(id);
  if (!f || f.IsDeleted !== 0) throw new HttpError(404, "Acompanhamento não encontrado.");
  return f;
}

function toItem(f: FollowupRow): FollowupItem {
  return {
    id: f.Id,
    personId: f.PersonId,
    personName: f.PersonName,
    title: f.Title,
    notes: f.Notes,
    status: f.Status,
    dueDate: f.DueDate,
    overdue: f.DueDate !== null && f.DueDate < todayLocalIso() && f.Status !== "done",
    updatedAt: f.UpdatedAt,
  };
}

/** Cria a tabela Followups e os índices (IF NOT EXISTS). */
export function initFollowups(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS Followups (
      Id INTEGER PRIMARY KEY AUTOINCREMENT,
      PersonId INTEGER NOT NULL REFERENCES Persons(Id),
      Title TEXT NOT NULL,
      Notes TEXT,
      Status TEXT NOT NULL,
      DueDate TEXT,
      CreatedAt TEXT NOT NULL,
      UpdatedAt TEXT NOT NULL,
      DoneAt TEXT,
      IsDeleted INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_followups_status_due ON Followups(Status, IsDeleted, DueDate);
    CREATE INDEX IF NOT EXISTS idx_followups_person ON Followups(PersonId);
  `);
}

/** Cria um acompanhamento; devolve o item completo. */
export function createFollowup(personId: number, title: string, notes: string | null, dueDate: string | null, status: FollowupStatus = "todo"): FollowupItem {
  const vTitle = validateTitle(title);
  const vNotes = validateNotes(notes);
  const vDueDate = validateDueDate(dueDate);
  const vStatus = validateStatus(status);
  const createdAt = nowLocalTimestamp();
  const operationId = randomUUID();
  const id = withTransaction((): number => {
    const person = db.prepare(`SELECT Id FROM Persons WHERE Id = ? AND IsDeleted = 0`).get(personId);
    if (!person) throw new HttpError(400, "Pessoa não encontrada.");
    const doneAt = vStatus === "done" ? createdAt : null;
    const info = db
      .prepare(
        `INSERT INTO Followups (PersonId, Title, Notes, Status, DueDate, CreatedAt, UpdatedAt, DoneAt, IsDeleted)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      )
      .run(personId, vTitle, vNotes, vStatus, vDueDate, createdAt, createdAt, doneAt);
    const fid = Number(info.lastInsertRowid);
    logAudit({
      operationId, operation: "Insert", origin: null, personId,
      tableName: "Followups", recordId: fid, fieldName: "Title", oldValue: null, newValue: vTitle, createdAt,
    });
    if (vNotes !== null) {
      logAudit({
        operationId, operation: "Insert", origin: null, personId,
        tableName: "Followups", recordId: fid, fieldName: "Notes", oldValue: null, newValue: vNotes, createdAt,
      });
    }
    if (vDueDate !== null) {
      logAudit({
        operationId, operation: "Insert", origin: null, personId,
        tableName: "Followups", recordId: fid, fieldName: "DueDate", oldValue: null, newValue: vDueDate, createdAt,
      });
    }
    logAudit({
      operationId, operation: "Insert", origin: null, personId,
      tableName: "Followups", recordId: fid, fieldName: "Status", oldValue: null, newValue: vStatus, createdAt,
    });
    return fid;
  });
  return toItem(getFollowupRow(id)!);
}

/** Edita título, observação e data de retorno; devolve o item. */
export function updateFollowup(id: number, title: string, notes: string | null, dueDate: string | null): FollowupItem {
  const vTitle = validateTitle(title);
  const vNotes = validateNotes(notes);
  const vDueDate = validateDueDate(dueDate);
  const createdAt = nowLocalTimestamp();
  const operationId = randomUUID();
  withTransaction(() => {
    const f = requireActiveFollowup(id);
    const titleChanged = f.Title !== vTitle;
    const notesChanged = (f.Notes ?? null) !== vNotes;
    const dueDateChanged = (f.DueDate ?? null) !== vDueDate;
    if (titleChanged || notesChanged || dueDateChanged) {
      db.prepare(`UPDATE Followups SET Title = ?, Notes = ?, DueDate = ?, UpdatedAt = ? WHERE Id = ?`)
        .run(vTitle, vNotes, vDueDate, createdAt, id);
      if (titleChanged) {
        logAudit({
          operationId, operation: "Update", origin: null, personId: f.PersonId,
          tableName: "Followups", recordId: id, fieldName: "Title", oldValue: f.Title, newValue: vTitle, createdAt,
        });
      }
      if (notesChanged) {
        logAudit({
          operationId, operation: "Update", origin: null, personId: f.PersonId,
          tableName: "Followups", recordId: id, fieldName: "Notes", oldValue: f.Notes, newValue: vNotes, createdAt,
        });
      }
      if (dueDateChanged) {
        logAudit({
          operationId, operation: "Update", origin: null, personId: f.PersonId,
          tableName: "Followups", recordId: id, fieldName: "DueDate", oldValue: f.DueDate, newValue: vDueDate, createdAt,
        });
      }
    }
  });
  return toItem(getFollowupRow(id)!);
}
/** Muda a situação; devolve o item e a situação anterior. */
export function moveFollowup(id: number, status: FollowupStatus): { item: FollowupItem; previous: FollowupStatus } {
  const vStatus = validateStatus(status);
  const createdAt = nowLocalTimestamp();
  const operationId = randomUUID();
  let previous: FollowupStatus | undefined;
  let item: FollowupItem | undefined;
  withTransaction(() => {
    const f = requireActiveFollowup(id);
    previous = f.Status;
    if (f.Status !== vStatus) {
      const doneAt = vStatus === "done" ? createdAt : f.Status === "done" ? null : f.DoneAt;
      db.prepare(`UPDATE Followups SET Status = ?, UpdatedAt = ?, DoneAt = ? WHERE Id = ?`)
        .run(vStatus, createdAt, doneAt, id);
      logAudit({
        operationId, operation: "Update", origin: null, personId: f.PersonId,
        tableName: "Followups", recordId: id, fieldName: "Status", oldValue: f.Status, newValue: vStatus, createdAt,
      });
    }
    item = toItem(getFollowupRow(id)!);
  });
  return { item: item!, previous: previous! };
}
/** Exclusão reversível (IsDeleted = 1). */
export function deleteFollowup(id: number): void {
  const createdAt = nowLocalTimestamp();
  const operationId = randomUUID();
  withTransaction(() => {
    const f = requireActiveFollowup(id);
    db.prepare(`UPDATE Followups SET IsDeleted = 1 WHERE Id = ?`).run(id);
    logAudit({
      operationId, operation: "Delete", origin: null, personId: f.PersonId,
      tableName: "Followups", recordId: id, fieldName: "IsDeleted", oldValue: f.IsDeleted, newValue: 1, createdAt,
    });
  });
}
/** Restaura um excluído; devolve o item. */
export function restoreFollowup(id: number): FollowupItem {
  const createdAt = nowLocalTimestamp();
  const operationId = randomUUID();
  let item: FollowupItem | undefined;
  withTransaction(() => {
    const f = getFollowupRow(id);
    if (!f || f.IsDeleted !== 1) throw new HttpError(404, "Acompanhamento não encontrado.");
    db.prepare(`UPDATE Followups SET IsDeleted = 0 WHERE Id = ?`).run(id);
    logAudit({
      operationId, operation: "Restore", origin: null, personId: f.PersonId,
      tableName: "Followups", recordId: id, fieldName: "IsDeleted", oldValue: f.IsDeleted, newValue: 0, createdAt,
    });
    item = toItem(getFollowupRow(id)!);
  });
  return item!;
}
/** Fusão: passa os acompanhamentos de loserId para survivorId. NÃO abre transação. */
export function moveFollowupsToPerson(loserId: number, survivorId: number, operationId: string, createdAt: string): void {
  const rows = db.prepare(`SELECT Id, PersonId FROM Followups WHERE PersonId = ?`).all(loserId) as Array<{ Id: number; PersonId: number }>;
  for (const f of rows) {
    db.prepare(`UPDATE Followups SET PersonId = ? WHERE Id = ?`).run(survivorId, f.Id);
    logAudit({
      operationId, operation: "Update", origin: null, personId: survivorId,
      tableName: "Followups", recordId: f.Id, fieldName: "PersonId", oldValue: f.PersonId, newValue: survivorId, createdAt,
    });
  }
}
/** Quadro: as quatro colunas na ordem de FOLLOWUP_STATUSES. */
export function listBoard(search: string): { columns: BoardColumn[] } {
  const needle = normalizeText(search.trim());
  const grouped: Record<FollowupStatus, FollowupRow[]> = { todo: [], doing: [], waiting: [], done: [] };
  for (const r of activeFollowupRows()) {
    if (
      !needle ||
      normalizeText(r.PersonName).includes(needle) ||
      normalizeText(r.Title).includes(needle)
    ) {
      grouped[r.Status].push(r);
    }
  }
  return {
    columns: FOLLOWUP_STATUSES.map((status) => {
      const all = grouped[status];
      const items = all.slice(0, status === "done" ? 50 : 100).map(toItem);
      return { status, total: all.length, items };
    }),
  };
}

/** Acompanhamentos ativos de uma pessoa. */
export function listByPerson(personId: number): FollowupItem[] {
  const rows = db
    .prepare(
      `SELECT f.Id, f.PersonId, p.Name AS PersonName, f.Title, f.Notes, f.Status, f.DueDate,
              f.CreatedAt, f.UpdatedAt, f.DoneAt, f.IsDeleted
         FROM Followups f JOIN Persons p ON p.Id = f.PersonId
        WHERE f.PersonId = ? AND f.IsDeleted = 0 AND p.IsDeleted = 0
        ORDER BY f.DueDate IS NULL, f.DueDate ASC, f.UpdatedAt DESC, f.Id ASC`,
    )
    .all(personId) as unknown as FollowupRow[];
  return rows.map(toItem);
}

function activeFollowupRows(): FollowupRow[] {
  return db
    .prepare(
      `SELECT f.Id, f.PersonId, p.Name AS PersonName, f.Title, f.Notes, f.Status, f.DueDate,
              f.CreatedAt, f.UpdatedAt, f.DoneAt, f.IsDeleted
         FROM Followups f JOIN Persons p ON p.Id = f.PersonId
        WHERE f.IsDeleted = 0 AND p.IsDeleted = 0
        ORDER BY f.DueDate IS NULL, f.DueDate ASC, f.UpdatedAt DESC, f.Id ASC`,
    )
    .all() as unknown as FollowupRow[];
}
