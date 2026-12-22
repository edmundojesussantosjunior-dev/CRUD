import { randomUUID } from "node:crypto";
import { db, logAudit, maskCpf, nowLocalTimestamp, withTransaction } from "./db.js";
import { normalizeText } from "./validation.js";

export type PendingKind =
  | "duplicate-phone"
  | "duplicate-email"
  | "duplicate-name"
  | "import-pending"
  | "no-contact"
  | "no-address"
  | "no-email"
  | "suspicious";
export const PENDING_KINDS: PendingKind[] = [
  "duplicate-phone",
  "duplicate-email",
  "duplicate-name",
  "import-pending",
  "no-contact",
  "no-address",
  "no-email",
  "suspicious",
];
export interface PendingKey { kind: PendingKind; personId: number; fingerprint: string }
export interface PendingItem extends PendingKey { personName: string; cpf: string; detail: string; otherPersonIds: number[] }
export interface PendingPage { total: number; page: number; pageSize: number; items: PendingItem[] }
export interface PendingCount { kind: PendingKind; open: number; ignored: number }

const PAGE_SIZE = 20;

/** Cria a tabela e os índices, se ainda não existirem. Chamada uma vez, na subida do servidor. */
export function initPending(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS IgnoredPending (
      Kind TEXT NOT NULL,
      PersonId INTEGER NOT NULL REFERENCES Persons(Id),
      Fingerprint TEXT NOT NULL DEFAULT '',
      IgnoredAt TEXT NOT NULL,
      PRIMARY KEY (Kind, PersonId, Fingerprint)
    );
    CREATE INDEX IF NOT EXISTS idx_contacts_digits_active ON Contacts(DigitsValue) WHERE IsDeleted = 0;
    CREATE INDEX IF NOT EXISTS idx_contacts_person ON Contacts(PersonId);
    CREATE INDEX IF NOT EXISTS idx_contacts_person_active ON Contacts(PersonId) WHERE IsDeleted = 0;
    CREATE INDEX IF NOT EXISTS idx_addresses_person ON Addresses(PersonId) WHERE IsDeleted = 0;
  `);
}

/** CTE que produz as pendências de um tipo (PersonId, Fingerprint, PhoneFormatted). */
function sourceCte(kind: PendingKind): string {
  if (kind === "duplicate-phone") {
    return `WITH active_phones AS (
      SELECT c.Id AS contactId, c.PersonId AS personId, c.DigitsValue AS digits, c.FormattedValue AS formatted
      FROM Contacts c
      JOIN Persons p ON p.Id = c.PersonId
      WHERE c.IsDeleted = 0 AND p.IsDeleted = 0
        AND c.Type IN ('LandlinePhone', 'CellPhone')
        AND c.DigitsValue IS NOT NULL AND c.DigitsValue <> ''
    ),
    dup AS (
      SELECT digits FROM active_phones GROUP BY digits HAVING COUNT(DISTINCT personId) >= 2
    ),
    ranked AS (
      SELECT ap.personId, ap.digits, ap.formatted,
             ROW_NUMBER() OVER (PARTITION BY ap.personId, ap.digits ORDER BY ap.contactId) AS rn
      FROM active_phones ap
      JOIN dup d ON d.digits = ap.digits
    ),
    source AS (
      SELECT personId AS PersonId, digits AS Fingerprint, formatted AS PhoneFormatted
      FROM ranked WHERE rn = 1
    )`;
  }
  if (kind === "duplicate-email") {
    return `WITH active_emails AS (
      SELECT c.Id AS contactId, c.PersonId AS personId,
             lower(trim(c.FormattedValue)) AS fingerprint
      FROM Contacts c
      JOIN Persons p ON p.Id = c.PersonId
      WHERE c.IsDeleted = 0 AND p.IsDeleted = 0
        AND c.Type = 'Email'
        AND trim(c.FormattedValue) <> ''
    ),
    dup AS (
      SELECT fingerprint FROM active_emails GROUP BY fingerprint HAVING COUNT(DISTINCT personId) >= 2
    ),
    ranked AS (
      SELECT ae.personId, ae.fingerprint,
             ROW_NUMBER() OVER (PARTITION BY ae.personId, ae.fingerprint ORDER BY ae.contactId) AS rn
      FROM active_emails ae
      JOIN dup d ON d.fingerprint = ae.fingerprint
    ),
    source AS (
      SELECT personId AS PersonId, fingerprint AS Fingerprint, NULL AS PhoneFormatted
      FROM ranked WHERE rn = 1
    )`;
  }
  if (kind === "no-contact") {
    return `WITH source AS (
      SELECT p.Id AS PersonId, '' AS Fingerprint, NULL AS PhoneFormatted
      FROM Persons p
      WHERE p.IsDeleted = 0
        AND NOT EXISTS (
          SELECT 1 FROM Contacts c
          WHERE c.PersonId = p.Id AND c.IsDeleted = 0
        )
    )`;
  }
  if (kind === "no-address") {
    return `WITH source AS (
      SELECT p.Id AS PersonId, '' AS Fingerprint, NULL AS PhoneFormatted
      FROM Persons p
      WHERE p.IsDeleted = 0
        AND NOT EXISTS (
          SELECT 1 FROM Addresses a
          WHERE a.PersonId = p.Id AND a.IsDeleted = 0
        )
    )`;
  }
  if (kind === "no-email") {
    return `WITH source AS (
      SELECT p.Id AS PersonId, '' AS Fingerprint, NULL AS PhoneFormatted
      FROM Persons p
      WHERE p.IsDeleted = 0
        AND EXISTS (
          SELECT 1 FROM Contacts c
          WHERE c.PersonId = p.Id AND c.IsDeleted = 0
        )
        AND NOT EXISTS (
          SELECT 1 FROM Contacts c
          WHERE c.PersonId = p.Id AND c.IsDeleted = 0 AND c.Type = 'Email'
        )
    )`;
  }
  if (kind === "suspicious") {
    return `WITH bounds AS MATERIALIZED (
      SELECT date('now', 'localtime') AS today,
             date('now', 'localtime', '-110 years') AS cutoff
    ),
    source AS (
      SELECT p.Id AS PersonId, 'birth-future' AS Fingerprint, NULL AS PhoneFormatted
      FROM Persons p, bounds b
      WHERE p.IsDeleted = 0 AND p.BirthDate > b.today
      UNION ALL
      SELECT p.Id AS PersonId, 'birth-old' AS Fingerprint, NULL AS PhoneFormatted
      FROM Persons p, bounds b
      WHERE p.IsDeleted = 0 AND p.BirthDate < b.cutoff
      UNION ALL
      SELECT a.PersonId AS PersonId, 'zip-no-street:' || a.Id AS Fingerprint, a.ZipCode AS PhoneFormatted
      FROM Addresses a
      JOIN Persons p ON p.Id = a.PersonId
      WHERE a.IsDeleted = 0 AND p.IsDeleted = 0
        AND trim(a.ZipCode) <> '' AND trim(a.Street) = ''
    )`;
  }
  if (kind === "import-pending") {
    return `WITH source AS (
      SELECT p.Id AS PersonId, '' AS Fingerprint, NULL AS PhoneFormatted
      FROM Persons p
      WHERE p.IsDeleted = 0 AND p.ImportedPending = 1
    )`;
  }
  return `WITH source AS (
    SELECT 0 AS PersonId, '' AS Fingerprint, NULL AS PhoneFormatted WHERE 0
  )`;
}

interface SourceRow {
  PersonId: number;
  Fingerprint: string;
  PersonName: string;
  Cpf: string;
  PhoneFormatted: string | null;
}

interface NameGroup {
  fingerprint: string;
  people: Array<{ id: number; name: string; cpf: string }>;
}

function duplicateNameGroups(): NameGroup[] {
  const rows = db
    .prepare("SELECT Id, Name, Cpf, BirthDate FROM Persons WHERE IsDeleted = 0")
    .all() as unknown as Array<{ Id: number; Name: string; Cpf: string; BirthDate: string }>;
  const byFingerprint = new Map<string, NameGroup["people"]>();
  for (const r of rows) {
    const fingerprint = `${normalizeText(r.Name)}|${r.BirthDate}`;
    let list = byFingerprint.get(fingerprint);
    if (!list) {
      list = [];
      byFingerprint.set(fingerprint, list);
    }
    list.push({ id: Number(r.Id), name: r.Name, cpf: r.Cpf });
  }
  const groups: NameGroup[] = [];
  for (const [fingerprint, people] of byFingerprint) {
    if (people.length >= 2) groups.push({ fingerprint, people });
  }
  return groups;
}

function ignoredKey(personId: number, fingerprint: string): string {
  return `${personId}\u0000${fingerprint}`;
}

function ignoredKeysFor(kind: PendingKind): Set<string> {
  const rows = db
    .prepare("SELECT PersonId, Fingerprint FROM IgnoredPending WHERE Kind = ?")
    .all(kind) as unknown as Array<{ PersonId: number; Fingerprint: string }>;
  return new Set(rows.map((r) => ignoredKey(Number(r.PersonId), r.Fingerprint)));
}

function countKind(kind: PendingKind): { total: number; ignored: number } {
  if (kind === "duplicate-name") {
    const ignoredSet = ignoredKeysFor(kind);
    let total = 0;
    let ignored = 0;
    for (const group of duplicateNameGroups()) {
      for (const person of group.people) {
        total += 1;
        if (ignoredSet.has(ignoredKey(person.id, group.fingerprint))) ignored += 1;
      }
    }
    return { total, ignored };
  }
  const row = db
    .prepare(
      `${sourceCte(kind)}
       SELECT COUNT(*) AS total, COUNT(ip.PersonId) AS ignoredCount
       FROM source s
       JOIN Persons p ON p.Id = s.PersonId
       LEFT JOIN IgnoredPending ip
         ON ip.Kind = ? AND ip.PersonId = s.PersonId AND ip.Fingerprint = s.Fingerprint`,
    )
    .get(kind) as unknown as { total: number; ignoredCount: number };
  return { total: Number(row.total), ignored: Number(row.ignoredCount) };
}

export function pendingSummary(): PendingCount[] {
  return PENDING_KINDS.map((kind) => {
    const { total, ignored } = countKind(kind);
    return { kind, open: total - ignored, ignored };
  });
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function formatCep(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length !== 8) return raw;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

function formatOtherNames(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} e ${names[1]}`;
  return `${names[0]}, ${names[1]} e mais ${names.length - 2}`;
}

function otherNamesByDigits(digits: string[]): Map<string, Array<{ id: number; name: string }>> {
  const map = new Map<string, Array<{ id: number; name: string }>>();
  if (digits.length === 0) return map;
  const placeholders = digits.map(() => "?").join(", ");
  const rows = db
    .prepare(
      `SELECT DISTINCT c.DigitsValue AS digits, p.Id AS PersonId, p.Name AS Name
       FROM Contacts c
       JOIN Persons p ON p.Id = c.PersonId
       WHERE c.IsDeleted = 0 AND p.IsDeleted = 0
         AND c.Type IN ('LandlinePhone', 'CellPhone')
         AND c.DigitsValue IN (${placeholders})`,
    )
    .all(...digits) as unknown as Array<{ digits: string; PersonId: number; Name: string }>;
  for (const r of rows) {
    let list = map.get(r.digits);
    if (!list) {
      list = [];
      map.set(r.digits, list);
    }
    list.push({ id: Number(r.PersonId), name: r.Name });
  }
  return map;
}

function otherNamesByEmails(fingerprints: string[]): Map<string, Array<{ id: number; name: string }>> {
  const map = new Map<string, Array<{ id: number; name: string }>>();
  if (fingerprints.length === 0) return map;
  const placeholders = fingerprints.map(() => "?").join(", ");
  const rows = db
    .prepare(
      `SELECT DISTINCT lower(trim(c.FormattedValue)) AS fingerprint, p.Id AS PersonId, p.Name AS Name
       FROM Contacts c
       JOIN Persons p ON p.Id = c.PersonId
       WHERE c.IsDeleted = 0 AND p.IsDeleted = 0
         AND c.Type = 'Email'
         AND lower(trim(c.FormattedValue)) IN (${placeholders})`,
    )
    .all(...fingerprints) as unknown as Array<{ fingerprint: string; PersonId: number; Name: string }>;
  for (const r of rows) {
    let list = map.get(r.fingerprint);
    if (!list) {
      list = [];
      map.set(r.fingerprint, list);
    }
    list.push({ id: Number(r.PersonId), name: r.Name });
  }
  return map;
}

export function listPendingItems(kind: PendingKind, ignored: boolean, page: number): PendingPage {
  let rows: SourceRow[];
  let nameGroups: Map<string, NameGroup["people"]> | null = null;
  if (kind === "duplicate-name") {
    const ignoredSet = ignoredKeysFor(kind);
    rows = [];
    nameGroups = new Map();
    for (const group of duplicateNameGroups()) {
      nameGroups.set(group.fingerprint, group.people);
      for (const person of group.people) {
        if (ignoredSet.has(ignoredKey(person.id, group.fingerprint)) === ignored) {
          rows.push({
            PersonId: person.id,
            Fingerprint: group.fingerprint,
            PersonName: person.name,
            Cpf: person.cpf,
            PhoneFormatted: null,
          });
        }
      }
    }
  } else {
    rows = db
      .prepare(
        `${sourceCte(kind)}
         SELECT s.PersonId AS PersonId, s.Fingerprint AS Fingerprint, p.Name AS PersonName,
                p.Cpf AS Cpf, s.PhoneFormatted AS PhoneFormatted
         FROM source s
         JOIN Persons p ON p.Id = s.PersonId
         LEFT JOIN IgnoredPending ip
           ON ip.Kind = ? AND ip.PersonId = s.PersonId AND ip.Fingerprint = s.Fingerprint
         WHERE (ip.PersonId IS NOT NULL) = ?`,
      )
      .all(kind, ignored ? 1 : 0) as unknown as SourceRow[];
  }

  const sorted = rows
    .map((r) => ({ row: r, norm: normalizeText(r.PersonName) }))
    .sort((a, b) =>
      compareText(a.norm, b.norm) ||
      a.row.PersonId - b.row.PersonId ||
      compareText(a.row.Fingerprint, b.row.Fingerprint),
    );

  const total = sorted.length;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const requested = Number.isFinite(page) ? Math.floor(page) : 1;
  const actualPage = Math.min(Math.max(1, requested), lastPage);
  const start = (actualPage - 1) * PAGE_SIZE;
  const pageRows = sorted.slice(start, start + PAGE_SIZE).map((s) => s.row);

  const fingerprints = Array.from(new Set(pageRows.map((r) => r.Fingerprint)));
  const namesMap =
    kind === "duplicate-phone"
      ? otherNamesByDigits(fingerprints)
      : kind === "duplicate-email"
        ? otherNamesByEmails(fingerprints)
        : new Map<string, Array<{ id: number; name: string }>>();

  const items: PendingItem[] = pageRows.map((r) => {
    let detail: string;
    let otherPersonIds: number[] = [];
    if (kind === "duplicate-phone" || kind === "duplicate-email" || kind === "duplicate-name") {
      const source =
        kind === "duplicate-name"
          ? (nameGroups?.get(r.Fingerprint) ?? [])
          : (namesMap.get(r.Fingerprint) ?? []);
      const others = source
        .filter((o) => o.id !== r.PersonId)
        .sort((a, b) => compareText(normalizeText(a.name), normalizeText(b.name)) || compareText(a.name, b.name));
      otherPersonIds = others.map((o) => o.id);
      const names = others.map((o) => o.name);
      if (kind === "duplicate-phone") {
        detail = `${r.PhoneFormatted ?? ""} também está em ${formatOtherNames(names)}`;
      } else if (kind === "duplicate-email") {
        detail = `${r.Fingerprint} também está em ${formatOtherNames(names)}`;
      } else {
        detail = `Mesmo nome e nascimento que ${formatOtherNames(names)}`;
      }
    } else if (kind === "no-contact") {
      detail = "Ficha sem contato";
    } else if (kind === "no-address") {
      detail = "Ficha sem endereço";
    } else if (kind === "no-email") {
      detail = "Ficha sem e-mail";
    } else if (kind === "import-pending") {
      detail = "Importado e ainda não conferido";
    } else if (kind === "suspicious") {
      if (r.Fingerprint === "birth-future") {
        detail = "Nascimento no futuro";
      } else if (r.Fingerprint === "birth-old") {
        detail = "Nascimento há mais de 110 anos";
      } else if (r.Fingerprint.startsWith("zip-no-street:")) {
        detail = `CEP ${formatCep(r.PhoneFormatted ?? "")} sem logradouro`;
      } else {
        detail = "";
      }
    } else {
      detail = "";
    }
    return {
      kind,
      personId: Number(r.PersonId),
      fingerprint: r.Fingerprint,
      personName: r.PersonName,
      cpf: maskCpf(r.Cpf),
      detail,
      otherPersonIds,
    };
  });

  return { total, page: actualPage, pageSize: PAGE_SIZE, items };
}

export function setIgnored(keys: PendingKey[], ignored: boolean): number {
  if (keys.length === 0) return 0;
  return withTransaction(() => {
    const now = nowLocalTimestamp();
    const operationId = randomUUID();
    let changed = 0;
    if (ignored) {
      const stmt = db.prepare(
        `INSERT OR IGNORE INTO IgnoredPending (Kind, PersonId, Fingerprint, IgnoredAt)
         SELECT ?, ?, ?, ?
         WHERE EXISTS (SELECT 1 FROM Persons WHERE Id = ?)`,
      );
      for (const key of keys) {
        const fingerprint = key.fingerprint ?? "";
        const info = stmt.run(key.kind, key.personId, fingerprint, now, key.personId);
        if (Number(info.changes) > 0) {
          changed += Number(info.changes);
          logAudit({
            operationId, operation: "Insert", origin: null, personId: key.personId,
            tableName: "IgnoredPending", recordId: key.personId, fieldName: "Pending",
            oldValue: null, newValue: `${key.kind}:${fingerprint}`, createdAt: now,
          });
        }
      }
    } else {
      const stmt = db.prepare(
        `DELETE FROM IgnoredPending
         WHERE Kind = ? AND PersonId = ? AND Fingerprint = ?
           AND EXISTS (SELECT 1 FROM Persons WHERE Id = ?)`,
      );
      for (const key of keys) {
        const fingerprint = key.fingerprint ?? "";
        const info = stmt.run(key.kind, key.personId, fingerprint, key.personId);
        if (Number(info.changes) > 0) {
          changed += Number(info.changes);
          logAudit({
            operationId, operation: "Delete", origin: null, personId: key.personId,
            tableName: "IgnoredPending", recordId: key.personId, fieldName: "Pending",
            oldValue: `${key.kind}:${fingerprint}`, newValue: null, createdAt: now,
          });
        }
      }
    }
    return changed;
  });
}
