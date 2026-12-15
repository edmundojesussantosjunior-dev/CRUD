import { DatabaseSync } from "node:sqlite";
import path from "node:path";

export interface PersonRow {
  Id: number;
  Name: string;
  Cpf: string;
  BirthDate: string;
  AdditionalInfo: string | null;
  IsDeleted: number;
  DeleteOrigin: string | null;
  CascadeGroupId: string | null;
}

export interface ContactRow {
  Id: number;
  PersonId: number;
  Type: string;
  FormattedValue: string;
  DigitsValue: string | null;
  IsDeleted: number;
  DeleteOrigin: string | null;
  CascadeGroupId: string | null;
}

export interface AddressRow {
  Id: number;
  PersonId: number;
  ZipCode: string;
  Street: string;
  Number: string;
  Complement: string | null;
  Neighborhood: string;
  City: string;
  State: string;
  IsDeleted: number;
  DeleteOrigin: string | null;
  CascadeGroupId: string | null;
}

export interface AuditRow {
  Id: number;
  OperationId: string;
  Operation: string;
  Origin: string | null;
  PersonId: number | null;
  TableName: string;
  RecordId: number;
  FieldName: string;
  OldValue: string | null;
  NewValue: string | null;
  CreatedAt: string;
}

export const dbPath = path.join(process.cwd(), "database.sqlite");
export const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON;");
db.exec(`
CREATE TABLE IF NOT EXISTS Persons (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  Name TEXT NOT NULL,
  Cpf TEXT NOT NULL,
  BirthDate TEXT NOT NULL,
  AdditionalInfo TEXT,
  IsDeleted INTEGER NOT NULL DEFAULT 0,
  DeleteOrigin TEXT,
  CascadeGroupId TEXT
);
CREATE TABLE IF NOT EXISTS Contacts (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  PersonId INTEGER NOT NULL REFERENCES Persons(Id),
  Type TEXT NOT NULL,
  FormattedValue TEXT NOT NULL,
  DigitsValue TEXT,
  IsDeleted INTEGER NOT NULL DEFAULT 0,
  DeleteOrigin TEXT,
  CascadeGroupId TEXT
);
CREATE TABLE IF NOT EXISTS Addresses (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  PersonId INTEGER NOT NULL REFERENCES Persons(Id),
  ZipCode TEXT NOT NULL,
  Street TEXT NOT NULL,
  Number TEXT NOT NULL,
  Complement TEXT,
  Neighborhood TEXT NOT NULL,
  City TEXT NOT NULL,
  State TEXT NOT NULL,
  IsDeleted INTEGER NOT NULL DEFAULT 0,
  DeleteOrigin TEXT,
  CascadeGroupId TEXT
);
CREATE TABLE IF NOT EXISTS AuditLogs (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  OperationId TEXT NOT NULL,
  Operation TEXT NOT NULL,
  Origin TEXT,
  PersonId INTEGER,
  TableName TEXT NOT NULL,
  RecordId INTEGER NOT NULL,
  FieldName TEXT NOT NULL,
  OldValue TEXT,
  NewValue TEXT,
  CreatedAt TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_persons_cpf ON Persons(Cpf);
`);

export function withTransaction<T>(fn: () => T): T {
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // transaction already closed
    }
    throw err;
  }
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function todayLocalIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function nowLocalTimestamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function maskCpf(digits: string): string {
  const d = String(digits).replace(/\D/g, "");
  if (d.length !== 11) return String(digits);
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function isoToBr(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  if (!m) return String(iso);
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function auditValue(fieldName: string, value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const s = String(value);
  if (fieldName === "Cpf") return maskCpf(s);
  if (fieldName === "BirthDate") return isoToBr(s);
  return s;
}

export interface AuditInput {
  operationId: string;
  operation: "Insert" | "Update" | "Delete" | "Restore";
  origin: "Individual" | "Cascade" | null;
  personId: number | null;
  tableName: string;
  recordId: number;
  fieldName: string;
  oldValue: string | number | null;
  newValue: string | number | null;
  createdAt: string;
}

export function logAudit(a: AuditInput): void {
  db.prepare(
    `INSERT INTO AuditLogs (OperationId, Operation, Origin, PersonId, TableName, RecordId, FieldName, OldValue, NewValue, CreatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    a.operationId,
    a.operation,
    a.origin,
    a.personId,
    a.tableName,
    a.recordId,
    a.fieldName,
    auditValue(a.fieldName, a.oldValue),
    auditValue(a.fieldName, a.newValue),
    a.createdAt,
  );
}

export function getPerson(id: number): PersonRow | undefined {
  return db.prepare(`SELECT * FROM Persons WHERE Id = ?`).get(id) as unknown as PersonRow | undefined;
}

export function getActivePerson(id: number): PersonRow | undefined {
  return db.prepare(`SELECT * FROM Persons WHERE Id = ? AND IsDeleted = 0`).get(id) as unknown as
    | PersonRow
    | undefined;
}

export function activeContacts(personId: number): ContactRow[] {
  return db
    .prepare(`SELECT * FROM Contacts WHERE PersonId = ? AND IsDeleted = 0 ORDER BY Id ASC`)
    .all(personId) as unknown as ContactRow[];
}

export function activeAddresses(personId: number): AddressRow[] {
  return db
    .prepare(`SELECT * FROM Addresses WHERE PersonId = ? AND IsDeleted = 0 ORDER BY Id ASC`)
    .all(personId) as unknown as AddressRow[];
}

export function contactToApi(c: ContactRow) {
  return {
    id: c.Id,
    type: c.Type,
    value: c.FormattedValue,
    formattedValue: c.FormattedValue,
    digitsValue: c.DigitsValue,
  };
}

export function addressToApi(a: AddressRow) {
  return {
    id: a.Id,
    zipCode: a.ZipCode,
    street: a.Street,
    number: a.Number,
    complement: a.Complement,
    neighborhood: a.Neighborhood,
    city: a.City,
    state: a.State,
  };
}

export function personToApi(p: PersonRow, withChildren = false) {
  const base: Record<string, unknown> = {
    id: p.Id,
    name: p.Name,
    cpf: maskCpf(p.Cpf),
    birthDate: p.BirthDate,
    additionalInfo: p.AdditionalInfo,
  };
  if (withChildren) {
    base.contacts = activeContacts(p.Id).map(contactToApi);
    base.addresses = activeAddresses(p.Id).map(addressToApi);
  }
  return base;
}

export function personDetail(id: number) {
  const p = getPerson(id);
  if (!p) return null;
  return personToApi(p, true);
}
