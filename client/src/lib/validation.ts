import type { ContactType } from './types';

/** 27 UFs brasileiras, em ordem alfabética. */
export const BRAZIL_UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT',
  'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
] as const;

export type BrazilUF = (typeof BRAZIL_UFS)[number];

const UF_SET: ReadonlySet<string> = new Set(BRAZIL_UFS);

/** Aceita string|null|undefined em runtime; A3 deve passar strings do formulário. */
type MaybeString = string | null | undefined;

function str(v: MaybeString): string {
  return v == null ? '' : String(v);
}

/**
 * Remove tudo que não é dígito.
 * @returns somente dígitos (sem truncar); '' para vazio/null.
 */
export function normalizeCpfDigits(cpf: MaybeString): string {
  return str(cpf).replace(/\D/g, '');
}

/**
 * Máscara progressiva de CPF: parcial enquanto digita, canônica `000.000.000-00` com 11 dígitos.
 * @returns '' para vazio/null.
 */
export function formatCpf(cpf: MaybeString): string {
  const d = normalizeCpfDigits(cpf).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/**
 * Valida CPF: 11 dígitos, rejeita repetidos e confere os dois dígitos verificadores.
 * @returns mensagem pt-BR ou `null` se válido.
 */
export function validateCpf(cpf: MaybeString): string | null {
  const d = normalizeCpfDigits(cpf);
  if (!d) return 'Informe o CPF.';
  if (d.length !== 11) return 'O CPF deve ter 11 dígitos.';
  if (/^(\d)\1{10}$/.test(d)) return 'CPF inválido.';
  const sum = (from: number, toExclusive: number): number => {
    let total = 0;
    for (let i = from; i < toExclusive; i++) total += Number(d[i]) * (toExclusive + 1 - i);
    return total;
  };
  const check = (total: number): number => {
    const r = total % 11;
    return r < 2 ? 0 : 11 - r;
  };
  if (check(sum(0, 9)) !== Number(d[9]) || check(sum(0, 10)) !== Number(d[10])) return 'CPF inválido.';
  return null;
}

/** Interpreta `YYYY-MM-DD` (ou início de ISO datetime) como data local, sem deslocamento de fuso. */
function parseDateOnly(value: MaybeString): { y: number; m: number; d: number } | null {
  const s = str(value).trim();
  let y: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  const br = iso ? null : /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (iso) {
    y = Number(iso[1]); m = Number(iso[2]); d = Number(iso[3]);
  } else if (br) {
    d = Number(br[1]); m = Number(br[2]); y = Number(br[3]);
  } else {
    return null;
  }
  if (!Number.isInteger(y) || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return { y, m, d };
}

/**
 * Converte data legível por `parseDateOnly` (`YYYY-MM-DD` ou `DD/MM/AAAA`) para `YYYY-MM-DD`.
 * @returns `''` se vazia ou inválida.
 */
export function toIsoDateOnly(value: MaybeString): string {
  const parsed = parseDateOnly(value);
  if (!parsed) return '';
  const { y, m, d } = parsed;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function todayLocal(): { y: number; m: number; d: number } {
  const now = new Date();
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}

function cmpDate(a: { y: number; m: number; d: number }, b: { y: number; m: number; d: number }): number {
  return a.y - b.y || a.m - b.m || a.d - b.d;
}

/**
 * Anos completos entre `birthDate` (ISO `YYYY-MM-DD`) e hoje (data local).
 * @returns idade em anos; `0` se vazia, inválida ou futura.
 */
export function calculateAge(birthDate: MaybeString): number {
  const birth = parseDateOnly(birthDate);
  if (!birth) return 0;
  const today = todayLocal();
  if (cmpDate(birth, today) > 0) return 0;
  let age = today.y - birth.y;
  if (today.m < birth.m || (today.m === birth.m && today.d < birth.d)) age--;
  return age;
}

/** Idade formatada em pt-BR, com singular para exatamente 1 ano. */
export function formatAge(age: number): string {
  return age === 1 ? '1 ano' : `${age} anos`;
}

/**
 * Nome obrigatório (após trim), com no máximo 200 caracteres e sem `<`/`>`
 * (IMP-030/D1; textos espelhados em `server/validation.ts`).
 * @returns mensagem pt-BR ou `null` se válido.
 */
export function validateName(name: MaybeString): string | null {
  const trimmed = str(name).trim();
  if (!trimmed) return 'Informe o nome.';
  if (trimmed.length > 200) return 'O nome deve ter no máximo 200 caracteres.';
  if (/[<>]/.test(trimmed)) return 'O nome não pode conter "<" ou ">".';
  return null;
}

/** Idade máxima aceita em anos completos (limite do dono, 2026-12-15; substitui o piso fixo de ano do IMP-030/D4). */
export const MAX_AGE_YEARS = 115;

/**
 * Data de nascimento obrigatória, real, não futura e com idade completa
 * de no máximo `MAX_AGE_YEARS` anos (textos espelhados em `server/validation.ts`).
 * @returns mensagem pt-BR ou `null` se válida.
 */
export function validateBirthDate(birthDate: MaybeString): string | null {
  if (!str(birthDate).trim()) return 'Informe a data de nascimento.';
  const birth = parseDateOnly(birthDate);
  if (!birth) return 'Data de nascimento inválida.';
  if (cmpDate(birth, todayLocal()) > 0) return 'A data de nascimento não pode ser futura.';
  const iso = `${birth.y}-${String(birth.m).padStart(2, '0')}-${String(birth.d).padStart(2, '0')}`;
  if (calculateAge(iso) > MAX_AGE_YEARS) {
    return `A data de nascimento deve corresponder a uma idade de até ${MAX_AGE_YEARS} anos.`;
  }
  return null;
}

/**
 * Data de nascimento obrigatória, não futura e com idade ≤ `MAX_AGE_YEARS` (data local de hoje é válida).
 * @returns `true` se preenchida, data real, não futura e dentro do teto de idade.
 */
export function isBirthDateValid(birthDate: MaybeString): boolean {
  return validateBirthDate(birthDate) === null;
}

/** @returns `true` se `uf` (sem caixa) é uma das 27 UFs. */
export function isValidUF(uf: MaybeString): boolean {
  return UF_SET.has(str(uf).trim().toUpperCase());
}

/** Remove tudo que não é dígito. */
export function phoneDigits(raw: MaybeString): string {
  return str(raw).replace(/\D/g, '');
}

function maskNational(digits: string): string {
  const d = digits.slice(0, 11);
  if (!d) return '';
  if (d.length <= 2) return `(${d}`;
  const ddd = d.slice(0, 2);
  const sub = d.slice(2);
  if (sub.length <= 4) return `(${ddd}) ${sub}`;
  if (d.length <= 10) return `(${ddd}) ${sub.slice(0, 4)}-${sub.slice(4)}`;
  return `(${ddd}) ${sub.slice(0, 5)}-${sub.slice(5)}`;
}

/**
 * Máscara progressiva de telefone: `(DD) NNNN-NNNN` / `(DD) NNNNN-NNNN`.
 * Com `+55` (ou 12/13 dígitos começando com 55) preserva o DDI: `+55 (DD) ...`.
 * @returns '' para vazio/null.
 */
export function formatPhoneInput(raw: MaybeString): string {
  const trimmed = str(raw).trim();
  if (!trimmed) return '';
  const digits = phoneDigits(trimmed);
  if (!digits) return trimmed.startsWith('+') ? '+' : '';
  const hasPlus = trimmed.startsWith('+');
  if (hasPlus && digits.length <= 2) return `+${digits}`;
  if (digits.startsWith('55') && digits.length >= 12) {
    const national = maskNational(digits.slice(2));
    return national ? `+55 ${national}` : '+55';
  }
  if (hasPlus) {
    const national = maskNational(digits.startsWith('55') ? digits.slice(2) : digits);
    return national ? `+55 ${national}` : '+55';
  }
  return maskNational(digits);
}

const CONTACT_TYPES: ReadonlySet<string> = new Set(['LandlinePhone', 'CellPhone', 'Email', 'Other']);

/**
 * Valida um contato conforme o tipo.
 * Telefone/Celular: usa `digitsValue` quando preenchido, senão os dígitos de `value`;
 * DDI 55 opcional (removido apenas com 12/13 dígitos). Fixo = DDD+8; celular = DDD+9 iniciando com 9.
 * E-mail/Outro: valida `value` (digitsValue ignorado). Outro = texto não vazio.
 * @returns mensagem pt-BR ou `null` se válido.
 */
export function validateContact(
  type: ContactType | string | null | undefined,
  value: MaybeString,
  digitsValue?: MaybeString,
): string | null {
  if (!type || !CONTACT_TYPES.has(type)) return 'Selecione o tipo de contato.';
  const text = str(value).trim();
  if (type === 'Other') return text ? null : 'Informe o contato.';
  if (!text && !str(digitsValue).trim()) {
    return type === 'Email' ? 'Informe o e-mail.' : 'Informe o número de telefone.';
  }
  if (type === 'Email') {
    const valid =
      /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(text) &&
      !text.includes('..') &&
      !text.startsWith('.') &&
      !text.endsWith('.');
    return valid ? null : 'E-mail inválido.';
  }
  let digits = phoneDigits(str(digitsValue).trim() ? digitsValue : text);
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) digits = digits.slice(2);
  if (!/^[1-9][1-9]/.test(digits)) return 'DDD inválido.';
  if (type === 'LandlinePhone') {
    return digits.length === 10 ? null : 'Telefone fixo deve ter DDD + 8 dígitos.';
  }
  if (digits.length !== 11) return 'Celular deve ter DDD + 9 dígitos.';
  return /^9\d{8}$/.test(digits.slice(2)) ? null : 'Celular deve começar com 9 após o DDD.';
}

export interface AddressValidationInput {
  zipCode: MaybeString;
  number: MaybeString;
  street: MaybeString;
  neighborhood: MaybeString;
  city: MaybeString;
  state: MaybeString;
  complement?: MaybeString;
}

/** Campos validáveis do endereço (complemento é o único opcional), na ordem zip→number→street→neighborhood→city→state. */
export type AddressField = 'zipCode' | 'number' | 'street' | 'neighborhood' | 'city' | 'state';

export interface AddressFieldError {
  field: AddressField;
  message: string;
}

/**
 * Fonte única das mensagens de erro de endereço (IMP-017R/A): única definição
 * dos textos pt-BR por campo; `validateAddress` e o formulário consomem daqui.
 * @returns erros por campo, na ordem zip→number→street→neighborhood→city→state.
 */
export function validateAddressFields(address: AddressValidationInput): AddressFieldError[] {
  const input = address ?? { zipCode: '', number: '', street: '', neighborhood: '', city: '', state: '' };
  const errors: AddressFieldError[] = [];
  if (phoneDigits(input.zipCode).length !== 8)
    errors.push({ field: 'zipCode', message: 'Informe um CEP válido com 8 dígitos.' });
  if (!str(input.number).trim()) errors.push({ field: 'number', message: 'Informe o número.' });
  if (!str(input.street).trim()) errors.push({ field: 'street', message: 'Informe o logradouro.' });
  if (!str(input.neighborhood).trim()) errors.push({ field: 'neighborhood', message: 'Informe o bairro.' });
  if (!str(input.city).trim()) errors.push({ field: 'city', message: 'Informe a cidade.' });
  if (!str(input.state).trim()) errors.push({ field: 'state', message: 'Selecione a UF.' });
  else if (!isValidUF(input.state)) errors.push({ field: 'state', message: 'UF inválida.' });
  return errors;
}

/**
 * Valida endereço: CEP (8 dígitos), número, logradouro, bairro, cidade e UF (27) obrigatórios.
 * Complemento é o único opcional.
 * @returns primeira mensagem pt-BR encontrada ou `null` se válido.
 */
export function validateAddress(address: AddressValidationInput): string | null {
  return validateAddressFields(address)[0]?.message ?? null;
}

/**
 * Normaliza para busca: NFD sem diacríticos, minúsculas e trim.
 * @returns '' para vazio/null.
 */
export function normalizeForSearch(text: MaybeString): string {
  return str(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/**
 * Data ISO (`YYYY-MM-DD` ou datetime) para `DD/MM/AAAA` usando a data declarada (sem conversão de fuso).
 * @returns '' se vazia/inválida.
 */
export function formatDateLocal(iso: MaybeString): string {
  const parsed = parseDateOnly(iso);
  if (!parsed) return '';
  const { y, m, d } = parsed;
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${String(y).padStart(4, '0')}`;
}
