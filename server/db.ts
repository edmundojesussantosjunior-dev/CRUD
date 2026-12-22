import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { HttpError, type CanonicalAddress, type CanonicalContact, type CanonicalPerson } from "./validation.js";

export interface PersonRow {
  Id: number;
  Name: string;
  Cpf: string;
  BirthDate: string;
  AdditionalInfo: string | null;
  IsDeleted: number;
  DeleteOrigin: string | null;
  CascadeGroupId: string | null;
  ImportedPending: number;
  ImportedAt: string | null;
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
  IsPrimary: number;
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
  IsPrimary: number;
}

export interface PersonLinkRow {
  Id: number;
  PersonId: number;
  OtherPersonId: number;
  PairId: string;
  PairKey: string;
  Type: string;
  Observation: string | null;
  IsDeleted: number;
  DeleteOrigin: string | null;
  CascadeGroupId: string | null;
}

export interface PersonAttachmentRow {
  Id: number;
  PersonId: number;
  StoredName: string;
  OriginalName: string;
  ContentType: string;
  SizeBytes: number;
  CreatedAt: string;
  IsDeleted: number;
  DeleteOrigin: string | null;
  CascadeGroupId: string | null;
}

/** Catálogo neutro de vínculos (IMP-040): código → rótulo; inverso por perspectiva. */
export const PERSON_LINK_LABELS_PT: Record<string, string> = {
  spouse: "Cônjuge/companheiro(a)",
  parent: "Pai ou mãe",
  child: "Filho ou filha",
  sibling: "Irmão ou irmã",
};
export const PERSON_LINK_INVERSE: Record<string, string> = {
  spouse: "spouse",
  parent: "child",
  child: "parent",
  sibling: "sibling",
};
/** Chave direcional da linha (PersonId→OtherPersonId): única entre ativas por sentido; o par é ligado por PairId. */
export function pairKeyFor(a: number, b: number): string {
  return `${a}:${b}`;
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
CREATE TABLE IF NOT EXISTS PersonLinks (
   Id INTEGER PRIMARY KEY AUTOINCREMENT,
   PersonId INTEGER NOT NULL REFERENCES Persons(Id),
   OtherPersonId INTEGER NOT NULL REFERENCES Persons(Id),
   PairId TEXT NOT NULL,
   PairKey TEXT NOT NULL,
   Type TEXT NOT NULL,
   Observation TEXT,
   IsDeleted INTEGER NOT NULL DEFAULT 0,
   DeleteOrigin TEXT,
   CascadeGroupId TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_person_links_pairkey_active ON PersonLinks(PairKey) WHERE IsDeleted = 0;
CREATE TABLE IF NOT EXISTS PersonAttachments (
   Id INTEGER PRIMARY KEY AUTOINCREMENT,
   PersonId INTEGER NOT NULL REFERENCES Persons(Id),
   StoredName TEXT NOT NULL,
   OriginalName TEXT NOT NULL,
   ContentType TEXT NOT NULL,
   SizeBytes INTEGER NOT NULL,
   CreatedAt TEXT NOT NULL,
   IsDeleted INTEGER NOT NULL DEFAULT 0,
   DeleteOrigin TEXT,
   CascadeGroupId TEXT
);
CREATE INDEX IF NOT EXISTS idx_person_attachments_person ON PersonAttachments(PersonId);
`);

// IMP-041a: migração segura para colunas ImportedPending e ImportedAt
const columns = db.prepare("PRAGMA table_info(Persons)").all() as Array<{ name: string }>;
const columnNames = columns.map(c => c.name);
if (!columnNames.includes('ImportedPending')) {
  db.exec("ALTER TABLE Persons ADD COLUMN ImportedPending INTEGER DEFAULT 0");
}
if (!columnNames.includes('ImportedAt')) {
  db.exec("ALTER TABLE Persons ADD COLUMN ImportedAt TEXT");
}

const contactColumns = db.prepare("PRAGMA table_info(Contacts)").all() as Array<{ name: string }>;
if (!contactColumns.map(c => c.name).includes("IsPrimary")) {
  db.exec("ALTER TABLE Contacts ADD COLUMN IsPrimary INTEGER NOT NULL DEFAULT 0");
}
const addressColumns = db.prepare("PRAGMA table_info(Addresses)").all() as Array<{ name: string }>;
if (!addressColumns.map(c => c.name).includes("IsPrimary")) {
  db.exec("ALTER TABLE Addresses ADD COLUMN IsPrimary INTEGER NOT NULL DEFAULT 0");
}
// Índice por pessoa (as consultas de principal e de ficha filtram por PersonId) e
// preenchimento numa passada só: em cada pessoa sem principal ativo, o menor Id ativo.
db.exec(`
CREATE INDEX IF NOT EXISTS idx_contacts_person ON Contacts(PersonId);
CREATE INDEX IF NOT EXISTS idx_addresses_person ON Addresses(PersonId);
UPDATE Contacts SET IsPrimary = 1 WHERE Id IN (
  SELECT MIN(Id) FROM Contacts WHERE IsDeleted = 0 GROUP BY PersonId HAVING MAX(IsPrimary) = 0
);
UPDATE Addresses SET IsPrimary = 1 WHERE Id IN (
  SELECT MIN(Id) FROM Addresses WHERE IsDeleted = 0 GROUP BY PersonId HAVING MAX(IsPrimary) = 0
);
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
  origin: "Individual" | "Cascade" | "Merge" | null;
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
    isPrimary: c.IsPrimary === 1,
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
    isPrimary: a.IsPrimary === 1,
  };
}

export function activeLinks(personId: number) {
  const rows = db
    .prepare(
      `SELECT l.*, o.Name AS OtherName, o.Cpf AS OtherCpf FROM PersonLinks l JOIN Persons o ON o.Id = l.OtherPersonId
       WHERE l.PersonId = ? AND l.IsDeleted = 0 AND o.IsDeleted = 0 ORDER BY l.Id ASC`,
    )
    .all(personId) as unknown as Array<PersonLinkRow & { OtherName: string; OtherCpf: string }>;
  return rows.map((r) => ({
    id: r.Id,
    pairId: r.PairId,
    otherPersonId: r.OtherPersonId,
    otherName: r.OtherName,
    otherCpf: maskCpf(r.OtherCpf),
    type: r.Type,
    observation: r.Observation,
  }));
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
    base.links = activeLinks(p.Id);
  }
  return base;
}

export function personDetail(id: number) {
  const p = getPerson(id);
  if (!p) return null;
  return personToApi(p, true);
}

export function checkCpfUnique(cpfDigits: string, excludeId?: number): void {
  const row = db.prepare(`SELECT Id, Name, IsDeleted FROM Persons WHERE Cpf = ?`).get(cpfDigits) as unknown as
    | { Id: number; Name: string; IsDeleted: number }
    | undefined;
  if (row && row.Id !== excludeId) {
    if (row.IsDeleted === 1) {
      throw new HttpError(409, `CPF já cadastrado para ${row.Name}, que está excluída. Para usar este CPF, restaure a pessoa na Auditoria.`);
    }
    throw new HttpError(409, `CPF já cadastrado para ${row.Name}.`);
  }
}

export function auditInsertFields(
  operationId: string,
  createdAt: string,
  personId: number,
  tableName: string,
  recordId: number,
  fields: Array<[string, string | number | null]>,
): void {
  for (const [fieldName, newValue] of fields) {
    if (newValue === null || newValue === undefined || String(newValue) === "") continue;
    logAudit({ operationId, operation: "Insert", origin: null, personId, tableName, recordId, fieldName, oldValue: null, newValue, createdAt });
  }
}

function primaryActiveRows(table: "Contacts" | "Addresses", personId: number): Array<{ Id: number; IsPrimary: number }> {
  const sql = table === "Contacts"
    ? `SELECT Id, IsPrimary FROM Contacts WHERE PersonId = ? AND IsDeleted = 0 ORDER BY Id ASC`
    : `SELECT Id, IsPrimary FROM Addresses WHERE PersonId = ? AND IsDeleted = 0 ORDER BY Id ASC`;
  return db.prepare(sql).all(personId) as unknown as Array<{ Id: number; IsPrimary: number }>;
}

function applyPrimary(table: "Contacts" | "Addresses", personId: number, row: { Id: number; IsPrimary: number }, desired: number, operationId: string, createdAt: string): void {
  if ((row.IsPrimary === 1 ? 1 : 0) === desired) return;
  const sql = table === "Contacts"
    ? `UPDATE Contacts SET IsPrimary = ? WHERE Id = ?`
    : `UPDATE Addresses SET IsPrimary = ? WHERE Id = ?`;
  db.prepare(sql).run(desired, row.Id);
  logAudit({
    operationId,
    operation: "Update",
    origin: null,
    personId,
    tableName: table,
    recordId: row.Id,
    fieldName: "IsPrimary",
    oldValue: String(row.IsPrimary === 1 ? 1 : 0),
    newValue: String(desired),
    createdAt,
  });
}

/** Pessoa nova: o item marcado (ou o primeiro) já entra como principal, sem gerar "Atualização" na Auditoria. */
export function withPrimary<T extends { isPrimary?: boolean }>(items: T[]): T[] {
  const idx = Math.max(0, items.findIndex((x) => x.isPrimary === true));
  return items.map((x, i) => ({ ...x, isPrimary: i === idx }));
}

export function ensurePrimary(personId: number, operationId: string, createdAt: string): void {
  for (const table of ["Contacts", "Addresses"] as const) {
    const rows = primaryActiveRows(table, personId);
    if (rows.length === 0) continue;
    const primaries = rows.filter(r => r.IsPrimary === 1);
    if (primaries.length === 0) {
      applyPrimary(table, personId, rows[0], 1, operationId, createdAt);
    } else if (primaries.length > 1) {
      const keepId = primaries[0].Id;
      for (const r of primaries) {
        if (r.Id !== keepId) applyPrimary(table, personId, r, 0, operationId, createdAt);
      }
    }
  }
}

export function setPrimary(table: "Contacts" | "Addresses", personId: number, recordId: number, operationId: string, createdAt: string): void {
  const rows = primaryActiveRows(table, personId);
  for (const r of rows) {
    applyPrimary(table, personId, r, r.Id === recordId ? 1 : 0, operationId, createdAt);
  }
}

export function insertContact(personId: number, c: CanonicalContact, operationId: string, createdAt: string): number {
  const info = db
    .prepare(`INSERT INTO Contacts (PersonId, Type, FormattedValue, DigitsValue, IsPrimary, IsDeleted, DeleteOrigin, CascadeGroupId) VALUES (?, ?, ?, ?, ?, 0, NULL, NULL)`)
    .run(personId, c.type, c.formattedValue, c.digitsValue, c.isPrimary ? 1 : 0);
  const id = Number(info.lastInsertRowid);
  auditInsertFields(operationId, createdAt, personId, "Contacts", id, [
    ["Type", c.type],
    ["FormattedValue", c.formattedValue],
    ["DigitsValue", c.digitsValue],
  ]);
  return id;
}

export function insertAddress(personId: number, a: CanonicalAddress, operationId: string, createdAt: string): number {
  const info = db
    .prepare(
      `INSERT INTO Addresses (PersonId, ZipCode, Street, Number, Complement, Neighborhood, City, State, IsPrimary, IsDeleted, DeleteOrigin, CascadeGroupId)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL)`,
    )
    .run(personId, a.zipCode, a.street, a.number, a.complement, a.neighborhood, a.city, a.state, a.isPrimary ? 1 : 0);
  const id = Number(info.lastInsertRowid);
  auditInsertFields(operationId, createdAt, personId, "Addresses", id, [
    ["ZipCode", a.zipCode],
    ["Street", a.street],
    ["Number", a.number],
    ["Complement", a.complement],
    ["Neighborhood", a.neighborhood],
    ["City", a.city],
    ["State", a.state],
  ]);
  return id;
}

export function applyPersonPayload(personId: number, payload: CanonicalPerson, operationId: string, createdAt: string, isInsert: boolean): void {
  if (isInsert) {
    auditInsertFields(operationId, createdAt, personId, "Persons", personId, [
      ["Name", payload.name],
      ["Cpf", payload.cpfDigits],
      ["BirthDate", payload.birthDate],
      ["AdditionalInfo", payload.additionalInfo],
    ]);
  }
}
