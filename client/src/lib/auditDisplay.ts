import type { AuditLog } from './types';
import { formatCpf, formatDateLocal, normalizeCpfDigits } from './validation';

type MaybeString = string | null | undefined;

/**
 * Formata um valor de campo para exibição como nas telas.
 * cpf -> mascarado; BirthDate -> DD/MM/AAAA; IsDeleted 0/1 -> Não excluído/Excluído;
 * State -> maiúsculo; demais valores como estão. Null/vazio -> '—'.
 */
export function formatAuditFieldValue(fieldName: string, value: MaybeString): string {
  if (value == null || value === '') return '—';
  const raw = String(value);
  if (raw.trim() === '') return '—';
  const field = fieldName.trim().toLowerCase();
  if (field === 'cpf') {
    return /^[\d.\-\s]+$/.test(raw.trim()) && normalizeCpfDigits(raw) ? formatCpf(raw) : raw;
  }
  if (field === 'birthdate') {
    return formatDateLocal(raw) || raw;
  }
  if (field === 'isdeleted') {
    const v = raw.trim().toLowerCase();
    if (v === '0' || v === 'false') return 'Não excluído';
    if (v === '1' || v === 'true') return 'Excluído';
    return raw;
  }
  if (field === 'state') return raw.trim().toUpperCase();
  return raw;
}

/**
 * Formata o valor de um log de auditoria.
 * Sobrecargas: `formatAuditValue(log)` usa o `newValue` (ou o `oldValue` se `newValue` vazio);
 * `formatAuditValue(value, fieldName)` formata um valor avulso — use-a para o lado antigo e o novo na UI.
 * Null/vazio -> '—'.
 */
export function formatAuditValue(log: AuditLog): string;
export function formatAuditValue(value: MaybeString, fieldName: string): string;
export function formatAuditValue(arg: AuditLog | MaybeString, maybeField?: string): string {
  if (arg && typeof arg === 'object') {
    const picked =
      arg.newValue != null && String(arg.newValue).trim() !== '' ? arg.newValue : arg.oldValue;
    return formatAuditFieldValue(arg.fieldName ?? '', picked);
  }
  return formatAuditFieldValue(maybeField ?? '', arg);
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * `createdAt` para `DD/MM/AAAA HH:mm:ss` local.
 * Datetimes com fuso (ex.: `Z`) são convertidos para o fuso local; datetimes ingênuos são lidos como locais.
 * Null/vazio/inválido -> '—'.
 */
export function formatAuditDateTime(createdAt: MaybeString): string {
  if (createdAt == null || String(createdAt).trim() === '') return '—';
  const s = String(createdAt).trim();
  const naive = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  let date: Date;
  if (naive) {
    date = new Date(
      Number(naive[1]),
      Number(naive[2]) - 1,
      Number(naive[3]),
      Number(naive[4] ?? 0),
      Number(naive[5] ?? 0),
      Number(naive[6] ?? 0),
    );
    if (
      date.getFullYear() !== Number(naive[1]) ||
      date.getMonth() + 1 !== Number(naive[2]) ||
      date.getDate() !== Number(naive[3]) ||
      date.getHours() !== Number(naive[4] ?? 0) ||
      date.getMinutes() !== Number(naive[5] ?? 0) ||
      date.getSeconds() !== Number(naive[6] ?? 0)
    ) {
      return '—';
    }
  } else {
    date = new Date(s);
    if (Number.isNaN(date.getTime())) return '—';
  }
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
