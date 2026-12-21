import { db, logAudit, maskCpf, nowLocalTimestamp, withTransaction } from "./db.js";
import { HttpError, normalizeText } from "./validation.js";
import { randomUUID } from "node:crypto";

export interface GroupItem { id: number; name: string; description: string | null; memberCount: number }
export interface GroupPerson { id: number; name: string; cpf: string; birthDate: string }
export interface GroupPeoplePage { total: number; page: number; pageSize: number; items: GroupPerson[] }

interface GroupRow {
  Id: number;
  Name: string;
  NameKey: string;
  Description: string | null;
  CreatedAt: string;
  IsDeleted: number;
}

/** Cria as tabelas e os índices, se ainda não existirem. */
export function initGroups(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS Groups (
      Id INTEGER PRIMARY KEY AUTOINCREMENT,
      Name TEXT NOT NULL,
      NameKey TEXT NOT NULL,
      Description TEXT,
      CreatedAt TEXT NOT NULL,
      IsDeleted INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS GroupMembers (
      GroupId INTEGER NOT NULL REFERENCES Groups(Id),
      PersonId INTEGER NOT NULL REFERENCES Persons(Id),
      AddedAt TEXT NOT NULL,
      PRIMARY KEY (GroupId, PersonId)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_groups_namekey_active ON Groups(NameKey) WHERE IsDeleted = 0;
    CREATE INDEX IF NOT EXISTS idx_groupmembers_person ON GroupMembers(PersonId);
  `);
}

function getGroup(id: number): GroupRow | undefined {
  return db.prepare(`SELECT * FROM Groups WHERE Id = ?`).get(id) as unknown as GroupRow | undefined;
}

function requireGroup(id: number): GroupRow {
  const g = getGroup(id);
  if (!g) throw new HttpError(404, "Grupo não encontrado.");
  return g;
}

function requireActiveGroup(id: number): GroupRow {
  const g = getGroup(id);
  if (!g || g.IsDeleted !== 0) throw new HttpError(404, "Grupo não encontrado.");
  return g;
}

function validateGroupName(name: string): { name: string; nameKey: string } {
  const trimmed = name.trim();
  if (trimmed === "") throw new HttpError(400, "Informe o nome do grupo.");
  if (trimmed.length > 80) throw new HttpError(400, "O nome do grupo aceita até 80 caracteres.");
  return { name: trimmed, nameKey: normalizeText(trimmed) };
}

function validateGroupDescription(description: string | null): string | null {
  if (description === null) return null;
  const trimmed = description.trim();
  if (trimmed === "") return null;
  if (trimmed.length > 300) throw new HttpError(400, "A descrição aceita até 300 caracteres.");
  return trimmed;
}

function memberCountFor(groupId: number): number {
  const row = db.prepare(
    `SELECT COUNT(*) AS c FROM GroupMembers gm JOIN Persons p ON p.Id = gm.PersonId WHERE gm.GroupId = ? AND p.IsDeleted = 0`,
  ).get(groupId) as unknown as { c: number };
  return row.c;
}

export function listGroups(deleted: boolean): GroupItem[] {
  const rows = db.prepare(
    `SELECT g.Id, g.Name, g.Description, COUNT(p.Id) AS memberCount
      FROM Groups g
      LEFT JOIN GroupMembers gm ON gm.GroupId = g.Id
      LEFT JOIN Persons p ON p.Id = gm.PersonId AND p.IsDeleted = 0
      WHERE g.IsDeleted = ?
      GROUP BY g.Id, g.NameKey
      ORDER BY g.NameKey`,
  ).all(deleted ? 1 : 0) as unknown as Array<{ Id: number; Name: string; Description: string | null; memberCount: number }>;
  return rows.map((r) => ({
    id: r.Id,
    name: r.Name,
    description: r.Description,
    memberCount: r.memberCount,
  }));
}

export function createGroup(name: string, description: string | null): GroupItem {
  const v = validateGroupName(name);
  const desc = validateGroupDescription(description);
  const createdAt = nowLocalTimestamp();
  const operationId = randomUUID();
  const id = withTransaction((): number => {
    const dup = db.prepare(`SELECT Id FROM Groups WHERE NameKey = ? AND IsDeleted = 0`).get(v.nameKey);
    if (dup) throw new HttpError(409, "Já existe um grupo com esse nome.");
    const info = db
      .prepare(`INSERT INTO Groups (Name, NameKey, Description, CreatedAt, IsDeleted) VALUES (?, ?, ?, ?, 0)`)
      .run(v.name, v.nameKey, desc, createdAt);
    const gid = Number(info.lastInsertRowid);
    logAudit({
      operationId, operation: "Insert", origin: null, personId: null,
      tableName: "Groups", recordId: gid, fieldName: "Name", oldValue: null, newValue: v.name, createdAt,
    });
    if (desc !== null) {
      logAudit({
        operationId, operation: "Insert", origin: null, personId: null,
        tableName: "Groups", recordId: gid, fieldName: "Description", oldValue: null, newValue: desc, createdAt,
      });
    }
    return gid;
  });
  return { id, name: v.name, description: desc, memberCount: 0 };
}

export function updateGroup(id: number, name: string, description: string | null): GroupItem {
  const v = validateGroupName(name);
  const desc = validateGroupDescription(description);
  const createdAt = nowLocalTimestamp();
  const operationId = randomUUID();
  withTransaction(() => {
    const g = requireActiveGroup(id);
    if (g.NameKey !== v.nameKey) {
      const dup = db.prepare(`SELECT Id FROM Groups WHERE NameKey = ? AND IsDeleted = 0 AND Id <> ?`).get(v.nameKey, id);
      if (dup) throw new HttpError(409, "Já existe um grupo com esse nome.");
    }
    const nameChanged = g.Name !== v.name;
    const descChanged = (g.Description ?? null) !== desc;
    if (nameChanged || descChanged) {
      db.prepare(`UPDATE Groups SET Name = ?, NameKey = ?, Description = ? WHERE Id = ?`)
        .run(v.name, v.nameKey, desc, id);
      if (nameChanged) {
        logAudit({
          operationId, operation: "Update", origin: null, personId: null,
          tableName: "Groups", recordId: id, fieldName: "Name", oldValue: g.Name, newValue: v.name, createdAt,
        });
      }
      if (descChanged) {
        logAudit({
          operationId, operation: "Update", origin: null, personId: null,
          tableName: "Groups", recordId: id, fieldName: "Description", oldValue: g.Description, newValue: desc, createdAt,
        });
      }
    }
  });
  return { id, name: v.name, description: desc, memberCount: memberCountFor(id) };
}

export function deleteGroup(id: number): void {
  const createdAt = nowLocalTimestamp();
  const operationId = randomUUID();
  withTransaction(() => {
    const g = requireActiveGroup(id);
    db.prepare(`UPDATE Groups SET IsDeleted = 1 WHERE Id = ?`).run(id);
    logAudit({
      operationId, operation: "Delete", origin: null, personId: null,
      tableName: "Groups", recordId: id, fieldName: "Name", oldValue: g.Name, newValue: null, createdAt,
    });
  });
}

export function restoreGroup(id: number): GroupItem {
  const createdAt = nowLocalTimestamp();
  const operationId = randomUUID();
  withTransaction(() => {
    const g = requireGroup(id);
    if (g.IsDeleted !== 1) throw new HttpError(404, "Grupo não encontrado.");
    const dup = db.prepare(`SELECT Id FROM Groups WHERE NameKey = ? AND IsDeleted = 0 AND Id <> ?`).get(g.NameKey, id);
    if (dup) throw new HttpError(409, "Já existe um grupo com esse nome.");
    db.prepare(`UPDATE Groups SET IsDeleted = 0 WHERE Id = ?`).run(id);
    logAudit({
      operationId, operation: "Restore", origin: null, personId: null,
      tableName: "Groups", recordId: id, fieldName: "Name", oldValue: null, newValue: g.Name, createdAt,
    });
  });
  return { id, name: getGroup(id)!.Name, description: getGroup(id)!.Description, memberCount: memberCountFor(id) };
}

export function listGroupPeople(id: number, inGroup: boolean, search: string, page: number): GroupPeoplePage {
  requireActiveGroup(id);
  const pageSize = 20;
  const rows = (
    inGroup
      ? db.prepare(`SELECT p.Id, p.Name, p.Cpf, p.BirthDate FROM Persons p JOIN GroupMembers gm ON gm.PersonId = p.Id AND gm.GroupId = ? WHERE p.IsDeleted = 0`)
      : db.prepare(`SELECT p.Id, p.Name, p.Cpf, p.BirthDate FROM Persons p WHERE p.IsDeleted = 0 AND p.Id NOT IN (SELECT PersonId FROM GroupMembers WHERE GroupId = ?)`)
  ).all(id) as unknown as Array<{ Id: number; Name: string; Cpf: string; BirthDate: string }>;
  const needleNorm = normalizeText(search);
  const needleDigits = search.replace(/\D/g, "");
  const hasLetter = /\p{L}/u.test(needleNorm);
  const filtered = rows.filter((r) => {
    if (!needleNorm && !needleDigits) return true;
    if (hasLetter) return normalizeText(r.Name).includes(needleNorm);
    return r.Cpf.includes(needleDigits);
  });
  filtered.sort((a, b) => {
    const an = normalizeText(a.Name);
    const bn = normalizeText(b.Name);
    if (an < bn) return -1;
    if (an > bn) return 1;
    return a.Id - b.Id;
  });
  const total = filtered.length;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const effPage = Math.min(Math.max(1, page), lastPage);
  const slice = filtered.slice((effPage - 1) * pageSize, effPage * pageSize);
  return {
    total,
    page: effPage,
    pageSize,
    items: slice.map((r) => ({ id: r.Id, name: r.Name, cpf: maskCpf(r.Cpf), birthDate: r.BirthDate })),
  };
}

export function addMembers(id: number, personIds: number[]): { added: number; already: number } {
  const createdAt = nowLocalTimestamp();
  const operationId = randomUUID();
  return withTransaction(() => {
    const g = requireActiveGroup(id);
    const uniqueIds = Array.from(new Set(personIds));
    for (const pid of uniqueIds) {
      const p = db.prepare(`SELECT Id FROM Persons WHERE Id = ? AND IsDeleted = 0`).get(pid);
      if (!p) throw new HttpError(400, "Uma das pessoas não existe ou está excluída.");
    }
    const toAdd: number[] = [];
    let already = 0;
    for (const pid of uniqueIds) {
      const member = db.prepare(`SELECT PersonId FROM GroupMembers WHERE GroupId = ? AND PersonId = ?`).get(id, pid);
      if (member) {
        already++;
      } else {
        toAdd.push(pid);
      }
    }
    for (const pid of toAdd) {
      db.prepare(`INSERT INTO GroupMembers (GroupId, PersonId, AddedAt) VALUES (?, ?, ?)`).run(id, pid, createdAt);
      logAudit({
        operationId, operation: "Insert", origin: null, personId: pid,
        tableName: "GroupMembers", recordId: id, fieldName: "GroupName", oldValue: null, newValue: g.Name, createdAt,
      });
    }
    return { added: toAdd.length, already };
  });
}

export function removeMembers(id: number, personIds: number[]): { removed: number } {
  const createdAt = nowLocalTimestamp();
  const operationId = randomUUID();
  return withTransaction(() => {
    const g = requireActiveGroup(id);
    const uniqueIds = Array.from(new Set(personIds));
    let removed = 0;
    for (const pid of uniqueIds) {
      const member = db.prepare(`SELECT PersonId FROM GroupMembers WHERE GroupId = ? AND PersonId = ?`).get(id, pid);
      if (!member) continue;
      db.prepare(`DELETE FROM GroupMembers WHERE GroupId = ? AND PersonId = ?`).run(id, pid);
      logAudit({
        operationId, operation: "Delete", origin: null, personId: pid,
        tableName: "GroupMembers", recordId: id, fieldName: "GroupName", oldValue: g.Name, newValue: null, createdAt,
      });
      removed++;
    }
    return { removed };
  });
}

export function moveMemberships(loserId: number, survivorId: number, operationId: string, createdAt: string): void {
  const memberships = db
    .prepare(`SELECT GroupId FROM GroupMembers WHERE PersonId = ?`)
    .all(loserId) as unknown as Array<{ GroupId: number }>;
  for (const m of memberships) {
    const groupId = m.GroupId;
    const g = getGroup(groupId);
    if (!g) continue;
    const existing = db
      .prepare(`SELECT PersonId FROM GroupMembers WHERE GroupId = ? AND PersonId = ?`)
      .get(groupId, survivorId);
    if (!existing) {
      db.prepare(`INSERT INTO GroupMembers (GroupId, PersonId, AddedAt) VALUES (?, ?, ?)`).run(groupId, survivorId, createdAt);
      logAudit({
        operationId, operation: "Insert", origin: null, personId: survivorId,
        tableName: "GroupMembers", recordId: groupId, fieldName: "GroupName", oldValue: null, newValue: g.Name, createdAt,
      });
    }
    db.prepare(`DELETE FROM GroupMembers WHERE GroupId = ? AND PersonId = ?`).run(groupId, loserId);
    logAudit({
      operationId, operation: "Delete", origin: null, personId: loserId,
      tableName: "GroupMembers", recordId: groupId, fieldName: "GroupName", oldValue: g.Name, newValue: null, createdAt,
    });
  }
}
