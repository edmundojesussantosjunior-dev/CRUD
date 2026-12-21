import { db, maskCpf, nowLocalTimestamp, withTransaction } from "./db.js";
import { normalizeText } from "./validation.js";

export type PendingKind = "duplicate-phone" | "no-email" | "import-pending";
export const PENDING_KINDS: PendingKind[] = ["duplicate-phone", "no-email", "import-pending"];
export interface PendingKey { kind: PendingKind; personId: number; fingerprint: string }
export interface PendingItem extends PendingKey { personName: string; cpf: string; detail: string }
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
  if (kind === "no-email") {
    return `WITH source AS (
      SELECT p.Id AS PersonId, '' AS Fingerprint, NULL AS PhoneFormatted
      FROM Persons p
      WHERE p.IsDeleted = 0
        AND NOT EXISTS (
          SELECT 1 FROM Contacts c
          WHERE c.PersonId = p.Id AND c.IsDeleted = 0 AND c.Type = 'Email'
        )
    )`;
  }
  return `WITH source AS (
    SELECT p.Id AS PersonId, '' AS Fingerprint, NULL AS PhoneFormatted
    FROM Persons p
    WHERE p.IsDeleted = 0 AND p.ImportedPending = 1
  )`;
}

interface SourceRow {
  PersonId: number;
  Fingerprint: string;
  PersonName: string;
  Cpf: string;
  PhoneFormatted: string | null;
}

function countKind(kind: PendingKind): { total: number; ignored: number } {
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

export function listPendingItems(kind: PendingKind, ignored: boolean, page: number): PendingPage {
  const rows = db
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

  const namesMap =
    kind === "duplicate-phone"
      ? otherNamesByDigits(Array.from(new Set(pageRows.map((r) => r.Fingerprint))))
      : new Map<string, Array<{ id: number; name: string }>>();

  const items: PendingItem[] = pageRows.map((r) => {
    let detail: string;
    if (kind === "duplicate-phone") {
      const others = (namesMap.get(r.Fingerprint) ?? [])
        .filter((o) => o.id !== r.PersonId)
        .map((o) => o.name)
        .sort((a, b) => compareText(normalizeText(a), normalizeText(b)) || compareText(a, b));
      detail = `${r.PhoneFormatted ?? ""} também está em ${formatOtherNames(others)}`;
    } else if (kind === "no-email") {
      detail = "Ficha sem e-mail";
    } else {
      detail = "Importado e ainda não conferido";
    }
    return {
      kind,
      personId: Number(r.PersonId),
      fingerprint: r.Fingerprint,
      personName: r.PersonName,
      cpf: maskCpf(r.Cpf),
      detail,
    };
  });

  return { total, page: actualPage, pageSize: PAGE_SIZE, items };
}

export function setIgnored(keys: PendingKey[], ignored: boolean): number {
  if (keys.length === 0) return 0;
  return withTransaction(() => {
    const now = nowLocalTimestamp();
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
        changed += Number(info.changes);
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
        changed += Number(info.changes);
      }
    }
    return changed;
  });
}
