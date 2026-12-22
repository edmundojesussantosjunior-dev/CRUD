import express from "express";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  db,
  dbPath,
  withTransaction,
  logAudit,
  nowLocalTimestamp,
  maskCpf,
  getPerson,
  getActivePerson,
  activeContacts,
  activeAddresses,
  contactToApi,
  addressToApi,
  personToApi,
  personDetail,
  PERSON_LINK_LABELS_PT,
  PERSON_LINK_INVERSE,
  pairKeyFor,
  type PersonRow,
  type ContactRow,
  type AddressRow,
  type AuditRow,
  type PersonLinkRow,
  type PersonAttachmentRow,
  checkCpfUnique,
  auditInsertFields,
  insertContact,
  insertAddress,
  applyPersonPayload,
  ensurePrimary,
  withPrimary,
  setPrimary,
} from "./db.js";
import {
  HttpError,
  normalizeText,
  parsePersonPayload,
  type CanonicalContact,
  type CanonicalAddress,
  type CanonicalLink,
  type CanonicalPerson,
} from "./validation.js";
import {
  createBackupSnapshot,
  createPreRestoreSnapshot,
  listBackups,
  resolveBackupPath,
  spawnRestart,
  shouldAutoRestart,
} from "./backup.js";
import { initGroups, moveMemberships } from "./groups-db.js";
import { registerGroupRoutes } from "./groups-routes.js";
import { initPending } from "./pending-db.js";
import { initFollowups, moveFollowupsToPerson } from "./followups-db.js";
import { registerFollowupRoutes } from "./followups-routes.js";
import { registerPendingRoutes } from "./pending-routes.js";
import { listOrphans, nextPending, markImported, reopenSkipped, readCsvHeader, lineState } from "./import-stream.js";
import { normalizeCsvEncoding, CsvEncodingError } from "./csv-encoding.js";
import { buildExportCsv } from "./export-csv.js";

const app = express();
/* MT-05: 4mb p/ upload de anexo em base64 (teto de 2 MiB binário) e p/ os
   CSVs grandes de importação; sem isto o padrão de 100kb rejeita os dois. */
app.use(express.json({ limit: "50mb" }));

/* IMP-039: preenchido na subida se o snapshot automático falhar (servidor sobe mesmo assim). */
let startupError: string | null = null;

function sendError(res: express.Response, err: unknown): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message });
    return;
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (/UNIQUE|constraint/i.test(msg)) {
    res.status(409).json({ message: "CPF já cadastrado." });
    return;
  }
  console.error(err);
  res.status(500).json({ message: "Erro interno do servidor." });
}

function parseId(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function softDeleteContact(c: ContactRow, origin: "Individual" | "Cascade" | "Merge", groupId: string | null, operationId: string, createdAt: string): void {
  db.prepare(`UPDATE Contacts SET IsDeleted = 1, DeleteOrigin = ?, CascadeGroupId = ? WHERE Id = ?`).run(origin, groupId, c.Id);
  logAudit({
    operationId, operation: "Delete", origin, personId: c.PersonId, tableName: "Contacts", recordId: c.Id,
    fieldName: "IsDeleted", oldValue: 0, newValue: 1, createdAt,
  });
}

function softDeleteAddress(a: AddressRow, origin: "Individual" | "Cascade" | "Merge", groupId: string | null, operationId: string, createdAt: string): void {
  db.prepare(`UPDATE Addresses SET IsDeleted = 1, DeleteOrigin = ?, CascadeGroupId = ? WHERE Id = ?`).run(origin, groupId, a.Id);
  logAudit({
    operationId, operation: "Delete", origin, personId: a.PersonId, tableName: "Addresses", recordId: a.Id,
    fieldName: "IsDeleted", oldValue: 0, newValue: 1, createdAt,
  });
}

function linkLabelPt(type: string): string {
  return PERSON_LINK_LABELS_PT[type] ?? type;
}
function linkInverse(type: string): string {
  return PERSON_LINK_INVERSE[type] ?? type;
}
function activeLinkRows(personId: number): PersonLinkRow[] {
  return db.prepare(`SELECT * FROM PersonLinks WHERE PersonId = ? AND IsDeleted = 0 ORDER BY Id ASC`).all(personId) as unknown as PersonLinkRow[];
}
function pairRows(pairId: string): PersonLinkRow[] {
  return db.prepare(`SELECT * FROM PersonLinks WHERE PairId = ? ORDER BY Id ASC`).all(pairId) as unknown as PersonLinkRow[];
}
function softDeleteLinkRow(
  row: PersonLinkRow,
  origin: "Individual" | "Cascade" | "Merge",
  groupId: string | null,
  operationId: string,
  createdAt: string,
): void {
  db.prepare(`UPDATE PersonLinks SET IsDeleted = 1, DeleteOrigin = ?, CascadeGroupId = ? WHERE Id = ?`).run(origin, groupId, row.Id);
  logAudit({
    operationId, operation: "Delete", origin, personId: row.PersonId, tableName: "PersonLinks", recordId: row.Id,
    fieldName: "IsDeleted", oldValue: 0, newValue: 1, createdAt,
  });
}
/* MT-07: soft delete de anexo só na cascata da pessoa — o arquivo fica em
   disco para o restore total (nunca unlink aqui). */
function softDeleteAttachment(
  att: PersonAttachmentRow,
  origin: "Individual" | "Cascade",
  groupId: string | null,
  operationId: string,
  createdAt: string,
): void {
  db.prepare(`UPDATE PersonAttachments SET IsDeleted = 1, DeleteOrigin = ?, CascadeGroupId = ? WHERE Id = ?`).run(origin, groupId, att.Id);
  logAudit({
    operationId, operation: "Delete", origin, personId: att.PersonId, tableName: "PersonAttachments", recordId: att.Id,
    fieldName: "IsDeleted", oldValue: 0, newValue: 1, createdAt,
  });
}
function activeAttachmentRows(personId: number): PersonAttachmentRow[] {
  return db.prepare(`SELECT * FROM PersonAttachments WHERE PersonId = ? AND IsDeleted = 0 ORDER BY Id ASC`).all(personId) as unknown as PersonAttachmentRow[];
}
/** Validações de vínculo contra o banco (IMP-040). Deve rodar dentro da transação. */
function validateLinks(actorId: number, links: CanonicalLink[], isInsert: boolean): void {
  const existingById = new Map(activeLinkRows(actorId).map((r) => [r.Id, r]));
  for (const l of links) {
    if (l.otherPersonId === actorId) throw new HttpError(400, "A pessoa não pode ser vinculada a si mesma.");
    const other = getActivePerson(l.otherPersonId);
    if (!other) {
      const any = getPerson(l.otherPersonId);
      throw new HttpError(400, any ? `A pessoa "${any.Name}" não está ativa para vínculo.` : "Pessoa do vínculo não encontrada.");
    }
    if (l.id !== undefined) {
      const row = existingById.get(l.id);
      if (!row || row.OtherPersonId !== l.otherPersonId) throw new HttpError(400, "Vínculo não encontrado para esta pessoa.");
    } else if (!isInsert) {
      const pk = pairKeyFor(actorId, l.otherPersonId);
      const conflict = db.prepare(`SELECT Id FROM PersonLinks WHERE PairKey = ? AND IsDeleted = 0`).get(pk) as unknown as { Id: number } | undefined;
      if (conflict) throw new HttpError(400, `"${other.Name}" já está vinculada a esta pessoa.`);
    }
  }
}
function insertLinkPair(actorId: number, l: CanonicalLink, operationId: string, createdAt: string): void {
  const actor = getPerson(actorId)!;
  const other = getPerson(l.otherPersonId)!;
  const pairId = randomUUID();
  const pk = pairKeyFor(actorId, l.otherPersonId);
  const inv = linkInverse(l.type);
  const a = db.prepare(`INSERT INTO PersonLinks (PersonId, OtherPersonId, PairId, PairKey, Type, Observation, IsDeleted, DeleteOrigin, CascadeGroupId) VALUES (?, ?, ?, ?, ?, ?, 0, NULL, NULL)`)
    .run(actorId, l.otherPersonId, pairId, pk, l.type, l.observation);
  const b = db.prepare(`INSERT INTO PersonLinks (PersonId, OtherPersonId, PairId, PairKey, Type, Observation, IsDeleted, DeleteOrigin, CascadeGroupId) VALUES (?, ?, ?, ?, ?, ?, 0, NULL, NULL)`)
    .run(l.otherPersonId, actorId, pairId, pairKeyFor(l.otherPersonId, actorId), inv, l.observation);
  logAudit({
    operationId, operation: "Insert", origin: null, personId: actorId, tableName: "PersonLinks", recordId: Number(a.lastInsertRowid),
    fieldName: "Vínculo", oldValue: null, newValue: `${other.Name} — ${linkLabelPt(l.type)}`, createdAt,
  });
  logAudit({
    operationId, operation: "Insert", origin: null, personId: l.otherPersonId, tableName: "PersonLinks", recordId: Number(b.lastInsertRowid),
    fieldName: "Vínculo", oldValue: null, newValue: `lançado na ficha de ${actor.Name}: ${actor.Name} — ${linkLabelPt(inv)}`, createdAt,
  });
}
function applyLinkUpdate(actorRow: PersonLinkRow, l: CanonicalLink, operationId: string, createdAt: string): void {
  const rows = pairRows(actorRow.PairId).filter((r) => r.IsDeleted === 0);
  const typeChanged = actorRow.Type !== l.type;
  const obsChanged = (actorRow.Observation ?? null) !== (l.observation ?? null);
  if (!typeChanged && !obsChanged) return;
  for (const r of rows) {
    const newType = r.PersonId === actorRow.PersonId ? l.type : linkInverse(l.type);
    db.prepare(`UPDATE PersonLinks SET Type = ?, Observation = ? WHERE Id = ?`).run(newType, l.observation, r.Id);
  }
  for (const r of rows) {
    const isActor = r.PersonId === actorRow.PersonId;
    const rowType = isActor ? l.type : linkInverse(l.type);
    const oldType = isActor ? actorRow.Type : linkInverse(actorRow.Type);
    if (typeChanged) {
      logAudit({
        operationId, operation: "Update", origin: null, personId: r.PersonId, tableName: "PersonLinks", recordId: r.Id,
        fieldName: "Tipo de vínculo", oldValue: linkLabelPt(oldType), newValue: linkLabelPt(rowType), createdAt,
      });
    }
    if (obsChanged) {
      logAudit({
        operationId, operation: "Update", origin: null, personId: r.PersonId, tableName: "PersonLinks", recordId: r.Id,
        fieldName: "Observação", oldValue: actorRow.Observation, newValue: l.observation, createdAt,
      });
    }
  }
}
function removeLinkPair(actorRow: PersonLinkRow, operationId: string, createdAt: string): void {
  const actor = getPerson(actorRow.PersonId)!;
  const other = getPerson(actorRow.OtherPersonId)!;
  const rows = pairRows(actorRow.PairId).filter((r) => r.IsDeleted === 0);
  for (const r of rows) {
    db.prepare(`UPDATE PersonLinks SET IsDeleted = 1, DeleteOrigin = 'Individual', CascadeGroupId = NULL WHERE Id = ?`).run(r.Id);
  }
  logAudit({
    operationId, operation: "Delete", origin: "Individual", personId: actorRow.PersonId, tableName: "PersonLinks", recordId: actorRow.Id,
    fieldName: "Vínculo", oldValue: `${other.Name} — ${linkLabelPt(actorRow.Type)}`, newValue: null, createdAt,
  });
  const mirror = rows.find((r) => r.PersonId === actorRow.OtherPersonId);
  if (mirror) {
    logAudit({
      operationId, operation: "Delete", origin: "Individual", personId: mirror.PersonId, tableName: "PersonLinks", recordId: mirror.Id,
      fieldName: "Vínculo", oldValue: `lançado na ficha de ${actor.Name}: ${actor.Name} — ${linkLabelPt(linkInverse(actorRow.Type))}`, newValue: null, createdAt,
    });
  }
}

/* Rótulos completos (somente leitura) das prévias de restauração — IMP-025.
   Telefone usa FormattedValue canônico gravado; CEP é formatado 00000-000. */
const CONTACT_TYPE_LABELS_PT: Record<string, string> = {
  LandlinePhone: "Telefone (fixo)",
  CellPhone: "Celular",
  Email: "E-mail",
  Other: "Outro",
};

function formatCepBr(raw: string): string {
  const d = String(raw).replace(/\D/g, "");
  if (d.length !== 8) return String(raw);
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

function contactRestoreLabel(c: ContactRow): string {
  return `${CONTACT_TYPE_LABELS_PT[c.Type] ?? c.Type}: ${c.FormattedValue}`;
}

function addressRestoreLabel(a: AddressRow): string {
  const complement = a.Complement ? ` — Complemento: ${a.Complement}` : "";
  return `CEP ${formatCepBr(a.ZipCode)} — ${a.Street}, ${a.Number}${complement} — ${a.Neighborhood}, ${a.City}/${a.State}`;
}

/* Itens que a restauração total trará de volta (mesmo critério do POST restore-total). */
function cascadeRestoreLabels(p: PersonRow): Array<{ label: string }> {
  const groupId = p.CascadeGroupId;
  const contacts = (
    groupId
      ? db.prepare(`SELECT * FROM Contacts WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' AND CascadeGroupId = ? ORDER BY Id ASC`).all(p.Id, groupId)
      : db.prepare(`SELECT * FROM Contacts WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' ORDER BY Id ASC`).all(p.Id)
  ) as unknown as ContactRow[];
  const addresses = (
    groupId
      ? db.prepare(`SELECT * FROM Addresses WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' AND CascadeGroupId = ? ORDER BY Id ASC`).all(p.Id, groupId)
      : db.prepare(`SELECT * FROM Addresses WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' ORDER BY Id ASC`).all(p.Id)
  ) as unknown as AddressRow[];
  const links = (
    groupId
      ? db.prepare(`SELECT l.*, o.Name AS OtherName FROM PersonLinks l JOIN Persons o ON o.Id = l.OtherPersonId WHERE l.PersonId = ? AND l.IsDeleted = 1 AND l.DeleteOrigin = 'Cascade' AND l.CascadeGroupId = ? AND o.IsDeleted = 0 ORDER BY l.Id ASC`).all(p.Id, groupId)
      : db.prepare(`SELECT l.*, o.Name AS OtherName FROM PersonLinks l JOIN Persons o ON o.Id = l.OtherPersonId WHERE l.PersonId = ? AND l.IsDeleted = 1 AND l.DeleteOrigin = 'Cascade' AND o.IsDeleted = 0 ORDER BY l.Id ASC`).all(p.Id)
  ) as unknown as Array<PersonLinkRow & { OtherName: string }>;
  const attachments = (
    groupId
      ? db.prepare(`SELECT * FROM PersonAttachments WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' AND CascadeGroupId = ? ORDER BY Id ASC`).all(p.Id, groupId)
      : db.prepare(`SELECT * FROM PersonAttachments WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' ORDER BY Id ASC`).all(p.Id)
  ) as unknown as PersonAttachmentRow[];
  return [
    ...contacts.map((c) => ({ label: contactRestoreLabel(c) })),
    ...addresses.map((a) => ({ label: `Endereço: ${addressRestoreLabel(a)}` })),
    ...links.map((l) => ({ label: `Vínculo: ${l.OtherName} (${linkLabelPt(l.Type)})` })),
    ...attachments.map((a) => ({ label: `Anexo: ${a.OriginalName}` })),
  ];
}

function diffPerson(oldP: PersonRow, payload: CanonicalPerson, operationId: string, createdAt: string): void {
  const changes: Array<[string, string | number | null, string | number | null]> = [
    ["Name", oldP.Name, payload.name],
    ["Cpf", oldP.Cpf, payload.cpfDigits],
    ["BirthDate", oldP.BirthDate, payload.birthDate],
    ["AdditionalInfo", oldP.AdditionalInfo, payload.additionalInfo],
  ];
  const changed = changes.filter(([, o, n]) => (o ?? null) !== (n ?? null));
  if (changed.length === 0) return;
  db.prepare(`UPDATE Persons SET Name = ?, Cpf = ?, BirthDate = ?, AdditionalInfo = ? WHERE Id = ?`)
    .run(payload.name, payload.cpfDigits, payload.birthDate, payload.additionalInfo, oldP.Id);
  for (const [fieldName, oldValue, newValue] of changed) {
    logAudit({ operationId, operation: "Update", origin: null, personId: oldP.Id, tableName: "Persons", recordId: oldP.Id, fieldName, oldValue, newValue, createdAt });
  }
}

function diffContact(oldC: ContactRow, c: CanonicalContact, operationId: string, createdAt: string): void {
  const changes: Array<[string, string | null, string | null]> = [
    ["Type", oldC.Type, c.type],
    ["FormattedValue", oldC.FormattedValue, c.formattedValue],
    ["DigitsValue", oldC.DigitsValue, c.digitsValue],
  ];
  const changed = changes.filter(([, o, n]) => (o ?? null) !== (n ?? null));
  if (changed.length === 0) return;
  db.prepare(`UPDATE Contacts SET Type = ?, FormattedValue = ?, DigitsValue = ? WHERE Id = ?`)
    .run(c.type, c.formattedValue, c.digitsValue, oldC.Id);
  for (const [fieldName, oldValue, newValue] of changed) {
    logAudit({ operationId, operation: "Update", origin: null, personId: oldC.PersonId, tableName: "Contacts", recordId: oldC.Id, fieldName, oldValue, newValue, createdAt });
  }
}

function diffAddress(oldA: AddressRow, a: CanonicalAddress, operationId: string, createdAt: string): void {
  const changes: Array<[string, string | null, string | null]> = [
    ["ZipCode", oldA.ZipCode, a.zipCode],
    ["Street", oldA.Street, a.street],
    ["Number", oldA.Number, a.number],
    ["Complement", oldA.Complement, a.complement],
    ["Neighborhood", oldA.Neighborhood, a.neighborhood],
    ["City", oldA.City, a.city],
    ["State", oldA.State, a.state],
  ];
  const changed = changes.filter(([, o, n]) => (o ?? null) !== (n ?? null));
  if (changed.length === 0) return;
  db.prepare(`UPDATE Addresses SET ZipCode = ?, Street = ?, Number = ?, Complement = ?, Neighborhood = ?, City = ?, State = ? WHERE Id = ?`)
    .run(a.zipCode, a.street, a.number, a.complement, a.neighborhood, a.city, a.state, oldA.Id);
  for (const [fieldName, oldValue, newValue] of changed) {
    logAudit({ operationId, operation: "Update", origin: null, personId: oldA.PersonId, tableName: "Addresses", recordId: oldA.Id, fieldName, oldValue, newValue, createdAt });
  }
}

/* IMP-041a: Importação em lote + conferência */
function findDuplicateMatch(person: PersonRow): { other: PersonRow; reason: string } | null {
  const normalizedName = normalizeText(person.Name);
  const contacts = activeContacts(person.Id);
  
  // Check other active persons for matches
  const others = db.prepare(`SELECT * FROM Persons WHERE Id != ? AND IsDeleted = 0`).all(person.Id) as unknown as PersonRow[];
  
  for (const other of others) {
    // Check name match
    if (normalizeText(other.Name) === normalizedName) {
      return { other, reason: "nome" };
    }
    
    // Check contact match
    const otherContacts = activeContacts(other.Id);
    for (const contact of contacts) {
      for (const otherContact of otherContacts) {
        if (contact.Type === "Email" && otherContact.Type === "Email" && contact.FormattedValue === otherContact.FormattedValue) {
          return { other, reason: "e-mail" };
        }
        if ((contact.Type === "CellPhone" || contact.Type === "LandlinePhone") && 
            (otherContact.Type === "CellPhone" || otherContact.Type === "LandlinePhone") &&
            contact.DigitsValue && otherContact.DigitsValue && contact.DigitsValue === otherContact.DigitsValue) {
          return { other, reason: "telefone" };
        }
      }
    }
  }
  
  return null;
}

function duplicateHintFor(match: { other: PersonRow; reason: string }): string {
  return `possível cadastro duplicado pelos registros: ${match.reason} igual a "${match.other.Name}" (CPF ${maskCpf(match.other.Cpf)})`;
}

async function importPreview(peopleCsv: string, contactsCsv: string, addressesCsv: string) {
  // Import will be handled by the import module
  const { previewImport } = await import("./import.js");
  return previewImport(peopleCsv, contactsCsv, addressesCsv);
}

async function importConfirm(peopleCsv: string, contactsCsv: string, addressesCsv: string) {
  const { confirmImport, buildPayloadsFromCsv } = await import("./import.js");
  const { updatePeopleCsvIsimported } = await import("./import.js");

  // Validate first
  const previewResult = await (await import("./import.js")).previewImport(peopleCsv, contactsCsv, addressesCsv);
  if (!previewResult.canImport) {
    const firstError = previewResult.errors[0];
    throw new HttpError(400, `Importação inválida: ${firstError ? `${firstError.source} linha ${firstError.line}: ${firstError.message}` : 'erros encontrados'}`);
  }
  
  // Archive files and get folder
  const operationId = randomUUID();
  const createdAt = nowLocalTimestamp();
  const archiveResult = await confirmImport(peopleCsv, contactsCsv, addressesCsv, operationId);
  
  // Build payloads for insertion
  const payloads = buildPayloadsFromCsv(peopleCsv, contactsCsv, addressesCsv);
  
  // Insert all people in a single transaction with pending flag
  let importedCount = 0;
  withTransaction(() => {
    for (const payload of payloads) {
      // Validate via parsePersonPayload (reusing existing validation)
      const canonical = parsePersonPayload({
        name: payload.name,
        cpf: payload.cpf,
        birthDate: payload.birthDate,
        additionalInfo: payload.additionalInfo,
        contacts: payload.contacts,
        addresses: payload.addresses,
      });
      
      checkCpfUnique(canonical.cpfDigits);
      
      const info = db
        .prepare(`INSERT INTO Persons (Name, Cpf, BirthDate, AdditionalInfo, IsDeleted, ImportedPending, ImportedAt) VALUES (?, ?, ?, ?, 0, 1, ?)`)
        .run(canonical.name, canonical.cpfDigits, canonical.birthDate, canonical.additionalInfo, createdAt);
      const personId = Number(info.lastInsertRowid);
      
      applyPersonPayload(personId, canonical, operationId, createdAt, true);
      for (const c of withPrimary(canonical.contacts)) insertContact(personId, c, operationId, createdAt);
      for (const a of withPrimary(canonical.addresses)) insertAddress(personId, a, operationId, createdAt);
      ensurePrimary(personId, operationId, createdAt);
      
      importedCount++;
    }
  });
  
  return {
    importedCount,
    archivedFolder: archiveResult.archivedFolder,
    operationId,
  };
}

// Importa apenas um registro a partir do payload (não re-parsa CSVs)
async function importConfirmOnePayload(person: { name: string; cpf: string; birthDate: string; additionalInfo: string | null; contacts: Array<{ type: string; value: string }>; addresses: Array<{ zipCode: string; street: string; number: string; complement: string | null; neighborhood: string; city: string; state: string }> }) {
  const { confirmImportOnePayload } = await import("./import.js");
  return confirmImportOnePayload(person);
}

type PersonFilterRow = { Id: number; Name: string; Cpf: string; BirthDate: string };
function filterPersons(searchRaw: string): PersonFilterRow[] {
  const rows = db.prepare(`SELECT Id, Name, Cpf, BirthDate FROM Persons WHERE IsDeleted = 0`).all() as unknown as PersonFilterRow[];
  const needleNorm = normalizeText(searchRaw);
  const hasLetter = /\p{L}/u.test(needleNorm);
  const needleDigits = hasLetter ? "" : searchRaw.replace(/\D/g, "");
  const filtered = rows.filter((r) => {
    if (!needleNorm && !needleDigits) return true;
    if (needleNorm && normalizeText(r.Name).includes(needleNorm)) return true;
    if (needleDigits && r.Cpf.replace(/\D/g, "").includes(needleDigits)) return true;
    return false;
  });
  filtered.sort((a, b) => {
    const an = normalizeText(a.Name);
    const bn = normalizeText(b.Name);
    if (an < bn) return -1;
    if (an > bn) return 1;
    if (a.Cpf < b.Cpf) return -1;
    if (a.Cpf > b.Cpf) return 1;
    return a.Id - b.Id;
  });
  return filtered;
}

// GET /api/persons?search=&page=1
app.get("/api/persons", (req, res) => {
  try {
    const searchRaw = typeof req.query.search === "string" ? req.query.search : "";
    const pageRaw = Number(req.query.page ?? 1);
    const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
    const pageSize = 10;
    const filtered = filterPersons(searchRaw);
    const total = filtered.length;
    const slice = filtered.slice((page - 1) * pageSize, page * pageSize);
    const primaryContactByPerson = new Map<number, string>();
    const cityByPerson = new Map<number, string>();
    if (slice.length > 0) {
      const ids = slice.map((r) => r.Id);
      const placeholders = ids.map(() => "?").join(", ");
      const contacts = db
        .prepare(`SELECT PersonId, FormattedValue FROM Contacts WHERE PersonId IN (${placeholders}) AND IsDeleted = 0 AND IsPrimary = 1 ORDER BY Id ASC`)
        .all(...ids) as unknown as Array<{ PersonId: number; FormattedValue: string }>;
      for (const c of contacts) {
        if (!primaryContactByPerson.has(c.PersonId)) primaryContactByPerson.set(c.PersonId, c.FormattedValue);
      }
      const addresses = db
        .prepare(`SELECT PersonId, City FROM Addresses WHERE PersonId IN (${placeholders}) AND IsDeleted = 0 AND IsPrimary = 1 ORDER BY Id ASC`)
        .all(...ids) as unknown as Array<{ PersonId: number; City: string }>;
      for (const a of addresses) {
        if (!cityByPerson.has(a.PersonId)) cityByPerson.set(a.PersonId, a.City);
      }
    }
    res.json({
      total,
      page,
      pageSize,
      items: slice.map((r) => ({
        id: r.Id,
        name: r.Name,
        cpf: maskCpf(r.Cpf),
        birthDate: r.BirthDate,
        primaryContact: primaryContactByPerson.get(r.Id) ?? null,
        city: cityByPerson.get(r.Id) ?? null,
      })),
    });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/persons/:id
app.get("/api/persons/:id", (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) throw new HttpError(404, "Pessoa não encontrada.");
    const p = getActivePerson(id);
    if (!p) throw new HttpError(404, "Pessoa não encontrada.");
    res.json(personToApi(p, true));
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/birthdays?days=N (MT-02): próximos aniversários de pessoas ativas
// na janela (padrão 30 dias, máx. 365). Somente leitura — nenhuma auditoria.
// 29-fev em ano não-bissexto ocorre em 28-fev (asserção detalhada na MT-04).
function isLeapYear(y: number): boolean {
  return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
}
function birthdayOccurrence(year: number, month: number, day: number) {
  const d = month === 2 && day === 29 && !isLeapYear(year) ? 28 : day;
  return { year, month, day: d };
}
app.get("/api/birthdays", (req, res) => {
  try {
    const raw = req.query.days;
    let days = 30;
    if (raw !== undefined) {
      if (typeof raw !== "string" || !/^\d+$/.test(raw) || Number(raw) > 365) {
        throw new HttpError(400, "Parâmetro days inválido (0 a 365).");
      }
      days = Number(raw);
    }
    const now = new Date();
    const ty = now.getFullYear();
    const tm = now.getMonth() + 1;
    const td = now.getDate();
    const todayUtc = Date.UTC(ty, tm - 1, td);
    const rows = db
      .prepare(`SELECT Id, Name, BirthDate FROM Persons WHERE IsDeleted = 0`)
      .all() as unknown as PersonRow[];
    const pad = (n: number) => String(n).padStart(2, "0");
    const items: Array<{
      id: number; name: string; birthDate: string; nextBirthday: string; turningAge: number; daysUntil: number;
    }> = [];
    for (const p of rows) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.BirthDate);
      if (!m) continue;
      const by = Number(m[1]);
      const bm = Number(m[2]);
      const bd = Number(m[3]);
      let occ = birthdayOccurrence(ty, bm, bd);
      let occUtc = Date.UTC(occ.year, occ.month - 1, occ.day);
      if (occUtc < todayUtc) {
        occ = birthdayOccurrence(ty + 1, bm, bd);
        occUtc = Date.UTC(occ.year, occ.month - 1, occ.day);
      }
      const daysUntil = Math.round((occUtc - todayUtc) / 86400000);
      if (daysUntil > days) continue;
      items.push({
        id: p.Id,
        name: p.Name,
        birthDate: p.BirthDate,
        nextBirthday: `${occ.year}-${pad(occ.month)}-${pad(occ.day)}`,
        turningAge: occ.year - by,
        daysUntil,
      });
    }
    items.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name, "pt-BR"));
    res.json({ days, items });
  } catch (err) {
    sendError(res, err);
  }
});

/* MT-05/06/07 (onda 2): anexos por pessoa — metadados em PersonAttachments e
   arquivo em anexos/<personId>/<uuid><ext> ao lado do DB. Upload JSON/base64
   com teto explícito de 2 MiB, sem dependência nova. Cascata/auditoria na
   exclusão/restauração da pessoa: MT-07 (arquivo preservado no soft delete). */
const ATTACHMENTS_DIR = path.join(path.dirname(dbPath), "anexos");
const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;
function sanitizeAttachmentName(raw: unknown): string {
  if (typeof raw !== "string") throw new HttpError(400, "Informe o nome do arquivo.");
  const base = raw.replace(/\\/g, "/").split("/").pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f"]/g, " ").trim();
  if (!cleaned) throw new HttpError(400, "Informe o nome do arquivo.");
  return cleaned.slice(0, 120);
}
function attachmentExt(name: string): string {
  const m = /\.([a-z0-9]{1,10})$/i.exec(name);
  return m ? `.${m[1].toLowerCase()}` : "";
}
function sanitizeContentType(raw: unknown): string {
  if (typeof raw !== "string") return "application/octet-stream";
  const v = raw.trim().toLowerCase();
  return /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(v) && v.length <= 100
    ? v
    : "application/octet-stream";
}
function resolveAttachmentPath(personId: number, storedName: string): string {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.[a-z0-9]{1,10})?$/i.test(storedName) ||
    path.basename(storedName) !== storedName
  ) {
    throw new HttpError(400, "Arquivo inválido.");
  }
  const dir = path.join(ATTACHMENTS_DIR, String(personId));
  const full = path.join(dir, storedName);
  if (path.dirname(full) !== dir) throw new HttpError(400, "Arquivo inválido.");
  return full;
}
function attachmentToApi(r: PersonAttachmentRow) {
  return {
    id: r.Id,
    personId: r.PersonId,
    fileName: r.OriginalName,
    contentType: r.ContentType,
    sizeBytes: r.SizeBytes,
    createdAt: r.CreatedAt,
  };
}

// POST /api/persons/:id/attachments { fileName, contentType?, dataBase64 }
app.post("/api/persons/:id/attachments", (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null || !getActivePerson(id)) throw new HttpError(404, "Pessoa não encontrada.");
    const body = (req.body ?? {}) as { fileName?: unknown; contentType?: unknown; dataBase64?: unknown };
    const originalName = sanitizeAttachmentName(body.fileName);
    const limitMsg = `Arquivo maior que o limite de ${MAX_ATTACHMENT_BYTES / 1024 / 1024} MB.`;
    if (typeof body.dataBase64 !== "string" || body.dataBase64.length === 0) {
      throw new HttpError(400, "Envie o conteúdo do arquivo.");
    }
    if (body.dataBase64.length > Math.ceil((MAX_ATTACHMENT_BYTES * 4) / 3) + 8) {
      throw new HttpError(400, limitMsg);
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(body.dataBase64) || body.dataBase64.length % 4 !== 0) {
      throw new HttpError(400, "Conteúdo do arquivo inválido.");
    }
    const bytes = Buffer.from(body.dataBase64, "base64");
    if (bytes.length === 0) throw new HttpError(400, "Arquivo vazio.");
    if (bytes.length > MAX_ATTACHMENT_BYTES) throw new HttpError(400, limitMsg);
    const contentType = sanitizeContentType(body.contentType);
    const storedName = `${randomUUID()}${attachmentExt(originalName)}`;
    const dir = path.join(ATTACHMENTS_DIR, String(id));
    fs.mkdirSync(dir, { recursive: true });
    const full = resolveAttachmentPath(id, storedName);
    fs.writeFileSync(full, bytes);
    const createdAt = nowLocalTimestamp();
    const operationId = randomUUID();
    try {
      const attId = withTransaction(() => {
        const info = db
          .prepare(
            `INSERT INTO PersonAttachments (PersonId, StoredName, OriginalName, ContentType, SizeBytes, CreatedAt)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .run(id, storedName, originalName, contentType, bytes.length, createdAt);
        const newId = Number(info.lastInsertRowid);
        logAudit({
          operationId, operation: "Insert", origin: null, personId: id, tableName: "PersonAttachments", recordId: newId,
          fieldName: "Arquivo", oldValue: null, newValue: originalName, createdAt,
        });
        return newId;
      });
      res.status(201).json({
        id: attId,
        personId: id,
        fileName: originalName,
        contentType,
        sizeBytes: bytes.length,
        createdAt,
      });
    } catch (err) {
      try { fs.unlinkSync(full); } catch { /* arquivo órfão é preferível a mascarar o erro */ }
      throw err;
    }
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/persons/:id/attachments
app.get("/api/persons/:id/attachments", (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null || !getActivePerson(id)) throw new HttpError(404, "Pessoa não encontrada.");
    const rows = db
      .prepare(`SELECT * FROM PersonAttachments WHERE PersonId = ? AND IsDeleted = 0 ORDER BY Id ASC`)
      .all(id) as unknown as PersonAttachmentRow[];
    res.json({ items: rows.map(attachmentToApi) });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/attachments/:id/download
app.get("/api/attachments/:id/download", (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) throw new HttpError(404, "Anexo não encontrado.");
    const row = db
      .prepare(`SELECT * FROM PersonAttachments WHERE Id = ? AND IsDeleted = 0`)
      .get(id) as unknown as PersonAttachmentRow | undefined;
    if (!row || !getActivePerson(row.PersonId)) throw new HttpError(404, "Anexo não encontrado.");
    const full = resolveAttachmentPath(row.PersonId, row.StoredName);
    if (!fs.existsSync(full)) throw new HttpError(404, "Arquivo não encontrado.");
    res.setHeader("Content-Type", row.ContentType || "application/octet-stream");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(row.OriginalName)}`,
    );
    res.send(fs.readFileSync(full));
  } catch (err) {
    sendError(res, err);
  }
});

// DELETE /api/attachments/:id (remove registro + arquivo; auditoria MT-07.
// A exclusão em cascata da pessoa NÃO passa por aqui — é soft delete, arquivo fica.)
app.delete("/api/attachments/:id", (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) throw new HttpError(404, "Anexo não encontrado.");
    const row = db
      .prepare(`SELECT * FROM PersonAttachments WHERE Id = ? AND IsDeleted = 0`)
      .get(id) as unknown as PersonAttachmentRow | undefined;
    if (!row) throw new HttpError(404, "Anexo não encontrado.");
    const operationId = randomUUID();
    const createdAt = nowLocalTimestamp();
    withTransaction(() => {
      logAudit({
        operationId, operation: "Delete", origin: "Individual", personId: row.PersonId, tableName: "PersonAttachments", recordId: row.Id,
        fieldName: "Arquivo", oldValue: row.OriginalName, newValue: null, createdAt,
      });
      db.prepare(`DELETE FROM PersonAttachments WHERE Id = ?`).run(id);
    });
    try {
      fs.unlinkSync(resolveAttachmentPath(row.PersonId, row.StoredName));
    } catch (err) {
      console.error("[anexos] remoção do arquivo falhou (registro já removido):", err);
    }
    res.json({ removed: true });
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/merge (MT-09: fusão base — contatos/endereços com dedup e perdedora em Merge)
app.post("/api/merge", (req, res) => {
  try {
    const body = (req.body ?? {}) as { survivorId?: unknown; loserId?: unknown };
    if (typeof body.survivorId !== "number" || typeof body.loserId !== "number") {
      throw new HttpError(400, "Informe survivorId e loserId.");
    }
    const survivorId = body.survivorId;
    const loserId = body.loserId;
    if (survivorId <= 0 || loserId <= 0) throw new HttpError(400, "Ids inválidos.");
    const survivor = getActivePerson(survivorId);
    const loser = getActivePerson(loserId);
    if (!survivor || !loser) throw new HttpError(404, "Pessoa não encontrada.");
    if (survivorId === loserId) throw new HttpError(400, "Pessoa não pode ser a mesma para fusão.");

    const operationId = randomUUID();
    const createdAt = nowLocalTimestamp();
    const mergeGroupId = randomUUID();

    const contactKey = (c: ContactRow): string => {
      if (c.Type === "LandlinePhone" || c.Type === "CellPhone") return `phone:${c.DigitsValue ?? ""}`;
      if (c.Type === "Email") return `email:${(c.FormattedValue ?? "").trim().toLowerCase()}`;
      return `other:${(c.FormattedValue ?? "").trim()}`;
    };
    const addressKey = (a: AddressRow): string =>
      [a.ZipCode, a.Street, a.Number, a.Complement ?? "", a.Neighborhood, a.City, a.State].join("|");

    // O sobrevivente já tem vínculo ativo com X? (chave direcional do par, nos dois sentidos)
    const survivorHasLinkWith = (otherId: number): boolean =>
      !!db.prepare(`SELECT Id FROM PersonLinks WHERE IsDeleted = 0 AND PairKey IN (?, ?)`)
        .get(pairKeyFor(survivorId, otherId), pairKeyFor(otherId, survivorId));

    const loserAttachments = activeAttachmentRows(loserId);
    const attachmentCopies: string[] = [];
    try {
      // 0. Anexos ativos do perdedor: cópia física ANTES de confirmar a transação.
      //    Origem ausente no disco não impede a fusão; se a transação falhar,
      //    só as cópias feitas são apagadas (originais ficam).
      for (const att of loserAttachments) {
        const src = resolveAttachmentPath(loserId, att.StoredName);
        if (fs.existsSync(src)) {
          const dest = resolveAttachmentPath(survivorId, att.StoredName);
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.copyFileSync(src, dest);
          attachmentCopies.push(dest);
        }
      }
      withTransaction(() => {
        // 1. Contatos ativos do perdedor (B) movem para o sobrevivente (A), com dedup exato.
        for (const c of activeContacts(loserId)) {
          const dup = activeContacts(survivorId).find((cc) => contactKey(cc) === contactKey(c));
          if (dup) {
            // Duplicata em A: item de B é soft-delete no grupo Merge.
            softDeleteContact(c, "Merge", mergeGroupId, operationId, createdAt);
          } else {
            db.prepare(`UPDATE Contacts SET PersonId = ?, IsPrimary = 0 WHERE Id = ?`).run(survivorId, c.Id);
            logAudit({
              operationId, operation: "Update", origin: null, personId: c.PersonId,
              tableName: "Contacts", recordId: c.Id, fieldName: "Pessoa", oldValue: loserId, newValue: survivorId, createdAt,
            });
          }
        }
        // 2. Endereços ativos do perdedor (B) movem para o sobrevivente (A), com dedup exato.
        for (const a of activeAddresses(loserId)) {
          const dup = activeAddresses(survivorId).find((aa) => addressKey(aa) === addressKey(a));
          if (dup) {
            softDeleteAddress(a, "Merge", mergeGroupId, operationId, createdAt);
          } else {
            db.prepare(`UPDATE Addresses SET PersonId = ?, IsPrimary = 0 WHERE Id = ?`).run(survivorId, a.Id);
            logAudit({
              operationId, operation: "Update", origin: null, personId: a.PersonId,
              tableName: "Addresses", recordId: a.Id, fieldName: "Pessoa", oldValue: loserId, newValue: survivorId, createdAt,
            });
          }
        }
        // 3. Vínculos ativos do perdedor (pares de linhas por PairId): nenhum pode
        //    ficar apontando para o perdedor depois da fusão.
        const loserPairRows = db
          .prepare(`SELECT * FROM PersonLinks WHERE IsDeleted = 0 AND (PersonId = ? OR OtherPersonId = ?) ORDER BY Id ASC`)
          .all(loserId, loserId) as unknown as PersonLinkRow[];
        const loserPairs = new Map<string, PersonLinkRow[]>();
        for (const r of loserPairRows) {
          const arr = loserPairs.get(r.PairId) ?? [];
          arr.push(r);
          loserPairs.set(r.PairId, arr);
        }
        for (const rows of loserPairs.values()) {
          const loserRow = rows.find((r) => r.PersonId === loserId);
          const mirrorRow = rows.find((r) => r.PersonId !== loserId);
          const otherId = loserRow ? loserRow.OtherPersonId : mirrorRow!.PersonId;
          if (otherId === survivorId || survivorHasLinkWith(otherId)) {
            // (a) X é o sobrevivente, ou (b) o sobrevivente já tem vínculo ativo
            // com X: as linhas ativas do par do perdedor recebem soft delete
            // "Merge"; o vínculo existente do sobrevivente fica intacto.
            for (const r of rows) softDeleteLinkRow(r, "Merge", mergeGroupId, operationId, createdAt);
          } else {
            // (c) Par transferido: linha do perdedor passa a ser do sobrevivente
            // e a espelho passa a apontar para o sobrevivente. Tipo, observação
            // e PairId não mudam; PairKey é recalculada nas duas linhas.
            for (const r of rows) {
              const isLoserRow = r.PersonId === loserId;
              const newPersonId = isLoserRow ? survivorId : r.PersonId;
              const newOtherId = isLoserRow ? r.OtherPersonId : survivorId;
              db.prepare(`UPDATE PersonLinks SET PersonId = ?, OtherPersonId = ?, PairKey = ? WHERE Id = ?`)
                .run(newPersonId, newOtherId, pairKeyFor(newPersonId, newOtherId), r.Id);
              logAudit({
                operationId, operation: "Update", origin: null, personId: r.PersonId,
                tableName: "PersonLinks", recordId: r.Id, fieldName: "Pessoa", oldValue: loserId, newValue: survivorId, createdAt,
              });
            }
          }
        }
        // 4. Anexos ativos do perdedor movem para o sobrevivente (cópia física
        //    já feita; auditoria igual à dos contatos).
        for (const att of loserAttachments) {
          db.prepare(`UPDATE PersonAttachments SET PersonId = ? WHERE Id = ?`).run(survivorId, att.Id);
          logAudit({
            operationId, operation: "Update", origin: null, personId: att.PersonId,
            tableName: "PersonAttachments", recordId: att.Id, fieldName: "Pessoa", oldValue: loserId, newValue: survivorId, createdAt,
          });
        }
        // 5. Participações em grupos passam para o sobrevivente, sem repetir.
        moveMemberships(loserId, survivorId, operationId, createdAt);
        moveFollowupsToPerson(loserId, survivorId, operationId, createdAt);
        ensurePrimary(survivorId, operationId, createdAt);
        // 6. Soft-delete do perdedor (B) com origem Merge (CPF fica reservado).
        const loserRow = getPerson(loserId)!;
        db.prepare(`UPDATE Persons SET IsDeleted = 1, DeleteOrigin = 'Merge', CascadeGroupId = ? WHERE Id = ?`)
          .run(mergeGroupId, loserId);
        logAudit({
          operationId, operation: "Delete", origin: "Merge", personId: loserId,
          tableName: "Persons", recordId: loserId, fieldName: "IsDeleted", oldValue: 0, newValue: 1, createdAt,
        });
        logAudit({
          operationId, operation: "Update", origin: "Merge", personId: loserId,
          tableName: "Persons", recordId: loserId, fieldName: "Fusão",
          oldValue: `${loserRow.Name} (${loserRow.Cpf})`,
          newValue: `${survivor.Name} (${survivor.Cpf})`, createdAt,
        });
      });
    } catch (err) {
      // Transação falhou: apaga apenas as cópias feitas; originais intactos.
      for (const p of attachmentCopies) {
        try { fs.unlinkSync(p); } catch { /* cópia já não existe */ }
      }
      throw err;
    }
    // Commit concluído: remove os originais do perdedor (falha é só console.error).
    for (const att of loserAttachments) {
      try { fs.unlinkSync(resolveAttachmentPath(loserId, att.StoredName)); }
      catch (err) { console.error("[anexos] remoção do original após fusão falhou:", err); }
    }
    res.status(201).json({ message: "Fusão concluída com sucesso.", survivorId, loserId });
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/persons
app.post("/api/persons", (req, res) => {
  try {
    const payload = parsePersonPayload(req.body);
    const operationId = randomUUID();
    const createdAt = nowLocalTimestamp();
    const personId = withTransaction(() => {
      checkCpfUnique(payload.cpfDigits);
      const info = db
        .prepare(`INSERT INTO Persons (Name, Cpf, BirthDate, AdditionalInfo, IsDeleted) VALUES (?, ?, ?, ?, 0)`)
        .run(payload.name, payload.cpfDigits, payload.birthDate, payload.additionalInfo);
      const id = Number(info.lastInsertRowid);
      applyPersonPayload(id, payload, operationId, createdAt, true);
      const contactIds: number[] = [];
      for (const c of withPrimary(payload.contacts)) contactIds.push(insertContact(id, c, operationId, createdAt));
      const addressIds: number[] = [];
      for (const a of withPrimary(payload.addresses)) addressIds.push(insertAddress(id, a, operationId, createdAt));
      const primaryContactIdx = payload.contacts.findIndex((c) => c.isPrimary === true);
      if (primaryContactIdx >= 0) setPrimary("Contacts", id, contactIds[primaryContactIdx], operationId, createdAt);
      const primaryAddressIdx = payload.addresses.findIndex((a) => a.isPrimary === true);
      if (primaryAddressIdx >= 0) setPrimary("Addresses", id, addressIds[primaryAddressIdx], operationId, createdAt);
      ensurePrimary(id, operationId, createdAt);
      if (payload.links && payload.links.length > 0) {
        validateLinks(id, payload.links, true);
        for (const l of payload.links) insertLinkPair(id, l, operationId, createdAt);
      }
      return id;
    });
    res.status(201).json(personDetail(personId));
  } catch (err) {
    sendError(res, err);
  }
});

// PUT /api/persons/:id
app.put("/api/persons/:id", (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) throw new HttpError(404, "Pessoa não encontrada.");
    const existing = getActivePerson(id);
    if (!existing) throw new HttpError(404, "Pessoa não encontrada.");
    const payload = parsePersonPayload(req.body);
    const operationId = randomUUID();
    const createdAt = nowLocalTimestamp();
    withTransaction(() => {
      checkCpfUnique(payload.cpfDigits, id);
      const oldContacts = activeContacts(id);
      const oldAddresses = activeAddresses(id);
      const contactById = new Map(oldContacts.map((c) => [c.Id, c]));
      const addressById = new Map(oldAddresses.map((a) => [a.Id, a]));
      for (const c of payload.contacts) {
        if (c.id !== undefined && !contactById.has(c.id)) throw new HttpError(400, "Contato não encontrado para esta pessoa.");
      }
      for (const a of payload.addresses) {
        if (a.id !== undefined && !addressById.has(a.id)) throw new HttpError(400, "Endereço não encontrado para esta pessoa.");
      }
      diffPerson(existing, payload, operationId, createdAt);
      const keptContactIds = new Set<number>();
      let primaryContactId: number | null = null;
      for (const c of payload.contacts) {
        if (c.id !== undefined) {
          keptContactIds.add(c.id);
          diffContact(contactById.get(c.id)!, c, operationId, createdAt);
          if (c.isPrimary === true) primaryContactId = c.id;
        } else {
          const newId = insertContact(id, { ...c, isPrimary: false }, operationId, createdAt);
          if (c.isPrimary === true) primaryContactId = newId;
        }
      }
      for (const oldC of oldContacts) {
        if (!keptContactIds.has(oldC.Id)) softDeleteContact(oldC, "Individual", null, operationId, createdAt);
      }
      if (primaryContactId !== null) setPrimary("Contacts", id, primaryContactId, operationId, createdAt);
      const keptAddressIds = new Set<number>();
      let primaryAddressId: number | null = null;
      for (const a of payload.addresses) {
        if (a.id !== undefined) {
          keptAddressIds.add(a.id);
          diffAddress(addressById.get(a.id)!, a, operationId, createdAt);
          if (a.isPrimary === true) primaryAddressId = a.id;
        } else {
          const newId = insertAddress(id, { ...a, isPrimary: false }, operationId, createdAt);
          if (a.isPrimary === true) primaryAddressId = newId;
        }
      }
      for (const oldA of oldAddresses) {
        if (!keptAddressIds.has(oldA.Id)) softDeleteAddress(oldA, "Individual", null, operationId, createdAt);
      }
      if (primaryAddressId !== null) setPrimary("Addresses", id, primaryAddressId, operationId, createdAt);
      ensurePrimary(id, operationId, createdAt);
      if (payload.links !== undefined) {
        validateLinks(id, payload.links, false);
        const oldLinks = activeLinkRows(id);
        const linkById = new Map(oldLinks.map((r) => [r.Id, r]));
        const keptLinkIds = new Set<number>();
        for (const l of payload.links) {
          if (l.id !== undefined) {
            keptLinkIds.add(l.id);
            applyLinkUpdate(linkById.get(l.id)!, l, operationId, createdAt);
          } else {
            insertLinkPair(id, l, operationId, createdAt);
          }
        }
        for (const oldL of oldLinks) {
          if (!keptLinkIds.has(oldL.Id)) removeLinkPair(oldL, operationId, createdAt);
        }
      }
      // IMP-041a: se estava pendente de conferência, quita ao salvar
      if (existing.ImportedPending === 1) {
        db.prepare(`UPDATE Persons SET ImportedPending = 0, ImportedAt = NULL WHERE Id = ?`).run(id);
        logAudit({
          operationId, operation: "Update", origin: null, personId: id, tableName: "Persons", recordId: id,
          fieldName: "Conferência de importação", oldValue: "Pendente", newValue: "Conferido", createdAt,
        });
      }
    });
    res.json(personDetail(id));
  } catch (err) {
    sendError(res, err);
  }
});

// DELETE /api/persons/:id (soft delete em cascata)
app.delete("/api/persons/:id", (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) throw new HttpError(404, "Pessoa não encontrada.");
    const existing = getActivePerson(id);
    if (!existing) throw new HttpError(404, "Pessoa não encontrada.");
    const operationId = randomUUID();
    const createdAt = nowLocalTimestamp();
    const groupId = randomUUID();
    withTransaction(() => {
      const contacts = activeContacts(id);
      const addresses = activeAddresses(id);
      db.prepare(`UPDATE Persons SET IsDeleted = 1, DeleteOrigin = 'Individual', CascadeGroupId = ? WHERE Id = ?`).run(groupId, id);
      logAudit({
        operationId, operation: "Delete", origin: "Individual", personId: id, tableName: "Persons", recordId: id,
        fieldName: "IsDeleted", oldValue: 0, newValue: 1, createdAt,
      });
      for (const c of contacts) softDeleteContact(c, "Cascade", groupId, operationId, createdAt);
      for (const a of addresses) softDeleteAddress(a, "Cascade", groupId, operationId, createdAt);
      ensurePrimary(id, operationId, createdAt);
      const links = db.prepare(`SELECT * FROM PersonLinks WHERE IsDeleted = 0 AND (PersonId = ? OR OtherPersonId = ?) ORDER BY Id ASC`).all(id, id) as unknown as PersonLinkRow[];
      for (const l of links) softDeleteLinkRow(l, "Cascade", groupId, operationId, createdAt);
      /* MT-07: anexos entram na cascata como soft delete — arquivo preservado p/ restore total. */
      for (const att of activeAttachmentRows(id)) softDeleteAttachment(att, "Cascade", groupId, operationId, createdAt);
    });
    res.json({ message: "Pessoa excluída com sucesso.", id });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/backups
app.get("/api/backups", (_req, res) => {
  try {
    res.json({ items: listBackups(), startupError });
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/backups
app.post("/api/backups", (_req, res) => {
  try {
    const item = createBackupSnapshot();
    res.status(201).json(item);
  } catch (err) {
    console.error(err);
    sendError(res, new HttpError(500, "Não foi possível fazer a cópia de segurança."));
  }
});

// GET /api/export
app.get("/api/export", (_req, res) => {
  try {
    const persons = db.prepare(`SELECT * FROM Persons ORDER BY Id ASC`).all() as unknown as PersonRow[];
    const contacts = db.prepare(`SELECT * FROM Contacts ORDER BY Id ASC`).all() as unknown as ContactRow[];
    const addresses = db.prepare(`SELECT * FROM Addresses ORDER BY Id ASC`).all() as unknown as AddressRow[];
    const links = db.prepare(`SELECT * FROM PersonLinks ORDER BY Id ASC`).all() as unknown as PersonLinkRow[];
    const auditLogs = db.prepare(`SELECT * FROM AuditLogs ORDER BY Id ASC`).all() as unknown as AuditRow[];
    const contactsByPerson = new Map<number, ContactRow[]>();
    for (const c of contacts) {
      const arr = contactsByPerson.get(c.PersonId) ?? [];
      arr.push(c);
      contactsByPerson.set(c.PersonId, arr);
    }
    const addressesByPerson = new Map<number, AddressRow[]>();
    for (const a of addresses) {
      const arr = addressesByPerson.get(a.PersonId) ?? [];
      arr.push(a);
      addressesByPerson.set(a.PersonId, arr);
    }
    const linksByPerson = new Map<number, PersonLinkRow[]>();
    for (const l of links) {
      const arr = linksByPerson.get(l.PersonId) ?? [];
      arr.push(l);
      linksByPerson.set(l.PersonId, arr);
    }
    const groups = db.prepare(`SELECT * FROM Groups ORDER BY Id ASC`).all() as Array<{ Id: number; Name: string; Description: string | null; CreatedAt: string; IsDeleted: number }>;
    const members = db.prepare(`SELECT GroupId, PersonId, AddedAt FROM GroupMembers ORDER BY GroupId, PersonId`).all() as Array<{ GroupId: number; PersonId: number; AddedAt: string }>;
    const membersByGroup = new Map<number, Array<{ personId: number; addedAt: string }>>();
    for (const m of members) {
      const arr = membersByGroup.get(m.GroupId) ?? [];
      arr.push({ personId: m.PersonId, addedAt: m.AddedAt });
      membersByGroup.set(m.GroupId, arr);
    }
    const ignored = db.prepare(`SELECT Kind, PersonId, Fingerprint, IgnoredAt FROM IgnoredPending ORDER BY Kind, PersonId, Fingerprint`).all() as Array<{ Kind: string; PersonId: number; Fingerprint: string; IgnoredAt: string }>;
    const payload = {
      exportedAt: new Date().toISOString(),
      groups: groups.map((g) => ({
        id: g.Id, name: g.Name, description: g.Description, createdAt: g.CreatedAt, isDeleted: g.IsDeleted === 1,
        members: membersByGroup.get(g.Id) ?? [],
      })),
      followups: (db.prepare(`SELECT Id, PersonId, Title, Notes, Status, DueDate, CreatedAt, UpdatedAt, DoneAt, IsDeleted FROM Followups ORDER BY Id`).all() as Array<{ Id: number; PersonId: number; Title: string; Notes: string | null; Status: string; DueDate: string | null; CreatedAt: string; UpdatedAt: string; DoneAt: string | null; IsDeleted: number }>).map((f) => ({
        id: f.Id, personId: f.PersonId, title: f.Title, notes: f.Notes, status: f.Status, dueDate: f.DueDate,
        createdAt: f.CreatedAt, updatedAt: f.UpdatedAt, doneAt: f.DoneAt, isDeleted: f.IsDeleted === 1,
      })),
      ignoredPending: ignored.map((i) => ({ kind: i.Kind, personId: i.PersonId, fingerprint: i.Fingerprint, ignoredAt: i.IgnoredAt })),
      persons: persons.map((p) => ({
        id: p.Id,
        name: p.Name,
        cpf: p.Cpf,
        birthDate: p.BirthDate,
        additionalInfo: p.AdditionalInfo,
        isDeleted: p.IsDeleted === 1,
        deleteOrigin: p.DeleteOrigin,
        cascadeGroupId: p.CascadeGroupId,
        contacts: (contactsByPerson.get(p.Id) ?? []).map((c) => ({
          id: c.Id,
          type: c.Type,
          formattedValue: c.FormattedValue,
          digitsValue: c.DigitsValue,
          isDeleted: c.IsDeleted === 1,
          deleteOrigin: c.DeleteOrigin,
          cascadeGroupId: c.CascadeGroupId,
        })),
        addresses: (addressesByPerson.get(p.Id) ?? []).map((a) => ({
          id: a.Id,
          zipCode: a.ZipCode,
          street: a.Street,
          number: a.Number,
          complement: a.Complement,
          neighborhood: a.Neighborhood,
          city: a.City,
          state: a.State,
          isDeleted: a.IsDeleted === 1,
          deleteOrigin: a.DeleteOrigin,
          cascadeGroupId: a.CascadeGroupId,
        })),
        links: (linksByPerson.get(p.Id) ?? []).map((l) => ({
          id: l.Id,
          pairId: l.PairId,
          pairKey: l.PairKey,
          otherPersonId: l.OtherPersonId,
          type: l.Type,
          observation: l.Observation,
          isDeleted: l.IsDeleted === 1,
          deleteOrigin: l.DeleteOrigin,
          cascadeGroupId: l.CascadeGroupId,
        })),
      })),
      auditLogs: auditLogs.map((r) => ({
        id: r.Id,
        operationId: r.OperationId,
        operation: r.Operation,
        origin: r.Origin,
        personId: r.PersonId,
        tableName: r.TableName,
        recordId: r.RecordId,
        fieldName: r.FieldName,
        oldValue: r.OldValue,
        newValue: r.NewValue,
        createdAt: r.CreatedAt,
      })),
    };
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", "attachment; filename=\"cadastro-exportacao.json\"");
    res.send(JSON.stringify(payload, null, 2));
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/export/:kind?search= -> CSV das pessoas filtradas (pessoas, contatos ou enderecos)
app.get("/api/export/:kind", (req, res) => {
  try {
    const rawKind = req.params.kind;
    if (rawKind !== "pessoas" && rawKind !== "contatos" && rawKind !== "enderecos") {
      throw new HttpError(400, "Tipo de exportação inválido.");
    }
    const kind = rawKind;
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const ids = filterPersons(search).map((r) => r.Id);
    const csv = buildExportCsv(kind, db, ids);
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
    logAudit({
      operationId: randomUUID(),
      operation: "Insert",
      origin: null,
      personId: null,
      tableName: "Export",
      recordId: 0,
      fieldName: "Export",
      oldValue: null,
      newValue: `${kind}:${ids.length}:${search}`,
      createdAt: nowLocalTimestamp(),
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${kind}_${stamp}.csv"`);
    res.send(csv);
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/backups/restore
app.post("/api/backups/restore", (req, res) => {
  const fileName = (req.body as { fileName?: unknown } | undefined)?.fileName;
  const snapshotPath = resolveBackupPath(fileName);
  if (!snapshotPath || typeof fileName !== "string") {
    res.status(400).json({ message: "Cópia de segurança inválida." });
    return;
  }
  try {
    createPreRestoreSnapshot();
  } catch (err) {
    console.error(err);
    sendError(res, new HttpError(500, "Não foi possível fazer a cópia de segurança."));
    return;
  }
  let closed = false;
  try {
    db.close();
    closed = true;
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Não foi possível restaurar a cópia de segurança." });
    return;
  }
  try {
    fs.copyFileSync(snapshotPath, dbPath);
  } catch (err) {
    console.error(`Falha ao restaurar a cópia ${fileName} após fechar o banco: ${String(err)} — reabra com npm start`);
    process.exitCode = 1;
    setTimeout(() => process.exit(1), 400);
    return;
  }
  res.json({ restoring: true });
  const restart = shouldAutoRestart(process.argv[1]);
  if (restart) {
    /* Spawn tardio dentro da janela de ~400ms, ainda antes de sair: dar tempo de o
       node filho subir os módulos e só então tentar o listen — com spawn imediato ele
       nascia e morria em EADDRINUSE antes de este processo liberar a porta (sonda 3937). */
    setTimeout(() => {
      try {
        spawnRestart();
      } catch (err) {
        console.error(`Falha ao reiniciar após restaurar a cópia ${fileName}: ${String(err)} — reabra com npm start`);
      }
    }, 300);
  }
  setTimeout(() => process.exit(0), 400);
});

// GET /api/audit
app.get("/api/audit", (_req, res) => {
  try {
    const rows = db.prepare(`SELECT * FROM AuditLogs ORDER BY Id DESC`).all() as unknown as AuditRow[];
    res.json(rows.map((r) => ({
      id: r.Id,
      operationId: r.OperationId,
      operation: r.Operation,
      origin: r.Origin,
      personId: r.PersonId,
      tableName: r.TableName,
      recordId: r.RecordId,
      fieldName: r.FieldName,
      oldValue: r.OldValue,
      newValue: r.NewValue,
      createdAt: r.CreatedAt,
    })));
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/restores/persons
app.get("/api/restores/persons", (_req, res) => {
  try {
    const rows = db.prepare(`SELECT * FROM Persons WHERE IsDeleted = 1 ORDER BY Id ASC`).all() as unknown as PersonRow[];
    res.json(rows.map((p) => ({ ...personToApi(p), cascadeGroupId: p.CascadeGroupId, cascadeItems: cascadeRestoreLabels(p) })));
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/restores/items
app.get("/api/restores/items", (_req, res) => {
  try {
    const contacts = db.prepare(
      `SELECT c.*, p.Name AS PersonName, p.Cpf AS PersonCpf FROM Contacts c JOIN Persons p ON p.Id = c.PersonId
       WHERE c.IsDeleted = 1 AND c.DeleteOrigin = 'Individual' AND p.IsDeleted = 0 ORDER BY c.Id ASC`,
    ).all() as unknown as Array<ContactRow & { PersonName: string; PersonCpf: string }>;
    const addresses = db.prepare(
      `SELECT a.*, p.Name AS PersonName, p.Cpf AS PersonCpf FROM Addresses a JOIN Persons p ON p.Id = a.PersonId
       WHERE a.IsDeleted = 1 AND a.DeleteOrigin = 'Individual' AND p.IsDeleted = 0 ORDER BY a.Id ASC`,
    ).all() as unknown as Array<AddressRow & { PersonName: string; PersonCpf: string }>;
    const links = db.prepare(
      `SELECT l.*, p.Name AS PersonName, p.Cpf AS PersonCpf, o.Name AS OtherPersonName FROM PersonLinks l
       JOIN Persons p ON p.Id = l.PersonId JOIN Persons o ON o.Id = l.OtherPersonId
       WHERE l.IsDeleted = 1 AND l.DeleteOrigin = 'Individual' AND p.IsDeleted = 0 AND o.IsDeleted = 0 ORDER BY l.Id ASC`,
    ).all() as unknown as Array<PersonLinkRow & { PersonName: string; PersonCpf: string; OtherPersonName: string }>;
    const items: unknown[] = [
      ...contacts.map((c) => ({
        kind: "contacts", tableName: "Contacts", id: c.Id, personId: c.PersonId,
        personName: c.PersonName, personCpf: maskCpf(c.PersonCpf),
        label: contactRestoreLabel(c),
        type: c.Type, value: c.FormattedValue, formattedValue: c.FormattedValue, digitsValue: c.DigitsValue,
      })),
      ...addresses.map((a) => ({
        kind: "addresses", tableName: "Addresses", id: a.Id, personId: a.PersonId,
        personName: a.PersonName, personCpf: maskCpf(a.PersonCpf),
        label: addressRestoreLabel(a),
        zipCode: a.ZipCode, street: a.Street, number: a.Number, complement: a.Complement,
        neighborhood: a.Neighborhood, city: a.City, state: a.State,
      })),
      ...links.map((l) => ({
        kind: "links", tableName: "PersonLinks", id: l.Id, pairId: l.PairId, personId: l.PersonId,
        personName: l.PersonName, personCpf: maskCpf(l.PersonCpf),
        label: `${l.PersonName} — Vínculo: ${l.OtherPersonName} (${linkLabelPt(l.Type)})`,
        type: l.Type, otherPersonId: l.OtherPersonId, otherPersonName: l.OtherPersonName, observation: l.Observation,
      })),
    ];
    res.json(items);
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/persons/:id/restore-total
app.post("/api/persons/:id/restore-total", (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) throw new HttpError(404, "Pessoa não encontrada.");
    const existing = getPerson(id);
    if (!existing) throw new HttpError(404, "Pessoa não encontrada.");
    if (existing.IsDeleted === 0) throw new HttpError(400, "Pessoa não está excluída.");
    const operationId = randomUUID();
    const createdAt = nowLocalTimestamp();
    const groupId = existing.CascadeGroupId;
    withTransaction(() => {
      db.prepare(`UPDATE Persons SET IsDeleted = 0, DeleteOrigin = NULL, CascadeGroupId = NULL WHERE Id = ?`).run(id);
      logAudit({
        operationId, operation: "Restore", origin: "Cascade", personId: id, tableName: "Persons", recordId: id,
        fieldName: "IsDeleted", oldValue: 1, newValue: 0, createdAt,
      });
      const contacts = (groupId
        ? db.prepare(`SELECT * FROM Contacts WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' AND CascadeGroupId = ? ORDER BY Id ASC`).all(id, groupId)
        : db.prepare(`SELECT * FROM Contacts WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' ORDER BY Id ASC`).all(id)) as unknown as ContactRow[];
      for (const c of contacts) {
        db.prepare(`UPDATE Contacts SET IsDeleted = 0, DeleteOrigin = NULL, CascadeGroupId = NULL WHERE Id = ?`).run(c.Id);
        logAudit({
          operationId, operation: "Restore", origin: "Cascade", personId: id, tableName: "Contacts", recordId: c.Id,
          fieldName: "IsDeleted", oldValue: 1, newValue: 0, createdAt,
        });
      }
      const addresses = (groupId
        ? db.prepare(`SELECT * FROM Addresses WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' AND CascadeGroupId = ? ORDER BY Id ASC`).all(id, groupId)
        : db.prepare(`SELECT * FROM Addresses WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' ORDER BY Id ASC`).all(id)) as unknown as AddressRow[];
      for (const a of addresses) {
        db.prepare(`UPDATE Addresses SET IsDeleted = 0, DeleteOrigin = NULL, CascadeGroupId = NULL WHERE Id = ?`).run(a.Id);
        logAudit({
          operationId, operation: "Restore", origin: "Cascade", personId: id, tableName: "Addresses", recordId: a.Id,
          fieldName: "IsDeleted", oldValue: 1, newValue: 0, createdAt,
        });
      }
      ensurePrimary(id, operationId, createdAt);
      const cascadeLinks = (groupId
        ? db.prepare(`SELECT * FROM PersonLinks WHERE IsDeleted = 1 AND DeleteOrigin = 'Cascade' AND CascadeGroupId = ? ORDER BY Id ASC`).all(groupId)
        : db.prepare(`SELECT * FROM PersonLinks WHERE IsDeleted = 1 AND DeleteOrigin = 'Cascade' AND (PersonId = ? OR OtherPersonId = ?) ORDER BY Id ASC`).all(id, id)) as unknown as PersonLinkRow[];
      /* IMP-064: vínculo com pessoa ainda excluída não volta agora; passa para a cascata dela e volta com ela. */
      const links = cascadeLinks.filter((l) => {
        const other = getPerson(l.PersonId === id ? l.OtherPersonId : l.PersonId)!;
        if (other.IsDeleted === 0) return true;
        db.prepare(`UPDATE PersonLinks SET CascadeGroupId = ? WHERE Id = ?`).run(other.CascadeGroupId, l.Id);
        return false;
      });
      for (const pk of new Set(links.map((l) => l.PairKey))) {
        const conflict = db.prepare(`SELECT Id FROM PersonLinks WHERE PairKey = ? AND IsDeleted = 0`).get(pk) as unknown as { Id: number } | undefined;
        if (conflict) {
          const sample = links.find((l) => l.PairKey === pk)!;
          const other = getPerson(sample.OtherPersonId);
          throw new HttpError(400, other ? `"${other.Name}" já está vinculada a esta pessoa.` : "Vínculo já existe para este par.");
        }
      }
      for (const l of links) {
        db.prepare(`UPDATE PersonLinks SET IsDeleted = 0, DeleteOrigin = NULL, CascadeGroupId = NULL WHERE Id = ?`).run(l.Id);
        logAudit({
          operationId, operation: "Restore", origin: "Cascade", personId: l.PersonId, tableName: "PersonLinks", recordId: l.Id,
          fieldName: "IsDeleted", oldValue: 1, newValue: 0, createdAt,
        });
      }
      /* MT-07: anexos da mesma cascata voltam (arquivo nunca saiu do disco). */
      const attachments = (groupId
        ? db.prepare(`SELECT * FROM PersonAttachments WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' AND CascadeGroupId = ? ORDER BY Id ASC`).all(id, groupId)
        : db.prepare(`SELECT * FROM PersonAttachments WHERE PersonId = ? AND IsDeleted = 1 AND DeleteOrigin = 'Cascade' ORDER BY Id ASC`).all(id)) as unknown as PersonAttachmentRow[];
      for (const att of attachments) {
        db.prepare(`UPDATE PersonAttachments SET IsDeleted = 0, DeleteOrigin = NULL, CascadeGroupId = NULL WHERE Id = ?`).run(att.Id);
        logAudit({
          operationId, operation: "Restore", origin: "Cascade", personId: id, tableName: "PersonAttachments", recordId: att.Id,
          fieldName: "IsDeleted", oldValue: 1, newValue: 0, createdAt,
        });
      }
    });
    res.json(personDetail(id));
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/restores/items/links/:pairId
app.post("/api/restores/items/links/:pairId", (req, res) => {
  try {
    const pairId = req.params.pairId;
    if (!pairId) throw new HttpError(404, "Item não encontrado para restauração individual.");
    const operationId = randomUUID();
    const createdAt = nowLocalTimestamp();
    const result = withTransaction(() => {
      const rows = pairRows(pairId).filter((r) => r.IsDeleted === 1 && r.DeleteOrigin === "Individual");
      if (rows.length !== 2) throw new HttpError(404, "Item não encontrado para restauração individual.");
      for (const r of rows) {
        const owner = getPerson(r.PersonId);
        const other = getPerson(r.OtherPersonId);
        if (!owner || owner.IsDeleted !== 0 || !other || other.IsDeleted !== 0) {
          throw new HttpError(404, "Item não encontrado para restauração individual.");
        }
        const conflict = db.prepare(`SELECT Id FROM PersonLinks WHERE PairKey = ? AND IsDeleted = 0`).get(r.PairKey) as unknown as { Id: number } | undefined;
        if (conflict) throw new HttpError(400, `"${other.Name}" já está vinculada a esta pessoa.`);
      }
      for (const r of rows) {
        db.prepare(`UPDATE PersonLinks SET IsDeleted = 0, DeleteOrigin = NULL, CascadeGroupId = NULL WHERE Id = ?`).run(r.Id);
        logAudit({
          operationId, operation: "Restore", origin: "Individual", personId: r.PersonId, tableName: "PersonLinks", recordId: r.Id,
          fieldName: "IsDeleted", oldValue: 1, newValue: 0, createdAt,
        });
      }
      return { kind: "links", pairId, id: rows[0].Id, personId: rows[0].PersonId };
    });
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/restores/items/:kind/:id
app.post("/api/restores/items/:kind/:id", (req, res) => {
  try {
    const kind = req.params.kind;
    if (kind !== "contacts" && kind !== "addresses") throw new HttpError(400, "Tipo de item inválido.");
    const id = parseId(req.params.id);
    if (id === null) throw new HttpError(404, "Item não encontrado.");
    const operationId = randomUUID();
    const createdAt = nowLocalTimestamp();
    const result = withTransaction(() => {
      if (kind === "contacts") {
        const row = db.prepare(`SELECT * FROM Contacts WHERE Id = ?`).get(id) as unknown as ContactRow | undefined;
        if (!row || row.IsDeleted !== 1 || row.DeleteOrigin !== "Individual") throw new HttpError(404, "Item não encontrado para restauração individual.");
        const owner = getPerson(row.PersonId);
        if (!owner || owner.IsDeleted !== 0) throw new HttpError(404, "Item não encontrado para restauração individual.");
        db.prepare(`UPDATE Contacts SET IsDeleted = 0, DeleteOrigin = NULL, CascadeGroupId = NULL WHERE Id = ?`).run(id);
        logAudit({
          operationId, operation: "Restore", origin: "Individual", personId: row.PersonId, tableName: "Contacts", recordId: id,
          fieldName: "IsDeleted", oldValue: 1, newValue: 0, createdAt,
        });
        ensurePrimary(row.PersonId, operationId, createdAt);
        const updated = db.prepare(`SELECT * FROM Contacts WHERE Id = ?`).get(id) as unknown as ContactRow;
        return { kind, ...contactToApi(updated), personId: updated.PersonId };
      }
      const row = db.prepare(`SELECT * FROM Addresses WHERE Id = ?`).get(id) as unknown as AddressRow | undefined;
      if (!row || row.IsDeleted !== 1 || row.DeleteOrigin !== "Individual") throw new HttpError(404, "Item não encontrado para restauração individual.");
      const owner = getPerson(row.PersonId);
      if (!owner || owner.IsDeleted !== 0) throw new HttpError(404, "Item não encontrado para restauração individual.");
      db.prepare(`UPDATE Addresses SET IsDeleted = 0, DeleteOrigin = NULL, CascadeGroupId = NULL WHERE Id = ?`).run(id);
      logAudit({
        operationId, operation: "Restore", origin: "Individual", personId: row.PersonId, tableName: "Addresses", recordId: id,
        fieldName: "IsDeleted", oldValue: 1, newValue: 0, createdAt,
      });
      ensurePrimary(row.PersonId, operationId, createdAt);
      const updated = db.prepare(`SELECT * FROM Addresses WHERE Id = ?`).get(id) as unknown as AddressRow;
      return { kind, ...addressToApi(updated), personId: updated.PersonId };
    });
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/import/preview
app.post("/api/import/preview", async (req, res) => {
  try {
    const { peopleCsv, contactsCsv, addressesCsv } = req.body;
    if (!peopleCsv || !contactsCsv || !addressesCsv) {
      throw new HttpError(400, "Os três arquivos CSV são obrigatórios.");
    }
    const result = await importPreview(peopleCsv, contactsCsv, addressesCsv);
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/import/pending
app.get("/api/import/pending", (_req, res) => {
  try {
    const rows = db.prepare(`SELECT * FROM Persons WHERE IsDeleted = 0 AND ImportedPending = 1 ORDER BY Id ASC`).all() as unknown as PersonRow[];
    const pending = rows.map((p) => {
      const match = findDuplicateMatch(p);
      return {
        id: p.Id,
        name: p.Name,
        cpf: maskCpf(p.Cpf),
        birthDate: p.BirthDate,
        importedAt: p.ImportedAt,
        duplicateHint: match ? duplicateHintFor(match) : null,
        duplicateOf: match
          ? { id: match.other.Id, name: match.other.Name, cpf: maskCpf(match.other.Cpf) }
          : null,
      };
    });
    res.json(pending);
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/import/confirm-pending
app.post("/api/import/confirm-pending", (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new HttpError(400, "Ids são obrigatórios.");
    }
    const operationId = randomUUID();
    const createdAt = nowLocalTimestamp();
    let confirmedCount = 0;
    withTransaction(() => {
      for (const id of ids) {
        if (!Number.isInteger(id) || id <= 0) continue;
        const person = getActivePerson(id);
        if (!person || person.ImportedPending !== 1) continue;
        const oldPending = person.ImportedPending;
        const oldImportedAt = person.ImportedAt;
        db.prepare(`UPDATE Persons SET ImportedPending = 0, ImportedAt = NULL WHERE Id = ?`).run(id);
        logAudit({
          operationId, operation: "Update", origin: null, personId: id, tableName: "Persons", recordId: id,
          fieldName: "Conferência de importação", oldValue: "Pendente", newValue: "Conferido", createdAt,
        });
        confirmedCount++;
      }
    });
    res.json({ confirmedCount });
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/import/confirm
app.post("/api/import/confirm", async (req, res) => {
  try {
    const { peopleCsv, contactsCsv, addressesCsv } = req.body;
    if (!peopleCsv || !contactsCsv || !addressesCsv) {
      throw new HttpError(400, "Os três arquivos CSV são obrigatórios.");
    }
    const result = await importConfirm(peopleCsv, contactsCsv, addressesCsv);
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/import/update-isimported
app.post("/api/import/update-isimported", async (req, res) => {
  try {
    const { peopleCsv, cpf, value } = req.body;
    if (!peopleCsv || !cpf) {
      throw new HttpError(400, "Os campos peopleCsv e cpf são obrigatórios.");
    }
    const { updatePeopleCsvIsimported } = await import("./import.js");
    const updatedCsv = updatePeopleCsvIsimported(peopleCsv, cpf, value);
    res.json({ success: true, peopleCsv: updatedCsv });
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/import/confirm-one - importa apenas um registro (recebe payload do registro)
app.post("/api/import/confirm-one", async (req, res) => {
  try {
    const { person } = req.body;
    if (!person || !person.cpf) {
      throw new HttpError(400, "Payload da pessoa (com CPF) é obrigatório.");
    }
    const result = await importConfirmOnePayload(person);
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
});

// Importação por CPF (PLAN D6): sessão em importacoes/<sessionId>/, um registro por vez.
const IMPORT_SESSION_RE = /^[0-9]{8}-[0-9]{6}-[a-z0-9]{4}$/;
const IMPORT_KINDS = ["pessoas", "contatos", "enderecos"] as const;
const IMPORT_REQUIRED_COLUMNS: Record<(typeof IMPORT_KINDS)[number], readonly string[]> = {
  pessoas: ["nome", "cpf", "data_nascimento"],
  contatos: ["cpf", "tipo", "valor"],
  enderecos: ["cpf", "cep"],
};
const IMPORT_KIND_LABELS: Record<(typeof IMPORT_KINDS)[number], string> = {
  pessoas: "pessoas",
  contatos: "contatos",
  enderecos: "endereços",
};

function importSessionDir(id: unknown): string {
  if (typeof id !== "string" || !IMPORT_SESSION_RE.test(id)) throw new HttpError(400, "Sessão de importação inválida.");
  const dir = path.join(process.cwd(), "importacoes", id);
  if (!fs.existsSync(dir)) throw new HttpError(404, "Sessão de importação não encontrada.");
  return dir;
}

function parseLineNumber(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 2) throw new HttpError(400, "Número de linha inválido.");
  return raw;
}

// IMP-056: fila em memória por sessão; operações da mesma sessão rodam em série, sessões diferentes em paralelo.
const importQueues = new Map<string, Promise<unknown>>();
function withImportLock<T>(sessionId: string, fn: () => Promise<T>): Promise<T> {
  const prev = importQueues.get(sessionId) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  importQueues.set(sessionId, tail);
  void tail.then(() => {
    if (importQueues.get(sessionId) === tail) importQueues.delete(sessionId);
  });
  return run;
}

// POST /api/import/sessions -> cria a pasta da sessão
app.post("/api/import/sessions", async (_req, res) => {
  try {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const id = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}-${randomUUID().replace(/-/g, "").slice(0, 4)}`;
    await fs.promises.mkdir(path.join(process.cwd(), "importacoes", id), { recursive: true });
    res.status(201).json({ sessionId: id });
  } catch (err) {
    sendError(res, err);
  }
});

// PUT /api/import/sessions/:id/files/:kind -> corpo cru (CSV) gravado em <kind>.csv
app.put("/api/import/sessions/:id/files/:kind", (req, res) => {
  // A operação segura a fila até o upload terminar (204) ou falhar.
  void withImportLock(req.params.id, () => new Promise<void>((resolve) => {
    res.once("finish", () => resolve());
    res.once("close", () => resolve());
    // Cliente desistiu enquanto esperava na fila: o close já passou, então libera agora.
    if (res.writableEnded || res.destroyed || req.destroyed) { resolve(); return; }
    try {
      const dir = importSessionDir(req.params.id);
      const kind = req.params.kind;
      if (!(IMPORT_KINDS as readonly string[]).includes(kind)) throw new HttpError(400, "Tipo de arquivo inválido.");
      const finalPath = path.join(dir, `${kind}.csv`);
      const partPath = `${finalPath}.part`;
      const MAX_BYTES = 200 * 1024 * 1024;
      const ws = fs.createWriteStream(partPath);
      let received = 0;
      let responded = false;
      const cleanup = () => {
        ws.destroy();
        fs.rm(partPath, { force: true }, () => {});
      };
      const fail = (err: HttpError) => {
        if (responded) return;
        responded = true;
        cleanup();
        sendError(res, err);
      };
      const internalError = () => {
        fail(new HttpError(500, "Não foi possível gravar o arquivo."));
        req.unpipe(ws);
        req.resume();
      };
      // Cliente desconectou ou upload interrompido: descarta o .part, nada é promovido.
      res.on("close", () => {
        if (!responded) {
          responded = true;
          cleanup();
        }
      });
      req.on("aborted", () => {
        if (!responded) {
          responded = true;
          cleanup();
        }
      });
      req.on("error", internalError);
      ws.on("error", internalError);
      req.on("data", (chunk: Buffer) => {
        if (responded) return;
        received += chunk.length;
        if (received > MAX_BYTES) {
          // Para de gravar, responde 413 e drena o restante para o cliente receber a resposta (sem ECONNRESET).
          res.setHeader("Connection", "close");
          req.unpipe(ws);
          fail(new HttpError(413, "Arquivo acima do limite de 200 MB."));
          req.resume();
          return;
        }
        if (!ws.write(chunk)) {
          req.pause();
          ws.once("drain", () => req.resume());
        }
      });
      req.on("end", () => {
        if (!responded) ws.end();
      });
      // Rename só após 'close' (fd fechado); no Windows, rename com fd aberto falha com EPERM/EBUSY.
      let finished = false;
      ws.on("finish", () => {
        finished = true;
      });
      ws.on("close", () => {
        if (responded || !finished) return;
        responded = true;
        void (async () => {
          try {
            await normalizeCsvEncoding(partPath);
            const header = await readCsvHeader(partPath);
            const missing = IMPORT_REQUIRED_COLUMNS[kind as (typeof IMPORT_KINDS)[number]].filter((c) => !header.includes(c));
            if (missing.length > 0) {
              await fs.promises.rm(partPath, { force: true }).catch(() => {});
              if (!res.writableEnded && !res.destroyed) {
                const label = IMPORT_KIND_LABELS[kind as (typeof IMPORT_KINDS)[number]];
                const msg = `O arquivo de ${label} não tem as colunas esperadas. ${missing.length === 1 ? "Falta" : "Faltam"}: ${missing.join(", ")}. Confira se não trocou os arquivos.`;
                sendError(res, new HttpError(400, msg));
              }
              return;
            }
            await fs.promises.rename(partPath, finalPath);
            if (!res.writableEnded && !res.destroyed) res.status(204).end();
          } catch (err) {
            await fs.promises.rm(partPath, { force: true }).catch(() => {});
            if (!res.writableEnded && !res.destroyed) {
              sendError(res, err instanceof CsvEncodingError ? new HttpError(400, err.message) : new HttpError(500, "Não foi possível gravar o arquivo."));
            }
          }
        })();
      });
    } catch (err) {
      sendError(res, err);
    }
  }));
});

// GET /api/import/sessions/:id/next -> próximo registro com IsImported vazio/0
app.get("/api/import/sessions/:id/next", (req, res) => {
  void withImportLock(req.params.id, async () => {
    try {
      const dir = importSessionDir(req.params.id);
      if (!fs.existsSync(path.join(dir, "pessoas.csv"))) throw new HttpError(400, "Envie o arquivo de pessoas antes.");
      const record = await nextPending(dir);
      res.json(record ? { done: false, record } : { done: true });
    } catch (err) {
      sendError(res, err);
    }
  });
});

// GET /api/import/sessions/:id/orphans -> contatos e endereços cujo CPF não está em pessoas.csv
// Na fila fica só a cópia de pessoas.csv; a varredura lê a cópia fora dela, para não segurar a importação.
app.get("/api/import/sessions/:id/orphans", (req, res) => {
  void withImportLock(req.params.id, async () => {
    const dir = importSessionDir(req.params.id);
    const peopleSrc = path.join(dir, "pessoas.csv");
    if (!fs.existsSync(peopleSrc)) throw new HttpError(400, "Envie o arquivo de pessoas antes.");
    const peopleCopy = path.join(dir, `pessoas.${randomUUID()}.tmp`);
    await fs.promises.copyFile(peopleSrc, peopleCopy);
    return { dir, peopleCopy };
  }).then(async ({ dir, peopleCopy }) => {
    try {
      res.json(await listOrphans(dir, peopleCopy));
    } finally {
      await fs.promises.rm(peopleCopy, { force: true }).catch(() => {});
    }
  }).catch((err) => {
    sendError(res, err);
  });
});

// POST /api/import/sessions/:id/confirm -> grava a pessoa como pendente de conferência
app.post("/api/import/sessions/:id/confirm", (req, res) => {
  void withImportLock(req.params.id, async () => {
    try {
      const dir = importSessionDir(req.params.id);
      const lineNumber = parseLineNumber(req.body?.lineNumber);
      const canonical = parsePersonPayload(req.body?.person);
      // Linha já importada, pulada ou inexistente: recusa antes de gravar (evita importar duas vezes).
      if ((await lineState(dir, lineNumber)) !== 0) throw new HttpError(409, "Este registro já foi importado ou pulado.");
      const operationId = randomUUID();
      const createdAt = nowLocalTimestamp();
      const personId = withTransaction(() => {
        checkCpfUnique(canonical.cpfDigits);
        const info = db
          .prepare(`INSERT INTO Persons (Name, Cpf, BirthDate, AdditionalInfo, IsDeleted, ImportedPending, ImportedAt) VALUES (?, ?, ?, ?, 0, 1, ?)`)
          .run(canonical.name, canonical.cpfDigits, canonical.birthDate, canonical.additionalInfo, createdAt);
        const id = Number(info.lastInsertRowid);
        applyPersonPayload(id, canonical, operationId, createdAt, true);
        for (const c of withPrimary(canonical.contacts)) insertContact(id, c, operationId, createdAt);
        for (const a of withPrimary(canonical.addresses)) insertAddress(id, a, operationId, createdAt);
        ensurePrimary(id, operationId, createdAt);
        return id;
      });
      try {
        await markImported(dir, lineNumber, 1);
      } catch {
        // O arquivo não aceitou a marca (bloqueado, disco): desfaz a gravação para a linha não ficar presa
        // como pendente com o CPF já cadastrado. A operação é nova, então apagar por OperationId é exato.
        withTransaction(() => {
          // Só os filhos que esta operação criou (pela própria auditoria), nunca outros da mesma pessoa.
          for (const table of ["Contacts", "Addresses"] as const) {
            db.prepare(`DELETE FROM ${table} WHERE PersonId = ? AND Id IN (SELECT RecordId FROM AuditLogs WHERE OperationId = ? AND TableName = ?)`).run(personId, operationId, table);
          }
          db.prepare(`DELETE FROM AuditLogs WHERE OperationId = ?`).run(operationId);
          db.prepare(`DELETE FROM Persons WHERE Id = ?`).run(personId);
        });
        throw new HttpError(500, "Não foi possível marcar o registro no arquivo; nada foi gravado. Feche o arquivo se estiver aberto e tente de novo.");
      }
      res.status(201).json({ personId });
    } catch (err) {
      sendError(res, err);
    }
  });
});

// POST /api/import/sessions/:id/skip -> marca o registro como ignorado (IsImported=2)
app.post("/api/import/sessions/:id/skip", (req, res) => {
  void withImportLock(req.params.id, async () => {
    try {
      const dir = importSessionDir(req.params.id);
      const lineNumber = parseLineNumber(req.body?.lineNumber);
      await markImported(dir, lineNumber, 2);
      res.status(204).end();
    } catch (err) {
      sendError(res, err);
    }
  });
});

// POST /api/import/sessions/:id/reopen -> reabre registros pulados (IsImported de 2 para 0)
app.post("/api/import/sessions/:id/reopen", (req, res) => {
  void withImportLock(req.params.id, async () => {
    try {
      const dir = importSessionDir(req.params.id);
      const { lineNumbers } = req.body ?? {};
      if (!Array.isArray(lineNumbers) || lineNumbers.length === 0) {
        throw new HttpError(400, "Informe os números das linhas a reabrir.");
      }
      lineNumbers.forEach(parseLineNumber);
      const reopened = await reopenSkipped(dir, lineNumbers);
      res.status(200).json({ reopened });
    } catch (err) {
      sendError(res, err);
    }
  });
});

// JSON parse errors -> 400 {message}
initGroups();
initPending();
initFollowups();
registerGroupRoutes(app, sendError);
registerFollowupRoutes(app, sendError);
registerPendingRoutes(app, sendError);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof SyntaxError) {
    res.status(400).json({ message: "JSON inválido." });
    return;
  }
  sendError(res, err);
});

// Static client (dist) + SPA fallback; /api 404 JSON
const distPath = path.join(process.cwd(), "dist");
app.use(express.static(distPath));
app.use((req, res) => {
  if (req.path.startsWith("/api")) {
    res.status(404).json({ message: "Recurso não encontrado." });
    return;
  }
  if (req.method === "GET") {
    const indexHtml = path.join(distPath, "index.html");
    if (fs.existsSync(indexHtml)) {
      res.sendFile(indexHtml);
      return;
    }
  }
  res.status(404).json({ message: "Recurso não encontrado." });
});

/* IMP-039: snapshot automático a cada abertura; falha não derruba o servidor. */
try {
  createBackupSnapshot();
} catch (err) {
  startupError = "A cópia automática de hoje não foi gravada; sua única cópia é o banco atual.";
  console.error(`[backup] snapshot de abertura falhou: ${String(err)}`);
}

const portEnv = Number(process.env.PORT ?? 3001);
const port = Number.isInteger(portEnv) && portEnv > 0 ? portEnv : 3001;
app.listen(port, "127.0.0.1", () => {
  console.log(`API listening on http://127.0.0.1:${port}`);
});
