import express from "express";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  db,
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
  type PersonRow,
  type ContactRow,
  type AddressRow,
  type AuditRow,
} from "./db.js";
import {
  HttpError,
  normalizeText,
  parsePersonPayload,
  type CanonicalContact,
  type CanonicalAddress,
  type CanonicalPerson,
} from "./validation.js";

const app = express();
app.use(express.json());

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

function checkCpfUnique(cpfDigits: string, excludeId?: number): void {
  const row = db.prepare(`SELECT Id FROM Persons WHERE Cpf = ?`).get(cpfDigits) as unknown as { Id: number } | undefined;
  if (row && row.Id !== excludeId) throw new HttpError(409, "CPF já cadastrado.");
}

function auditInsertFields(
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

function insertContact(personId: number, c: CanonicalContact, operationId: string, createdAt: string): number {
  const info = db
    .prepare(`INSERT INTO Contacts (PersonId, Type, FormattedValue, DigitsValue, IsDeleted, DeleteOrigin, CascadeGroupId) VALUES (?, ?, ?, ?, 0, NULL, NULL)`)
    .run(personId, c.type, c.formattedValue, c.digitsValue);
  const id = Number(info.lastInsertRowid);
  auditInsertFields(operationId, createdAt, personId, "Contacts", id, [
    ["Type", c.type],
    ["FormattedValue", c.formattedValue],
    ["DigitsValue", c.digitsValue],
  ]);
  return id;
}

function insertAddress(personId: number, a: CanonicalAddress, operationId: string, createdAt: string): number {
  const info = db
    .prepare(
      `INSERT INTO Addresses (PersonId, ZipCode, Street, Number, Complement, Neighborhood, City, State, IsDeleted, DeleteOrigin, CascadeGroupId)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL)`,
    )
    .run(personId, a.zipCode, a.street, a.number, a.complement, a.neighborhood, a.city, a.state);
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

function softDeleteContact(c: ContactRow, origin: "Individual" | "Cascade", groupId: string | null, operationId: string, createdAt: string): void {
  db.prepare(`UPDATE Contacts SET IsDeleted = 1, DeleteOrigin = ?, CascadeGroupId = ? WHERE Id = ?`).run(origin, groupId, c.Id);
  logAudit({
    operationId, operation: "Delete", origin, personId: c.PersonId, tableName: "Contacts", recordId: c.Id,
    fieldName: "IsDeleted", oldValue: 0, newValue: 1, createdAt,
  });
}

function softDeleteAddress(a: AddressRow, origin: "Individual" | "Cascade", groupId: string | null, operationId: string, createdAt: string): void {
  db.prepare(`UPDATE Addresses SET IsDeleted = 1, DeleteOrigin = ?, CascadeGroupId = ? WHERE Id = ?`).run(origin, groupId, a.Id);
  logAudit({
    operationId, operation: "Delete", origin, personId: a.PersonId, tableName: "Addresses", recordId: a.Id,
    fieldName: "IsDeleted", oldValue: 0, newValue: 1, createdAt,
  });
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
  return [
    ...contacts.map((c) => ({ label: contactRestoreLabel(c) })),
    ...addresses.map((a) => ({ label: `Endereço: ${addressRestoreLabel(a)}` })),
  ];
}

function applyPersonPayload(personId: number, payload: CanonicalPerson, operationId: string, createdAt: string, isInsert: boolean): void {
  if (isInsert) {
    auditInsertFields(operationId, createdAt, personId, "Persons", personId, [
      ["Name", payload.name],
      ["Cpf", payload.cpfDigits],
      ["BirthDate", payload.birthDate],
      ["AdditionalInfo", payload.additionalInfo],
    ]);
  }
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

// GET /api/persons?search=&page=1
app.get("/api/persons", (req, res) => {
  try {
    const searchRaw = typeof req.query.search === "string" ? req.query.search : "";
    const pageRaw = Number(req.query.page ?? 1);
    const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
    const pageSize = 10;
    const rows = db.prepare(`SELECT Id, Name, Cpf, BirthDate FROM Persons WHERE IsDeleted = 0`).all() as unknown as Array<{
      Id: number; Name: string; Cpf: string; BirthDate: string;
    }>;
    const needleNorm = normalizeText(searchRaw);
    const needleDigits = searchRaw.replace(/\D/g, "");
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
    const total = filtered.length;
    const slice = filtered.slice((page - 1) * pageSize, page * pageSize);
    res.json({
      total,
      page,
      pageSize,
      items: slice.map((r) => ({ id: r.Id, name: r.Name, cpf: maskCpf(r.Cpf), birthDate: r.BirthDate })),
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
      for (const c of payload.contacts) insertContact(id, c, operationId, createdAt);
      for (const a of payload.addresses) insertAddress(id, a, operationId, createdAt);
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
      for (const c of payload.contacts) {
        if (c.id !== undefined) {
          keptContactIds.add(c.id);
          diffContact(contactById.get(c.id)!, c, operationId, createdAt);
        } else {
          insertContact(id, c, operationId, createdAt);
        }
      }
      for (const oldC of oldContacts) {
        if (!keptContactIds.has(oldC.Id)) softDeleteContact(oldC, "Individual", null, operationId, createdAt);
      }
      const keptAddressIds = new Set<number>();
      for (const a of payload.addresses) {
        if (a.id !== undefined) {
          keptAddressIds.add(a.id);
          diffAddress(addressById.get(a.id)!, a, operationId, createdAt);
        } else {
          insertAddress(id, a, operationId, createdAt);
        }
      }
      for (const oldA of oldAddresses) {
        if (!keptAddressIds.has(oldA.Id)) softDeleteAddress(oldA, "Individual", null, operationId, createdAt);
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
    });
    res.json({ message: "Pessoa excluída com sucesso.", id });
  } catch (err) {
    sendError(res, err);
  }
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
    });
    res.json(personDetail(id));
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
      const updated = db.prepare(`SELECT * FROM Addresses WHERE Id = ?`).get(id) as unknown as AddressRow;
      return { kind, ...addressToApi(updated), personId: updated.PersonId };
    });
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
});

// JSON parse errors -> 400 {message}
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

const portEnv = Number(process.env.PORT ?? 3001);
const port = Number.isInteger(portEnv) && portEnv > 0 ? portEnv : 3001;
app.listen(port, "127.0.0.1", () => {
  console.log(`API listening on http://127.0.0.1:${port}`);
});
