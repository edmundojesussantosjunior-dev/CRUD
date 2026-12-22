import type { DatabaseSync } from "node:sqlite";
import { isoToBr, maskCpf } from "./db.js";

const BLOCK_SIZE = 500;
const CONTACT_TYPE_LABELS: Record<string, string> = {
  CellPhone: "celular",
  LandlinePhone: "telefone",
  Email: "email",
  Other: "outro",
};

interface PersonExportRow {
  Id: number;
  Name: string;
  Cpf: string;
  BirthDate: string;
  AdditionalInfo: string | null;
}

interface ContactExportRow {
  PersonId: number;
  Cpf: string;
  Type: string;
  FormattedValue: string;
  IsPrimary: number;
}

interface AddressExportRow {
  PersonId: number;
  Cpf: string;
  ZipCode: string;
  Number: string;
  Complement: string | null;
  Street: string;
  Neighborhood: string;
  City: string;
  State: string;
  IsPrimary: number;
}

export function csvCell(v: string): string {
  let out = v;
  if (/^[=+\-@]/.test(out)) out = `'${out}`;
  if (/[;"\r\n]/.test(out)) out = `"${out.replace(/"/g, '""')}"`;
  return out;
}

function line(cells: Array<string | null | undefined>): string {
  return cells.map((c) => csvCell(c ?? "")).join(";") + "\r\n";
}

function idBlocks(personIds: number[]): number[][] {
  const blocks: number[][] = [];
  for (let i = 0; i < personIds.length; i += BLOCK_SIZE) {
    blocks.push(personIds.slice(i, i + BLOCK_SIZE));
  }
  return blocks;
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(", ");
}

function appendRows<T extends { PersonId: number }>(byPerson: Map<number, T[]>, rows: T[]): void {
  for (const row of rows) {
    const personId = Number(row.PersonId);
    const list = byPerson.get(personId);
    if (list) list.push(row);
    else byPerson.set(personId, [row]);
  }
}

export function buildExportCsv(
  kind: "pessoas" | "contatos" | "enderecos",
  db: DatabaseSync,
  personIds: number[],
): string {
  const lines: string[] = [];
  if (kind === "pessoas") {
    lines.push(line(["nome", "cpf", "data_nascimento", "informacoes_adicionais"]));
    const byId = new Map<number, PersonExportRow>();
    for (const block of idBlocks(personIds)) {
      const rows = db
        .prepare(
          `SELECT Id, Name, Cpf, BirthDate, AdditionalInfo FROM Persons
           WHERE Id IN (${placeholders(block.length)})`,
        )
        .all(...block) as unknown as PersonExportRow[];
      for (const r of rows) byId.set(Number(r.Id), r);
    }
    for (const id of personIds) {
      const r = byId.get(id);
      if (!r) continue;
      lines.push(line([r.Name, maskCpf(r.Cpf), isoToBr(r.BirthDate), r.AdditionalInfo]));
    }
  } else if (kind === "contatos") {
    lines.push(line(["cpf", "tipo", "valor", "principal"]));
    const byPerson = new Map<number, ContactExportRow[]>();
    for (const block of idBlocks(personIds)) {
      const rows = db
        .prepare(
          `SELECT c.PersonId AS PersonId, p.Cpf AS Cpf, c.Type AS Type, c.FormattedValue AS FormattedValue,
                  c.IsPrimary AS IsPrimary
           FROM Contacts c
           JOIN Persons p ON p.Id = c.PersonId
           WHERE c.IsDeleted = 0 AND c.PersonId IN (${placeholders(block.length)})
           ORDER BY c.Id ASC`,
        )
        .all(...block) as unknown as ContactExportRow[];
      appendRows(byPerson, rows);
    }
    for (const id of personIds) {
      for (const r of byPerson.get(id) ?? []) {
        lines.push(line([maskCpf(r.Cpf), CONTACT_TYPE_LABELS[r.Type] ?? r.Type, r.FormattedValue, Number(r.IsPrimary) === 1 ? "sim" : ""]));
      }
    }
  } else {
    lines.push(line(["cpf", "cep", "numero", "complemento", "logradouro", "bairro", "cidade", "uf", "principal"]));
    const byPerson = new Map<number, AddressExportRow[]>();
    for (const block of idBlocks(personIds)) {
      const rows = db
        .prepare(
          `SELECT a.PersonId AS PersonId, p.Cpf AS Cpf, a.ZipCode AS ZipCode, a.Number AS Number,
                  a.Complement AS Complement, a.Street AS Street, a.Neighborhood AS Neighborhood,
                  a.City AS City, a.State AS State, a.IsPrimary AS IsPrimary
           FROM Addresses a
           JOIN Persons p ON p.Id = a.PersonId
           WHERE a.IsDeleted = 0 AND a.PersonId IN (${placeholders(block.length)})
           ORDER BY a.Id ASC`,
        )
        .all(...block) as unknown as AddressExportRow[];
      appendRows(byPerson, rows);
    }
    for (const id of personIds) {
      for (const r of byPerson.get(id) ?? []) {
        lines.push(line([maskCpf(r.Cpf), r.ZipCode, r.Number, r.Complement, r.Street, r.Neighborhood, r.City, r.State, Number(r.IsPrimary) === 1 ? "sim" : ""]));
      }
    }
  }
  return `\uFEFF${lines.join("")}`;
}
