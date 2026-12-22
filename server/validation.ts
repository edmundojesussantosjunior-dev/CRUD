import { pad2, todayLocalIso, PERSON_LINK_LABELS_PT } from "./db.js";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];

export interface CanonicalContact {
  id?: number;
  type: string;
  formattedValue: string;
  digitsValue: string | null;
  isPrimary?: boolean;
}

export interface CanonicalAddress {
  id?: number;
  zipCode: string;
  street: string;
  number: string;
  complement: string | null;
  neighborhood: string;
  city: string;
  state: string;
  isPrimary?: boolean;
}

export interface CanonicalLink {
  id?: number;
  otherPersonId: number;
  type: string;
  observation: string | null;
}

export interface CanonicalPerson {
  name: string;
  cpfDigits: string;
  birthDate: string;
  additionalInfo: string | null;
  contacts: CanonicalContact[];
  addresses: CanonicalAddress[];
  /** undefined = chave ausente (manter no PUT; vazio no POST). */
  links?: CanonicalLink[];
}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asString(v: unknown): string | null {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  return null;
}

function requiredTrimmed(v: unknown, message: string): string {
  const s = asString(v);
  if (s === null || s.trim() === "") throw new HttpError(400, message);
  return s.trim();
}

export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function validateCpf(raw: unknown): string {
  const s = asString(raw);
  if (s === null || s.trim() === "") throw new HttpError(400, "CPF é obrigatório.");
  const trimmed = s.trim();
  if (!/^[0-9.\-\s]+$/.test(trimmed)) throw new HttpError(400, "CPF inválido.");
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length !== 11) throw new HttpError(400, "CPF deve ter 11 dígitos.");
  if (/^(\d)\1{10}$/.test(digits)) throw new HttpError(400, "CPF inválido.");
  const calc = (base: string, weightsFrom: number): number => {
    let sum = 0;
    for (let i = 0; i < base.length; i++) sum += Number(base[i]) * (weightsFrom - i);
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };
  const d1 = calc(digits.slice(0, 9), 10);
  const d2 = calc(digits.slice(0, 10), 11);
  if (d1 !== Number(digits[9]) || d2 !== Number(digits[10])) {
    throw new HttpError(400, "CPF inválido.");
  }
  return digits;
}

const MAX_AGE_YEARS = 115;

export function parseBirthDate(raw: unknown): string {
  const s = asString(raw);
  if (s === null || s.trim() === "") throw new HttpError(400, "Data de nascimento é obrigatória.");
  const t = s.trim();
  let y = 0, mo = 0, d = 0;
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (m) {
    y = Number(m[1]); mo = Number(m[2]); d = Number(m[3]);
  } else {
    m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
    if (!m) throw new HttpError(400, "Data de nascimento inválida.");
    d = Number(m[1]); mo = Number(m[2]); y = Number(m[3]);
  }
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    throw new HttpError(400, "Data de nascimento inválida.");
  }
  const iso = `${y}-${pad2(mo)}-${pad2(d)}`;
  if (iso > todayLocalIso()) throw new HttpError(400, "A data de nascimento não pode ser futura.");
  const [ty, tm, td] = todayLocalIso().split("-").map(Number);
  let age = ty - y;
  if (tm < mo || (tm === mo && td < d)) age--;
  if (age > MAX_AGE_YEARS) throw new HttpError(400, `A data de nascimento deve corresponder a uma idade de até ${MAX_AGE_YEARS} anos.`);
  return iso;
}

const CONTACT_TYPES = new Set(["LandlinePhone", "CellPhone", "Email", "Other"]);

function normalizeContactType(raw: unknown): string {
  const s = asString(raw);
  if (s === null || s.trim() === "") throw new HttpError(400, "Tipo de contato é obrigatório.");
  const t = s.trim();
  if (CONTACT_TYPES.has(t)) return t;
  const key = normalizeText(t).replace(/[^a-z]/g, "");
  if (key === "telefone" || key === "telefonefixo" || key === "fixo" || key === "landlinephone") return "LandlinePhone";
  if (key === "celular" || key === "cellphone" || key === "telefoneCelular".toLowerCase()) return "CellPhone";
  if (key === "email") return "Email";
  if (key === "outro" || key === "other") return "Other";
  throw new HttpError(400, "Tipo de contato inválido.");
}

function canonicalPhone(value: unknown, kind: "LandlinePhone" | "CellPhone"): { formatted: string; digits: string } {
  const s = asString(value);
  if (s === null || s.trim() === "") throw new HttpError(400, "Telefone é obrigatório.");
  const raw = s.trim();
  if (/[A-Za-z]/.test(raw)) throw new HttpError(400, "Telefone inválido.");
  const digits = raw.replace(/\D/g, "");
  const expectedNoDdi = kind === "LandlinePhone" ? 10 : 11;
  const expectedWithDdi = expectedNoDdi + 2;
  let hasDdi = false;
  let rest = digits;
  if (digits.length === expectedWithDdi && digits.startsWith("55")) {
    hasDdi = true;
    rest = digits.slice(2);
  } else if (digits.length !== expectedNoDdi) {
    throw new HttpError(400, kind === "LandlinePhone" ? "Telefone fixo deve ter DDD + 8 dígitos." : "Celular deve ter DDD + 9 dígitos.");
  }
  const ddd = rest.slice(0, 2);
  const subscriber = rest.slice(2);
  if (!/^[1-9][0-9]$/.test(ddd)) throw new HttpError(400, "DDD inválido.");
  if (kind === "CellPhone") {
    if (subscriber.length !== 9 || !subscriber.startsWith("9")) {
      throw new HttpError(400, "Celular deve ter DDD + 9 dígitos começando com 9.");
    }
    const formattedCore = `(${ddd}) ${subscriber.slice(0, 5)}-${subscriber.slice(5)}`;
    return { formatted: hasDdi ? `+55 ${formattedCore}` : formattedCore, digits };
  }
  if (subscriber.length !== 8) throw new HttpError(400, "Telefone fixo deve ter DDD + 8 dígitos.");
  const formattedCore = `(${ddd}) ${subscriber.slice(0, 4)}-${subscriber.slice(4)}`;
  return { formatted: hasDdi ? `+55 ${formattedCore}` : formattedCore, digits };
}

function validateEmail(value: unknown): string {
  const s = asString(value);
  if (s === null || s.trim() === "") throw new HttpError(400, "E-mail é obrigatório.");
  const t = s.trim();
  const re = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;
  if (!re.test(t)) throw new HttpError(400, "E-mail inválido.");
  const domain = t.slice(t.lastIndexOf("@") + 1);
  const tld = domain.slice(domain.lastIndexOf(".") + 1);
  if (!/^[A-Za-z]{2,}$/.test(tld)) throw new HttpError(400, "E-mail inválido.");
  return t;
}

function parseOptionalId(v: unknown, label: string): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = typeof v === "number" ? v : Number(String(v).trim());
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${label} inválido.`);
  return n;
}

/** Texto livre não aceita "<" nem ">" (mesma regra do nome). */
function semSinais<T extends string | null>(v: T, campo: string): T {
  if (v !== null && /[<>]/.test(v)) throw new HttpError(400, `${campo} não pode conter "<" ou ">".`);
  return v;
}

function parseContacts(raw: unknown): CanonicalContact[] {
  if (!Array.isArray(raw) || raw.length < 1) throw new HttpError(400, "Informe ao menos um contato.");
  const seen = new Set<number>();
  let seenPrimary = false;
  return raw.map((item, idx) => {
    if (!isObj(item)) throw new HttpError(400, "Contato inválido.");
    const type = normalizeContactType(item.type);
    const valueRaw = item.value !== undefined && item.value !== null && String(item.value).trim() !== ""
      ? item.value
      : (item.formattedValue ?? item.value);
    let formattedValue: string;
    let digitsValue: string | null;
    if (type === "LandlinePhone" || type === "CellPhone") {
      const c = canonicalPhone(valueRaw, type);
      formattedValue = c.formatted;
      digitsValue = c.digits;
    } else if (type === "Email") {
      formattedValue = validateEmail(valueRaw);
      digitsValue = null;
    } else {
      formattedValue = semSinais(requiredTrimmed(valueRaw, "Contato (Outro) não pode ser vazio."), "O contato");
      digitsValue = null;
    }
    const id = parseOptionalId(item.id, "Contato");
    if (id !== undefined) {
      if (seen.has(id)) throw new HttpError(400, "Contato duplicado no envio.");
      seen.add(id);
    }
    void idx;
    let isPrimary = false;
    if (item.isPrimary === true && !seenPrimary) {
      isPrimary = true;
      seenPrimary = true;
    }
    return { id, type, formattedValue, digitsValue, isPrimary };
  });
}

function parseAddresses(raw: unknown): CanonicalAddress[] {
  if (!Array.isArray(raw) || raw.length < 1) throw new HttpError(400, "Informe ao menos um endereço.");
  const seen = new Set<number>();
  let seenPrimary = false;
  return raw.map((item) => {
    if (!isObj(item)) throw new HttpError(400, "Endereço inválido.");
    const zipRaw = asString(item.zipCode);
    if (zipRaw === null || zipRaw.trim() === "") throw new HttpError(400, "CEP é obrigatório.");
    const zip = zipRaw.replace(/\D/g, "");
    if (zip.length !== 8) throw new HttpError(400, "CEP deve ter 8 dígitos.");
    const stateRaw = requiredTrimmed(item.state, "UF é obrigatória.");
    const state = stateRaw.toUpperCase();
    if (!UFS.includes(state)) throw new HttpError(400, "UF inválida.");
    const id = parseOptionalId(item.id, "Endereço");
    if (id !== undefined) {
      if (seen.has(id)) throw new HttpError(400, "Endereço duplicado no envio.");
      seen.add(id);
    }
    const complementRaw = asString(item.complement);
    const complement = semSinais(complementRaw === null || complementRaw.trim() === "" ? null : complementRaw.trim(), "O complemento");
    void complement;
    let isPrimary = false;
    if (item.isPrimary === true && !seenPrimary) {
      isPrimary = true;
      seenPrimary = true;
    }
    return {
      id,
      zipCode: zip,
      street: semSinais(requiredTrimmed(item.street, "Logradouro é obrigatório."), "O logradouro"),
      number: semSinais(requiredTrimmed(item.number, "Número é obrigatório."), "O número"),
      complement,
      neighborhood: semSinais(requiredTrimmed(item.neighborhood, "Bairro é obrigatório."), "O bairro"),
      city: semSinais(requiredTrimmed(item.city, "Cidade é obrigatória."), "A cidade"),
      state,
      isPrimary,
    };
  });
}

function normalizeLinkType(raw: unknown): string {
  const s = asString(raw);
  if (s === null || s.trim() === "") throw new HttpError(400, "Tipo de vínculo é obrigatório.");
  const t = s.trim();
  if (t in PERSON_LINK_LABELS_PT) return t;
  const key = normalizeText(t);
  for (const [code, label] of Object.entries(PERSON_LINK_LABELS_PT)) {
    if (normalizeText(label) === key) return code;
  }
  throw new HttpError(400, "Tipo de vínculo inválido.");
}

function parseLinks(raw: unknown): CanonicalLink[] {
  if (!Array.isArray(raw)) throw new HttpError(400, "Vínculos inválidos.");
  const seenOthers = new Set<number>();
  const seenIds = new Set<number>();
  return raw.map((item) => {
    if (!isObj(item)) throw new HttpError(400, "Vínculo inválido.");
    const otherRaw = (item as Obj).otherPersonId;
    const otherN = typeof otherRaw === "number" ? otherRaw : Number(String(otherRaw ?? "").trim());
    if (!Number.isInteger(otherN) || otherN <= 0) throw new HttpError(400, "Pessoa do vínculo inválida.");
    if (seenOthers.has(otherN)) throw new HttpError(400, "Vínculo duplicado no envio.");
    seenOthers.add(otherN);
    const id = parseOptionalId(item.id, "Vínculo");
    if (id !== undefined) {
      if (seenIds.has(id)) throw new HttpError(400, "Vínculo duplicado no envio.");
      seenIds.add(id);
    }
    let observation: string | null = null;
    if (item.observation !== undefined && item.observation !== null) {
      const s = asString(item.observation);
      if (s === null) throw new HttpError(400, "Observação do vínculo inválida.");
      const trimmed = s.trim();
      if (trimmed.length > 255) throw new HttpError(400, "Observação do vínculo deve ter no máximo 255 caracteres.");
      observation = semSinais(trimmed === "" ? null : trimmed, "A observação do vínculo");
    }
    return { id, otherPersonId: otherN, type: normalizeLinkType(item.type), observation };
  });
}

export function parsePersonPayload(body: unknown): CanonicalPerson {
  if (!isObj(body)) throw new HttpError(400, "Dados inválidos.");
  const name = requiredTrimmed(body.name, "Nome é obrigatório.");
  if (name.length > 200) throw new HttpError(400, "O nome deve ter no máximo 200 caracteres.");
  if (/[<>]/.test(name)) throw new HttpError(400, 'O nome não pode conter "<" ou ">".');
  const cpfDigits = validateCpf(body.cpf);
  const birthDate = parseBirthDate(body.birthDate);
  let additionalInfo: string | null = null;
  if (body.additionalInfo !== undefined && body.additionalInfo !== null) {
    const s = asString(body.additionalInfo);
    if (s === null) throw new HttpError(400, "Informações adicionais inválidas.");
    additionalInfo = semSinais(s.trim() === "" ? null : s, "As informações adicionais");
  }
  return {
    name,
    cpfDigits,
    birthDate,
    additionalInfo,
    contacts: parseContacts(body.contacts),
    addresses: parseAddresses(body.addresses),
    links: body.links === undefined ? undefined : parseLinks(body.links),
  };
}
