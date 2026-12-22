import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from 'react';
import { flushSync } from 'react-dom';
import type {
  AttachmentItem,
  AuditLog,
  BackupItem,
  BirthdayItem,
  ContactType,
  PendingImportDuplicate,
  PendingImportPerson,
  PersonDetail,
  PersonLinkType,
  PersonListItem,
  PersonPayload,
  RestoreItem,
  RestorePerson,
} from './lib/types';
import {
  BRAZIL_UFS,
  MAX_AGE_YEARS,
  calculateAge,
  formatAge,
  formatCpf,
  formatDateLocal,
  formatPhoneInput,
  isBirthDateValid,
  normalizeCpfDigits,
  phoneDigits,
  toIsoDateOnly,
  validateAddress,
  validateAddressFields,
  type AddressField,
  validateBirthDate,
  validateContact,
  validateCpf,
  validateName,
} from './lib/validation';
import {
  confirmImportRecord,
  confirmPendingImport,
  createBackup,
  createImportSession,
  deleteAttachment,
  downloadAttachment,
  fetchAttachments,
  uploadAttachment,
  type ImportNext,
  type ImportOrphans,
  type ImportRecord,
  createPerson,
  deletePerson,
  downloadExport,
  fetchBackups,
  fetchAudit,
  fetchBirthdays,
  fetchPendingImport,
  nextImportRecord,
  fetchRestoreItems,
  fetchRestorePersons,
  fetchImportOrphans,
  getPerson,
  listPersons,
  mergePersons,
  restoreBackup,
  restoreItem,
  reopenImportRecords,
  restoreTotal,
  skipImportRecord,
  uploadImportFile,
  updatePerson,
} from './lib/api';
import { formatAuditDateTime, formatAuditValue } from './lib/auditDisplay';
import { Accordion, InlineReadError, errorMessage, useModalFocusTrap, type PushToast, type ToastAction, type ToastKind } from './ui';
import { Groups } from './Groups';
import { Pending } from './Pending';
import { Followups } from './Followups';
import { FollowupForm } from './FollowupForm';
import { PersonFollowups } from './PersonFollowups';
import './followups.css';

/* ---------------- Toasts ---------------- */

interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  action?: ToastAction;
}

/* IMP-032 (+correção): TODOS os toasts são delegados ao efeito vanilla
   (public/efeitos/aviso.js, carregado por index.html), com ação via `opcoes.acao`;
   o ToastViewport React é apenas o fallback quando Efeitos está ausente. */
declare global {
  interface Window {
    Efeitos?: {
      avisar?: (
        texto: string,
        opcoes?: {
          tipo?: 'ok' | 'erro' | 'neutro';
          tempo?: number;
          acao?: { rotulo: string; aoClicar: () => void };
        },
      ) => { fechar: () => void } | undefined;
      /* IMP-033: inicia o efeito de abas de pasta (public/efeitos/abas-pasta.js) num container. */
      'abas-pasta'?: (el: HTMLElement) => void;
    };
  }
}

let toastSeq = 1;

function ToastViewport({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) {
  return (
    <div className="toast-viewport" aria-live="polite" aria-label="Avisos do sistema">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast toast--${t.kind}`}
          role={t.kind === 'error' ? 'alert' : 'status'}
        >
          <span className="toast__icon" aria-hidden="true">
            {t.kind === 'success' ? '✓' : t.kind === 'error' ? '!' : t.kind === 'warning' ? '!' : 'i'}
          </span>
          <p className="toast__message">{t.message}</p>
          {t.action ? (
            <button
              type="button"
              className="toast__action"
              onClick={() => {
                t.action?.onClick();
                dismiss(t.id);
              }}
            >
              {t.action.label}
            </button>
          ) : null}
          <button
            type="button"
            className="toast__close"
            aria-label="Fechar aviso"
            onClick={() => dismiss(t.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Accordion ---------------- */

/* ---------------- helpers ---------------- */

let rowSeq = 1;
function nextRowKey(): number {
  return rowSeq++;
}

function isPhoneType(type: ContactType): boolean {
  return type === 'LandlinePhone' || type === 'CellPhone';
}

/* IMP-020(3): mensagem de vazio do contato ciente do tipo. A lib devolve a mesma
   frase para celular e telefone fixo; o mapeamento fino fica aqui, sem tocar a lib. */
function emptyContactMessage(type: ContactType): string {
  switch (type) {
    case 'CellPhone':
      return 'Informe o celular.';
    case 'LandlinePhone':
      return 'Informe o telefone fixo.';
    case 'Email':
      return 'Informe o e-mail.';
    default:
      return 'Informe o contato.';
  }
}

function contactRowError(row: ContactRow): string | null {
  const text = row.value.trim();
  const isEmpty = text === '' || (isPhoneType(row.type) && phoneDigits(text) === '');
  if (isEmpty) return emptyContactMessage(row.type);
  return validateContact(row.type, row.value, isPhoneType(row.type) ? phoneDigits(row.value) : undefined);
}

const CONTACT_TYPE_LABELS: Record<ContactType, string> = {
  LandlinePhone: 'Telefone (fixo)',
  CellPhone: 'Celular',
  Email: 'E-mail',
  Other: 'Outro',
};

const LINK_TYPE_LABELS: Record<PersonLinkType, string> = {
  spouse: 'Cônjuge/companheiro(a)',
  parent: 'Pai ou mãe',
  child: 'Filho ou filha',
  sibling: 'Irmão ou irmã',
};

function isPersonLinkType(value: string): value is PersonLinkType {
  return value === 'spouse' || value === 'parent' || value === 'child' || value === 'sibling';
}

function isContactType(value: string): value is ContactType {
  return value === 'LandlinePhone' || value === 'CellPhone' || value === 'Email' || value === 'Other';
}

function maskCep(raw: string): string {
  const d = phoneDigits(raw).slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

function todayIsoLocal(): string {
  const n = new Date();
  const p = (v: number) => String(v).padStart(2, '0');
  return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`;
}

/** Primeiro dia em que a idade completa ainda é `MAX_AGE_YEARS` (um dia após completar MAX+1). */
function birthDateMinIsoLocal(): string {
  const n = new Date();
  const p = (v: number) => String(v).padStart(2, '0');
  const d = new Date(n.getFullYear() - (MAX_AGE_YEARS + 1), n.getMonth(), n.getDate());
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* IMP-039: exibição de cópias — data pt-BR local e tamanho em KB (1 casa). */
function formatBackupDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
function formatBackupSize(sizeBytes: number): string {
  return `${(sizeBytes / 1024).toFixed(1).replace('.', ',')} KB`;
}

/* A lib de API não expõe o status HTTP; o servidor responde ao CPF duplicado
   (HTTP 409) com a mensagem estável "CPF já cadastrado." (IMP-020(4)) — o
   mapeamento para erro inline no campo CPF usa esse texto normalizado. */
function isDuplicateCpfError(message: string): boolean {
  const normalized = message
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return normalized.includes('cpf ja cadastrado');
}

/* ---------------- Formulário (novo e edição) ---------------- */

interface ContactRow {
  key: number;
  id?: number;
  type: ContactType;
  value: string;
  isPrimary: boolean;
  saved: boolean;
  touched: boolean;
  fromServer?: boolean;
}

interface AddressRow {
  key: number;
  id?: number;
  zipCode: string;
  number: string;
  complement: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
  isPrimary: boolean;
  saved: boolean;
  searching: boolean;
  touched: boolean;
  fromServer?: boolean;
}

interface LinkRow {
  key: number;
  id?: number;
  pairId?: string;
  otherPersonId?: number;
  otherName: string;
  otherCpf: string;
  search: string;
  results: PersonListItem[];
  type: PersonLinkType | '';
  observation: string;
  saved: boolean;
  touched: boolean;
  fromServer?: boolean;
}

function emptyLinkRow(): LinkRow {
  return {
    key: nextRowKey(),
    otherName: '',
    otherCpf: '',
    search: '',
    results: [],
    type: '',
    observation: '',
    saved: false,
    touched: false,
  };
}

function emptyContactRow(): ContactRow {
  return { key: nextRowKey(), type: 'CellPhone', value: '', isPrimary: false, saved: false, touched: false };
}
function emptyAddressRow(): AddressRow {
  return {
    key: nextRowKey(),
    zipCode: '',
    number: '',
    complement: '',
    street: '',
    neighborhood: '',
    city: '',
    state: '',
    isPrimary: false,
    saved: false,
    searching: false,
    touched: false,
  };
}

/* Rascunho do formulário (IMP-019): persiste o estado completo em localStorage,
   por alvo (novo ou pessoa específica), sem tocar API/banco. */
interface FormDraft {
  name: string;
  cpf: string;
  birthDate: string;
  additionalInfo: string;
  contacts: ContactRow[];
  addresses: AddressRow[];
  links: LinkRow[];
}

function draftKeyFor(initial: PersonDetail | null): string {
  return initial ? `cadastro-pessoas:draft:v1:person:${initial.id}` : 'cadastro-pessoas:draft:v1:new';
}

/* IMP-030/D3: saneamento linha a linha do rascunho — linha malformada é
   descartada, nunca castada; `saved`/`touched` só são verdadeiros com `=== true`. */
const DRAFT_CONTACT_TYPES: ReadonlySet<string> = new Set(['LandlinePhone', 'CellPhone', 'Email', 'Other']);

function sanitizeDraftContactRow(raw: unknown): ContactRow | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.key !== 'number' || !Number.isFinite(r.key)) return null;
  if (typeof r.type !== 'string' || !DRAFT_CONTACT_TYPES.has(r.type)) return null;
  if (typeof r.value !== 'string') return null;
  if (r.id !== undefined && (typeof r.id !== 'number' || !Number.isFinite(r.id))) return null;
  return {
    key: r.key,
    ...(r.id !== undefined ? { id: r.id } : {}),
    type: r.type as ContactType,
    value: r.value,
    isPrimary: r.isPrimary === true,
    saved: r.saved === true,
    touched: r.touched === true,
    fromServer: r.fromServer === true,
  };
}

function sanitizeDraftAddressRow(raw: unknown): AddressRow | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.key !== 'number' || !Number.isFinite(r.key)) return null;
  const stringFields = ['zipCode', 'number', 'complement', 'street', 'neighborhood', 'city', 'state'] as const;
  for (const f of stringFields) if (typeof r[f] !== 'string') return null;
  if (r.id !== undefined && (typeof r.id !== 'number' || !Number.isFinite(r.id))) return null;
  return {
    key: r.key,
    ...(r.id !== undefined ? { id: r.id } : {}),
    zipCode: r.zipCode as string,
    number: r.number as string,
    complement: r.complement as string,
    street: r.street as string,
    neighborhood: r.neighborhood as string,
    city: r.city as string,
    state: r.state as string,
    isPrimary: r.isPrimary === true,
    saved: r.saved === true,
    searching: false,
    touched: r.touched === true,
    fromServer: r.fromServer === true,
  };
}

const DRAFT_LINK_TYPES: ReadonlySet<string> = new Set(['spouse', 'parent', 'child', 'sibling']);

function sanitizeDraftLinkRow(raw: unknown): LinkRow | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.key !== 'number' || !Number.isFinite(r.key)) return null;
  if (typeof r.type !== 'string') return null;
  const type = r.type === '' ? '' : DRAFT_LINK_TYPES.has(r.type) ? (r.type as PersonLinkType) : null;
  if (type === null) return null;
  if (r.observation !== undefined && typeof r.observation !== 'string') return null;
  if (r.otherName !== undefined && typeof r.otherName !== 'string') return null;
  if (r.otherCpf !== undefined && typeof r.otherCpf !== 'string') return null;
  if (r.search !== undefined && typeof r.search !== 'string') return null;
  if (r.id !== undefined && (typeof r.id !== 'number' || !Number.isFinite(r.id))) return null;
  if (r.otherPersonId !== undefined && (typeof r.otherPersonId !== 'number' || !Number.isFinite(r.otherPersonId))) return null;
  if (r.pairId !== undefined && typeof r.pairId !== 'string') return null;
  const results: PersonListItem[] = [];
  if (Array.isArray(r.results)) {
    for (const item of r.results as Array<Record<string, unknown>>) {
      if (typeof item?.id === 'number' && typeof item?.name === 'string' && typeof item?.cpf === 'string') {
        results.push({ id: item.id, name: item.name, cpf: item.cpf, birthDate: typeof item.birthDate === 'string' ? item.birthDate : '' });
      }
    }
  }
  return {
    key: r.key,
    ...(r.id !== undefined ? { id: r.id as number } : {}),
    ...(r.pairId !== undefined ? { pairId: r.pairId as string } : {}),
    ...(r.otherPersonId !== undefined ? { otherPersonId: r.otherPersonId as number } : {}),
    otherName: (r.otherName as string) ?? '',
    otherCpf: (r.otherCpf as string) ?? '',
    search: (r.search as string) ?? '',
    results,
    type,
    observation: (r.observation as string) ?? '',
    saved: type !== '' && r.saved === true,
    touched: r.touched === true,
    fromServer: r.fromServer === true,
  };
}

function loadFormDraft(key: string): FormDraft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<FormDraft>;
    if (
      !p ||
      typeof p.name !== 'string' ||
      typeof p.cpf !== 'string' ||
      typeof p.birthDate !== 'string' ||
      typeof p.additionalInfo !== 'string' ||
      !Array.isArray(p.contacts) ||
      !Array.isArray(p.addresses)
    ) {
      return null;
    }
    const contacts = p.contacts.map(sanitizeDraftContactRow).filter((r): r is ContactRow => r !== null);
    const addresses = p.addresses.map(sanitizeDraftAddressRow).filter((r): r is AddressRow => r !== null);
    /* Rascunho antigo sem o campo links: [] (IMP-040). */
    const links = Array.isArray(p.links)
      ? (p.links as unknown[]).map(sanitizeDraftLinkRow).filter((r): r is LinkRow => r !== null)
      : [];
    /* Sem nenhuma linha válida de contato ou de endereço: trata como sem rascunho. */
    if (contacts.length === 0 || addresses.length === 0) return null;
    /* Chaves restauradas nunca colidem com nextRowKey futuro. */
    let maxKey = 0;
    for (const r of contacts) if (r.key > maxKey) maxKey = r.key;
    for (const r of addresses) if (r.key > maxKey) maxKey = r.key;
    for (const r of links) if (r.key > maxKey) maxKey = r.key;
    if (maxKey >= rowSeq) rowSeq = maxKey + 1;
    return { name: p.name, cpf: p.cpf, birthDate: p.birthDate, additionalInfo: p.additionalInfo, contacts, addresses, links };
  } catch {
    return null;
  }
}

function serializeFormValues(v: FormDraft): string {
  return JSON.stringify({
    name: v.name,
    cpf: v.cpf,
    birthDate: v.birthDate,
    additionalInfo: v.additionalInfo,
    contacts: v.contacts.map((r) => ({ id: r.id ?? null, type: r.type, value: r.value, isPrimary: r.isPrimary, saved: r.saved })),
    addresses: v.addresses.map((r) => ({
      id: r.id ?? null,
      zipCode: r.zipCode,
      number: r.number,
      complement: r.complement,
      street: r.street,
      neighborhood: r.neighborhood,
      city: r.city,
      state: r.state,
      isPrimary: r.isPrimary,
      saved: r.saved,
    })),
    links: v.links.map((r) => ({
      id: r.id ?? null,
      otherPersonId: r.otherPersonId ?? null,
      type: r.type,
      observation: r.observation,
      saved: r.saved,
    })),
  });
}

function cleanFormValues(initial: PersonDetail | null): FormDraft {
  return {
    name: initial?.name ?? '',
    cpf: initial ? formatCpf(initial.cpf) : '',
    birthDate: initial?.birthDate ?? '',
    additionalInfo: initial?.additionalInfo ?? '',
    contacts:
      initial && initial.contacts.length > 0
        ? initial.contacts
            .map((c) => ({ key: nextRowKey(), id: c.id, type: c.type, value: c.value, isPrimary: c.isPrimary === true, saved: true, touched: true, fromServer: true }))
            .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
        : [emptyContactRow()],
    addresses:
      initial && initial.addresses.length > 0
        ? initial.addresses
            .map((a) => ({
            key: nextRowKey(),
            id: a.id,
            zipCode: maskCep(a.zipCode),
            number: a.number,
            complement: a.complement ?? '',
            street: a.street,
            neighborhood: a.neighborhood,
            city: a.city,
            state: a.state,
            isPrimary: a.isPrimary === true,
            saved: true,
            searching: false,
            touched: true,
            fromServer: true,
          }))
            .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
        : [emptyAddressRow()],
    links:
      initial && initial.links && initial.links.length > 0
        ? initial.links.map((l) => ({
            key: nextRowKey(),
            id: l.id,
            pairId: l.pairId,
            otherPersonId: l.otherPersonId,
            otherName: l.otherName,
            otherCpf: l.otherCpf,
            search: '',
            results: [],
            type: l.type,
            observation: l.observation ?? '',
            saved: true,
            touched: true,
            fromServer: true,
          }))
        : [],
  };
}

function contactHasContent(row: ContactRow): boolean {
  return row.value.trim() !== '';
}

function linkHasContent(row: LinkRow): boolean {
  return (
    row.otherPersonId !== undefined ||
    row.search.trim() !== '' ||
    row.observation.trim() !== '' ||
    row.type !== ''
  );
}

function addressHasContent(row: AddressRow): boolean {
  return [row.zipCode, row.number, row.complement, row.street, row.neighborhood, row.city, row.state].some(
    (v) => v.trim() !== '',
  );
}

type RemovedRowSnapshot =
  | { kind: 'contact'; index: number; row: ContactRow }
  | { kind: 'address'; index: number; row: AddressRow }
  | { kind: 'link'; index: number; row: LinkRow };

type RemovedRowKind = RemovedRowSnapshot['kind'];
type PendingRowFocus =
  | { target: 'add'; kind: RemovedRowKind }
  | { target: 'row'; kind: RemovedRowKind; rowKey: number };

type FormSection = 'personal' | 'contacts' | 'addresses' | 'links' | 'additional';

interface FormFieldError {
  fieldId?: string;
  section: FormSection;
  message: string;
}

const SECTION_ACCORDION_ID: Record<FormSection, string> = {
  personal: 'form-personal',
  contacts: 'form-contacts',
  addresses: 'form-addresses',
  links: 'form-links',
  additional: 'form-additional',
};

/* IMP-020(1): ordem e rótulos das seções para o índice do resumo de erros. */
const SECTION_ORDER: FormSection[] = ['personal', 'contacts', 'addresses', 'links', 'additional'];
const SECTION_LABELS: Record<FormSection, string> = {
  personal: 'Dados pessoais',
  contacts: 'Contatos',
  addresses: 'Endereços',
  links: 'Vínculos',
  additional: 'Informações adicionais',
};

/** Campo da lib → sufixo do `fieldId` no formulário (ex.: `zipCode` → `address-zip-<key>`). */
const ADDRESS_FIELD_ID_SUFFIX: Record<AddressField, string> = {
  zipCode: 'zip',
  number: 'number',
  street: 'street',
  neighborhood: 'neighborhood',
  city: 'city',
  state: 'state',
};

/** Erros por campo de um endereço: mensagens vêm da lib (`validateAddressFields`, fonte única — IMP-017R/A). */
function addressFieldErrors(row: AddressRow): FormFieldError[] {
  return validateAddressFields(row).map(({ field, message }) => ({
    fieldId: `address-${ADDRESS_FIELD_ID_SUFFIX[field]}-${row.key}`,
    section: 'addresses',
    message,
  }));
}

function addressFieldIds(key: number): string[] {
  return ['zip', 'number', 'street', 'neighborhood', 'city', 'state'].map((s) => `address-${s}-${key}`);
}

interface ViaCepResponse {
  erro?: boolean;
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
}

interface CepLookupFields {
  street: string;
  neighborhood: string;
  city: string;
  state: string;
}

/* IMP-078: campo vazio na resposta do ViaCEP preserva o valor atual da tela. */
function cepLookupPatch(
  data: ViaCepResponse,
  current: CepLookupFields,
): { patch: Partial<CepLookupFields>; warning: string | null } {
  const incoming: CepLookupFields = {
    street: data.logradouro ?? '',
    neighborhood: data.bairro ?? '',
    city: data.localidade ?? '',
    state: (data.uf ?? '').trim().toUpperCase(),
  };
  const fields: Array<{ key: keyof CepLookupFields; label: string }> = [
    { key: 'street', label: 'logradouro' },
    { key: 'neighborhood', label: 'bairro' },
    { key: 'city', label: 'cidade' },
    { key: 'state', label: 'UF' },
  ];
  const patch: Partial<CepLookupFields> = {};
  const kept: string[] = [];
  for (const { key, label } of fields) {
    if (incoming[key].trim() !== '') patch[key] = incoming[key];
    else if (current[key].trim() !== '') kept.push(label);
  }
  if (kept.length === 0) return { patch, warning: null };
  const listed = kept.length === 1 ? kept[0] : `${kept.slice(0, -1).join(', ')} e ${kept[kept.length - 1]}`;
  return {
    patch,
    warning: `O CEP não informa ${listed}. Confira o que já estava preenchido.`,
  };
}

/* IMP-046: tamanho legível (B / KB / MB, 1 casa decimal) para anexos. */
function formatAttachmentSize(sizeBytes: number): string {
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

/* IMP-046: anexos da pessoa já salva (só na edição). */
function AttachmentsSection({ personId, onModalOpenChange }: { personId: number; onModalOpenChange: (open: boolean) => void }) {
  const [items, setItems] = useState<AttachmentItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<AttachmentItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const closeDeleteModal = () => {
    if (busy) return;
    setDeleting(null);
    onModalOpenChange(false);
  };
  const { dialogRef, captureTrigger } = useModalFocusTrap(deleting !== null, closeDeleteModal);

  const loadItems = useCallback(async () => {
    try {
      setItems(await fetchAttachments(personId));
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err, 'Não foi possível carregar os anexos.'));
    }
  }, [personId]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setActionError(null);
    try {
      const dataBase64 = await readFileAsBase64(file);
      await uploadAttachment(personId, file.name, file.type || undefined, dataBase64);
      await loadItems();
    } catch (err) {
      setActionError(errorMessage(err, 'Não foi possível enviar o anexo.'));
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload(item: AttachmentItem) {
    setActionError(null);
    try {
      await downloadAttachment(item.id, item.fileName);
    } catch (err) {
      setActionError(errorMessage(err, 'Não foi possível baixar o anexo.'));
    }
  }

  function openDeleteModal(item: AttachmentItem) {
    captureTrigger();
    setDeleteError(null);
    setDeleting(item);
    onModalOpenChange(true);
  }

  async function handleDelete() {
    if (!deleting || busy) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await deleteAttachment(deleting.id);
      await loadItems();
      setDeleting(null);
      onModalOpenChange(false);
      // O botão "Remover" que abriu o modal não existe mais.
      headingRef.current?.focus();
    } catch (err) {
      setDeleteError(errorMessage(err, 'Não foi possível apagar o anexo.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="attachments" aria-labelledby="person-attachments-heading">
      <h3 id="person-attachments-heading" ref={headingRef} tabIndex={-1}>Anexos</h3>
      {loadError ? <InlineReadError message={loadError} onRetry={() => void loadItems()} /> : null}
      {actionError ? (
        <div className="inline-error" role="alert">
          <p>{actionError}</p>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor={`person-attachment-input-${personId}`}>Adicionar anexo</label>
        <input
          id={`person-attachment-input-${personId}`}
          type="file"
          aria-describedby={`person-attachment-help-${personId}`}
          disabled={busy}
          onChange={(e) => void handleUpload(e)}
        />
        <p className="attachment-help" id={`person-attachment-help-${personId}`}>Até 2 MB por arquivo.</p>
      </div>
      <ul className="attachment-list">
        {items.map((item) => (
          <li key={item.id} className="attachment-item">
            <span className="attachment-item__name">{item.fileName}</span>{' '}
            <span>{formatAttachmentSize(item.sizeBytes)}</span>{' '}
            <span>{formatBackupDateTime(item.createdAt)}</span>{' '}
            <button
              type="button"
              className="btn btn--secondary"
              aria-label={`Baixar ${item.fileName}`}
              onClick={() => void handleDownload(item)}
            >
              Baixar
            </button>{' '}
            <button
              type="button"
              className="btn btn--danger-ghost"
              aria-label={`Remover ${item.fileName}`}
              disabled={busy}
              onClick={() => openDeleteModal(item)}
            >
              Remover
            </button>
          </li>
        ))}
      </ul>

      {deleting ? (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) closeDeleteModal(); }}>
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="attachment-delete-title"
            aria-describedby="attachment-delete-desc"
            className="modal"
          >
            <h2 id="attachment-delete-title">Apagar anexo?</h2>
            <p id="attachment-delete-desc">
              O arquivo {deleting.fileName} será apagado em definitivo e não pode ser restaurado.
            </p>
            {deleteError ? (
              <div className="inline-error" role="alert">
                <p>{deleteError}</p>
              </div>
            ) : null}
            <div className="modal__actions">
              <button type="button" className="btn btn--secondary" autoFocus disabled={busy} onClick={closeDeleteModal}>
                Cancelar
              </button>
              <button type="button" className="btn btn--danger" disabled={busy} onClick={() => void handleDelete()}>
                Apagar anexo
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/* Fusão de pessoas: a pessoa da ficha é mantida e a escolhida é excluída. */
function MergeSection({
  initialId,
  initialName,
  initialCpf,
  presetChoice = null,
  isDirty,
  pushToast,
  onMerged,
  onModalOpenChange,
}: {
  initialId: number;
  initialName: string;
  initialCpf: string;
  presetChoice?: PendingImportDuplicate | null;
  isDirty: boolean;
  pushToast: PushToast;
  onMerged: () => void;
  onModalOpenChange: (open: boolean) => void;
}) {
  const [searchText, setSearchText] = useState('');
  const [results, setResults] = useState<PersonListItem[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [chosenId, setChosenId] = useState<number | undefined>(presetChoice?.id);
  const [chosenName, setChosenName] = useState(presetChoice?.name ?? '');
  const [chosenCpf, setChosenCpf] = useState(presetChoice?.cpf ?? '');
  const [showModal, setShowModal] = useState(false);
  const [mergeBusy, setMergeBusy] = useState(false);
  const [mergeError, setMergeError] = useState<string | null>(null);
  const mergeSearchSeqRef = useRef<number>(0);
  const mergingRef = useRef(false);
  const refocusSearchRef = useRef(false); // "Escolher outra" devolve o foco à busca; ao abrir a ficha, não
  const mergeSectionRef = useRef<HTMLElement | null>(null);
  const chooseAnotherRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!presetChoice) return;
    mergeSectionRef.current?.scrollIntoView({ block: 'center' });
    chooseAnotherRef.current?.focus({ preventScroll: true });
  }, []);

  const closeMergeModal = () => {
    setShowModal(false);
    setMergeError(null);
    onModalOpenChange(false);
  };

  const { dialogRef: mergeDialogRef, captureTrigger: captureMergeTrigger } = useModalFocusTrap(
    showModal,
    () => {
      if (!mergingRef.current) closeMergeModal();
    },
  );

  const handleMergeSearch = async (text: string) => {
    setSearchText(text);
    setResults([]);
    setSearchError(null);
    const token = ++mergeSearchSeqRef.current;
    if (!text.trim()) return;
    try {
      const data = await listPersons(text.trim(), 1);
      if (mergeSearchSeqRef.current !== token) return;
      const filtered = data.items.filter((p) => p.id !== initialId);
      setResults(filtered);
    } catch {
      if (mergeSearchSeqRef.current !== token) return;
      setSearchError('Não foi possível buscar pessoas.');
      setResults([]);
    }
  };

  const selectPerson = (p: PersonListItem) => {
    mergeSearchSeqRef.current += 1; // descarta busca ainda em andamento
    setChosenId(p.id);
    setChosenName(p.name);
    setChosenCpf(p.cpf);
    setSearchText('');
    setResults([]);
    setSearchError(null);
  };

  const chooseAnother = () => {
    refocusSearchRef.current = true;
    setChosenId(undefined);
    setChosenName('');
    setChosenCpf('');
    setSearchText('');
    setResults([]);
    setSearchError(null);
  };

  const openMergeModal = () => {
    if (!chosenId) return;
    captureMergeTrigger();
    setShowModal(true);
    setMergeError(null);
    onModalOpenChange(true);
  };

  const handleMerge = async () => {
    if (mergingRef.current || !chosenId) return;
    mergingRef.current = true;
    setMergeBusy(true);
    setMergeError(null);
    try {
      await mergePersons(initialId, chosenId);
      pushToast('success', 'Pessoas fundidas com sucesso.');
      onMerged();
      setShowModal(false);
      onModalOpenChange(false);
    } catch (err) {
      const message = errorMessage(err, 'Não foi possível fundir as pessoas.');
      setMergeError(message);
    } finally {
      setMergeBusy(false);
      mergingRef.current = false;
    }
  };

  return (
    <section ref={mergeSectionRef} className="merge" aria-labelledby="person-merge-heading">
      <h3 id="person-merge-heading">Fundir com outra pessoa</h3>
      {chosenId !== undefined ? (
        <p className="field__read-only">{chosenName} — CPF {formatCpf(chosenCpf)}</p>
      ) : (
        <div className="field">
          <label htmlFor="person-merge-search">Pessoa duplicada</label>
          <input
            id="person-merge-search"
            type="text"
            autoFocus={refocusSearchRef.current}
            placeholder="Busque pelo nome ou CPF"
            value={searchText}
            onChange={(e) => void handleMergeSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault();
            }}
          />
          {searchError ? (
            <div className="inline-error" role="alert">
              <p>{searchError}</p>
            </div>
          ) : null}
          {results.length > 0 ? (
            <ul className="link-picker-results">
              {results.map((p) => (
                <li key={p.id}>
                  <button type="button" className="btn btn--secondary btn--small" onClick={() => selectPerson(p)}>
                    {p.name} — CPF {formatCpf(p.cpf)}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
      <div className="row-actions">
        {chosenId !== undefined ? (
          <button type="button" className="btn btn--secondary" ref={chooseAnotherRef} autoFocus onClick={chooseAnother}>
            Escolher outra
          </button>
        ) : null}
        <button type="button" className="btn btn--danger-outline" disabled={!chosenId || isDirty} onClick={openMergeModal}>
          Fundir pessoas
        </button>
      </div>
      {chosenId !== undefined && isDirty ? (
        <p className="attachment-help">Salve ou descarte as alterações antes de fundir.</p>
      ) : null}

      {showModal ? (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !mergeBusy) closeMergeModal();
          }}
        >
          <div
            ref={mergeDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="merge-dialog-title"
            aria-describedby="merge-dialog-desc"
            className="modal"
          >
            <h2 id="merge-dialog-title">Fundir pessoas?</h2>
            <p id="merge-dialog-desc">
              Fica: {initialName} — CPF {formatCpf(initialCpf)} (a pessoa aberta nesta ficha).<br />
              Será excluída: {chosenName} — CPF {formatCpf(chosenCpf)}.
            </p>
            <ul className="merge-details">
              <li>Contatos, endereços, vínculos e anexos passam para a pessoa mantida.</li>
              <li>Os dados pessoais e as informações adicionais da pessoa excluída não são copiados.</li>
              <li>O CPF da pessoa excluída continua reservado.</li>
              <li>A fusão não pode ser desfeita: restaurar a pessoa excluída traz de volta só os dados pessoais dela.</li>
            </ul>
            {mergeError ? (
              <div className="inline-error" role="alert">
                <p>{mergeError}</p>
              </div>
            ) : null}
            <div className="modal__actions">
              <button
                type="button"
                className="btn btn--secondary"
                autoFocus
                disabled={mergeBusy}
                onClick={closeMergeModal}
              >
                Cancelar
              </button>
              <button type="button" className="btn btn--danger" disabled={mergeBusy} onClick={() => void handleMerge()}>
                Fundir
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

interface PersonFormProps {
  initial: PersonDetail | null;
  pushToast: PushToast;
  onCancel: () => void;
  onSaved: (mode: 'create' | 'edit') => void;
  isPendingImport?: boolean;
  mergePreset?: PendingImportDuplicate | null;
  /** Número do nó na lista; vazio quando a pessoa não veio de uma linha visível. */
  station?: string;
}

function PersonForm({ initial, pushToast, onCancel, onSaved, isPendingImport = false, mergePreset = null, station = '' }: PersonFormProps) {
  const isEdit = initial != null;
  const draftKey = draftKeyFor(initial);
  const [restoredDraft] = useState<FormDraft | null>(() => loadFormDraft(draftKey));
  const [name, setName] = useState(restoredDraft?.name ?? (initial?.name ?? ''));
  const [cpf, setCpf] = useState(restoredDraft?.cpf ?? (initial ? formatCpf(initial.cpf) : ''));
  const [birthDate, setBirthDate] = useState(restoredDraft?.birthDate ?? (initial?.birthDate ?? ''));
  const [additionalInfo, setAdditionalInfo] = useState(restoredDraft?.additionalInfo ?? (initial?.additionalInfo ?? ''));
  const [saving, setSaving] = useState(false);
  /* IMP-030/D5: guarda síncrona anti-duplo-clique do Salvar (o estado `saving`
     só reflete após o re-render; o 2º clique no mesmo tick lê esta ref). */
  const savingRef = useRef(false);
  const [contacts, setContacts] = useState<ContactRow[]>(() => {
    if (restoredDraft) return restoredDraft.contacts;
    if (initial && initial.contacts.length > 0) {
      return initial.contacts
        .map((c) => ({
          key: nextRowKey(),
          id: c.id,
          type: c.type,
          value: c.value,
          isPrimary: c.isPrimary === true,
          saved: true,
          touched: true,
          fromServer: true,
        }))
        .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
    }
    return [emptyContactRow()];
  });
  const [addresses, setAddresses] = useState<AddressRow[]>(() => {
    if (restoredDraft) return restoredDraft.addresses;
    if (initial && initial.addresses.length > 0) {
      return initial.addresses
        .map((a) => ({
          key: nextRowKey(),
          id: a.id,
          zipCode: maskCep(a.zipCode),
          number: a.number,
          complement: a.complement ?? '',
          street: a.street,
          neighborhood: a.neighborhood,
          city: a.city,
          state: a.state,
          isPrimary: a.isPrimary === true,
          saved: true,
          searching: false,
          touched: true,
          fromServer: true,
        }))
        .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
    }
    return [emptyAddressRow()];
  });
  const addressesRef = useRef(addresses);
  addressesRef.current = addresses;
  const [links, setLinks] = useState<LinkRow[]>(() => {
    if (restoredDraft) return restoredDraft.links;
    if (initial && initial.links && initial.links.length > 0) {
      return initial.links.map((l) => ({
        key: nextRowKey(),
        id: l.id,
        pairId: l.pairId,
        otherPersonId: l.otherPersonId,
        otherName: l.otherName,
        otherCpf: l.otherCpf,
        search: '',
        results: [],
        type: l.type,
        observation: l.observation ?? '',
        saved: true,
        touched: true,
        fromServer: true,
      }));
    }
    return [];
  });

  const [formErrors, setFormErrors] = useState<FormFieldError[]>([]);
  const [openSections, setOpenSections] = useState<Record<FormSection, boolean>>({
    personal: true,
    contacts: isEdit,
    addresses: isEdit,
    links: isEdit,
    additional: isEdit,
  });
  const [showDiscard, setShowDiscard] = useState(false);
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [pendingRowFocus, setPendingRowFocus] = useState<PendingRowFocus | null>(null);
  /* IMP-023(2): foco inicial consistente no 1º campo (Nome) ao abrir o formulário. */
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const addContactButtonRef = useRef<HTMLButtonElement | null>(null);
  const addAddressButtonRef = useRef<HTMLButtonElement | null>(null);
  const addLinkButtonRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!mergePreset) nameInputRef.current?.focus();
  }, [mergePreset]);
  useEffect(() => {
    if (!pendingRowFocus) return;
    if (pendingRowFocus.target === 'add') {
      const button =
        pendingRowFocus.kind === 'contact'
          ? addContactButtonRef.current
          : pendingRowFocus.kind === 'address'
            ? addAddressButtonRef.current
            : addLinkButtonRef.current;
      // Com outra linha nova em aberto o botão fica desabilitado: o foco vai para ela.
      if (button?.disabled) {
        button.parentElement
          ?.querySelector('.row-list > :last-child')
          ?.querySelector<HTMLElement>('input:not(:disabled), select:not(:disabled), button:not(:disabled)')
          ?.focus();
      } else {
        button?.focus();
      }
    } else {
      formRef.current
        ?.querySelector<HTMLElement>(`[data-row-key="${pendingRowFocus.rowKey}"]`)
        ?.querySelector<HTMLElement>(
          'input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)',
        )
        ?.focus();
    }
    setPendingRowFocus(null);
  }, [pendingRowFocus]);
  const { dialogRef: discardDialogRef, captureTrigger: captureDiscardTrigger } = useModalFocusTrap(
    showDiscard,
    () => setShowDiscard(false),
  );

  /* Sujo = difere do estado inicial limpo carregado da API (ou do vazio de "novo"),
     mesmo quando um rascunho foi restaurado por cima dele. */
  const initialSnapshotRef = useRef<string | null>(null);
  if (initialSnapshotRef.current === null) {
    initialSnapshotRef.current = serializeFormValues(cleanFormValues(initial));
  }
  const isDirty =
    serializeFormValues({ name, cpf, birthDate, additionalInfo, contacts, addresses, links }) !== initialSnapshotRef.current;

  /* R1: guarda anti-spam do aviso de falha ao salvar o rascunho — true enquanto
     o episódio de falha persistir; um setItem bem-sucedido rearma (false). */
  const draftSaveWarnedRef = useRef(false);
  /* R2: token por linha da busca ViaCEP mais recente (Map<rowKey, seq>). Cada
     busca captura o token ao iniciar; resposta cujo token não é mais o da
     linha é ignorada por completo. Entradas nunca são removidas do Map:
     chaves de linha nunca são reutilizadas e desfazer (undo) reinsere a
     mesma chave — manter o seq monotônico evita colisão de token antigo. */
  const cepSearchSeqRef = useRef<Map<number, number>>(new Map());
  const nextCepSearchToken = (key: number): number => {
    const next = (cepSearchSeqRef.current.get(key) ?? 0) + 1;
    cepSearchSeqRef.current.set(key, next);
    return next;
  };
  const invalidateCepSearch = (key: number) => {
    nextCepSearchToken(key);
  };

  const clearDraftStorage = useCallback(() => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      /* armazenamento indisponível: segue sem persistir */
    }
  }, [draftKey]);

  const resetToCleanInitial = useCallback(() => {
    /* R2: o reset substitui todas as linhas — invalida buscas em voo das
       chaves antigas (extensão do gatilho (c) remover a linha). */
    for (const k of Array.from(cepSearchSeqRef.current.keys())) {
      cepSearchSeqRef.current.set(k, (cepSearchSeqRef.current.get(k) ?? 0) + 1);
    }
    const clean = cleanFormValues(initial);
    setName(clean.name);
    setCpf(clean.cpf);
    setBirthDate(clean.birthDate);
    setAdditionalInfo(clean.additionalInfo);
    setContacts(clean.contacts);
    setAddresses(clean.addresses);
    setLinks(clean.links);
    setFormErrors([]);
  }, [initial]);

  const discardDraftAndReset = useCallback(() => {
    clearDraftStorage();
    resetToCleanInitial();
  }, [clearDraftStorage, resetToCleanInitial]);

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  useEffect(() => {
    if (!isDirty) {
      clearDraftStorage();
      return;
    }
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          draftKey,
          JSON.stringify({ name, cpf, birthDate, additionalInfo, contacts, addresses, links } satisfies FormDraft),
        );
        /* R1: sucesso rearma o aviso — a próxima falha volta a avisar. */
        draftSaveWarnedRef.current = false;
      } catch {
        /* R1: uma vez por episódio de falha (sem spam a cada tecla); o
           formulário segue funcionando normalmente sem storage. */
        if (!draftSaveWarnedRef.current) {
          draftSaveWarnedRef.current = true;
          pushToast(
            'warning',
            'Não foi possível salvar o rascunho automático. Se a janela fechar agora, o que você digitou pode se perder.',
          );
        }
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [name, cpf, birthDate, additionalInfo, contacts, addresses, links, isDirty, draftKey, clearDraftStorage, pushToast]);

  useEffect(() => {
    if (!restoredDraft) return;
    pushToast('info', 'Rascunho anterior restaurado neste formulário.', {
      label: 'Descartar rascunho',
      onClick: discardDraftAndReset,
    });
  }, [restoredDraft, pushToast, discardDraftAndReset]);

  const clearFieldErrors = useCallback((fieldIds: string[]) => {
    if (fieldIds.length === 0) return;
    setFormErrors((prev) => {
      const next = prev.filter((e) => !e.fieldId || !fieldIds.includes(e.fieldId));
      return next.length === prev.length ? prev : next;
    });
  }, []);

  const openSectionsFor = (errs: FormFieldError[]) => {
    if (errs.length === 0) return;
    setOpenSections((prev) => {
      const next = { ...prev };
      errs.forEach((e) => {
        next[e.section] = true;
      });
      return next;
    });
  };

  /* IMP-020(2): na submissão com erros, auto-abre APENAS a primeira seção com erro. */
  const openFirstSectionWithError = (errs: FormFieldError[]) => {
    if (errs.length === 0) return;
    const firstSection = errs[0].section;
    setOpenSections((prev) => ({ ...prev, [firstSection]: true }));
  };

  const scheduleFocusError = (err: FormFieldError) => {
    const origin = document.activeElement;
    window.setTimeout(() => {
      // Quem já foi para outro campo não perde o foco no meio da digitação.
      const current = document.activeElement;
      if (current !== origin && current !== document.body) return;
      const el = document.getElementById(err.fieldId ?? `${SECTION_ACCORDION_ID[err.section]}-trigger`);
      if (el) {
        el.scrollIntoView({ block: 'center' });
        el.focus({ preventScroll: true });
      }
    }, 50);
  };

  const replaceFieldErrors = (newErrs: FormFieldError[], replaceIds: string[]) => {
    setFormErrors((prev) => [
      ...prev.filter((e) => !e.fieldId || !replaceIds.includes(e.fieldId)),
      ...newErrs,
    ]);
    openSectionsFor(newErrs);
  };

  const patchContact = (key: number, patch: Partial<ContactRow>) => {
    if (patch.value !== undefined || patch.type !== undefined) clearFieldErrors([`contact-value-${key}`]);
    const effectivePatch =
      patch.value !== undefined || patch.type !== undefined ? { ...patch, touched: true } : patch;
    setContacts((rows) => rows.map((r) => (r.key === key ? { ...r, ...effectivePatch } : r)));
  };
  const patchAddress = (key: number, patch: Partial<AddressRow>, opts?: { fromSearch?: boolean }) => {
    const cleared: string[] = [];
    /* Qualquer fim da busca (sucesso, falha ou edição) apaga o "Aguarde a busca do CEP". */
    const endsSearch = patch.searching !== true && addressesRef.current.some((r) => r.key === key && r.searching);
    if (patch.zipCode !== undefined || endsSearch) cleared.push(`address-zip-${key}`);
    if (patch.number !== undefined) cleared.push(`address-number-${key}`);
    if (patch.street !== undefined) cleared.push(`address-street-${key}`);
    if (patch.neighborhood !== undefined) cleared.push(`address-neighborhood-${key}`);
    if (patch.city !== undefined) cleared.push(`address-city-${key}`);
    if (patch.state !== undefined) cleared.push(`address-state-${key}`);
    clearFieldErrors(cleared);
    const isFieldChange =
      patch.zipCode !== undefined ||
      patch.number !== undefined ||
      patch.street !== undefined ||
      patch.neighborhood !== undefined ||
      patch.city !== undefined ||
      patch.state !== undefined ||
      patch.complement !== undefined;
    /* R2 (b): edição do usuário em qualquer campo do endereço invalida a
       busca em voo da linha e desliga `searching` na hora (não há mais busca
       vigente). Patches internos do searchCep passam { fromSearch: true }
       e nunca se autoinvalidam. */
    const invalidatesSearch = isFieldChange && !opts?.fromSearch;
    if (invalidatesSearch) invalidateCepSearch(key);
    const effectivePatch = isFieldChange
      ? { ...patch, touched: true, ...(invalidatesSearch ? { searching: false } : {}) }
      : patch;
    setAddresses((rows) => rows.map((r) => (r.key === key ? { ...r, ...effectivePatch } : r)));
  };

  const patchLink = (key: number, patch: Partial<LinkRow>) => {
    if (patch.otherPersonId !== undefined || patch.search !== undefined) clearFieldErrors([`link-person-${key}`]);
    if (patch.type !== undefined) clearFieldErrors([`link-type-${key}`]);
    if (patch.observation !== undefined) clearFieldErrors([`link-observation-${key}`]);
    const isFieldChange =
      patch.otherPersonId !== undefined || patch.type !== undefined || patch.observation !== undefined || patch.search !== undefined;
    const effectivePatch = isFieldChange ? { ...patch, touched: true } : patch;
    setLinks((rows) => rows.map((r) => (r.key === key ? { ...r, ...effectivePatch } : r)));
  };

  const linkRowError = (row: LinkRow): string | null => {
    if (row.otherPersonId === undefined) return 'Selecione uma pessoa para o vínculo.';
    if (row.type === '') return 'Selecione o tipo do vínculo.';
    if (initial && row.otherPersonId === initial.id) return 'A pessoa não pode ser vinculada a si mesma.';
    if (row.observation.trim().length > 255) return 'Observação deve ter no máximo 255 caracteres.';
    const dup = links.some((r) => r.key !== row.key && r.otherPersonId === row.otherPersonId);
    if (dup) return 'Pessoa já vinculada nesta lista.';
    return null;
  };

  const linkRowErrorFieldId = (row: LinkRow): string => {
    if (row.otherPersonId === undefined) return `link-person-${row.key}`;
    if (row.type === '') return `link-type-${row.key}`;
    return `link-observation-${row.key}`;
  };

  const linkSearchSeqRef = useRef<Map<number, number>>(new Map());
  const [linkSearchStatus, setLinkSearchStatus] = useState<
    Record<number, { kind: 'empty' } | { kind: 'error'; message: string }>
  >({});
  const clearLinkSearchStatus = (key: number) => {
    setLinkSearchStatus((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };
  const handleLinkSearch = async (row: LinkRow, text: string) => {
    patchLink(row.key, { search: text, otherPersonId: undefined, otherName: '', otherCpf: '', results: [] });
    clearLinkSearchStatus(row.key);
    const token = (linkSearchSeqRef.current.get(row.key) ?? 0) + 1;
    linkSearchSeqRef.current.set(row.key, token);
    if (!text.trim()) return;
    try {
      const data = await listPersons(text.trim(), 1);
      if (linkSearchSeqRef.current.get(row.key) !== token) return;
      const chosen = new Set(links.filter((r) => r.key !== row.key && r.otherPersonId !== undefined).map((r) => r.otherPersonId));
      const results = data.items.filter((p) => p.id !== initial?.id && !chosen.has(p.id));
      setLinks((rows) => rows.map((r) => (r.key === row.key ? { ...r, results } : r)));
      if (results.length === 0) {
        setLinkSearchStatus((prev) => ({ ...prev, [row.key]: { kind: 'empty' } }));
      }
    } catch (err) {
      if (linkSearchSeqRef.current.get(row.key) !== token) return;
      setLinks((rows) => rows.map((r) => (r.key === row.key ? { ...r, results: [] } : r)));
      setLinkSearchStatus((prev) => ({
        ...prev,
        [row.key]: { kind: 'error', message: errorMessage(err, 'Não foi possível buscar pessoas.') },
      }));
    }
  };

  const saveLinkRow = (row: LinkRow, index: number) => {
    void index;
    const err = linkRowError(row);
    const fieldIds = [`link-person-${row.key}`, `link-type-${row.key}`, `link-observation-${row.key}`];
    if (err) {
      const fieldId = linkRowErrorFieldId(row);
      const fieldErr: FormFieldError = { fieldId, section: 'links', message: err };
      replaceFieldErrors([fieldErr], fieldIds);
      patchLink(row.key, { touched: true });
      scheduleFocusError(fieldErr);
      return;
    }
    clearFieldErrors(fieldIds);
    patchLink(row.key, { saved: true, touched: true, fromServer: false, observation: row.observation.trim() });
  };

  const setPrimaryContact = (key: number) => {
    setContacts((rows) => rows.map((r) => ({ ...r, isPrimary: r.key === key })));
  };
  const setPrimaryAddress = (key: number) => {
    setAddresses((rows) => rows.map((r) => ({ ...r, isPrimary: r.key === key })));
  };

  const undoRemovedRow = (snapshot: RemovedRowSnapshot) => {
    if (!formRef.current) return;
    const section: FormSection =
      snapshot.kind === 'contact' ? 'contacts' : snapshot.kind === 'address' ? 'addresses' : 'links';
    setOpenSections((prev) => (prev[section] ? prev : { ...prev, [section]: true }));
    if (snapshot.kind === 'link') {
      setLinks((rows) => {
        const next = [...rows];
        next.splice(Math.min(snapshot.index, next.length), 0, snapshot.row);
        return next;
      });
    } else if (snapshot.kind === 'contact') {
      setContacts((rows) => {
        const next = [...rows];
        next.splice(Math.min(snapshot.index, next.length), 0, snapshot.row);
        return next;
      });
    } else {
      setAddresses((rows) => {
        const next = [...rows];
        next.splice(Math.min(snapshot.index, next.length), 0, snapshot.row);
        return next;
      });
    }
    setPendingRowFocus({ target: 'row', kind: snapshot.kind, rowKey: snapshot.row.key });
  };

  const removeContactRow = (row: ContactRow, index: number) => {
    clearFieldErrors([`contact-value-${row.key}`]);
    setContacts((rows) => rows.filter((r) => r.key !== row.key));
    setPendingRowFocus({ target: 'add', kind: 'contact' });
    /* Linha vazia e sem id sai sem toast; com conteúdo ou id, oferece desfazer. */
    if (row.id === undefined && !contactHasContent(row)) return;
    const snapshot: RemovedRowSnapshot = { kind: 'contact', index, row: { ...row } };
    pushToast('warning', 'Contato removido.', { label: 'Desfazer', onClick: () => undoRemovedRow(snapshot) });
  };

  const removeAddressRow = (row: AddressRow, index: number) => {
    /* R2 (c): remover a linha invalida a busca em voo (vale mesmo após Desfazer,
       que reinsere a mesma chave com searching:false). */
    invalidateCepSearch(row.key);
    clearFieldErrors(addressFieldIds(row.key));
    setAddresses((rows) => rows.filter((r) => r.key !== row.key));
    setPendingRowFocus({ target: 'add', kind: 'address' });
    if (row.id === undefined && !addressHasContent(row)) return;
    const snapshot: RemovedRowSnapshot = { kind: 'address', index, row: { ...row, searching: false } };
    pushToast('warning', 'Endereço removido.', { label: 'Desfazer', onClick: () => undoRemovedRow(snapshot) });
  };

  const removeLinkRow = (row: LinkRow, index: number) => {
    clearFieldErrors([`link-person-${row.key}`, `link-type-${row.key}`, `link-observation-${row.key}`]);
    setLinks((rows) => rows.filter((r) => r.key !== row.key));
    setPendingRowFocus({ target: 'add', kind: 'link' });
    if (row.id === undefined && !linkHasContent(row)) return;
    const snapshot: RemovedRowSnapshot = { kind: 'link', index, row: { ...row } };
    pushToast('warning', 'Vínculo removido.', { label: 'Desfazer', onClick: () => undoRemovedRow(snapshot) });
  };

  const fieldErrorFor = (fieldId: string) => formErrors.find((e) => e.fieldId === fieldId);
  /* IMP-038 (Modern Web Guidance): aria-invalid="false" explícito até haver erro — atributo
     ausente faz Firefox/Safari anunciarem required vazio como inválido desde o load. */
  const autocompleteFor = (fieldId: string): string =>
    fieldId === 'person-name'
      ? 'name'
      : fieldId === 'person-birthdate'
        ? 'bday'
        : fieldId.startsWith('address-zip-')
          ? 'postal-code'
          : fieldId.startsWith('address-street-')
            ? 'address-line1'
            : fieldId.startsWith('address-city-')
              ? 'address-level2'
              : fieldId.startsWith('address-state-')
                ? 'address-level1'
                : 'off'; // CPF, nº da casa, bairro: sem token específico — autofill desligado
  const fieldProps = (fieldId: string) =>
    fieldErrorFor(fieldId)
      ? { 'aria-invalid': true as const, 'aria-describedby': `${fieldId}-error`, autoComplete: autocompleteFor(fieldId) }
      : { 'aria-invalid': false as const, 'aria-describedby': undefined, autoComplete: autocompleteFor(fieldId) };
  /* IMP-035: o slot do erro é sempre renderizado (vazio = invisível, mas ocupando
     a altura de 1 linha via CSS) para o erro não empurrar o campo ao aparecer. */
  const fieldErrorText = (fieldId: string) => {
    const err = fieldErrorFor(fieldId);
    return (
      <p
        id={`${fieldId}-error`}
        className={`field__error${err ? '' : ' field__error--empty'}`}
        aria-hidden={err ? undefined : true}
      >
        {err?.message ?? ''}
      </p>
    );
  };

  /* Esc + trap de Tab + retorno de foco do modal de descarte: useModalFocusTrap (IMP-014/F12). */
  const handleCancel = () => {
    if (isDirty) {
      captureDiscardTrigger();
      setShowDiscard(true);
    } else {
      clearDraftStorage();
      onCancel();
    }
  };

  const handleContactType = (row: ContactRow, type: ContactType) => {
    const value = isPhoneType(type) ? formatPhoneInput(row.value) : row.value;
    patchContact(row.key, { type, value });
  };

  const handleContactValue = (row: ContactRow, raw: string) => {
    patchContact(row.key, { value: isPhoneType(row.type) ? formatPhoneInput(raw) : raw });
  };

  const saveContactRow = (row: ContactRow, index: number) => {
    void index;
    const fieldId = `contact-value-${row.key}`;
    const err = contactRowError(row);
    if (err) {
      const fieldErr: FormFieldError = { fieldId, section: 'contacts', message: err };
      replaceFieldErrors([fieldErr], [fieldId]);
      patchContact(row.key, { touched: true });
      scheduleFocusError(fieldErr);
      return;
    }
    clearFieldErrors([fieldId]);
    patchContact(row.key, { saved: true, touched: true, fromServer: false });
  };

  const saveAddressRow = (row: AddressRow, index: number) => {
    void index;
    const errs = addressFieldErrors(row);
    if (errs.length > 0) {
      replaceFieldErrors(errs, addressFieldIds(row.key));
      patchAddress(row.key, { touched: true });
      scheduleFocusError(errs[0]);
      return;
    }
    clearFieldErrors(addressFieldIds(row.key));
    patchAddress(row.key, { saved: true, state: row.state.trim().toUpperCase(), touched: true, fromServer: false });
  };

  const searchCep = async (row: AddressRow) => {
    /* IMP-036: resultado assertivo exige CEP válido E número preenchido — sem os dois,
       a busca nem dispara; cada pré-condição faltante vira erro inline no seu campo. */
    const cep = phoneDigits(row.zipCode);
    const prereqErrors: FormFieldError[] = [];
    if (cep.length !== 8) {
      const zipError = validateAddressFields(row).find((e) => e.field === 'zipCode');
      if (zipError)
        prereqErrors.push({ fieldId: `address-zip-${row.key}`, section: 'addresses', message: zipError.message });
    }
    if (!row.number.trim())
      prereqErrors.push({ fieldId: `address-number-${row.key}`, section: 'addresses', message: 'Informe o número.' });
    if (prereqErrors.length > 0) {
      replaceFieldErrors(prereqErrors, addressFieldIds(row.key));
      scheduleFocusError(prereqErrors[0]);
      return;
    }
    /* R2 (a): iniciar a busca emite um novo token para a linha, invalidando
       qualquer busca anterior ainda em voo. O token capturado é conferido
       antes de aplicar sucesso ou erro; divergindo, a resposta é ignorada
       por completo — sem patch e sem toast — e `searching` continua
       refletindo a busca mais recente da linha. */
    const token = nextCepSearchToken(row.key);
    patchAddress(row.key, { searching: true }, { fromSearch: true });
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as ViaCepResponse;
      if (data.erro) throw new Error('CEP não encontrado');
      if (cepSearchSeqRef.current.get(row.key) !== token) return;
      const current = addressesRef.current.find((r) => r.key === row.key) ?? row;
      const { patch, warning } = cepLookupPatch(data, current);
      if (warning) pushToast('warning', warning);
      patchAddress(
        row.key,
        {
          zipCode: maskCep(data.cep ?? cep),
          ...patch,
          searching: false,
        },
        { fromSearch: true },
      );
    } catch {
      if (cepSearchSeqRef.current.get(row.key) !== token) return;
      patchAddress(row.key, { searching: false }, { fromSearch: true });
      pushToast(
        'error',
        'Não foi possível buscar o CEP. Preencha logradouro, bairro, cidade e UF manualmente.',
      );
    }
  };
  const handleSave = async () => {
    /* IMP-030/D5: checagem/ set síncronos na entrada — 2º clique no mesmo tick
       retorna aqui sem emitir nova requisição. */
    if (savingRef.current) return;
    savingRef.current = true;
    const errors: FormFieldError[] = [];
    const nameErr = validateName(name);
    if (nameErr) errors.push({ fieldId: 'person-name', section: 'personal', message: nameErr });
    const cpfErr = validateCpf(cpf);
    if (cpfErr) errors.push({ fieldId: 'person-cpf', section: 'personal', message: cpfErr });
    const birthErr = validateBirthDate(birthDate);
    if (birthErr) errors.push({ fieldId: 'person-birthdate', section: 'personal', message: birthErr });

    if (contacts.length === 0)
      errors.push({ section: 'contacts', message: 'Cadastre ao menos 1 contato válido.' });
    contacts.forEach((row) => {
      const fieldId = `contact-value-${row.key}`;
      const err = contactRowError(row);
      if (err) {
        errors.push({ fieldId, section: 'contacts', message: err });
      }
    });

    if (addresses.length === 0)
      errors.push({ section: 'addresses', message: 'Cadastre ao menos 1 endereço válido.' });
    addresses.forEach((row, i) => {
      /* Salvar no meio da busca gravaria o CEP novo com o endereço antigo. */
      if (row.searching) {
        errors.push({
          fieldId: `address-zip-${row.key}`,
          section: 'addresses',
          message: `Aguarde a busca do CEP do endereço ${i + 1}.`,
        });
        return;
      }
      errors.push(...addressFieldErrors(row));
    });

    const linksPayload: Array<{ id?: number; otherPersonId: number; type: PersonLinkType; observation: string }> = [];
    links.forEach((row, i) => {
      const err = linkRowError(row);
      if (err) {
        errors.push({ fieldId: linkRowErrorFieldId(row), section: 'links', message: err });
        return;
      }
      if (row.otherPersonId === undefined || row.type === '') return;
      linksPayload.push({
        ...(row.id != null ? { id: row.id } : {}),
        otherPersonId: row.otherPersonId,
        type: row.type,
        observation: row.observation.trim(),
      });
    });

    if (errors.length > 0) {
      setFormErrors(errors);
      openFirstSectionWithError(errors);
      scheduleFocusError(errors[0]);
      savingRef.current = false;
      return;
    }
    setFormErrors([]);

    const payload: PersonPayload = {
      name: name.trim(),
      cpf: normalizeCpfDigits(cpf),
      birthDate,
      additionalInfo,
      contacts: contacts.map((r) => ({
        ...(r.id != null ? { id: r.id } : {}),
        type: r.type,
        value: isPhoneType(r.type) ? formatPhoneInput(r.value) : r.value.trim(),
        digitsValue: isPhoneType(r.type) ? phoneDigits(r.value) : null,
        isPrimary: r.isPrimary,
      })),
      addresses: addresses.map((r) => ({
        ...(r.id != null ? { id: r.id } : {}),
        zipCode: phoneDigits(r.zipCode),
        street: r.street.trim(),
        number: r.number.trim(),
        complement: r.complement.trim(),
        neighborhood: r.neighborhood.trim(),
        city: r.city.trim(),
        state: r.state.trim().toUpperCase(),
        isPrimary: r.isPrimary,
      })),
      links: linksPayload,
    };

    setSaving(true);
    try {
      if (isEdit && initial) {
        await updatePerson(initial.id, payload);
        pushToast('success', 'Alterações salvas com sucesso.');
        onSaved('edit');
      } else {
        await createPerson(payload);
        pushToast('success', 'Pessoa cadastrada com sucesso.');
        onSaved('create');
      }
      clearDraftStorage();
    } catch (err) {
      const message = errorMessage(err, 'Não foi possível salvar a pessoa.');
      if (isDuplicateCpfError(message)) {
        /* IMP-020(4): CPF duplicado (409) vira erro inline no campo CPF — sem
           toast duplicando; abre Dados pessoais e foca o campo. */
        const fieldErr: FormFieldError = {
          fieldId: 'person-cpf',
          section: 'personal',
          message,
        };
        setFormErrors([fieldErr]);
        openSectionsFor([fieldErr]);
        scheduleFocusError(fieldErr);
      } else {
        pushToast('error', message);
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const linkSentenceText = (row: LinkRow): string | null => {
    if (row.otherPersonId === undefined || row.type === '') return null;
    const target = name.trim() ? `de ${name.trim()}` : 'desta pessoa';
    return `${row.otherName} é ${LINK_TYPE_LABELS[row.type].toLowerCase()} ${target}.`;
  };

  const age = birthDate && isBirthDateValid(birthDate) ? calculateAge(birthDate) : null;
  const validContacts = contacts.filter((r) => contactRowError(r) === null).length;
  const validAddresses = addresses.filter((r) => validateAddress(r) === null).length;
  const contactsBadge = contacts.length > 0 && validContacts === contacts.length ? 'concluído' : 'pendente';
  const addressesBadge = addresses.length > 0 && validAddresses === addresses.length ? 'concluído' : 'pendente';

  /* IMP-020(1): o resumo é só índice (seção + contagem); a mensagem vive inline
     junto ao campo — ou, para erro sem campo, no topo da própria seção. */
  const errorSections = SECTION_ORDER.map((section) => {
    const inSection = formErrors.filter((e) => e.section === section);
    return inSection.length > 0 ? { section, count: inSection.length, first: inSection[0] } : null;
  }).filter((s): s is { section: FormSection; count: number; first: FormFieldError } => s !== null);
  const sectionLevelErrors = (section: FormSection) =>
    formErrors.filter((e) => e.section === section && !e.fieldId);

  return (
    <form
      ref={formRef}
      className="person-form"
      noValidate
      onKeyDown={(e) => {
        /* IMP-013/F10: Enter em input/select NÃO submete (evita salvar no meio do
           cadastro); textarea mantém Enter como quebra de linha e botões mantêm a
           ativação nativa. Ctrl+Enter (ou Cmd+Enter) submete de qualquer campo,
           mas não quando o modal de fundir está aberto. */
        if (e.key !== 'Enter') return;
        const target = e.target as HTMLElement;
        if (target.tagName === 'TEXTAREA') return;
        if ((e.ctrlKey || e.metaKey) && !saving && !sectionModalOpen) {
          e.preventDefault();
          void handleSave();
          return;
        }
        if (target.closest('button')) return;
        if (target.tagName === 'INPUT' || target.tagName === 'SELECT') e.preventDefault();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave();
      }}
    >
      <div className="form-title-row">
        {station ? <span className="station-node form-station" aria-hidden="true">{station}</span> : null}
        <h2>{isEdit ? 'Editar pessoa' : 'Nova pessoa'}</h2>
        {initial ? <p className="form-person-name">{initial.name}</p> : null}
        {isEdit ? <button type="button" className="btn btn--secondary form-print" onClick={() => window.print()}>Imprimir ficha</button> : null}
      </div>
      <p className="form-required-legend">* obrigatórios</p>

      {isPendingImport ? (
        <div className="import-pending-banner" role="status">
          <p>Cadastro importado, ainda não conferido — confira os dados e salve para concluir a revisão.</p>
        </div>
      ) : null}

      {!isEdit ? (
        <div className="form-steps" aria-label="Etapas do cadastro">
          <p className="form-steps__line">
            <strong>1 Preencha os contatos e endereços</strong>
          </p>
          <p className="form-steps__line">
            <strong>2 Salve a pessoa</strong>
          </p>
          <p className="form-steps__counters">
            Contatos prontos {validContacts}/{contacts.length} · Endereços prontos{' '}
            {validAddresses}/{addresses.length}
          </p>
        </div>
      ) : null}

      {formErrors.length > 0 ? (
        <div className="form-errors" role="alert">
          <h3>Corrija os campos abaixo</h3>
          <ul>
            {errorSections.map((sec) => (
              <li key={sec.section}>
                <a
                  href={`#${SECTION_ACCORDION_ID[sec.section]}-trigger`}
                  onClick={(e) => {
                    e.preventDefault();
                    openSectionsFor([sec.first]);
                    scheduleFocusError(sec.first);
                  }}
                >
                  {SECTION_LABELS[sec.section]} — {sec.count} {sec.count === 1 ? 'erro' : 'erros'}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Accordion
        id="form-personal"
        title="Dados pessoais"
        open={openSections.personal}
        onOpenChange={(v) => setOpenSections((prev) => ({ ...prev, personal: v }))}
      >
        <div className="grid grid--2">
          <div className="field">
            <label htmlFor="person-name">Nome *</label>
            <input
              id="person-name"
              ref={nameInputRef}
              type="text"
              required
              aria-required="true"
              value={name}
              {...fieldProps('person-name')}
              onChange={(e) => {
                setName(e.target.value);
                clearFieldErrors(['person-name']);
              }}
            />
            {fieldErrorText('person-name')}
          </div>
          <div className="field">
            <label htmlFor="person-cpf">CPF *</label>
            <input
              id="person-cpf"
              type="text"
              inputMode="numeric"
              required
              aria-required="true"
              value={cpf}
              {...fieldProps('person-cpf')}
              onChange={(e) => {
                setCpf(formatCpf(e.target.value));
                clearFieldErrors(['person-cpf']);
              }}
              placeholder="000.000.000-00"
            />
            {fieldErrorText('person-cpf')}
          </div>
          <div className="field">
            <label htmlFor="person-birthdate">Data de nascimento *</label>
            <input
              id="person-birthdate"
              type="date"
              min={birthDateMinIsoLocal()}
              max={todayIsoLocal()}
              required
              aria-required="true"
              value={birthDate}
              {...fieldProps('person-birthdate')}
              onChange={(e) => {
                setBirthDate(e.target.value);
                clearFieldErrors(['person-birthdate']);
              }}
            />
            {fieldErrorText('person-birthdate')}
          </div>
          <div className="field">
            <label htmlFor="person-age">Idade</label>
            <p id="person-age" className="field__read-only">
              {age != null ? `${formatAge(age)} · calculada da data` : '— · calculada da data'}
            </p>
          </div>
        </div>
      </Accordion>
      <Accordion
        id="form-contacts"
        title="Contatos"
        count={contacts.length}
        badge={contactsBadge}
        open={openSections.contacts}
        onOpenChange={(v) => setOpenSections((prev) => ({ ...prev, contacts: v }))}
      >
        {sectionLevelErrors('contacts').map((e, i) => (
          <p key={i} className="field__error">
            {e.message}
          </p>
        ))}
        <div className="row-list">
          {contacts.map((row, i) => (
            <div className="contact-row" key={row.key} data-row-key={row.key}>
              <div className="field">
                <label htmlFor={`contact-type-${row.key}`}>Tipo *</label>
                <select
                  id={`contact-type-${row.key}`}
                  aria-label={`Tipo do contato ${i + 1} *`}
                  required
                  aria-required="true"
                  value={row.type}
                  disabled={row.saved}
                  onChange={(e) => handleContactType(row, e.target.value as ContactType)}
                >
                  {(Object.keys(CONTACT_TYPE_LABELS) as ContactType[]).map((t) => (
                    <option key={t} value={t}>
                      {CONTACT_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field field--grow">
                <label htmlFor={`contact-value-${row.key}`}>Valor *</label>
                <input
                  id={`contact-value-${row.key}`}
                  aria-label={`Valor do contato ${i + 1} *`}
                  required
                  aria-required="true"
                  type={row.type === 'Email' ? 'email' : 'text'}
                  inputMode={isPhoneType(row.type) ? 'tel' : undefined}
                  value={row.value}
                  {...fieldProps(`contact-value-${row.key}`)}
                  autoComplete={row.type === 'Email' ? 'email' : isPhoneType(row.type) ? 'tel' : 'off'}
                  disabled={row.saved}
                  placeholder={
                    row.type === 'LandlinePhone'
                      ? '(00) 0000-0000'
                      : row.type === 'CellPhone'
                        ? '(00) 00000-0000'
                        : row.type === 'Email'
                          ? 'nome@exemplo.com'
                          : 'Descreva o contato'
                  }
                  onChange={(e) => handleContactValue(row, e.target.value)}
                />
                {fieldErrorText(`contact-value-${row.key}`)}
              </div>
              <div className="row-actions" aria-label={`Ações do contato ${i + 1}`}>
                <span
                  className={`row-chip ${
                    row.saved ? 'row-chip--saved' : row.touched ? 'row-chip--pending' : 'row-chip--neutral'
                  }`}
                >
                  {row.saved
                    ? row.fromServer
                      ? 'Salvo'
                      : 'Confirmado nesta tela'
                    : row.touched
                      ? 'Em edição'
                      : 'Aguardando preenchimento'}
                </span>
                <button
                  type="button"
                  className="btn btn--secondary"
                  aria-pressed={row.isPrimary}
                  aria-label={`Contato ${i + 1} principal`}
                  onClick={() => setPrimaryContact(row.key)}
                >
                  Principal
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => (row.saved ? patchContact(row.key, { saved: false }) : saveContactRow(row, i))}
                >
                  {row.saved ? 'Editar' : 'Confirmar'}
                </button>
                <button
                  type="button"
                  className="btn btn--danger-ghost"
                  aria-label={`Remover contato ${i + 1}`}
                  onClick={() => removeContactRow(row, i)}
                >
                  Remover
                </button>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn btn--secondary"
          ref={addContactButtonRef}
          disabled={contacts.some((r) => !r.saved && r.id === undefined)}
          onClick={() => setContacts((rows) => [...rows, emptyContactRow()])}
        >
          Adicionar contato
        </button>
      </Accordion>

      <Accordion
        id="form-addresses"
        title="Endereços"
        count={addresses.length}
        badge={addressesBadge}
        open={openSections.addresses}
        onOpenChange={(v) => setOpenSections((prev) => ({ ...prev, addresses: v }))}
      >
        {sectionLevelErrors('addresses').map((e, i) => (
          <p key={i} className="field__error">
            {e.message}
          </p>
        ))}
        <div className="row-list">
          {addresses.map((row, i) => (
            <fieldset key={row.key} className="address-row" data-row-key={row.key}>
              <legend className="visually-hidden">Endereço {i + 1}</legend>
              <div className="address-grid">
                <div className="field">
                  <label htmlFor={`address-zip-${row.key}`}>CEP *</label>
                  <input
                    id={`address-zip-${row.key}`}
                    aria-label={`CEP do endereço ${i + 1} *`}
                    required
                    aria-required="true"
                    type="text"
                    inputMode="numeric"
                    value={row.zipCode}
                    {...fieldProps(`address-zip-${row.key}`)}
                    disabled={row.saved}
                    placeholder="00000-000"
                    onChange={(e) => patchAddress(row.key, { zipCode: maskCep(e.target.value) })}
                  />
                  {fieldErrorText(`address-zip-${row.key}`)}
                </div>
                <div className="field">
                  <label htmlFor={`address-number-${row.key}`}>Número *</label>
                  <input
                    id={`address-number-${row.key}`}
                    aria-label={`Número do endereço ${i + 1} *`}
                    required
                    aria-required="true"
                    type="text"
                    value={row.number}
                    {...fieldProps(`address-number-${row.key}`)}
                    disabled={row.saved}
                    onChange={(e) => patchAddress(row.key, { number: e.target.value })}
                  />
                  {fieldErrorText(`address-number-${row.key}`)}
                </div>
              </div>
              <div className="grid grid--2">
                <div className="field">
                  <label htmlFor={`address-street-${row.key}`}>Logradouro *</label>
                  <input
                    id={`address-street-${row.key}`}
                    aria-label={`Logradouro do endereço ${i + 1} *`}
                    required
                    aria-required="true"
                    type="text"
                    value={row.street}
                    {...fieldProps(`address-street-${row.key}`)}
                    disabled={row.saved}
                    onChange={(e) => patchAddress(row.key, { street: e.target.value })}
                  />
                  {fieldErrorText(`address-street-${row.key}`)}
                </div>
                <div className="field">
                  <label htmlFor={`address-complement-${row.key}`}>Complemento</label>
                  <input
                    id={`address-complement-${row.key}`}
                    aria-label={`Complemento do endereço ${i + 1}`}
                    type="text"
                    autoComplete="address-line2"
                    value={row.complement}
                    disabled={row.saved}
                    onChange={(e) => patchAddress(row.key, { complement: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`address-neighborhood-${row.key}`}>Bairro *</label>
                  <input
                    id={`address-neighborhood-${row.key}`}
                    aria-label={`Bairro do endereço ${i + 1} *`}
                    required
                    aria-required="true"
                    type="text"
                    value={row.neighborhood}
                    {...fieldProps(`address-neighborhood-${row.key}`)}
                    disabled={row.saved}
                    onChange={(e) => patchAddress(row.key, { neighborhood: e.target.value })}
                  />
                  {fieldErrorText(`address-neighborhood-${row.key}`)}
                </div>
                {/* IMP-036: 7 campos em 2 colunas — Cidade e UF dividem a coluna da direita, na mesma linha. */}
                <div className="address-city-state">
                <div className="field">
                  <label htmlFor={`address-city-${row.key}`}>Cidade *</label>
                  <input
                    id={`address-city-${row.key}`}
                    aria-label={`Cidade do endereço ${i + 1} *`}
                    required
                    aria-required="true"
                    type="text"
                    value={row.city}
                    {...fieldProps(`address-city-${row.key}`)}
                    disabled={row.saved}
                    onChange={(e) => patchAddress(row.key, { city: e.target.value })}
                  />
                  {fieldErrorText(`address-city-${row.key}`)}
                </div>
                <div className="field">
                  <label htmlFor={`address-state-${row.key}`}>UF *</label>
                  <select
                    id={`address-state-${row.key}`}
                    aria-label={`UF do endereço ${i + 1} *`}
                    required
                    aria-required="true"
                    value={row.state}
                    {...fieldProps(`address-state-${row.key}`)}
                    disabled={row.saved}
                    onChange={(e) => patchAddress(row.key, { state: e.target.value.toUpperCase() })}
                  >
                    <option value="">Selecione</option>
                    {BRAZIL_UFS.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </select>
                  {fieldErrorText(`address-state-${row.key}`)}
                </div>
                </div>
              </div>
              {/* IMP-036: ações da linha DEPOIS da UF — botões no meio do formulário não fazem sentido (pedido do dono). */}
              <div className="address-actions">
                <button
                  type="button"
                  className="btn btn--secondary"
                  title="Busca pelo CEP informado (requer CEP válido e número preenchido) e preenche logradouro, bairro, cidade e UF"
                  disabled={row.searching || row.saved}
                  onClick={() => void searchCep(row)}
                >
                  {row.searching ? (
                    'Buscando...'
                  ) : (
                    <>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <circle cx="11" cy="11" r="7" />
                        <path d="m20 20-3.5-3.5" />
                      </svg>
                      Buscar CEP
                    </>
                  )}
                </button>
                <span
                  className={`row-chip ${
                    row.saved ? 'row-chip--saved' : row.touched ? 'row-chip--pending' : 'row-chip--neutral'
                  }`}
                >
                  {row.saved
                    ? row.fromServer
                      ? 'Salvo'
                      : 'Confirmado nesta tela'
                    : row.touched
                      ? 'Em edição'
                      : 'Aguardando preenchimento'}
                </span>
                <button
                  type="button"
                  className="btn btn--secondary"
                  aria-pressed={row.isPrimary}
                  aria-label={`Endereço ${i + 1} principal`}
                  onClick={() => setPrimaryAddress(row.key)}
                >
                  Principal
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => (row.saved ? patchAddress(row.key, { saved: false }) : saveAddressRow(row, i))}
                >
                  {row.saved ? 'Editar' : 'Confirmar'}
                </button>
                <button
                  type="button"
                  className="btn btn--danger-ghost"
                  aria-label={`Remover endereço ${i + 1}`}
                  onClick={() => removeAddressRow(row, i)}
                >
                  Remover
                </button>
              </div>
            </fieldset>
          ))}
        </div>
        <button
          type="button"
          className="btn btn--secondary"
          ref={addAddressButtonRef}
          disabled={addresses.some((r) => !r.saved && r.id === undefined)}
          onClick={() => setAddresses((rows) => [...rows, emptyAddressRow()])}
        >
          Adicionar endereço
        </button>
      </Accordion>

      <Accordion
        id="form-links"
        title="Vínculos"
        count={links.length}
        open={openSections.links}
        onOpenChange={(v) => setOpenSections((prev) => ({ ...prev, links: v }))}
      >
        {sectionLevelErrors('links').map((e, i) => (
          <p key={i} className="field__error">
            {e.message}
          </p>
        ))}
        <div className="row-list">
          {links.map((row, i) => {
            const sentence = linkSentenceText(row);
            const linkSearch = linkSearchStatus[row.key];
            const typeError = fieldErrorFor(`link-type-${row.key}`);
            const typeDescribedBy =
              [
                sentence ? `link-sentence-${row.key}` : null,
                typeError ? `link-type-${row.key}-error` : null,
              ]
                .filter(Boolean)
                .join(' ') || undefined;
            return (
            <div className="contact-row link-row" key={row.key} data-row-key={row.key}>
              <div className="field link-field--pessoa">
                <label htmlFor={`link-person-${row.key}`}>Pessoa *</label>
                {row.otherPersonId !== undefined ? (
                  <>
                    <p className="field__read-only" id={`link-person-${row.key}`}>
                      {row.otherName} — CPF {formatCpf(row.otherCpf)}
                    </p>
                    <button
                      type="button"
                      className="btn btn--secondary btn--small"
                      disabled={row.saved}
                      onClick={() => {
                        clearLinkSearchStatus(row.key);
                        patchLink(row.key, { otherPersonId: undefined, otherName: '', otherCpf: '', search: '', results: [] });
                      }}
                    >
                      Trocar pessoa
                    </button>
                  </>
                ) : (
                  <>
                    <input
                      id={`link-person-${row.key}`}
                      aria-label={`Pessoa do vínculo ${i + 1} *`}
                      required
                      aria-required="true"
                      type="text"
                      value={row.search}
                      {...fieldProps(`link-person-${row.key}`)}
                      disabled={row.saved}
                      placeholder="Busque pelo nome ou CPF"
                      onChange={(e) => void handleLinkSearch(row, e.target.value)}
                    />
                    {linkSearch?.kind === 'empty' ? <p role="status">Nenhuma pessoa encontrada.</p> : null}
                    {linkSearch?.kind === 'error' ? (
                      <div className="inline-error" role="alert">
                        <p>{linkSearch.message}</p>
                      </div>
                    ) : null}
                    {row.results.length > 0 ? (
                      <ul className="link-picker-results">
                        {row.results.map((p) => (
                          <li key={p.id}>
                            <button
                              type="button"
                              className="btn btn--secondary btn--small"
                              onClick={() => {
                                clearLinkSearchStatus(row.key);
                                patchLink(row.key, {
                                  otherPersonId: p.id,
                                  otherName: p.name,
                                  otherCpf: p.cpf,
                                  search: '',
                                  results: [],
                                });
                              }}
                            >
                              {p.name} — CPF {formatCpf(p.cpf)}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                )}
                {fieldErrorText(`link-person-${row.key}`)}
              </div>
              <div className="field link-field--tipo">
                <label htmlFor={`link-type-${row.key}`}>Tipo *</label>
                <select
                  id={`link-type-${row.key}`}
                  aria-label={`Tipo do vínculo ${i + 1} *`}
                  required
                  aria-required="true"
                  value={row.type}
                  disabled={row.saved}
                  {...fieldProps(`link-type-${row.key}`)}
                  aria-describedby={typeDescribedBy}
                  onChange={(e) => {
                    if (isPersonLinkType(e.target.value)) patchLink(row.key, { type: e.target.value });
                  }}
                >
                  {row.type === '' ? <option value="">Selecione</option> : null}
                  {(Object.keys(LINK_TYPE_LABELS) as PersonLinkType[]).map((t) => (
                    <option key={t} value={t}>
                      {LINK_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
                {sentence ? (
                  <p className="field__read-only" id={`link-sentence-${row.key}`}>
                    {sentence}
                  </p>
                ) : null}
                {fieldErrorText(`link-type-${row.key}`)}
              </div>
              <div className="field link-field--obs">
                <label htmlFor={`link-observation-${row.key}`}>Observação</label>
                <input
                  id={`link-observation-${row.key}`}
                  aria-label={`Observação do vínculo ${i + 1}`}
                  type="text"
                  value={row.observation}
                  {...fieldProps(`link-observation-${row.key}`)}
                  disabled={row.saved}
                  maxLength={255}
                  onChange={(e) => patchLink(row.key, { observation: e.target.value })}
                />
                {fieldErrorText(`link-observation-${row.key}`)}
              </div>
              <div className="row-actions" aria-label={`Ações do vínculo ${i + 1}`}>
                <span
                  className={`row-chip ${
                    row.saved ? 'row-chip--saved' : row.touched ? 'row-chip--pending' : 'row-chip--neutral'
                  }`}
                >
                  {row.saved
                    ? row.fromServer
                      ? 'Salvo'
                      : 'Confirmado nesta tela'
                    : row.touched
                      ? 'Em edição'
                      : 'Aguardando preenchimento'}
                </span>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => (row.saved ? patchLink(row.key, { saved: false }) : saveLinkRow(row, i))}
                >
                  {row.saved ? 'Editar' : 'Confirmar'}
                </button>
                <button
                  type="button"
                  className="btn btn--danger-ghost"
                  aria-label={`Remover vínculo ${i + 1}`}
                  onClick={() => removeLinkRow(row, i)}
                >
                  Remover
                </button>
              </div>
            </div>
            );
          })}
        </div>
        <button
          type="button"
          className="btn btn--secondary"
          ref={addLinkButtonRef}
          disabled={links.some((r) => !r.saved)}
          onClick={() => {
            const row = emptyLinkRow();
            setLinks((rows) => [...rows, row]);
            setPendingRowFocus({ target: 'row', kind: 'link', rowKey: row.key });
          }}
        >
          Adicionar vínculo
        </button>
      </Accordion>

      <Accordion
        id="form-additional"
        title="Informações adicionais"
        open={openSections.additional}
        onOpenChange={(v) => setOpenSections((prev) => ({ ...prev, additional: v }))}
      >
        <div className="field">
          <label htmlFor="person-additional-info">Informações adicionais</label>
          <textarea
            id="person-additional-info"
            rows={4}
            value={additionalInfo}
            onChange={(e) => setAdditionalInfo(e.target.value)}
          />
        </div>
      </Accordion>

      {isEdit && initial ? <AttachmentsSection personId={initial.id} onModalOpenChange={setSectionModalOpen} /> : null}
      {isEdit && initial ? <PersonFollowups personId={initial.id} personName={initial.name} pushToast={pushToast} /> : null}
      {isEdit && initial ? (
        <MergeSection
          initialId={initial.id}
          initialName={initial.name}
          initialCpf={initial.cpf}
          presetChoice={mergePreset}
          isDirty={isDirty}
          pushToast={pushToast}
          onMerged={() => onSaved('edit')}
          onModalOpenChange={setSectionModalOpen}
        />
      ) : null}

      <div className="form-footer">
        <button type="button" className="btn btn--secondary" onClick={handleCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn--primary" disabled={saving}>
          {saving ? 'Salvando…' : 'Salvar pessoa · Ctrl+Enter'}
        </button>
      </div>

      {showDiscard ? (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowDiscard(false);
          }}
        >
          <div
            ref={discardDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="discard-dialog-title"
            aria-describedby="discard-dialog-desc"
            className="modal"
          >
            <h2 id="discard-dialog-title">Descartar alterações?</h2>
            <p id="discard-dialog-desc">
              Há alterações não salvas neste formulário. Descartar vai perder essas alterações e
              voltar à lista.
            </p>
            <div className="modal__actions">
              <button
                type="button"
                className="btn btn--secondary"
                autoFocus
                onClick={() => setShowDiscard(false)}
              >
                Continuar editando
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  setShowDiscard(false);
                  clearDraftStorage();
                  onCancel();
                }}
              >
                Descartar alterações
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
/* ---------------- Importação (IMP-041b) ---------------- */

/* ---------------- Importação (IMP-044: sessão no servidor, um CPF por vez) ---------------- */

type ImportPhase = 'select' | 'sending' | 'review' | 'done';
type CsvKind = 'pessoas' | 'contatos' | 'enderecos';
const CSV_TITLES: Record<CsvKind, string> = { pessoas: 'Pessoas', contatos: 'Contatos', enderecos: 'Endereços' };
const CSV_HEADERS: Record<CsvKind, string> = {
  pessoas: 'nome,cpf,data_nascimento,informacoes_adicionais',
  contatos: 'cpf,tipo,valor',
  enderecos: 'cpf,cep,numero,complemento,logradouro,bairro,cidade,uf',
};
const CSV_HELP: Record<CsvKind, string> = {
  pessoas: 'Colunas: nome, cpf, data_nascimento (dd/mm/aaaa ou aaaa-mm-dd) e informacoes_adicionais.',
  contatos: 'Colunas: cpf, tipo (celular, telefone, email ou outro) e valor.',
  enderecos: 'Colunas: cpf, cep, numero, complemento, logradouro, bairro, cidade e uf (sigla).',
};
function downloadTemplate(kind: CsvKind) {
  const blob = new Blob([`${CSV_HEADERS[kind]}\n`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${kind}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Converte o tipo de contato do CSV (português ou já o valor do servidor) para os 4 valores aceitos; `''` = não reconhecido/vazio. */
function toContactType(raw: string): ContactType | '' {
  const v = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '');
  if (['landlinephone', 'fixo', 'telefone', 'telefonefixo'].includes(v)) return 'LandlinePhone';
  if (['cellphone', 'celular', 'telefonecelular'].includes(v)) return 'CellPhone';
  if (['email', 'e-mail'].includes(v)) return 'Email';
  if (['outro', 'outros', 'other'].includes(v)) return 'Other';
  return '';
}

function toBrazilUf(raw: string): string {
  const v = raw.trim().toUpperCase();
  return (BRAZIL_UFS as readonly string[]).includes(v) ? v : '';
}
interface ImportContactDraft { key: number; type: ContactType | ''; rawType: string; value: string; isPrimary: boolean }
interface ImportAddressDraft { key: number; cep: string; logradouro: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string; rawUf: string; isPrimary: boolean }
interface ImportConfirmError { message: string; targetId: string }
interface ImportDraft {
  name: string;
  cpf: string;
  birthDate: string;
  additionalInfo: string;
  contacts: ImportContactDraft[];
  addresses: ImportAddressDraft[];
}
interface ImportErrors {
  name?: string;
  cpf?: string;
  birthDate?: string;
  contacts: Record<number, string>;
  contactTypes: Record<number, string>;
  addresses: Record<string, string>;
}
const emptyImportErrors = (): ImportErrors => ({ contacts: {}, contactTypes: {}, addresses: {} });
const IMPORT_ADDRESS_FIELDS: Partial<Record<keyof ImportAddressDraft, AddressField>> = {
  cep: 'zipCode',
  logradouro: 'street',
  numero: 'number',
  bairro: 'neighborhood',
  cidade: 'city',
  uf: 'state',
};
const emptyImportAddress = (): ImportAddressDraft => ({ key: nextRowKey(), cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '', rawUf: '', isPrimary: false });
function csvIsPrimary(raw: unknown): boolean {
  return typeof raw === 'string' && raw.trim().toLowerCase() === 'sim';
}
function importBirthDateError(raw: string): string | undefined {
  if (!raw.trim() || toIsoDateOnly(raw)) return undefined;
  return `A data do arquivo ("${raw}") não é válida. Informe a data correta.`;
}
function importContactTypeError(c: ImportContactDraft): string | null {
  if (c.type !== '') return null;
  return c.rawType.trim() === ''
    ? 'Escolha o tipo do contato.'
    : `Tipo "${c.rawType}" não reconhecido. Escolha um tipo.`;
}
function importAddressUfError(a: ImportAddressDraft): string | null {
  if (a.uf !== '' || a.rawUf.trim() === '') return null;
  return `UF "${a.rawUf.trim()}" não reconhecida. Escolha a UF.`;
}
function toImportDraft(r: ImportRecord): ImportDraft {
  return {
    name: r.person.nome,
    cpf: normalizeCpfDigits(r.person.cpf).length === 11 ? formatCpf(r.person.cpf) : r.person.cpf,
    birthDate: toIsoDateOnly(r.person.data_nascimento),
    additionalInfo: r.person.informacoes_adicionais,
    contacts: r.contacts.map((c) => ({ key: nextRowKey(), type: toContactType(c.tipo), rawType: c.tipo, value: c.valor, isPrimary: csvIsPrimary((c as { principal?: string }).principal) })),
    addresses: r.addresses.map((a) => ({ key: nextRowKey(), cep: a.cep, logradouro: a.logradouro, numero: a.numero, complemento: a.complemento, bairro: a.bairro, cidade: a.cidade, uf: toBrazilUf(a.uf), rawUf: a.uf, isPrimary: csvIsPrimary((a as { principal?: string }).principal) })),
  };
}

/** Aviso da importação: contatos e endereços que ficam de fora por não terem pessoa em pessoas.csv. */
function OrphansNotice({ orphans }: { orphans: ImportOrphans }) {
  const { contacts, addresses } = orphans;
  const total = contacts.total + addresses.total;
  if (total === 0) return null;
  const parts = [
    contacts.total > 0 ? `${contacts.total} ${contacts.total === 1 ? 'contato' : 'contatos'}` : '',
    addresses.total > 0 ? `${addresses.total} ${addresses.total === 1 ? 'endereço' : 'endereços'}` : '',
  ].filter(Boolean);
  const groups = [
    { title: 'Arquivo de contatos', group: contacts },
    { title: 'Arquivo de endereços', group: addresses },
  ].filter((g) => g.group.total > 0);
  return (
    <details className="import-warnings-list import-orphans">
      <summary>
        {parts.join(' e ')} sem pessoa correspondente {total === 1 ? 'não será importado' : 'não serão importados'}. Ver linhas
      </summary>
      <p>O CPF destas linhas não está no arquivo de pessoas.</p>
      {groups.map(({ title, group }) => (
        <div key={title}>
          <h3>{title}</h3>
          <ul>
            {group.sample.map((s) => (
              <li key={s.lineNumber}>
                Linha {s.lineNumber} — {s.cpf === '' ? 'sem CPF' : `CPF ${s.cpf.length === 11 ? formatCpf(s.cpf) : s.cpf}`}
              </li>
            ))}
            {group.total > group.sample.length ? <li>e mais {group.total - group.sample.length}</li> : null}
          </ul>
        </div>
      ))}
    </details>
  );
}

interface ImportWizardProps {
  pushToast: PushToast;
  onBackToPeople: () => void;
  onGoConference: () => void;
  onImported: () => void;
}
function ImportWizard({ pushToast, onBackToPeople, onGoConference, onImported }: ImportWizardProps) {
  const [phase, setPhase] = useState<ImportPhase>('select');
  const [files, setFiles] = useState<Record<CsvKind, File | null>>({ pessoas: null, contatos: null, enderecos: null });
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [record, setRecord] = useState<ImportRecord | null>(null);
  const recordRef = useRef(record);
  recordRef.current = record;
  const [draft, setDraft] = useState<ImportDraft | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  type ImportRowFocus = { target: 'add'; kind: 'contact' | 'address' } | { target: 'row'; rowKey: number };
  type RemovedImportRow =
    | { kind: 'contact'; index: number; row: ImportContactDraft; lineNumber: number }
    | { kind: 'address'; index: number; row: ImportAddressDraft; lineNumber: number };
  const [rowFocus, setRowFocus] = useState<ImportRowFocus | null>(null);
  const wizardRef = useRef<HTMLDivElement | null>(null);
  const addContactButtonRef = useRef<HTMLButtonElement | null>(null);
  const addAddressButtonRef = useRef<HTMLButtonElement | null>(null);
  const [confirmedCount, setConfirmedCount] = useState(0);
  const [orphans, setOrphans] = useState<ImportOrphans | 'error' | null>(null);
  const [cepSearching, setCepSearching] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmErrors, setConfirmErrors] = useState<ImportConfirmError[] | null>(null);
  const [errorSeq, setErrorSeq] = useState(0);
  const [skippedLines, setSkippedLines] = useState<number[]>([]);
  const [importErrors, setImportErrors] = useState<ImportErrors>(emptyImportErrors);
  const [showLeave, setShowLeave] = useState(false);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const summaryRef = useRef<HTMLParagraphElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const { dialogRef: leaveDialogRef, captureTrigger: captureLeaveTrigger } = useModalFocusTrap(
    showLeave,
    () => setShowLeave(false),
  );

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  useEffect(() => {
    if (phase !== 'review' && phase !== 'done') return;
    const el = summaryRef.current;
    if (!el) return;
    window.scrollTo(0, 0);
    el.focus({ preventScroll: true });
  }, [phase, record]);

  useEffect(() => {
    if (errorSeq === 0) return;
    const el = errorRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'center' });
  }, [errorSeq]);

  useEffect(() => {
    if (phase !== 'sending' && phase !== 'review') return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [phase]);

  useEffect(() => {
    if (!rowFocus) return;
    if (rowFocus.target === 'add') {
      (rowFocus.kind === 'contact' ? addContactButtonRef.current : addAddressButtonRef.current)?.focus();
    } else {
      wizardRef.current
        ?.querySelector<HTMLElement>(`[data-row-key="${rowFocus.rowKey}"]`)
        ?.querySelector<HTMLElement>('input:not(:disabled), select:not(:disabled)')
        ?.focus();
    }
    setRowFocus(null);
  }, [rowFocus]);

  const clearReportedError = () => {
    setError(null);
    setConfirmErrors(null);
  };
  const reportError = (message: string) => {
    setConfirmErrors(null);
    setError(message);
    setErrorSeq((n) => n + 1);
  };
  const reportConfirmErrors = (items: ImportConfirmError[]) => {
    setError(null);
    setConfirmErrors(items);
    setErrorSeq((n) => n + 1);
  };
  const focusImportTarget = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    el.focus({ preventScroll: true });
  };

  const kinds: CsvKind[] = ['pessoas', 'contatos', 'enderecos'];
  const enabled = (k: CsvKind) => kinds.indexOf(k) === 0 || files[kinds[kinds.indexOf(k) - 1]] !== null;
  const allReady = kinds.every((k) => files[k] !== null);
  const steps: Array<{ id: ImportPhase; label: string }> = [
    { id: 'select', label: 'Selecionar' },
    { id: 'review', label: 'Conferir' },
    { id: 'done', label: 'Concluir' },
  ];
  const currentStep = phase === 'sending' ? 'select' : phase;

  const applyNext = (next: ImportNext) => {
    setConfirmErrors(null);
    if (next.done) {
      setImportErrors(emptyImportErrors());
      setRecord(null);
      setDraft(null);
      setPhase('done');
      onImported();
      return;
    }
    const nextDraft = toImportDraft(next.record);
    const nextErrors = emptyImportErrors();
    const birthErr = importBirthDateError(next.record.person.data_nascimento);
    if (birthErr) nextErrors.birthDate = birthErr;
    for (const c of nextDraft.contacts) {
      const typeErr = importContactTypeError(c);
      if (typeErr) nextErrors.contactTypes[c.key] = typeErr;
    }
    for (const a of nextDraft.addresses) {
      const ufErr = importAddressUfError(a);
      if (ufErr) nextErrors.addresses[`${a.key}:state`] = ufErr;
    }
    setImportErrors(nextErrors);
    setRecord(next.record);
    setDraft(nextDraft);
    setPhase('review');
  };

  const handleStart = async () => {
    if (!allReady || busy) return;
    setBusy(true); clearReportedError(); setConfirmedCount(0); setSkippedLines([]); setPhase('sending');
    try {
      const created = await createImportSession();
      setSessionId(created.sessionId);
      for (const k of kinds) {
        await uploadImportFile(created.sessionId, k, files[k] as File);
      }
      applyNext(await nextImportRecord(created.sessionId));
      // Só um aviso: roda em paralelo e não impede a importação se falhar.
      fetchImportOrphans(created.sessionId).then(setOrphans, () => setOrphans('error'));
    } catch (err) {
      reportError(errorMessage(err, 'Não foi possível iniciar a importação.'));
      setPhase('select');
    } finally { setBusy(false); }
  };

  const handleConfirm = async () => {
    if (!sessionId || !record || !draft || busy) return;
    const errors: ImportErrors = emptyImportErrors();
    const items: ImportConfirmError[] = [];
    const nameErr = validateName(draft.name);
    if (nameErr) { errors.name = nameErr; items.push({ message: nameErr, targetId: 'imp-name' }); }
    const cpfErr = validateCpf(draft.cpf);
    if (cpfErr) { errors.cpf = cpfErr; items.push({ message: cpfErr, targetId: 'imp-cpf' }); }
    const birthErr = draft.birthDate.trim()
      ? validateBirthDate(draft.birthDate)
      : importBirthDateError(record.person.data_nascimento) ?? validateBirthDate(draft.birthDate);
    if (birthErr) { errors.birthDate = birthErr; items.push({ message: birthErr, targetId: 'imp-birth' }); }
    if (draft.contacts.length === 0) items.push({ message: 'Cadastre ao menos 1 contato válido.', targetId: 'imp-add-contact' });
    const typedContacts: Array<{ type: ContactType; value: string; isPrimary: boolean }> = [];
    draft.contacts.forEach((c, i) => {
      if (c.type === '') {
        const err = importContactTypeError(c) ?? 'Escolha o tipo do contato.';
        errors.contactTypes[c.key] = err;
        items.push({ message: `Contato ${i + 1}: ${err}`, targetId: `imp-contact-type-${c.key}` });
        return;
      }
      typedContacts.push({ type: c.type, value: c.value, isPrimary: c.isPrimary });
      const err = validateContact(c.type, c.value, isPhoneType(c.type) ? phoneDigits(c.value) : undefined);
      if (err) { errors.contacts[c.key] = err; items.push({ message: `Contato ${i + 1}: ${err}`, targetId: `imp-contact-value-${c.key}` }); }
    });
    if (draft.addresses.length === 0) items.push({ message: 'Cadastre ao menos 1 endereço válido.', targetId: 'imp-add-address' });
    draft.addresses.forEach((a, i) => {
      const fieldErrs = validateAddressFields({
        zipCode: a.cep, number: a.numero, street: a.logradouro,
        neighborhood: a.bairro, city: a.cidade, state: a.uf,
      });
      fieldErrs.forEach(({ field, message }) => {
        const msg = field === 'state' ? importAddressUfError(a) ?? message : message;
        errors.addresses[`${a.key}:${field}`] = msg;
        items.push({ message: `Endereço ${i + 1}: ${msg}`, targetId: `imp-address-${a.key}-${field}` });
      });
    });
    if (items.length > 0) {
      setImportErrors(errors);
      reportConfirmErrors(items);
      return;
    }
    setImportErrors(emptyImportErrors());
    clearReportedError();
    setBusy(true);
    const confirmAddresses = draft.addresses.map((a) => ({
      zipCode: a.cep,
      street: a.logradouro,
      number: a.numero,
      complement: a.complemento.trim() ? a.complemento : null,
      neighborhood: a.bairro,
      city: a.cidade,
      state: a.uf,
      isPrimary: a.isPrimary,
    }));
    try {
      await confirmImportRecord(sessionId, record.lineNumber, {
        name: draft.name,
        cpf: normalizeCpfDigits(draft.cpf),
        birthDate: draft.birthDate,
        additionalInfo: draft.additionalInfo.trim() ? draft.additionalInfo : null,
        contacts: typedContacts,
        addresses: confirmAddresses,
      });
      setConfirmedCount((n) => n + 1);
      applyNext(await nextImportRecord(sessionId));
    } catch (err) {
      const message = errorMessage(err, 'Não foi possível confirmar este registro.');
      if (isDuplicateCpfError(message)) {
        setImportErrors((e) => ({ ...e, cpf: message }));
        reportError(`${message} Corrija o CPF ou pule este registro.`);
      } else {
        reportError(message);
      }
    } finally { setBusy(false); }
  };

  const handleSkip = async () => {
    if (!sessionId || !record || busy) return;
    setBusy(true); setError(null);
    try {
      await skipImportRecord(sessionId, record.lineNumber);
      setSkippedLines((lines) => [...lines, record.lineNumber]);
      applyNext(await nextImportRecord(sessionId));
    } catch (err) {
      reportError(errorMessage(err, 'Não foi possível pular este registro.'));
    } finally { setBusy(false); }
  };

  const handleReopenSkipped = async () => {
    if (!sessionId || busy || skippedLines.length === 0) return;
    setBusy(true); setError(null);
    try {
      await reopenImportRecords(sessionId, skippedLines);
      const next = await nextImportRecord(sessionId);
      setSkippedLines([]);
      applyNext(next);
    } catch {
      reportError('Não foi possível reabrir as pessoas puladas.');
    } finally { setBusy(false); }
  };

  const patchDraft = (patch: Partial<ImportDraft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  /* Corrigir um campo marcado fecha o resumo do topo, que ficaria desatualizado; os outros campos seguem marcados. */
  const clearPersonalError = (field: 'name' | 'cpf' | 'birthDate') => {
    if (importErrors[field]) clearReportedError();
    setImportErrors((e) => (e[field] ? { ...e, [field]: undefined } : e));
  };
  const clearContactError = (key: number) => {
    if (importErrors.contacts[key]) clearReportedError();
    setImportErrors((e) => {
      if (!(key in e.contacts)) return e;
      const contacts = { ...e.contacts };
      delete contacts[key];
      return { ...e, contacts };
    });
  };
  const clearContactTypeError = (key: number) => {
    if (importErrors.contactTypes[key]) clearReportedError();
    setImportErrors((e) => {
      if (!(key in e.contactTypes)) return e;
      const contactTypes = { ...e.contactTypes };
      delete contactTypes[key];
      return { ...e, contactTypes };
    });
  };
  const clearAddressErrors = (key: number, fields: Array<keyof ImportAddressDraft>) => {
    if (fields.some((f) => importErrors.addresses[`${key}:${IMPORT_ADDRESS_FIELDS[f]}`])) clearReportedError();
    setImportErrors((e) => {
      const addresses = { ...e.addresses };
      let changed = false;
      fields.forEach((f) => {
        const mapped = IMPORT_ADDRESS_FIELDS[f];
        if (!mapped) return;
        const errorKey = `${key}:${mapped}`;
        if (errorKey in addresses) {
          delete addresses[errorKey];
          changed = true;
        }
      });
      return changed ? { ...e, addresses } : e;
    });
  };
  const patchContact = (i: number, patch: Partial<{ type: ContactType; value: string }>) => {
    const key = draft?.contacts[i]?.key;
    if (key !== undefined) {
      if (patch.type !== undefined) clearContactTypeError(key);
      if (patch.value !== undefined) clearContactError(key);
    }
    setDraft((d) => (d ? { ...d, contacts: d.contacts.map((c, j) => (j === i ? { ...c, ...patch } : c)) } : d));
  };
  const patchAddress = (i: number, patch: Partial<ImportAddressDraft>) => {
    const key = draft?.addresses[i]?.key;
    if (key !== undefined) clearAddressErrors(key, Object.keys(patch) as Array<keyof ImportAddressDraft>);
    setDraft((d) => (d ? { ...d, addresses: d.addresses.map((a, j) => (j === i ? { ...a, ...patch } : a)) } : d));
  };
  const undoRemovedImportRow = (snapshot: RemovedImportRow) => {
    const currentRecord = recordRef.current;
    const currentDraft = draftRef.current;
    if (!currentRecord || !currentDraft || currentRecord.lineNumber !== snapshot.lineNumber) return;
    if (snapshot.kind === 'contact') {
      setDraft((d) => {
        if (!d) return d;
        const contacts = [...d.contacts];
        contacts.splice(Math.min(snapshot.index, contacts.length), 0, snapshot.row);
        return { ...d, contacts };
      });
    } else {
      setDraft((d) => {
        if (!d) return d;
        const addresses = [...d.addresses];
        addresses.splice(Math.min(snapshot.index, addresses.length), 0, snapshot.row);
        return { ...d, addresses };
      });
    }
    setRowFocus({ target: 'row', rowKey: snapshot.row.key });
  };
  const removeImportContactRow = (index: number) => {
    const currentDraft = draftRef.current;
    const row = currentDraft?.contacts[index];
    const lineNumber = recordRef.current?.lineNumber;
    if (!currentDraft || !row || lineNumber === undefined) return;
    clearContactError(row.key);
    clearContactTypeError(row.key);
    patchDraft({ contacts: currentDraft.contacts.filter((_, j) => j !== index) });
    setRowFocus({ target: 'add', kind: 'contact' });
    if (row.rawType.trim() === '' && row.value.trim() === '') return;
    const snapshot: RemovedImportRow = { kind: 'contact', index, row: { ...row }, lineNumber };
    pushToast('warning', 'Contato removido.', { label: 'Desfazer', onClick: () => undoRemovedImportRow(snapshot) });
  };
  const removeImportAddressRow = (index: number) => {
    const currentDraft = draftRef.current;
    const row = currentDraft?.addresses[index];
    const lineNumber = recordRef.current?.lineNumber;
    if (!currentDraft || !row || lineNumber === undefined) return;
    clearAddressErrors(row.key, Object.keys(IMPORT_ADDRESS_FIELDS) as Array<keyof ImportAddressDraft>);
    patchDraft({ addresses: currentDraft.addresses.filter((_, j) => j !== index) });
    setRowFocus({ target: 'add', kind: 'address' });
    const hasContent = [row.cep, row.logradouro, row.numero, row.complemento, row.bairro, row.cidade, row.uf].some(
      (v) => v.trim() !== '',
    );
    if (!hasContent) return;
    const snapshot: RemovedImportRow = { kind: 'address', index, row: { ...row }, lineNumber };
    pushToast('warning', 'Endereço removido.', { label: 'Desfazer', onClick: () => undoRemovedImportRow(snapshot) });
  };
  const addressError = (a: ImportAddressDraft, field: AddressField) => importErrors.addresses[`${a.key}:${field}`];
  const addressErrorProps = (a: ImportAddressDraft, field: AddressField) =>
    addressError(a, field) ? { 'aria-invalid': true, 'aria-describedby': `imp-address-${a.key}-${field}-error` } : {};
  const addressErrorText = (a: ImportAddressDraft, field: AddressField) =>
    addressError(a, field) ? <p id={`imp-address-${a.key}-${field}-error`} className="field__error">{addressError(a, field)}</p> : null;

  // Só por clique (decisão do usuário, 2026-12-19): sair do campo não pode substituir o que foi corrigido.
  const lookupCep = async (i: number, rawCep: string) => {
    if (busy || cepSearching !== null) return;
    const cep = rawCep.replace(/\D/g, '');
    if (cep.length !== 8) {
      reportError(`Endereço ${i + 1}: informe um CEP com 8 dígitos para buscar.`);
      return;
    }
    const rowKey = draftRef.current?.addresses[i]?.key;
    clearReportedError();
    setCepSearching(i);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as ViaCepResponse;
      if (data.erro) throw new Error('CEP não encontrado');
      const current = draftRef.current?.addresses.find((a) => a.key === rowKey);
      if (!current) return;
      const { patch, warning } = cepLookupPatch(data, {
        street: current.logradouro,
        neighborhood: current.bairro,
        city: current.cidade,
        state: current.uf,
      });
      if (warning) pushToast('warning', warning);
      const addressPatch: Partial<ImportAddressDraft> = {};
      if (patch.street !== undefined) addressPatch.logradouro = patch.street;
      if (patch.neighborhood !== undefined) addressPatch.bairro = patch.neighborhood;
      if (patch.city !== undefined) addressPatch.cidade = patch.city;
      if (patch.state !== undefined) addressPatch.uf = patch.state;
      patchAddress(i, addressPatch);
    } catch {
      pushToast('error', 'Não foi possível buscar o CEP. Preencha logradouro, bairro, cidade e UF manualmente.');
    } finally { setCepSearching(null); }
  };

  const skippedCount = skippedLines.length;
  const skippedSummary =
    skippedCount === 1
      ? `1 pessoa pulada: linha ${skippedLines[0]}.`
      : `${skippedCount} pessoas puladas: linhas ${
          skippedCount > 20
            ? `${skippedLines.slice(0, 20).join(', ')} e mais ${skippedCount - 20}`
            : `${skippedLines.slice(0, -1).join(', ')} e ${skippedLines[skippedCount - 1]}`
        }.`;

  return (
    <div
      ref={wizardRef}
      className="import-wizard"
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
        if (phase !== 'review' || !sessionId || !record || !draft || busy || cepSearching !== null || showLeave) return;
        e.preventDefault();
        void handleConfirm();
      }}
    >
      <div className="form-title-row"><h2 ref={titleRef} tabIndex={-1}>Importar pessoas</h2></div>
      {phase === 'review' && record ? (
        <p className="import-summary" ref={summaryRef} tabIndex={-1}>
          Registro {record.position} de {record.total}
        </p>
      ) : null}
      <ol className="import-steps" aria-label="Etapas da importação">
        {steps.map((s) => (
          <li key={s.id} className="import-step" aria-current={currentStep === s.id ? 'step' : undefined}>{s.label}</li>
        ))}
      </ol>
      {confirmErrors ? (
        <div ref={errorRef} className="form-errors" role="alert" tabIndex={-1}>
          <h3>Corrija antes de confirmar:</h3>
          <ul>
            {confirmErrors.map((item, i) => (
              <li key={i}>
                <a
                  href={`#${item.targetId}`}
                  onClick={(e) => {
                    e.preventDefault();
                    focusImportTarget(item.targetId);
                  }}
                >
                  {item.message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : error ? (
        <div ref={errorRef} className="inline-error" role="alert" tabIndex={-1}><p>{error}</p></div>
      ) : null}
      {phase === 'select' || phase === 'sending' ? (
        <>
          {kinds.map((kind) => (
            <fieldset key={kind} className="import-section">
              <legend>{CSV_TITLES[kind]}</legend>
              <div className="import-section__actions">
                <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => downloadTemplate(kind)}>Baixar modelo CSV</button>
                <div className="field field--grow">
                  <label htmlFor={`import-${kind}-file`}>Arquivo de {CSV_TITLES[kind].toLowerCase()} (CSV)</label>
                  <input id={`import-${kind}-file`} type="file" accept=".csv,text/csv" aria-label={`Arquivo de ${CSV_TITLES[kind].toLowerCase()}`}
                    aria-describedby={`import-${kind}-help`} disabled={!enabled(kind) || busy}
                    onChange={(e) => { const f = e.target.files?.[0] ?? null; setFiles((prev) => ({ ...prev, [kind]: f })); }} />
                </div>
              </div>
              <p id={`import-${kind}-help`} className="import-file-info">{CSV_HELP[kind]}</p>
              {files[kind] ? <p className="import-file-info">{files[kind]?.name}</p> : null}
            </fieldset>
          ))}
          <div className="form-footer">
            <button type="button" className="btn btn--secondary" onClick={onBackToPeople} disabled={busy}>Voltar</button>
            <button type="button" className="btn btn--primary" disabled={!allReady || busy} onClick={() => void handleStart()}>
              {busy ? 'Enviando…' : 'Iniciar importação'}
            </button>
          </div>
        </>
      ) : null}
      {orphans === 'error' ? (
        <div className="inline-error" role="alert"><p>Não foi possível verificar se há contatos ou endereços sem pessoa correspondente.</p></div>
      ) : orphans ? <OrphansNotice orphans={orphans} /> : null}
      {phase === 'review' && record && draft ? (
        <>
          <p className="form-required-legend">* obrigatórios</p>
          <div className="import-card">
            <h3>Pessoa — linha {record.lineNumber}</h3>
            <div className="grid grid--2">
              <div className="field">
                <label htmlFor="imp-name">Nome *</label>
                <input
                  id="imp-name"
                  type="text"
                  value={draft.name}
                  aria-invalid={importErrors.name ? true : undefined}
                  aria-describedby={importErrors.name ? 'imp-name-error' : undefined}
                  onChange={(e) => { clearPersonalError('name'); patchDraft({ name: e.target.value }); }}
                />
                {importErrors.name ? <p id="imp-name-error" className="field__error">{importErrors.name}</p> : null}
              </div>
              <div className="field">
                <label htmlFor="imp-cpf">CPF *</label>
                <input
                  id="imp-cpf"
                  type="text"
                  value={draft.cpf}
                  aria-invalid={importErrors.cpf ? true : undefined}
                  aria-describedby={importErrors.cpf ? 'imp-cpf-error' : undefined}
                  onChange={(e) => {
                    clearPersonalError('cpf');
                    const raw = e.target.value;
                    patchDraft({ cpf: normalizeCpfDigits(raw).length === 11 ? formatCpf(raw) : raw });
                  }}
                />
                {importErrors.cpf ? <p id="imp-cpf-error" className="field__error">{importErrors.cpf}</p> : null}
              </div>
              <div className="field">
                <label htmlFor="imp-birth">Data de nascimento *</label>
                <input
                  id="imp-birth"
                  type="date"
                  value={draft.birthDate}
                  aria-invalid={importErrors.birthDate ? true : undefined}
                  aria-describedby={importErrors.birthDate ? 'imp-birth-error' : undefined}
                  onChange={(e) => { clearPersonalError('birthDate'); patchDraft({ birthDate: e.target.value }); }}
                />
                {importErrors.birthDate ? <p id="imp-birth-error" className="field__error">{importErrors.birthDate}</p> : null}
              </div>
            </div>
            <div className="field">
              <label htmlFor="imp-info">Informações adicionais</label>
              <textarea id="imp-info" rows={3} value={draft.additionalInfo} onChange={(e) => patchDraft({ additionalInfo: e.target.value })} />
            </div>
          </div>

          <div className="form-field">
            <h3>Contatos</h3>
            <table className="import-grid">
              <thead><tr><th scope="col">Tipo</th><th scope="col">Valor *</th><th scope="col">Ações</th></tr></thead>
              <tbody>
                {draft.contacts.map((c, i) => (
                  <tr key={c.key} data-row-key={c.key}>
                    <td data-label="Tipo">
                      <select
                        id={`imp-contact-type-${c.key}`}
                        aria-label={`Tipo do contato ${i + 1}`}
                        value={c.type}
                        aria-invalid={importErrors.contactTypes[c.key] ? true : undefined}
                        aria-describedby={importErrors.contactTypes[c.key] ? `imp-contact-type-${c.key}-error` : undefined}
                        onChange={(e) => { if (isContactType(e.target.value)) patchContact(i, { type: e.target.value }); }}
                      >
                        {c.type === '' ? <option value="">Selecione</option> : null}
                        {(Object.keys(CONTACT_TYPE_LABELS) as ContactType[]).map((t) => (
                          <option key={t} value={t}>{CONTACT_TYPE_LABELS[t]}</option>
                        ))}
                      </select>
                      {importErrors.contactTypes[c.key] ? <p id={`imp-contact-type-${c.key}-error`} className="field__error">{importErrors.contactTypes[c.key]}</p> : null}
                    </td>
                    <td data-label="Valor *">
                      <input
                        id={`imp-contact-value-${c.key}`}
                        type="text"
                        aria-label={`Valor do contato ${i + 1}`}
                        aria-invalid={importErrors.contacts[c.key] ? true : undefined}
                        aria-describedby={importErrors.contacts[c.key] ? `imp-contact-${c.key}-error` : undefined}
                        value={c.value}
                        onChange={(e) => patchContact(i, { value: e.target.value })}
                      />
                      {importErrors.contacts[c.key] ? <p id={`imp-contact-${c.key}-error`} className="field__error">{importErrors.contacts[c.key]}</p> : null}
                    </td>
                    <td data-label="Ações">
                      <button type="button" className="btn btn--danger-ghost" aria-label={`Remover contato ${i + 1}`} onClick={() => removeImportContactRow(i)}>Remover</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button ref={addContactButtonRef} type="button" id="imp-add-contact" className="btn btn--secondary btn--small" onClick={() => patchDraft({ contacts: [...draft.contacts, { key: nextRowKey(), type: 'CellPhone', rawType: '', value: '', isPrimary: false }] })}>Adicionar contato</button>
          </div>

          <div className="form-field">
            <h3>Endereços</h3>
            <table className="import-grid">
              <thead><tr><th scope="col">CEP *</th><th scope="col">Logradouro *</th><th scope="col">Número *</th><th scope="col">Complemento</th><th scope="col">Bairro *</th><th scope="col">Cidade *</th><th scope="col">UF *</th><th scope="col">Ações</th></tr></thead>
              <tbody>
                {draft.addresses.map((a, i) => (
                  <tr key={a.key} data-row-key={a.key}>
                    <td data-label="CEP *"><input id={`imp-address-${a.key}-zipCode`} type="text" aria-label={`CEP do endereço ${i + 1}`} {...addressErrorProps(a, 'zipCode')} value={a.cep} onChange={(e) => patchAddress(i, { cep: e.target.value })} disabled={cepSearching === i} />{addressErrorText(a, 'zipCode')}</td>
                    <td data-label="Logradouro *"><input id={`imp-address-${a.key}-street`} type="text" aria-label={`Logradouro do endereço ${i + 1}`} {...addressErrorProps(a, 'street')} value={a.logradouro} onChange={(e) => patchAddress(i, { logradouro: e.target.value })} disabled={cepSearching === i} />{addressErrorText(a, 'street')}</td>
                    <td data-label="Número *"><input id={`imp-address-${a.key}-number`} type="text" aria-label={`Número do endereço ${i + 1}`} {...addressErrorProps(a, 'number')} value={a.numero} onChange={(e) => patchAddress(i, { numero: e.target.value })} />{addressErrorText(a, 'number')}</td>
                    <td data-label="Complemento"><input id={`imp-address-${a.key}-complement`} type="text" aria-label={`Complemento do endereço ${i + 1}`} value={a.complemento} onChange={(e) => patchAddress(i, { complemento: e.target.value })} /></td>
                    <td data-label="Bairro *"><input id={`imp-address-${a.key}-neighborhood`} type="text" aria-label={`Bairro do endereço ${i + 1}`} {...addressErrorProps(a, 'neighborhood')} value={a.bairro} onChange={(e) => patchAddress(i, { bairro: e.target.value })} disabled={cepSearching === i} />{addressErrorText(a, 'neighborhood')}</td>
                    <td data-label="Cidade *"><input id={`imp-address-${a.key}-city`} type="text" aria-label={`Cidade do endereço ${i + 1}`} {...addressErrorProps(a, 'city')} value={a.cidade} onChange={(e) => patchAddress(i, { cidade: e.target.value })} disabled={cepSearching === i} />{addressErrorText(a, 'city')}</td>
                    <td data-label="UF *">
                      <select id={`imp-address-${a.key}-state`} aria-label={`UF do endereço ${i + 1}`} {...addressErrorProps(a, 'state')} value={a.uf} onChange={(e) => patchAddress(i, { uf: e.target.value })} disabled={cepSearching === i}>
                        {a.uf === '' ? <option value="">Selecione</option> : null}
                        {BRAZIL_UFS.map((uf) => (
                          <option key={uf} value={uf}>{uf}</option>
                        ))}
                      </select>
                      {addressErrorText(a, 'state')}
                    </td>
                    <td data-label="Ações">
                      <button type="button" className="btn btn--secondary" aria-label={`Buscar CEP do endereço ${i + 1}`} disabled={busy || cepSearching !== null} onClick={() => void lookupCep(i, a.cep)}>{cepSearching === i ? 'Buscando…' : 'Buscar CEP'}</button>
                      <button type="button" className="btn btn--danger-ghost" aria-label={`Remover endereço ${i + 1}`} disabled={cepSearching !== null} onClick={() => removeImportAddressRow(i)}>Remover</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button ref={addAddressButtonRef} type="button" id="imp-add-address" className="btn btn--secondary btn--small" onClick={() => patchDraft({ addresses: [...draft.addresses, emptyImportAddress()] })}>Adicionar endereço</button>
          </div>

          <div className="form-footer">
            <button type="button" className="btn btn--secondary" onClick={() => { captureLeaveTrigger(); setShowLeave(true); }} disabled={busy}>Voltar</button>
            <button type="button" className="btn btn--secondary" onClick={() => void handleSkip()} disabled={busy || cepSearching !== null}>Pular</button>
            <button type="button" className="btn btn--primary" onClick={() => void handleConfirm()} disabled={busy || cepSearching !== null}>
              {busy ? 'Salvando…' : 'Confirmar e próximo · Ctrl+Enter'}
            </button>
          </div>
        </>
      ) : null}
      {phase === 'done' ? (
        <>
          <p className="import-summary" ref={summaryRef} tabIndex={-1}>
            {confirmedCount === 1
              ? '1 pessoa importada, pendente de conferência.'
              : `${confirmedCount} pessoas importadas, pendentes de conferência.`}
          </p>
          {skippedCount > 0 ? <p>{skippedSummary}</p> : null}
          <div className="form-footer">
            <button type="button" className="btn btn--secondary" onClick={onBackToPeople}>Voltar às Pessoas</button>
            {skippedCount > 0 ? (
              <button type="button" className="btn btn--secondary" onClick={() => void handleReopenSkipped()} disabled={busy}>Rever as puladas</button>
            ) : null}
            <button type="button" className="btn btn--primary" onClick={onGoConference}>Ir para a Conferência</button>
          </div>
        </>
      ) : null}
      {showLeave ? (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowLeave(false);
          }}
        >
          <div
            ref={leaveDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-leave-title"
            aria-describedby="import-leave-desc"
            className="modal"
          >
            <h2 id="import-leave-title">Sair da importação?</h2>
            <p id="import-leave-desc">
              {confirmedCount === 0
                ? 'Nenhuma pessoa foi gravada.'
                : confirmedCount === 1
                  ? '1 pessoa já foi gravada e continua no cadastro.'
                  : `${confirmedCount} pessoas já foram gravadas e continuam no cadastro.`}{' '}
              O registro aberto não será gravado. Para importar o restante, será preciso enviar os arquivos de novo.
            </p>
            <div className="modal__actions">
              <button type="button" className="btn btn--secondary" autoFocus onClick={() => setShowLeave(false)}>
                Continuar importação
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  setShowLeave(false);
                  onBackToPeople();
                }}
              >
                Sair da importação
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface ConferenceViewProps {
  pending: PendingImportPerson[];
  loadError: string | null;
  selected: Set<number>;
  setSelected: Dispatch<SetStateAction<Set<number>>>;
  focusPersonId: number | null;
  openBtnRefs: RefObject<Map<number, HTMLButtonElement>>;
  onReload: () => void;
  onBack: () => void;
  onOpenPerson: (item: PendingImportPerson) => void;
  onMergePerson: (item: PendingImportPerson) => void;
  onConfirmed: () => void;
  pushToast: PushToast;
}
function ConferenceView({ pending, loadError, selected, setSelected, focusPersonId, openBtnRefs, onReload, onBack, onOpenPerson, onMergePerson, onConfirmed, pushToast }: ConferenceViewProps) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const { dialogRef, captureTrigger } = useModalFocusTrap(showConfirm, () => setShowConfirm(false));
  const toggle = (id: number) => setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const setOpenBtn = (id: number, el: HTMLButtonElement | null) => {
    if (el) openBtnRefs.current.set(id, el);
    else openBtnRefs.current.delete(id);
  };
  useEffect(() => {
    const btn = focusPersonId !== null ? openBtnRefs.current.get(focusPersonId) : null;
    if (btn) btn.focus();
    else titleRef.current?.focus();
  }, []);
  useEffect(() => {
    if (focusPersonId === null) return;
    if (pending.some((p) => p.id === focusPersonId)) return;
    if (document.activeElement === document.body) titleRef.current?.focus();
  }, [pending, focusPersonId]);
  const selectedPending = pending.filter((p) => selected.has(p.id));
  const selectedCount = selectedPending.length;
  const allSelected = pending.length > 0 && selectedCount === pending.length;
  const handleConfirm = async () => {
    if (busy) return;
    const ids = selectedPending.map((p) => p.id);
    if (ids.length === 0) return;
    setBusy(true);
    try {
      await confirmPendingImport(ids);
      pushToast('success', `${ids.length} ${ids.length === 1 ? 'pessoa conferida' : 'pessoas conferidas'} com sucesso.`);
      setSelected(new Set());
      setShowConfirm(false);
      onConfirmed();
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível marcar como conferidas.'));
    } finally { setBusy(false); }
  };
  return (
    <div className="import-wizard conference-view">
      <div className="form-title-row"><h2 ref={titleRef} tabIndex={-1}>Conferência de importação</h2></div>
      {loadError ? <InlineReadError message={loadError} onRetry={onReload} /> : null}
      <label className="conference-select-all">
        <input type="checkbox" checked={allSelected} disabled={pending.length === 0}
          onChange={(e) => setSelected(e.target.checked ? new Set(pending.map((p) => p.id)) : new Set())} /> Selecionar todos
      </label>
      {pending.length === 0 && !loadError ? (
        <p className="empty-note">Nenhuma pessoa pendente de conferência.</p>
      ) : (
        <ul className="restore-list">
          {pending.map((p) => (
            <li key={p.id} className="restore-row conference-row">
              <label className="conference-row__main">
                <input type="checkbox" aria-label={`Selecionar ${p.name}`} checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                <span>
                  <strong>{p.name}</strong> — CPF {formatCpf(p.cpf)} · Nascimento {formatDateLocal(p.birthDate)}
                  {p.importedAt ? <> · importado em {formatAuditDateTime(p.importedAt)}</> : null}
                  {p.duplicateHint ? <><br />{p.duplicateHint}</> : null}
                </span>
              </label>
              {p.duplicateOf ? (
                <div className="row-actions">
                  <button type="button" className="btn btn--secondary btn--small" ref={(el) => setOpenBtn(p.id, el)} onClick={() => onOpenPerson(p)}>Abrir ficha</button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--small"
                    aria-label={`Fundir ${p.name} com ${p.duplicateOf.name}`}
                    onClick={() => onMergePerson(p)}
                  >
                    Fundir…
                  </button>
                </div>
              ) : (
                <button type="button" className="btn btn--secondary btn--small" ref={(el) => setOpenBtn(p.id, el)} onClick={() => onOpenPerson(p)}>Abrir ficha</button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="form-footer conference-footer">
        <button type="button" className="btn btn--secondary" onClick={onBack}>Voltar</button>
        <button type="button" className="btn btn--primary" disabled={selectedCount === 0 || busy}
          onClick={() => { captureTrigger(); setShowConfirm(true); }}>
          {`Marcar selecionados como conferidos (${selectedCount})`}
        </button>
      </div>
      {showConfirm ? (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setShowConfirm(false); }}>
          <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="confirm-pending-title" aria-describedby="confirm-pending-desc" className="modal">
            <h2 id="confirm-pending-title">Marcar como conferidas?</h2>
            <p id="confirm-pending-desc">Marcar {selectedCount} {selectedCount === 1 ? 'pessoa' : 'pessoas'} como conferidas? O registro fica auditado.</p>
            <div className="modal__actions">
              <button type="button" className="btn btn--secondary" autoFocus disabled={busy} onClick={() => setShowConfirm(false)}>Cancelar</button>
              <button type="button" className="btn btn--primary" disabled={busy} onClick={() => void handleConfirm()}>{busy ? 'Marcando…' : 'Marcar como conferidas'}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ---------------- Auditoria ---------------- */

const FIELD_LABELS: Record<string, string> = {
  name: 'Nome',
  pending: 'Pendência',
  cpf: 'CPF',
  birthdate: 'Data de nascimento',
  additionalinfo: 'Informações adicionais',
  groupname: 'Grupo',
  title: 'Título',
  notes: 'Observação',
  duedate: 'Data de retorno',
  status: 'Situação',
  description: 'Descrição',
  type: 'Tipo',
  formattedvalue: 'Valor',
  digitsvalue: 'Valor (somente dígitos)',
  value: 'Valor',
  zipcode: 'CEP',
  street: 'Logradouro',
  number: 'Número',
  complement: 'Complemento',
  neighborhood: 'Bairro',
  city: 'Cidade',
  state: 'UF',
  isdeleted: 'Excluído',
  deleteorigin: 'Origem da exclusão',
  cascadegroupid: 'Grupo da cascata',
  personid: 'Pessoa',
  vínculo: 'Vínculo',
  'tipo de vínculo': 'Tipo de vínculo',
  observação: 'Observação',
  export: 'Exportação',
};

function fieldLabel(fieldName: string): string {
  return FIELD_LABELS[fieldName.trim().toLowerCase()] ?? fieldName;
}

function auditValue(fieldName: string, value: string | null): string {
  if (value == null || value === '') return '—';
  const f = fieldName.trim().toLowerCase();
  if (f === 'deleteorigin') {
    if (value === 'Cascade') return 'Em cascata';
    if (value === 'Individual') return 'Individual';
  }
  if (f === 'type') {
    const map: Record<string, string> = {
      LandlinePhone: 'Telefone (fixo)',
      CellPhone: 'Celular',
      Email: 'E-mail',
      Other: 'Outro',
    };
    if (map[value]) return map[value];
  }
  // Pendência ignorada: "<tipo>:<chave>" vira o nome do tipo, com a chave quando houver.
  if (f === 'pending') {
    const [kind, ...rest] = value.split(':');
    const label = PENDING_KIND_LABELS[kind] ?? kind;
    const key = rest.join(':');
    return key && !/^(birth-|zip-no-street)/.test(key) ? `${label} (${key})` : label;
  }
  if (f === 'export') {
    const [kind, countRaw, ...rest] = value.split(':');
    const label =
      kind === 'pessoas' ? 'Pessoas' : kind === 'contatos' ? 'Contatos' : kind === 'enderecos' ? 'Endereços' : kind;
    const count = Number.parseInt(countRaw, 10);
    const countText = Number.isFinite(count)
      ? `${count.toLocaleString('pt-BR')} ${count === 1 ? 'pessoa' : 'pessoas'}`
      : countRaw;
    const search = rest.join(':').trim();
    return `${label}: ${countText}${search ? `, busca "${search}"` : ', sem busca'}`;
  }
  /* IMP-022(3): CEP cru de 8 dígitos sai mascarado 00000-000 (como CPF/telefone);
     valor já formatado é exibido como está, sem dupla máscara. */
  if (f === 'zipcode' && /^\d{8}$/.test(value.trim())) {
    const d = value.trim();
    return `${d.slice(0, 5)}-${d.slice(5)}`;
  }
  return formatAuditValue(value, fieldName);
}

function originLabel(origin: string | null): string {
  if (origin === 'Cascade') return 'Em cascata';
  if (origin === 'Individual') return 'Individual';
  return origin ?? '';
}

interface AuditRecordRow {
  recordKey: string;
  tableName: string;
  recordId: number;
  entries: AuditLog[];
}

interface AuditGroup {
  key: string;
  operation: string;
  operationId: number;
  personId: number | null;
  origin: string | null;
  createdAt: string;
  records: AuditRecordRow[];
}

const PENDING_KIND_LABELS: Record<string, string> = {
  'duplicate-phone': 'Telefone repetido',
  'duplicate-email': 'E-mail repetido',
  'duplicate-name': 'Mesmo nome e nascimento',
  'import-pending': 'Importado não conferido',
  'no-contact': 'Sem contato',
  'no-address': 'Sem endereço',
  'no-email': 'Sem e-mail',
  suspicious: 'Dado suspeito',
};

const TABLE_LABELS: Record<string, string> = {
  Persons: 'Pessoa',
  Contacts: 'Contato',
  Addresses: 'Endereço',
  PersonLinks: 'Vínculo',
  Groups: 'Grupo',
  GroupMembers: 'Participação em grupo',
  Followups: 'Acompanhamento',
  IgnoredPending: 'Pendência',
  Export: 'Exportação',
  AuditLogs: 'Auditoria',
};

/* Ordem dos campos como no formulário, dentro de cada grupo (IMP-010/F6). */
const AUDIT_FIELD_ORDER: Record<string, string[]> = {
  persons: ['name', 'cpf', 'birthdate', 'additionalinfo'],
  contacts: ['type', 'formattedvalue'],
  addresses: ['zipcode', 'number', 'street', 'complement', 'neighborhood', 'city', 'state'],
  personlinks: ['vínculo', 'tipo de vínculo', 'observação', 'isdeleted'],
};

function orderAuditEntries(entries: AuditLog[], tableName: string): AuditLog[] {
  const order = AUDIT_FIELD_ORDER[tableName.trim().toLowerCase()] ?? [];
  const rankOf = (fieldName: string) => {
    const idx = order.indexOf(fieldName.trim().toLowerCase());
    return idx >= 0 ? idx : order.length;
  };
  /* IMP-010/F7: sem a linha de dígitos quando há valor formatado no mesmo grupo/registro. */
  const hasFormatted = entries.some((e) => e.fieldName.trim().toLowerCase() === 'formattedvalue');
  const visible = hasFormatted
    ? entries.filter((e) => e.fieldName.trim().toLowerCase() !== 'digitsvalue')
    : entries;
  return visible
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => rankOf(a.entry.fieldName) - rankOf(b.entry.fieldName) || a.index - b.index)
    .map(({ entry }) => entry);
}

interface PersonIdentity {
  name: string;
  cpf: string | null;
}

/**
 * Nome/CPF mais recentes por pessoa a partir das linhas Insert e Update da
 * auditoria em Persons (recordId é a pessoa). Para cada pessoa/campo fica o
 * valor da linha de maior log.id (os logs não vêm ordenados); valor vazio não
 * apaga o anterior. Sem linha no recorte, o cabeçalho cai para "Pessoa #N" (IMP-010).
 */
function buildPersonIdentityMap(logs: AuditLog[]): Map<number, PersonIdentity> {
  const latest = new Map<number, { name: string; nameId: number; cpf: string | null; cpfId: number }>();
  for (const log of logs) {
    if (log.tableName !== 'Persons') continue;
    if (log.operation !== 'Insert' && log.operation !== 'Update') continue;
    const field = log.fieldName.trim().toLowerCase();
    if (field !== 'name' && field !== 'cpf') continue;
    const personId = log.recordId;
    const value = log.newValue != null && String(log.newValue).trim() !== '' ? log.newValue : null;
    if (value === null) continue;
    let s = latest.get(personId);
    if (!s) {
      s = { name: '', nameId: -1, cpf: null, cpfId: -1 };
      latest.set(personId, s);
    }
    if (field === 'name') {
      if (log.id <= s.nameId) continue;
      s.name = value;
      s.nameId = log.id;
    } else {
      if (log.id <= s.cpfId) continue;
      s.cpf = value;
      s.cpfId = log.id;
    }
  }
  const map = new Map<number, PersonIdentity>();
  for (const [personId, s] of latest) {
    map.set(personId, { name: s.name, cpf: s.cpf });
  }
  return map;
}

/* IMP-022(1): agrupamento por operação+pessoa (operationId + personId), com
   a origem na chave: origens distintas (Cascade × Individual) e operações
   distintas NUNCA se fundem no mesmo cartão. Dentro do grupo, os registros
   filhos (contatos/endereços) ficam aninhados, com a Pessoa primeiro. */
const AUDIT_TABLE_RANK: Record<string, number> = { persons: 0, contacts: 1, addresses: 2, personlinks: 3 };

function auditRecordRank(tableName: string): number {
  const r = AUDIT_TABLE_RANK[tableName.trim().toLowerCase()];
  return r !== undefined ? r : 3;
}

function groupLogs(logs: AuditLog[]): AuditGroup[] {
  const groups: AuditGroup[] = [];
  const byKey = new Map<string, AuditGroup>();
  for (const log of logs) {
    const key = `${log.operation}|${log.operationId}|${log.personId ?? ''}|${log.origin ?? ''}`;
    let g = byKey.get(key);
    if (!g) {
      g = {
        key,
        operation: log.operation,
        operationId: log.operationId,
        personId: log.personId,
        origin: log.origin,
        createdAt: log.createdAt,
        records: [],
      };
      byKey.set(key, g);
      groups.push(g);
    }
    const recordKey = `${log.tableName}|${log.recordId}`;
    let rec = g.records.find((r) => r.recordKey === recordKey);
    if (!rec) {
      rec = { recordKey, tableName: log.tableName, recordId: log.recordId, entries: [] };
      g.records.push(rec);
    }
    rec.entries.push(log);
  }
  /* Grupos seguem recentes-primeiro (ordem da API: a 1ª aparição de cada
     operação define a posição); dentro do grupo, Pessoa primeiro e filhos
     depois; campos de cada registro na ordem do formulário. Só apresentação. */
  for (const g of groups) {
    g.records = g.records
      .map((rec, index) => ({ rec, index }))
      .sort((a, b) => auditRecordRank(a.rec.tableName) - auditRecordRank(b.rec.tableName) || a.index - b.index)
      .map(({ rec }) => rec);
    for (const rec of g.records) rec.entries = orderAuditEntries(rec.entries, rec.tableName);
  }
  return groups;
}

function auditTimeValue(createdAt: string): number {
  const value = Date.parse(createdAt);
  return Number.isNaN(value) ? 0 : value;
}

function chapterMinLogId(group: AuditGroup): number {
  let min = Number.POSITIVE_INFINITY;
  for (const record of group.records) {
    for (const entry of record.entries) min = Math.min(min, entry.id);
  }
  return Number.isFinite(min) ? min : 0;
}

function chapterHasPersonRecord(group: AuditGroup): boolean {
  return group.records.some((record) => record.tableName.trim().toLowerCase() === 'persons');
}

function chapterLabel(group: AuditGroup): string {
  const originSuffix =
    group.origin === 'Cascade' ? ' em cascata' : group.origin === 'Individual' ? ' individual' : '';
  const itemLabels = Array.from(
    new Set(
      group.records.map((record) =>
        (TABLE_LABELS[record.tableName] ?? record.tableName).toLowerCase(),
      ),
    ),
  );
  const itemLabel = chapterHasPersonRecord(group)
    ? null
    : itemLabels.length === 1
      ? itemLabels[0]
      : itemLabels.length > 1
        ? 'itens'
        : null;

  const linkOnly =
    group.records.length > 0 &&
    group.records.every((record) => record.tableName.trim().toLowerCase() === 'personlinks');
  const memberOnly = group.records.length > 0 && group.records.every((record) => record.tableName === 'GroupMembers');
  if (memberOnly) return group.operation === 'Insert' ? 'Entrada em grupo' : 'Saída de grupo';
  const pendingOnly = group.records.length > 0 && group.records.every((record) => record.tableName === 'IgnoredPending');
  if (pendingOnly) return group.operation === 'Insert' ? 'Pendência ignorada' : 'Pendência voltou a aparecer';
  const exportOnly = group.records.length > 0 && group.records.every((record) => record.tableName === 'Export');
  if (exportOnly) return 'Lista exportada';
  switch (group.operation) {
    case 'Insert':
      return linkOnly ? 'Criação de vínculo' : 'Cadastro';
    case 'Update':
      return linkOnly ? 'Atualização de vínculo' : 'Atualização';
    case 'Delete':
      return itemLabel ? `Exclusão de ${itemLabel}${originSuffix}` : `Exclusão${originSuffix}`;
    case 'Restore':
      return itemLabel ? `Restauração de ${itemLabel}${originSuffix}` : `Restauração${originSuffix}`;
    default:
      return group.operation;
  }
}

interface PersonTimeline {
  key: string;
  personId: number | null;
  label: string;
  status: 'Ativa' | 'Excluída' | null;
  chapters: AuditGroup[];
  latestTime: number;
  latestMinLogId: number;
  firstGroupIndex: number;
}

function latestGroupName(chapters: AuditGroup[]): string {
  let name = '';
  for (const e of chapters.flatMap((c) => c.records.flatMap((r) => r.entries))) {
    if (e.fieldName === 'Name') name = e.newValue ?? e.oldValue ?? name;
  }
  return name;
}

/**
 * IMP-027: agrupa os capítulos existentes por pessoa. Os cartões seguem a
 * atividade mais recente primeiro; dentro de cada cartão, os capítulos são
 * cronológicos ascendentes, com desempate pelo menor id de log do capítulo.
 * Logs sem personId usam a identidade de fallback do primeiro registro.
 */
function buildPersonTimelines(
  logs: AuditLog[],
  personIdentities: Map<number, PersonIdentity>,
): PersonTimeline[] {
  const groups = groupLogs(logs);
  const buckets = new Map<
    string,
    { personId: number | null; chapters: AuditGroup[]; firstGroupIndex: number }
  >();

  groups.forEach((group, groupIndex) => {
    let key: string;
    if (group.personId != null) {
      key = `person:${group.personId}`;
    } else {
      const firstRecord = group.records[0];
      key = firstRecord
        ? `fallback:${firstRecord.tableName}|${firstRecord.recordId}`
        : `fallback:group:${group.key}`;
    }

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { personId: group.personId, chapters: [], firstGroupIndex: groupIndex };
      buckets.set(key, bucket);
    }
    bucket.chapters.push(group);
  });

  const timelines: PersonTimeline[] = [];
  for (const [key, bucket] of buckets) {
    const chapters = [...bucket.chapters].sort(
      (a, b) =>
        auditTimeValue(a.createdAt) - auditTimeValue(b.createdAt) ||
        chapterMinLogId(a) - chapterMinLogId(b),
    );

    let status: PersonTimeline['status'] = null;
    for (const chapter of chapters) {
      if (!chapterHasPersonRecord(chapter)) continue;
      status = chapter.operation === 'Delete' ? 'Excluída' : 'Ativa';
    }

    const identity = bucket.personId != null ? personIdentities.get(bucket.personId) : undefined;
    const firstRecord = chapters[0]?.records[0];
    const label = identity?.name
      ? identity.cpf
        ? `${identity.name} — CPF ${auditValue('Cpf', identity.cpf)}`
        : identity.name
      : bucket.personId != null
        ? 'Pessoa sem identificação'
        : firstRecord
          ? [TABLE_LABELS[firstRecord.tableName] ?? firstRecord.tableName, firstRecord.tableName === 'Groups' ? latestGroupName(chapters) : ''].filter(Boolean).join(' — ')
          : 'Registro sem pessoa';

    const latestChapter = chapters[chapters.length - 1];
    timelines.push({
      key,
      personId: bucket.personId,
      label,
      status,
      chapters,
      latestTime: latestChapter ? auditTimeValue(latestChapter.createdAt) : 0,
      latestMinLogId: latestChapter ? chapterMinLogId(latestChapter) : 0,
      firstGroupIndex: bucket.firstGroupIndex,
    });
  }

  return timelines.sort(
    (a, b) =>
      b.latestTime - a.latestTime ||
      b.latestMinLogId - a.latestMinLogId ||
      a.firstGroupIndex - b.firstGroupIndex,
  );
}

function personHeaderSummary(person: PersonTimeline): string {
  const parts: string[] = [person.label];
  if (person.status) parts.push(person.status);
  if (person.chapters.length > 0) {
    parts.push(`${person.chapters.length} capítulo${person.chapters.length === 1 ? '' : 's'}`);
    const first = formatDateLocal(person.chapters[0].createdAt);
    const last = formatDateLocal(person.chapters[person.chapters.length - 1].createdAt);
    if (first && last && first !== last) parts.push(`${first} → ${last}`);
    else if (first) parts.push(first);
  }
  return parts.join(' · ');
}

/* IMP-028: cada pessoa na História vira seu próprio accordion, fechado por
   padrão. O estado de expansão vive num Set de chaves de pessoa, local a este
   componente (não persiste entre navegações). Vários podem ficar abertos ao
   mesmo tempo. */
function PersonTimelineList({ timelines }: { timelines: PersonTimeline[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  if (timelines.length === 0) return <p className="empty-note">Nenhum registro.</p>;
  return (
    <div className="person-timelines">
      {timelines.map((person) => (
        <Accordion
          key={person.key}
          id={`audit-person-${person.key.replace(/[^a-zA-Z0-9_-]/g, '-')}`}
          title={personHeaderSummary(person)}
          open={expanded.has(person.key)}
          onOpenChange={(nextOpen) => {
            setExpanded((prev) => {
              const nxt = new Set(prev);
              if (nextOpen) nxt.add(person.key);
              else nxt.delete(person.key);
              return nxt;
            });
          }}
        >
          <ol className="timeline">
            {person.chapters.map((g, chapterIndex) => (
              <li key={g.key} className="timeline__chapter">
                <span className="timeline__node" aria-hidden="true">
                  {String(chapterIndex + 1).padStart(2, '0')}
                </span>
                <div className="timeline__body">
                  <header className="timeline__chapter-head">
                    <strong>{chapterLabel(g)}</strong>
                    {g.operation === 'Restore' ? (
                      <>
                        <span className="tag tag--restored">Restaurado</span>
                        {g.origin ? <span className="tag">{originLabel(g.origin)}</span> : null}
                      </>
                    ) : null}
                    <time>{formatAuditDateTime(g.createdAt)}</time>
                  </header>
                  {g.records.map((rec) => {
                    const showRecordLabel = g.records.length > 1 || rec.tableName !== 'Persons';
                    return (
                      <div key={rec.recordKey} className="audit-record">
                        {showRecordLabel ? (
                          <p className="audit-record__label">
                            {TABLE_LABELS[rec.tableName] ?? rec.tableName}
                          </p>
                        ) : null}
                        <ul className="audit-fields">
                          {rec.entries.map((e) => {
                            const oldV = auditValue(e.fieldName, e.oldValue);
                            const newV = auditValue(e.fieldName, e.newValue);
                            const hasOld = e.oldValue != null && String(e.oldValue).trim() !== '';
                            return (
                              <li key={e.id}>
                                <strong>{fieldLabel(e.fieldName)}:</strong>{' '}
                                {hasOld ? `${oldV} → ${newV}` : newV}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
        </Accordion>
      ))}
    </div>
  );
}
interface AuditPanelProps {
  active: boolean;
  pushToast: PushToast;
  /** Nonce do pedido "Restaurar em Auditoria" do toast de exclusão (0 = nenhum pedido). */
  restoreTotalRequest: number;
  /** IMP-030/D0: chamado após restauração (total ou item) com sucesso, p/ o App recarregar a lista. */
  onRestored: () => void;
}
function AuditPanel({ active, pushToast, restoreTotalRequest, onRestored }: AuditPanelProps) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [restorePersons, setRestorePersons] = useState<RestorePerson[]>([]);
  const [restoreItems, setRestoreItems] = useState<RestoreItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyKeys, setBusyKeys] = useState<ReadonlySet<string>>(new Set());
  const [auditError, setAuditError] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState('');
  /* IMP-039: cópias de segurança */
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [backupsError, setBackupsError] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<BackupItem | null>(null);
  const [restoringBackup, setRestoringBackup] = useState(false);
  const [restoreTimedOut, setRestoreTimedOut] = useState(false);
  const backupRestoreInFlightRef = useRef(false);
  const { dialogRef: backupDialogRef, captureTrigger: captureBackupTrigger } = useModalFocusTrap(
    pendingBackup !== null && !restoringBackup,
    () => {
      if (!backupRestoreInFlightRef.current) setPendingBackup(null);
    },
  );
  /* IMP-017R/B: "Restaurar total" controlado; nasce aberto como o antigo `defaultOpen`. */
  const [restoreTotalOpen, setRestoreTotalOpen] = useState(true);
  const restoreTotalTriggerRef = useRef<HTMLButtonElement | null>(null);
  const handledRestoreTotalRequestRef = useRef(0);
  const [pendingRestoreTotalFocus, setPendingRestoreTotalFocus] = useState(false);
  const restoreItemsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const pendingRestoreFocusRef = useRef<{
    origin: HTMLButtonElement;
    target: HTMLButtonElement | null;
  } | null>(null);
  const [restoreFocusRequest, setRestoreFocusRequest] = useState(0);

  const requestRestoreFocus = (origin: HTMLButtonElement, target: HTMLButtonElement | null) => {
    pendingRestoreFocusRef.current = { origin, target };
    setRestoreFocusRequest((n) => n + 1);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setAuditError(null);
    try {
      const [audit, persons, items] = await Promise.all([
        fetchAudit(),
        fetchRestorePersons(),
        fetchRestoreItems(),
      ]);
      setLogs(audit);
      setRestorePersons(persons);
      setRestoreItems(items);
    } catch (err) {
      /* Leitura da auditoria: inline na própria região (IMP-011/F8), sem toast. */
      setAuditError(errorMessage(err, 'Não foi possível carregar a auditoria.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBackups = useCallback(async () => {
    try {
      const data = await fetchBackups();
      setBackups(data.items);
      setBackupsError(null);
      return data;
    } catch (err) {
      setBackupsError(errorMessage(err, 'Não foi possível carregar as cópias de segurança.'));
      return null;
    }
  }, []);

  const handleCreateBackup = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      const item = await createBackup();
      pushToast('success', `Cópia de segurança feita: ${item.fileName}`);
      await loadBackups();
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível fazer a cópia de segurança.'));
    } finally {
      setBackupBusy(false);
    }
  };

  const handleExport = async () => {
    if (exportBusy) return;
    setExportBusy(true);
    try {
      await downloadExport();
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível exportar os dados.'));
    } finally {
      setExportBusy(false);
    }
  };

  const handleConfirmBackupRestore = async () => {
    const target = pendingBackup;
    if (!target || backupRestoreInFlightRef.current) return;
    backupRestoreInFlightRef.current = true;
    setRestoringBackup(true);
    setRestoreTimedOut(false);
    try {
      await restoreBackup(target.fileName);
    } catch {
      /* O servidor pode cair logo após responder; o polling abaixo é a fonte da verdade. */
    }
    const deadline = Date.now() + 30_000;
    for (;;) {
      /* 1s entre sondagens — e nunca sondar antes de ~1s, p/ não pegar o
         servidor antigo ainda vivo na janela de ~400ms até ele sair. */
      await new Promise((r) => window.setTimeout(r, 1000));
      try {
        await fetchBackups();
        window.location.reload();
        return;
      } catch {
        if (Date.now() >= deadline) {
          setRestoreTimedOut(true);
          setRestoringBackup(false);
          backupRestoreInFlightRef.current = false;
          return;
        }
      }
    }
  };

  useEffect(() => {
    if (active) void loadAll();
  }, [active, loadAll]);

  useEffect(() => {
    if (active) void loadBackups();
  }, [active, loadBackups]);

  /* IMP-017R/B: consome o pedido do toast (nonce) só com o painel ativo —
     expande "Restaurar total" via estado, sem clique sintético nem timer. */
  useEffect(() => {
    if (!active || restoreTotalRequest === 0) return;
    if (handledRestoreTotalRequestRef.current === restoreTotalRequest) return;
    handledRestoreTotalRequestRef.current = restoreTotalRequest;
    setRestoreTotalOpen(true);
    setPendingRestoreTotalFocus(true);
  }, [active, restoreTotalRequest]);

  useEffect(() => {
    if (!active || !pendingRestoreTotalFocus || !restoreTotalOpen) return;
    if (loading) return;
    const trigger = restoreTotalTriggerRef.current;
    if (!trigger) return;
    /* O aviso clicado ainda pode ter o foco enquanto sai da tela: isso não é mudança do usuário. */
    const focused = document.activeElement;
    if (focused && focused !== trigger && focused !== document.body && !focused.closest('.ef-aviso')) {
      setPendingRestoreTotalFocus(false);
      return;
    }
    setPendingRestoreTotalFocus(false);
    trigger.scrollIntoView({ block: 'start' });
    trigger.focus({ preventScroll: true });
  }, [active, pendingRestoreTotalFocus, restoreTotalOpen, loading]);

  /* W2B: depois de restaurar, devolve o foco ao gatilho da seção (sucesso) ou ao
     botão clicado já reabilitado (falha). Não move se o usuário levou o foco a
     outro elemento durante a chamada. */
  useEffect(() => {
    if (restoreFocusRequest === 0) return;
    const pending = pendingRestoreFocusRef.current;
    if (!pending) return;
    const active = document.activeElement;
    if (active && active !== document.body && active !== pending.origin) {
      pendingRestoreFocusRef.current = null;
      return;
    }
    const target = pending.target ?? pending.origin;
    if (target.disabled || !target.isConnected) return;
    pendingRestoreFocusRef.current = null;
    target.focus();
  }, [restoreFocusRequest, busyKeys]);

  const personIdentities = useMemo(() => buildPersonIdentityMap(logs), [logs]);
  const personTimelines = useMemo(
    () => buildPersonTimelines(logs, personIdentities),
    [logs, personIdentities],
  );
  const filteredTimelines = useMemo(() => {
    const term = historySearch.trim();
    if (term === '') return personTimelines;
    const normalizedTerm = term
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const termDigits = phoneDigits(term);
    return personTimelines.filter((t) => {
      const label = t.label
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      if (label.includes(normalizedTerm)) return true;
      if (termDigits.length < 3) return false;
      const cpf = t.personId != null ? personIdentities.get(t.personId)?.cpf : null;
      return cpf != null && phoneDigits(cpf).includes(termDigits);
    });
  }, [personTimelines, personIdentities, historySearch]);

  /* IMP-030/D5 + IMP-032: guardas síncronas anti-duplo-clique POR ALVO (o estado `busyKeys`
     só vale após re-render). Duplo clique no mesmo alvo continua 1 requisição; alvos
     diferentes podem correr em paralelo, cada um com seu selo "Restaurando...". */
  const restoreTotalInFlightRef = useRef<Set<number>>(new Set());
  const restoreItemInFlightRef = useRef<Set<string>>(new Set());

  const handleRestoreTotal = async (person: RestorePerson, button: HTMLButtonElement) => {
    if (restoreTotalInFlightRef.current.has(person.id)) return;
    restoreTotalInFlightRef.current.add(person.id);
    const key = `total-${person.id}`;
    setBusyKeys((current) => new Set(current).add(key));
    try {
      await restoreTotal(person.id);
      pushToast('success', `Pessoa “${person.name}” restaurada com sucesso.`);
      /* IMP-030/D0: sinaliza o App p/ recarregar a lista de Pessoas (sem isso ela fica stale). */
      onRestored();
      await loadAll();
      requestRestoreFocus(button, restoreTotalTriggerRef.current);
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível restaurar a pessoa.'));
      requestRestoreFocus(button, null);
    } finally {
      restoreTotalInFlightRef.current.delete(person.id);
      setBusyKeys((current) => {
        if (!current.has(key)) return current;
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  };

  const handleRestoreItem = async (item: RestoreItem, button: HTMLButtonElement) => {
    const itemKey = `${item.kind}:${item.id}`;
    if (restoreItemInFlightRef.current.has(itemKey)) return;
    restoreItemInFlightRef.current.add(itemKey);
    const key = `item-${item.kind}-${item.id}`;
    setBusyKeys((current) => new Set(current).add(key));
    try {
      await restoreItem(item.kind, item.id, item.pairId);
      pushToast('success', 'Item restaurado com sucesso.');
      onRestored();
      await loadAll();
      requestRestoreFocus(button, restoreItemsTriggerRef.current);
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível restaurar o item.'));
      requestRestoreFocus(button, null);
    } finally {
      restoreItemInFlightRef.current.delete(itemKey);
      setBusyKeys((current) => {
        if (!current.has(key)) return current;
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  };

  return (
    <div className="audit-panel">
      <h2 className="visually-hidden">Auditoria</h2>
      {auditError ? (
        <InlineReadError message={auditError} onRetry={() => void loadAll()} />
      ) : null}
      {loading ? <p className="empty-note">Carregando auditoria...</p> : null}

      <Accordion id="audit-backups" title="Cópias de segurança" count={backups.length}>
        <p className="audit-help">
          Cópia do banco inteiro, feita ao abrir o sistema. Ficam guardadas as 10 mais recentes.
          Antes de restaurar uma, o banco atual é guardado também.
        </p>
        <div className="backup-actions">
          <button
            type="button"
            className="btn btn--primary"
            disabled={backupBusy}
            onClick={() => void handleCreateBackup()}
          >
            {backupBusy ? 'Fazendo cópia...' : 'Fazer cópia agora'}
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={exportBusy}
            onClick={() => void handleExport()}
          >
            {exportBusy ? 'Exportando...' : 'Exportar dados (JSON)'}
          </button>
        </div>
        {backupsError ? (
          <InlineReadError message={backupsError} onRetry={() => void loadBackups()} />
        ) : null}
        {backups.length === 0 && !backupsError ? (
          <p className="empty-note">Nenhuma cópia de segurança guardada ainda.</p>
        ) : (
          <ul className="restore-list">
            {backups.map((b) => (
              <li key={b.fileName} className="restore-row">
                <span>
                  <strong>{formatBackupDateTime(b.createdAt)}</strong> · {formatBackupSize(b.sizeBytes)} ·{' '}
                  <span className="backup-filename">{b.fileName}</span>
                </span>
                <button
                  type="button"
                  className="btn btn--secondary btn--small"
                  disabled={restoringBackup}
                  onClick={() => {
                    captureBackupTrigger();
                    setRestoreTimedOut(false);
                    setPendingBackup(b);
                  }}
                >
                  Restaurar…
                </button>
              </li>
            ))}
          </ul>
        )}
      </Accordion>

      <Accordion
        id="audit-restore-total"
        title="Restaurar total"
        count={restorePersons.length}
        open={restoreTotalOpen}
        onOpenChange={setRestoreTotalOpen}
        triggerRef={restoreTotalTriggerRef}
      >
        <p className="audit-help">
          Traz a pessoa de volta junto com os contatos e endereços excluídos ao mesmo tempo que ela.
        </p>
        {restorePersons.length === 0 ? (
          <p className="empty-note">Nenhuma pessoa excluída aguardando restauração total.</p>
        ) : (
          <ul className="restore-list">
            {restorePersons.map((p) => (
              <li key={p.id} className="restore-row">
                <span>
                  <strong>{p.name}</strong> — CPF {formatCpf(p.cpf)}
                  {p.deletedAt ? <> · Excluída em {formatAuditDateTime(p.deletedAt)}</> : null}
                  {p.cascadeItems ? (
                    <>
                      <br />
                      {p.cascadeItems.length > 0 ? (
                        <>Voltará junto: {p.cascadeItems.map((i) => i.label).join('; ')}</>
                      ) : (
                        <>Nenhum contato ou endereço foi excluído junto com esta pessoa — volta só a pessoa.</>
                      )}
                    </>
                  ) : null}
                </span>
                <button
                  type="button"
                  className="btn btn--secondary"
                  disabled={busyKeys.has(`total-${p.id}`)}
                  onClick={(e) => void handleRestoreTotal(p, e.currentTarget)}
                >
                  {busyKeys.has(`total-${p.id}`) ? 'Restaurando...' : 'Restaurar'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Accordion>

      <Accordion
        id="audit-restore-items"
        title="Restaurar individual"
        count={restoreItems.length}
        defaultOpen
        triggerRef={restoreItemsTriggerRef}
      >
        <p className="audit-help">
          Traz de volta um contato, endereço ou vínculo excluído sozinho. Só aparece se a pessoa
          estiver ativa.
        </p>
        {restoreItems.length === 0 ? (
          <p className="empty-note">Nenhum contato, endereço ou vínculo excluído individualmente para restaurar.</p>
        ) : (
          <ul className="restore-list">
            {restoreItems.map((item) => (
              <li key={`${item.kind}-${item.id}`} className="restore-row">
                <span>
                  <strong>{item.kind === 'contacts' ? 'Contato' : item.kind === 'links' ? 'Vínculo' : 'Endereço'}</strong>: {item.label} —{' '}
                  {item.personName} (CPF {formatCpf(item.personCpf)})
                </span>
                <button
                  type="button"
                  className="btn btn--secondary"
                  disabled={busyKeys.has(`item-${item.kind}-${item.id}`)}
                  onClick={(e) => void handleRestoreItem(item, e.currentTarget)}
                >
                  {busyKeys.has(`item-${item.kind}-${item.id}`) ? 'Restaurando...' : 'Restaurar item'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Accordion>

      <Accordion id="audit-history" title="História por pessoa" count={filteredTimelines.length} defaultOpen>
        <p className="audit-help">
          Cada cartão conta a história de uma pessoa, do cadastro à última mudança. O título mostra o
          nome, o CPF e se ela está ativa ou excluída.
        </p>
        <div className="field">
          <label htmlFor="audit-history-search">Buscar na história</label>
          <input
            id="audit-history-search"
            type="search"
            value={historySearch}
            onChange={(e) => setHistorySearch(e.target.value)}
          />
        </div>
        {filteredTimelines.length ? (
          <PersonTimelineList key={active ? 'active' : 'inactive'} timelines={filteredTimelines} />
        ) : historySearch.trim() !== '' ? (
          <p className="empty-note">Nenhuma pessoa encontrada.</p>
        ) : (
          <p className="empty-note">Nenhum registro de auditoria.</p>
        )}
      </Accordion>

      {pendingBackup && !restoringBackup ? (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !backupRestoreInFlightRef.current) setPendingBackup(null);
          }}
        >
          <div
            ref={backupDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="backup-restore-dialog-title"
            aria-describedby="backup-restore-dialog-desc"
            className="modal"
          >
            <h2 id="backup-restore-dialog-title">Restaurar esta cópia?</h2>
            <p id="backup-restore-dialog-desc">
              Cópia <strong>{pendingBackup.fileName}</strong> de{' '}
              <strong>{formatBackupDateTime(pendingBackup.createdAt)}</strong> ({formatBackupSize(pendingBackup.sizeBytes)}).
              O banco atual será guardado antes como pré-restauração e dá para voltar. Tudo o que foi
              cadastrado depois desta cópia deixa de valer.
            </p>
            <div className="modal__actions">
              <button
                type="button"
                className="btn btn--secondary"
                autoFocus
                onClick={() => setPendingBackup(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => void handleConfirmBackupRestore()}
              >
                Restaurar esta cópia
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {restoringBackup ? (
        <div className="restore-overlay" role="alert" aria-live="assertive">
          <div className="restore-overlay__card">
            <h2>Restaurando a cópia… o sistema está voltando</h2>
            <p>Aguarde um instante. Esta tela recarrega sozinha quando o sistema voltar.</p>
          </div>
        </div>
      ) : null}

      {restoreTimedOut ? (
        <div className="restore-overlay" role="alert" aria-live="assertive">
          <div className="restore-overlay__card">
            <h2>O sistema não voltou sozinho</h2>
            <p>reabra o sistema (npm start — ou reinicie o servidor de desenvolvimento) e recarregue a página.</p>
            <div className="modal__actions">
              <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
                Recarregar página
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
/* ---------------- App ---------------- */

type TabId = 'pessoas' | 'grupos' | 'acompanhamento' | 'pendencias' | 'auditoria';
const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'pessoas', label: 'Pessoas' },
  { id: 'grupos', label: 'Grupos' },
  { id: 'acompanhamento', label: 'Acompanhamento' },
  { id: 'pendencias', label: 'Pendências' },
  { id: 'auditoria', label: 'Auditoria' },
];
type FormSession =
  | { kind: 'new' }
  | { kind: 'edit'; person: PersonDetail; mergePreset?: PendingImportDuplicate | null; station?: string };

/* Troca de tela com o nó e o nome viajando entre a linha e a ficha (View Transitions).
   Sem suporte ou com movimento reduzido, `update` roda direto e a tela só troca.
   Resolve quando a tela nova já está montada, sem esperar a animação. */
async function morphView(update: () => void | Promise<void>, onFinished?: () => void): Promise<void> {
  if (
    typeof document.startViewTransition !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    await update();
    onFinished?.();
    return;
  }
  const transition = document.startViewTransition(update);
  /* Animação pulada (aba oculta, outra troca em seguida) não é erro: a tela já mudou. */
  transition.ready.catch(() => {});
  transition.finished.catch(() => {}).finally(() => onFinished?.());
  await transition.updateCallbackDone;
}

function markRowForMorph(row: HTMLElement | null, on: boolean): void {
  row?.querySelector<HTMLElement>('.station-node')?.style.setProperty('view-transition-name', on ? 'person-station' : 'none');
  row?.querySelector<HTMLElement>('.person-name')?.style.setProperty('view-transition-name', on ? 'person-name' : 'none');
}

export default function App() {
  const [tab, setTab] = useState<TabId>('pessoas');
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>(() => {
    try {
      const stored = localStorage.getItem('theme');
      return stored === 'light' || stored === 'dark' ? stored : 'system';
    } catch {
      return 'system';
    }
  });
  useEffect(() => {
    try {
      if (theme === 'system') {
        document.documentElement.removeAttribute('data-theme');
        localStorage.removeItem('theme');
      } else {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
      }
    } catch {
      /* armazenamento indisponível: segue sem persistir */
    }
  }, [theme]);
  /* IMP-017R/B: pedido "Restaurar em Auditoria" como nonce consumido pelo AuditPanel (0 = nenhum). */
  const [restoreTotalRequest, setRestoreTotalRequest] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [formSession, setFormSession] = useState<FormSession | null>(null);
  const [pendingFollowupFor, setPendingFollowupFor] = useState<{ id: number; name: string } | null>(null);
  // Sair da aba Pendências descarta o formulário de acompanhamento aberto lá.
  useEffect(() => { if (tab !== 'pendencias') setPendingFollowupFor(null); }, [tab]);
  const pendingFollowupOriginRef = useRef<HTMLElement | null>(null);
  // Fecha o formulário de acompanhamento aberto em Pendências e devolve o foco ao botão que o abriu.
  const closePendingFollowup = () => {
    setPendingFollowupFor(null);
    const origin = pendingFollowupOriginRef.current;
    pendingFollowupOriginRef.current = null;
    window.setTimeout(() => { if (origin?.isConnected) origin.focus(); }, 0);
  };
  const [openingEditId, setOpeningEditId] = useState<number | null>(null);
  /* IMP-041b: telas de importação/conferência substituem o conteúdo de Pessoas (abas permanecem). */
  const [screen, setScreen] = useState<'people' | 'import' | 'conference'>('people');
  const [pendingImport, setPendingImport] = useState<PendingImportPerson[]>([]);
  const [pendingError, setPendingError] = useState<string | null>(null);
  const returnToConferenceRef = useRef(false);
  const returnTabRef = useRef<TabId | null>(null);
  const [conferenceSelected, setConferenceSelected] = useState<Set<number>>(new Set());
  const [conferenceFocusId, setConferenceFocusId] = useState<number | null>(null);
  const conferenceOpenBtnRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const importBtnRef = useRef<HTMLButtonElement | null>(null);
  const screenReturnRef = useRef<'import' | 'conference' | null>(null);
  const conferenceBtnRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const pendingDeleteFocusRef = useRef<{ index: number; wasLast: boolean } | null>(null);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PersonListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [listCount, setListCount] = useState<{ total: number; searched: boolean } | null>(null);
  const [pageSize, setPageSize] = useState(10);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editErrorItem, setEditErrorItem] = useState<Pick<PersonListItem, 'id'> | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [birthdays, setBirthdays] = useState<BirthdayItem[]>([]);
  const [birthdaysError, setBirthdaysError] = useState<string | null>(null);
  const [birthdaysExpanded, setBirthdaysExpanded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setBirthdaysError(null);
    fetchBirthdays()
      .then((data) => { if (!cancelled) setBirthdays(data); })
      .catch((err: unknown) => {
        if (!cancelled) setBirthdaysError(errorMessage(err, 'Não foi possível carregar os aniversários.'));
      });
    return () => { cancelled = true; };
  }, [reloadKey]);
  const [pendingDelete, setPendingDelete] = useState<PersonListItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  /* IMP-030/D5: guarda síncrona anti-duplo-clique na confirmação de exclusão. */
  const deletingRef = useRef(false);
  const { dialogRef: deleteDialogRef, captureTrigger: captureDeleteTrigger } = useModalFocusTrap(
    pendingDelete !== null,
    () => setPendingDelete(null),
  );
  const loadSeq = useRef(0);

  /* IMP-033: container das abas (efeito vanilla abas-pasta inicia aqui pós-mount). */
  const tabsRef = useRef<HTMLDivElement | null>(null);

  /* IMP-033: o DOMContentLoaded do abas-pasta.js pode correr antes do React montar;
     por isso a iniciação é refeita (uma vez) no mount. O guard dataset.efAbaspasta
     do script impede init duplo se o container já tiver sido pego. */
  useEffect(() => {
    const el = tabsRef.current;
    if (el) window.Efeitos?.['abas-pasta']?.(el);
  }, []);


  /* IMP-023(2): quem abriu o formulário, para devolver o foco ao mesmo botão
     ("Nova pessoa" ou o "Editar" da linha) ao voltar à lista — no cancelar e
     no salvar. */
  const newPersonBtnRef = useRef<HTMLButtonElement | null>(null);
  const editBtnRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const formLauncherRef = useRef<{ kind: 'new' } | { kind: 'edit'; id: number } | null>(null);

  const listScrollRef = useRef(0);
  const listRequestRef = useRef<Promise<void>>(Promise.resolve());
  /* Só a abertura mais recente vale: resposta atrasada não troca a ficha já aberta. */
  const openSeqRef = useRef(0);
  const peoplePanelRef = useRef<HTMLElement | null>(null);

  /* Volta da ficha para a linha de onde ela saiu: mesma rolagem, foco no Editar. */
  const returnToRow = (id: number, update: () => void) => {
    let row: HTMLElement | null = null;
    const seq = openSeqRef.current;
    const waitForRow = async (ms: number) => {
      const deadline = performance.now() + ms;
      while (!editBtnRefs.current.has(id) && performance.now() < deadline) {
        await new Promise((r) => window.setTimeout(r, 10));
      }
    };
    const land = () => {
      const button = editBtnRefs.current.get(id);
      if (!button || peoplePanelRef.current?.hidden) return;
      window.scrollTo(0, listScrollRef.current);
      button.focus();
      row = button.closest('tr');
    };
    void morphView(async () => {
      flushSync(update);
      /* Depois de salvar a lista recarrega; espera curta, primeiro a lista e
         depois a linha: antes da resposta, a linha antiga ainda pode estar na tela. */
      const started = performance.now();
      await Promise.race([listRequestRef.current, new Promise((r) => window.setTimeout(r, 300))]);
      await waitForRow(300 - (performance.now() - started));
      land();
      markRowForMorph(row, true);
    }, () => markRowForMorph(row, false)).then(async () => {
      if (row) return;
      /* Lista lenta: a tela já trocou; pousa quando ela chegar, se ninguém mexeu no foco. */
      await listRequestRef.current;
      await waitForRow(300);
      if (openSeqRef.current === seq && document.activeElement === document.body) land();
    });
  };

  const restoreFormLauncherFocus = () => {
    const launcher = formLauncherRef.current;
    if (!launcher) return;
    window.setTimeout(() => {
      const el =
        launcher.kind === 'new' ? newPersonBtnRef.current : editBtnRefs.current.get(launcher.id) ?? null;
      el?.focus();
    }, 50);
  };

  const toastTimersRef = useRef<Map<number, number>>(new Map());
  const toastsRef = useRef<Toast[]>([]);
  /* IMP-032: handles dos avisos vanilla (chave `${kind}:${message}`) p/ dedup (refresh) e cleanup. */
  const vanillaToastHandlesRef = useRef<Map<string, { fechar: () => void }>>(new Map());

  const dismissToast = useCallback((id: number) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    toastsRef.current = toastsRef.current.filter((t) => t.id !== id);
    setToasts(toastsRef.current);
  }, []);

  const pushToast = useCallback<PushToast>(
    (kind, message, action) => {
      const duration = kind === 'error' || kind === 'warning' ? 8000 : 5000;
      const vanillaKey = `${kind}:${message}`;
      const avisar = typeof window !== 'undefined' ? window.Efeitos?.avisar : undefined;
      /* IMP-032 (+correção, defeito do dono no dev): com Efeitos disponível TODOS os toasts
         vão ao aviso vanilla (canto inferior direito, máx. 4, pausa em hover/foco/aba oculta),
         inclusive os com ação (Desfazer/Restaurar/Descartar via `acao`). Dedup kind+mensagem:
         fecha o handle anterior do Map e emite o novo, já com a ação atual (refresh do timer).
         Sem Efeitos: cai no caminho React abaixo, intacto (inclusive a ação). */
      if (typeof avisar === 'function') {
        vanillaToastHandlesRef.current.get(vanillaKey)?.fechar();
        const tipo = kind === 'success' ? 'ok' : kind === 'error' ? 'erro' : 'neutro';
        const handle = avisar(message, {
          tipo,
          tempo: duration,
          ...(action ? { acao: { rotulo: action.label, aoClicar: action.onClick } } : {}),
        });
        if (handle && typeof handle.fechar === 'function') {
          vanillaToastHandlesRef.current.set(vanillaKey, handle);
        } else {
          vanillaToastHandlesRef.current.delete(vanillaKey);
        }
        return;
      }
      const existing = toastsRef.current.find((t) => t.kind === kind && t.message === message);
      if (existing) {
        const prevTimer = toastTimersRef.current.get(existing.id);
        if (prevTimer !== undefined) window.clearTimeout(prevTimer);
        if (action) {
          toastsRef.current = toastsRef.current.map((t) =>
            t.id === existing.id ? { ...t, action } : t,
          );
          setToasts(toastsRef.current);
        }
        toastTimersRef.current.set(existing.id, window.setTimeout(() => dismissToast(existing.id), duration));
        return;
      }
      const id = toastSeq++;
      toastsRef.current = [...toastsRef.current, { id, kind, message, action }];
      setToasts(toastsRef.current);
      toastTimersRef.current.set(id, window.setTimeout(() => dismissToast(id), duration));
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    const vanillaHandles = vanillaToastHandlesRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
      /* IMP-032: fecha todos os avisos vanilla vivos no unmount. */
      vanillaHandles.forEach((handle) => {
        try {
          handle.fechar();
        } catch {
          /* handle já encerrado pelo próprio efeito */
        }
      });
      vanillaHandles.clear();
    };
  }, []);

  const loadPending = useCallback(async () => {
    try {
      const data = await fetchPendingImport();
      setPendingImport(data);
      setPendingError(null);
    } catch (err) {
      setPendingError(errorMessage(err, 'Não foi possível carregar as pessoas pendentes de conferência.'));
    }
  }, []);
  useEffect(() => { void loadPending(); }, [loadPending]);
  useEffect(() => {
    setConferenceSelected((prev) => {
      if (prev.size === 0) return prev;
      const pendingIds = new Set(pendingImport.map((p) => p.id));
      let changed = false;
      const next = new Set<number>();
      for (const id of prev) {
        if (pendingIds.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [pendingImport]);

  /* IMP-039: aviso único de falha do snapshot de abertura (1 fetch no mount). */
  const backupStartupWarningShownRef = useRef(false);
  useEffect(() => {
    if (backupStartupWarningShownRef.current) return;
    backupStartupWarningShownRef.current = true;
    fetchBackups()
      .then((data) => {
        if (data.startupError) pushToast('warning', data.startupError);
      })
      .catch(() => {
        /* Leitura de status no mount não bloqueia a tela; as cópias têm seu próprio retry. */
      });
  }, [pushToast]);

  useEffect(() => {
    const seq = ++loadSeq.current;
    setListLoading(true);
    setListError(null);
    listRequestRef.current = listPersons(search, page)
      .then((data) => {
        if (loadSeq.current !== seq) return;
        setItems(data.items);
        setTotal(data.total);
        setListCount({ total: data.total, searched: search.trim() !== '' });
        setPageSize(data.pageSize || 10);
        if (data.page !== page) setPage(data.page);
      })
      .catch((err: unknown) => {
        if (loadSeq.current !== seq) return;
        pendingDeleteFocusRef.current = null;
        setListCount(null);
        setListError(errorMessage(err, 'Não foi possível carregar a lista de pessoas.'));
      })
      .finally(() => {
        if (loadSeq.current === seq) setListLoading(false);
      });
  }, [search, page, reloadKey]);

  /* Depois de excluir, o foco vai para a linha que ficou no lugar; só com a lista já redesenhada. */
  useEffect(() => {
    const target = pendingDeleteFocusRef.current;
    if (target === null) return;
    pendingDeleteFocusRef.current = null;
    if (document.activeElement !== document.body) return;
    const next = target.wasLast ? items[items.length - 1] : items[Math.min(target.index, items.length - 1)];
    if (next) editBtnRefs.current.get(next.id)?.focus();
    else searchInputRef.current?.focus();
  }, [items]);
  /* Ao voltar da importação ou da Conferência, o foco vai para o botão de origem. */
  useEffect(() => {
    const target = screenReturnRef.current;
    screenReturnRef.current = null;
    if (screen !== 'people' || target === null) return;
    ((target === 'conference' ? conferenceBtnRef.current : null) ?? importBtnRef.current)?.focus();
  }, [screen]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const peopleCount = listCount && listCount.total > 0
    ? `${listCount.total} ${listCount.total === 1 ? 'pessoa' : 'pessoas'} ${
      listCount.searched ? 'encontrada' : 'cadastrada'
    }${listCount.total === 1 ? '' : 's'}`
    : '';

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
    setEditError(null);
    setEditErrorItem(null);
  };

  const openEdit = async (item: Pick<PersonListItem, 'id'>) => {
    /* IMP-023(4): "Abrindo…" só neste botão; os demais seguem operáveis. */
    const seq = ++openSeqRef.current;
    setOpeningEditId(item.id);
    setEditError(null);
    setEditErrorItem(null);
    try {
      const detail = await getPerson(item.id);
      if (openSeqRef.current !== seq) return;
      formLauncherRef.current = { kind: 'edit', id: item.id };
      const row = editBtnRefs.current.get(item.id)?.closest('tr') ?? null;
      const station = row?.querySelector('.station-node')?.textContent?.trim() ?? '';
      /* Se a pessoa trocou de aba, a ficha espera em Pessoas sem rolar a outra tela. */
      if (peoplePanelRef.current?.hidden) {
        listScrollRef.current = 0;
        setFormSession({ kind: 'edit', person: detail, station });
        return;
      }
      listScrollRef.current = window.scrollY;
      markRowForMorph(row, true);
      await morphView(() => {
        flushSync(() => setFormSession({ kind: 'edit', person: detail, station }));
        window.scrollTo(0, 0);
      });
    } catch (err) {
      if (openSeqRef.current !== seq) return;
      /* Abrir edição é leitura: inline na lista, com retry (IMP-011/F8). */
      setEditError(errorMessage(err, 'Não foi possível abrir a pessoa para edição.'));
      setEditErrorItem(item);
    } finally {
      if (openSeqRef.current === seq) setOpeningEditId(null);
    }
  };

  const openFromConference = async (item: PendingImportPerson, mergePreset: PendingImportDuplicate | null = null) => {
    try {
      const detail = await getPerson(item.id);
      returnToConferenceRef.current = true;
      formLauncherRef.current = { kind: 'edit', id: item.id };
      setConferenceFocusId(item.id);
      setScreen('people');
      setFormSession({ kind: 'edit', person: detail, mergePreset });
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível abrir a ficha da pessoa.'));
    }
  };

  const handleFormSaved = (mode: 'create' | 'edit') => {
    if (returnTabRef.current) {
      void loadPending();
      setReloadKey((k) => k + 1);
      returnToTab();
      return;
    }
    const launcher = formLauncherRef.current;
    if (launcher?.kind === 'edit' && !returnToConferenceRef.current) {
      void loadPending();
      returnToRow(launcher.id, () => {
        setFormSession(null);
        setReloadKey((k) => k + 1);
      });
      return;
    }
    setFormSession(null);
    if (mode === 'create') {
      setSearch('');
      setPage(1);
    }
    void loadPending();
    if (returnToConferenceRef.current) {
      returnToConferenceRef.current = false;
      setScreen('conference');
    }
    setReloadKey((k) => k + 1);
    restoreFormLauncherFocus();
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    try {
      const deletedIndex = items.findIndex((it) => it.id === pendingDelete.id);
      const deletedWasLast = deletedIndex < 0 || deletedIndex === items.length - 1;
      await deletePerson(pendingDelete.id);
      pushToast('success', `Pessoa “${pendingDelete.name}” excluída com sucesso.`, {
        label: 'Restaurar em Auditoria',
        onClick: () => {
          setTab('auditoria');
          setRestoreTotalRequest((n) => n + 1);
        },
      });
      pendingDeleteFocusRef.current = { index: Math.max(0, deletedIndex), wasLast: deletedWasLast };
      setPendingDelete(null);
      if (items.length <= 1 && page > 1) setPage((p) => p - 1);
      else setReloadKey((k) => k + 1);
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível excluir a pessoa.'));
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  /* Esc + trap de Tab + retorno de foco do modal de exclusão: useModalFocusTrap (IMP-014/F12). */

  // Em tela estreita a faixa de abas rola: a aba ativa precisa ficar à vista.
  useEffect(() => {
    document.getElementById(`tab-${tab}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [tab]);

  const switchTab = (next: TabId, focus = false) => {
    setTab(next);
    if (focus) window.setTimeout(() => document.getElementById(`tab-${next}`)?.focus(), 0);
  };

  const onTabKeyDown = (e: { key: string; preventDefault: () => void }, current: TabId) => {
    const i = TABS.findIndex((t) => t.id === current);
    const n = TABS.length;
    const next =
      e.key === 'ArrowRight' ? (i + 1) % n
      : e.key === 'ArrowLeft' ? (i - 1 + n) % n
      : e.key === 'Home' ? 0
      : e.key === 'End' ? n - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    switchTab(TABS[next].id, true);
  };

  /* Abre a ficha a partir de Grupos ou Pendências e volta para lá ao fechar.
     Ficha ou importação já aberta não é trocada: teria dados por salvar. */
  const openFromTab = async (id: number, from: TabId, mergeWithId?: number) => {
    if (formSession || screen === 'import') {
      setTab('pessoas');
      pushToast('warning', formSession ? 'Já existe uma ficha aberta. Salve ou cancele antes de abrir outra.' : 'Termine a importação antes de abrir uma ficha.');
      return;
    }
    try {
      const detail = await getPerson(id);
      // Fundir a partir de Pendências: a ficha abre com a outra pessoa já escolhida na fusão.
      let mergePreset: PendingImportDuplicate | null = null;
      if (mergeWithId !== undefined && mergeWithId !== id) {
        const other = await getPerson(mergeWithId);
        mergePreset = { id: other.id, name: other.name, cpf: other.cpf };
      }
      returnTabRef.current = from;
      formLauncherRef.current = { kind: 'edit', id };
      setFormSession({ kind: 'edit', person: detail, mergePreset });
      setTab('pessoas');
      window.scrollTo(0, 0);
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível abrir a ficha da pessoa.'));
    }
  };
  const returnToTab = (): boolean => {
    const back = returnTabRef.current;
    if (!back) return false;
    returnTabRef.current = null;
    setFormSession(null);
    switchTab(back, true);
    return true;
  };

  const formInitial = formSession?.kind === 'edit' ? formSession.person : null;
  const formKey = formSession?.kind === 'edit' ? `edit-${formSession.person.id}` : 'new';
  return (
    <div className="app">
      <header className="app-header">
        <h1>Cadastro de Pessoas</h1>
        <label className="theme-picker">
          Tema{' '}
          <select value={theme} onChange={(e) => setTheme(e.target.value as 'system' | 'light' | 'dark')}>
            <option value="system">Sistema</option>
            <option value="light">Claro</option>
            <option value="dark">Escuro</option>
          </select>
        </label>
      </header>

      <ToastViewport toasts={toasts} dismiss={dismissToast} />

      <div
        className="tabs"
        role="tablist"
        aria-label="Seções"
        data-efeito="abas-pasta"
        data-cantos="retos"
        ref={tabsRef}
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            className={`tab ef-pasta-aba${tab === t.id ? ' ef-ativa' : ''}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onTabKeyDown(e, t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <main>
        <section
          role="tabpanel"
          id="panel-pessoas"
          ref={peoplePanelRef}
          aria-labelledby="tab-pessoas"
          hidden={tab !== 'pessoas'}
        >
          {screen === 'import' && !formSession ? (
            <ImportWizard
              pushToast={pushToast}
              onBackToPeople={() => {
                screenReturnRef.current = 'import';
                setScreen('people');
                setReloadKey((k) => k + 1);
              }}
              onGoConference={() => {
                setConferenceFocusId(null);
                setScreen('conference');
              }}
              onImported={() => { void loadPending(); setReloadKey((k) => k + 1); }}
            />
          ) : screen === 'conference' && !formSession ? (
            <ConferenceView
              pending={pendingImport}
              loadError={pendingError}
              selected={conferenceSelected}
              setSelected={setConferenceSelected}
              focusPersonId={conferenceFocusId}
              openBtnRefs={conferenceOpenBtnRefs}
              onReload={() => void loadPending()}
              onBack={() => {
                screenReturnRef.current = 'conference';
                setScreen('people');
                setConferenceFocusId(null);
              }}
              onOpenPerson={(item) => void openFromConference(item)}
              onMergePerson={(item) => void openFromConference(item, item.duplicateOf)}
              onConfirmed={() => void loadPending()}
              pushToast={pushToast}
            />
          ) : formSession ? (
            <PersonForm
              key={formKey}
              initial={formInitial}
              isPendingImport={formSession.kind === 'edit' && pendingImport.some((p) => p.id === formSession.person.id)}
              mergePreset={formSession.kind === 'edit' ? formSession.mergePreset ?? null : null}
              pushToast={pushToast}
              station={formSession.kind === 'edit' ? formSession.station : ''}
              onCancel={() => {
                if (returnToTab()) return;
                const launcher = formLauncherRef.current;
                if (launcher?.kind === 'edit' && !returnToConferenceRef.current) {
                  returnToRow(launcher.id, () => setFormSession(null));
                  return;
                }
                setFormSession(null);
                if (returnToConferenceRef.current) {
                  returnToConferenceRef.current = false;
                  setScreen('conference');
                }
                restoreFormLauncherFocus();
              }}
              onSaved={handleFormSaved}
            />
          ) : (
            <div className="people-view">
              <div className="toolbar">
                <div className="field field--grow">
                  <label htmlFor="people-search">Busca (nome ou CPF)</label>
                  <input
                    id="people-search"
                    ref={searchInputRef}
                    type="search"
                    value={search}
                    placeholder="Digite trecho do nome ou do CPF"
                    onChange={(e) => handleSearchChange(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn--primary"
                  ref={newPersonBtnRef}
                  onClick={() => {
                    openSeqRef.current += 1;
                    setOpeningEditId(null);
                    formLauncherRef.current = { kind: 'new' };
                    setFormSession({ kind: 'new' });
                  }}
                >
                  Nova pessoa
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  ref={importBtnRef}
                  onClick={() => setScreen('import')}
                >
                  Importar
                </button>
                <details className="export-menu">
                  <summary className="btn btn--secondary">Exportar CSV</summary>
                  {(() => {
                    const trimmedSearch = search.trim();
                    const count = total.toLocaleString('pt-BR');
                    return (
                      <div className="export-menu__panel">
                        <p>
                          {`${count} ${total === 1 ? 'pessoa' : 'pessoas'} ${
                            trimmedSearch === '' ? 'da lista inteira' : 'da busca atual'
                          }`}
                        </p>
                        {total === 0 ? (
                          <p>Nada para exportar.</p>
                        ) : (
                          <div className="export-menu__links">
                            {([
                              { kind: 'pessoas', label: 'Pessoas' },
                              { kind: 'contatos', label: 'Contatos' },
                              { kind: 'enderecos', label: 'Endereços' },
                            ] as const).map(({ kind, label }) => (
                              <a
                                key={kind}
                                className="btn btn--secondary btn--small"
                                href={`/api/export/${kind}?search=${encodeURIComponent(trimmedSearch)}`}
                                download
                              >
                                {label}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </details>
                {pendingImport.length > 0 ? (
                  <button
                    type="button"
                    className="btn btn--secondary"
                    ref={conferenceBtnRef}
                    onClick={() => {
                      setConferenceFocusId(null);
                      setScreen('conference');
                    }}
                  >
                    {`Conferência de importação (${pendingImport.length})`}
                  </button>
                ) : null}
              </div>

              {search.trim() === '' ? (
              <section className="birthdays" aria-labelledby="birthdays-heading">
                {birthdaysError || birthdays.length === 0 ? (
                  <>
                    <h2 id="birthdays-heading" className="birthdays__title">{`Aniversários próximos (${birthdays.length})`}</h2>
                    {birthdaysError ? (
                      <InlineReadError
                        message={birthdaysError}
                        onRetry={() => setReloadKey((k) => k + 1)}
                      />
                    ) : (
                      <p>Nenhum aniversário nos próximos 30 dias.</p>
                    )}
                  </>
                ) : (
                  <>
                    <div className="birthdays__bar">
                      <h2 id="birthdays-heading" className="birthdays__title">{`Aniversários próximos (${birthdays.length})`}</h2>
                      <p className="birthdays__next">
                        {`Próximo: ${birthdays[0].name}, ${
                          birthdays[0].daysUntil === 0 ? 'hoje' : birthdays[0].daysUntil === 1 ? 'amanhã' : `em ${birthdays[0].daysUntil} dias`
                        }`}
                      </p>
                      <button
                        type="button"
                        className="btn btn--secondary btn--small"
                        aria-expanded={birthdaysExpanded}
                        aria-controls="birthdays-list"
                        onClick={() => setBirthdaysExpanded((v) => !v)}
                      >
                        {birthdaysExpanded ? 'Ver menos' : `Ver todos (${birthdays.length})`}
                      </button>
                    </div>
                    {birthdaysExpanded ? (
                      <ul className="birthdays__list" id="birthdays-list">
                        {birthdays.map((b) => (
                          <li key={b.id}>
                            <button
                              type="button"
                              className="birthdays__item"
                              aria-label={`Abrir ficha de ${b.name}`}
                              onClick={() => void openEdit({ id: b.id })}
                            >
                              <span className="birthdays__name">{b.name}</span>
                              {` completa ${b.turningAge} anos, ${
                                b.daysUntil === 0 ? 'hoje' : b.daysUntil === 1 ? 'amanhã' : `em ${b.daysUntil} dias`
                              }`}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                )}
              </section>
              ) : null}

              {listError ? (
                <InlineReadError
                  message={listError}
                  onRetry={() => setReloadKey((k) => k + 1)}
                />
              ) : null}

              {editError ? (
                <InlineReadError
                  message={editError}
                  onRetry={() => {
                    if (editErrorItem) void openEdit(editErrorItem);
                  }}
                />
              ) : null}

              <p role="status" className="people-count">{peopleCount}</p>

              <div className="table-wrap">
                <table className="people-table" aria-busy={openingEditId !== null}>
                  <caption className="visually-hidden">Pessoas cadastradas</caption>
                  <thead>
                    <tr>
                      <th scope="col">Nº</th>
                      <th scope="col">Nome</th>
                      <th scope="col">CPF</th>
                      <th scope="col">Contato</th>
                      <th scope="col">Cidade</th>
                      <th scope="col">Nascimento</th>
                      <th scope="col">Idade</th>
                      <th scope="col">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {listLoading ? (
                      <tr>
                        <td colSpan={8}>Carregando pessoas...</td>
                      </tr>
                    ) : items.length === 0 ? (
                      <tr>
                        <td colSpan={8}>
                          {search.trim()
                            ? `Nenhuma pessoa encontrada para “${search.trim()}”.`
                            : 'Nenhuma pessoa cadastrada ainda.'}
                        </td>
                      </tr>
                    ) : (
                      items.map((item, index) => (
                        <tr key={item.id}>
                          <td className="station-cell">
                            <span className="station-node" aria-hidden="true">
                              {String((page - 1) * pageSize + index + 1).padStart(2, '0')}
                            </span>
                            <span className="visually-hidden">
                              Número {String((page - 1) * pageSize + index + 1).padStart(2, '0')}
                            </span>
                          </td>
                          <td data-label="Nome"><span className="person-name">{item.name}</span></td>
                          <td data-label="CPF">{formatCpf(item.cpf)}</td>
                          <td data-label="Contato">{item.primaryContact || '—'}</td>
                          <td data-label="Cidade">{item.city || '—'}</td>
                          <td data-label="Nascimento">{formatDateLocal(item.birthDate)}</td>
                          <td data-label="Idade">{isBirthDateValid(item.birthDate) ? formatAge(calculateAge(item.birthDate)) : '—'}</td>
                          <td data-label="Ações">
                            <span className="row-actions">
                              <button
                                type="button"
                                className="btn btn--secondary btn--small"
                                aria-label={`Editar ${item.name}`}
                                ref={(el) => {
                                  if (el) editBtnRefs.current.set(item.id, el);
                                  else editBtnRefs.current.delete(item.id);
                                }}
                                disabled={openingEditId === item.id}
                                onClick={() => void openEdit(item)}
                              >
                                {openingEditId === item.id ? 'Abrindo…' : 'Editar'}
                              </button>
                              <button
                                type="button"
                                className="btn btn--danger-outline btn--small"
                                aria-label={`Excluir ${item.name}`}
                                onClick={() => {
                                  captureDeleteTrigger();
                                  setPendingDelete(item);
                                }}
                              >
                                Excluir
                              </button>
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 ? (
                <nav className="pagination" aria-label="Paginação de pessoas">
                  <button
                    type="button"
                    className="btn btn--secondary"
                    disabled={page <= 1 || listLoading}
                    onClick={() => setPage(1)}
                  >
                    Primeira
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    disabled={page <= 1 || listLoading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Anterior
                  </button>
                  <span aria-live="polite">
                    Página {page} de {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    disabled={page >= totalPages || listLoading}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Próxima
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    disabled={page >= totalPages || listLoading}
                    onClick={() => setPage(totalPages)}
                  >
                    Última
                  </button>
                </nav>
              ) : null}
            </div>
          )}
        </section>

        <section role="tabpanel" id="panel-grupos" aria-labelledby="tab-grupos" hidden={tab !== 'grupos'}>
          <Groups active={tab === 'grupos'} pushToast={pushToast} onOpenPerson={(id) => void openFromTab(id, 'grupos')} />
        </section>

        <section role="tabpanel" id="panel-acompanhamento" aria-labelledby="tab-acompanhamento" hidden={tab !== 'acompanhamento'}>
          <Followups active={tab === 'acompanhamento'} pushToast={pushToast} onOpenPerson={(id) => void openFromTab(id, 'acompanhamento')} />
        </section>

        <section role="tabpanel" id="panel-pendencias" aria-labelledby="tab-pendencias" hidden={tab !== 'pendencias'}>
          {pendingFollowupFor ? (
            <FollowupForm
              fixedPerson={pendingFollowupFor}
              pushToast={pushToast}
              onSaved={closePendingFollowup}
              onCancel={closePendingFollowup}
            />
          ) : null}
          <Pending
            active={tab === 'pendencias'}
            pushToast={pushToast}
            onOpenPerson={(id) => void openFromTab(id, 'pendencias')}
            onMergePerson={(id, otherId) => void openFromTab(id, 'pendencias', otherId)}
            onCreateFollowup={(id, name) => {
              pendingFollowupOriginRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
              setPendingFollowupFor({ id, name });
            }}
          />
        </section>

        <section
          role="tabpanel"
          id="panel-auditoria"
          aria-labelledby="tab-auditoria"
          hidden={tab !== 'auditoria'}
        >
          <AuditPanel
            active={tab === 'auditoria'}
            pushToast={pushToast}
            restoreTotalRequest={restoreTotalRequest}
            onRestored={() => setReloadKey((k) => k + 1)}
          />
        </section>
      </main>

      {pendingDelete ? (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPendingDelete(null);
          }}
        >
          <div
            ref={deleteDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            aria-describedby="delete-dialog-desc"
            className="modal"
          >
            <h2 id="delete-dialog-title">Excluir pessoa</h2>
            <p id="delete-dialog-desc">
              Confirmar a exclusão de <strong>{pendingDelete.name}</strong> (CPF{' '}
              {formatCpf(pendingDelete.cpf)})? Ela será oculta das telas; o registro fica
              preservado para restauração.
            </p>
            <div className="modal__actions">
              <button
                type="button"
                className="btn btn--secondary"
                autoFocus
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn--danger"
                disabled={deleting}
                onClick={() => void confirmDelete()}
              >
                {deleting ? 'Excluindo...' : 'Excluir pessoa'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
