import type {
  AuditLog,
  BackupItem,
  BackupsResponse,
  AttachmentItem,
  BirthdayItem,
  BirthdaysResponse,
  ContactType,
  ImportConfirmResult,
  ImportPreviewResult,
  PagedPersons,
  PendingImportPerson,
  PersonDetail,
  PersonPayload,
  RestoreItem,
  RestorePerson,
} from './types';

const BASE = '/api';

/**
 * Lê o corpo de erro `{ message }` do servidor.
 * Em HTTP de erro lança `Error` com essa mensagem (ou fallback por status).
 * Em sucesso retorna o JSON tipado (ou `undefined` se corpo vazio, ex.: 204).
 */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'message' in data && typeof (data as { message?: unknown }).message === 'string'
        ? (data as { message: string }).message
        : text || `Erro ${res.status} na requisição.`;
    throw new Error(message);
  }
  return data as T;
}

function idSegment(id: number | string): string {
  return encodeURIComponent(String(id));
}

/** Lista ativa paginada (10/página no servidor). `search`/`page` são opcionais. */
export function listPersons(search?: string, page?: number): Promise<PagedPersons> {
  const params = new URLSearchParams();
  if (search != null) params.set('search', search);
  if (page != null) params.set('page', String(page));
  const qs = params.toString();
  return request<PagedPersons>(`/persons${qs ? `?${qs}` : ''}`);
}

/** Pessoa ativa completa, com contatos/endereços ativos. */
export function getPerson(id: number): Promise<PersonDetail> {
  return request<PersonDetail>(`/persons/${idSegment(id)}`);
}

/** Cria pessoa. Lança Error com a `message` do servidor em erro HTTP. */
export function createPerson(payload: PersonPayload): Promise<PersonDetail> {
  return request<PersonDetail>('/persons', { method: 'POST', body: JSON.stringify(payload) });
}

/** Atualiza pessoa (ausência de filho com `id` = soft delete individual no servidor). */
export function updatePerson(id: number, payload: PersonPayload): Promise<PersonDetail> {
  return request<PersonDetail>(`/persons/${idSegment(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

/** Soft delete em cascata no servidor. */
export function deletePerson(id: number): Promise<void> {
  return request<void>(`/persons/${idSegment(id)}`, { method: 'DELETE' });
}

/** Linhas de auditoria decrescentes (a UI agrupa por operationId + registro). */
export function fetchAudit(): Promise<AuditLog[]> {
  return request<AuditLog[]>('/audit');
}

/** Pessoas excluídas restauráveis em total. */
export function fetchRestorePersons(): Promise<RestorePerson[]> {
  return request<RestorePerson[]>('/restores/persons');
}

/** Contatos/endereços excluídos individualmente com pessoa ativa. */
export function fetchRestoreItems(): Promise<RestoreItem[]> {
  return request<RestoreItem[]>('/restores/items');
}

/** Restauração total: pessoa + filhos da sua cascata. */
export function restoreTotal(id: number): Promise<void> {
  return request<void>(`/persons/${idSegment(id)}/restore-total`, { method: 'POST' });
}

/** Lista de cópias de segurança + erro do snapshot de abertura, se houve. */
export function fetchBackups(): Promise<BackupsResponse> {
  return request<BackupsResponse>('/backups');
}

/** Cria snapshot manual agora. */
export function createBackup(): Promise<BackupItem> {
  return request<BackupItem>('/backups', { method: 'POST' });
}

/** Restaura a cópia indicada; o servidor responde {restoring:true} e reinicia sozinho quando aplicável. */
export function restoreBackup(fileName: string): Promise<{ restoring: boolean }> {
  return request<{ restoring: boolean }>('/backups/restore', {
    method: 'POST',
    body: JSON.stringify({ fileName }),
  });
}

/**
 * Baixa a exportação JSON lógica via fetch blob (funciona no sandbox do
 * Playwright e no dev, sem depender de navegação de âncora).
 */
export async function downloadExport(): Promise<void> {
  const res = await fetch(`${BASE}/export`);
  if (!res.ok) {
    let message = `Erro ${res.status} na requisição.`;
    try {
      const data = (await res.json()) as { message?: unknown };
      if (typeof data?.message === 'string') message = data.message;
    } catch {
      // corpo não-JSON: mantém a mensagem por status
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cadastro-exportacao.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function previewImport(peopleCsv: string, contactsCsv: string, addressesCsv: string): Promise<ImportPreviewResult> {
  return request<ImportPreviewResult>('/import/preview', {
    method: 'POST',
    body: JSON.stringify({ peopleCsv, contactsCsv, addressesCsv }),
  });
}

export function confirmImport(peopleCsv: string, contactsCsv: string, addressesCsv: string): Promise<ImportConfirmResult> {
  return request<ImportConfirmResult>('/import/confirm', {
    method: 'POST',
    body: JSON.stringify({ peopleCsv, contactsCsv, addressesCsv }),
  });
}

export function updateIsimported(peopleCsv: string, cpf: string, value: 0 | 1 | 2): Promise<{ success: boolean; peopleCsv: string }> {
  return request<{ success: boolean; peopleCsv: string }>('/import/update-isimported', {
    method: 'POST',
    body: JSON.stringify({ peopleCsv, cpf, value }),
  });
}

export function confirmImportOne(person: { name: string; cpf: string; birthDate: string; additionalInfo: string | null; contacts: Array<{ type: string; value: string }>; addresses: Array<{ zipCode: string; street: string; number: string; complement: string | null; neighborhood: string; city: string; state: string }> }): Promise<{ importedCount: number; archivedFolder: string; operationId: string }> {
  return request<{ importedCount: number; archivedFolder: string; operationId: string }>('/import/confirm-one', {
    method: 'POST',
    body: JSON.stringify({ person }),
  });
}

export function mergePersons(survivorId: number, loserId: number): Promise<{ message: string; survivorId: number; loserId: number }> {
  return request<{ message: string; survivorId: number; loserId: number }>('/merge', {
    method: 'POST',
    body: JSON.stringify({ survivorId, loserId }),
  });
}

export function fetchPendingImport(): Promise<PendingImportPerson[]> {
  return request<PendingImportPerson[]>('/import/pending');
}

/** Próximos aniversários (MT-02/MT-03): janela em dias (padrão 30 no servidor). */
export async function fetchBirthdays(days = 30): Promise<BirthdayItem[]> {
  const data = await request<BirthdaysResponse>(`/birthdays?days=${days}`);
  return data.items;
}

/** Anexos da pessoa (MT-05/MT-06): metadados dos arquivos não excluídos. */
export function fetchAttachments(personId: number): Promise<AttachmentItem[]> {
  return request<{ items: AttachmentItem[] }>(`/persons/${idSegment(personId)}/attachments`)
    .then((data) => data.items);
}

export function uploadAttachment(
  personId: number,
  fileName: string,
  contentType: string | undefined,
  dataBase64: string,
): Promise<AttachmentItem> {
  return request<AttachmentItem>(`/persons/${idSegment(personId)}/attachments`, {
    method: 'POST',
    body: JSON.stringify({ fileName, dataBase64, ...(contentType ? { contentType } : {}) }),
  });
}

/** Baixa o anexo via fetch blob (mesmo padrão de downloadExport). */
export async function downloadAttachment(attachmentId: number, fileName: string): Promise<void> {
  const res = await fetch(`${BASE}/attachments/${idSegment(attachmentId)}/download`);
  if (!res.ok) {
    let message = `Erro ${res.status} na requisição.`;
    try {
      const data = (await res.json()) as { message?: unknown };
      if (typeof data?.message === 'string') message = data.message;
    } catch {
      // corpo não-JSON: mantém a mensagem por status
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function deleteAttachment(attachmentId: number): Promise<{ removed: boolean }> {
  return request<{ removed: boolean }>(`/attachments/${idSegment(attachmentId)}`, { method: 'DELETE' });
}

export function confirmPendingImport(ids: number[]): Promise<{ confirmedCount: number }> {
  return request<{ confirmedCount: number }>('/import/confirm-pending', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}

/** Restauração individual de contato/endereço/vínculo (vínculo pelo pairId). */
export function restoreItem(kind: 'contacts' | 'addresses' | 'links', id: number, pairId?: string): Promise<void> {
  if (kind === 'links') {
    return request<void>(`/restores/items/links/${idSegment(pairId ?? id)}`, { method: 'POST' });
  }
  return request<void>(`/restores/items/${encodeURIComponent(kind)}/${idSegment(id)}`, {
    method: 'POST',
  });
}

/* ---------------- Importação por sessão no servidor (IMP-044) ---------------- */

export type ImportKind = 'pessoas' | 'contatos' | 'enderecos';

/** Registro corrente devolvido pelo servidor (chaves como no CSV). */
export interface ImportRecord {
  person: { nome: string; cpf: string; data_nascimento: string; informacoes_adicionais: string };
  cpfDigits: string;
  lineNumber: number;
  contacts: Array<{ tipo: string; valor: string }>;
  addresses: Array<{ cep: string; numero: string; logradouro: string; complemento: string; bairro: string; cidade: string; uf: string }>;
  position: number;
  total: number;
}
export type ImportNext = { done: false; record: ImportRecord } | { done: true };

/** Registros cujo CPF não está em pessoas.csv: o total e uma amostra das primeiras linhas. */
export interface ImportOrphanGroup { total: number; sample: Array<{ lineNumber: number; cpf: string }> }
export interface ImportOrphans { contacts: ImportOrphanGroup; addresses: ImportOrphanGroup }

export interface ImportConfirmPerson {
  name: string;
  cpf: string;
  birthDate: string;
  additionalInfo: string | null;
  contacts: Array<{ type: ContactType; value: string }>;
  addresses: Array<{ zipCode: string; street: string; number: string; complement: string | null; neighborhood: string; city: string; state: string }>;
}

export function createImportSession(): Promise<{ sessionId: string }> {
  return request<{ sessionId: string }>('/import/sessions', { method: 'POST' });
}

/** Envia o próprio arquivo (sem ler o conteúdo no navegador). */
export async function uploadImportFile(sessionId: string, kind: ImportKind, file: File): Promise<void> {
  const res = await fetch(`${BASE}/import/sessions/${idSegment(sessionId)}/files/${kind}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  });
  if (!res.ok) {
    let message = `Erro ${res.status} ao enviar o arquivo.`;
    try {
      const data = (await res.json()) as { message?: unknown };
      if (typeof data?.message === 'string') message = data.message;
    } catch {
      // corpo não-JSON: mantém a mensagem por status
    }
    throw new Error(message);
  }
}

export function nextImportRecord(sessionId: string): Promise<ImportNext> {
  return request<ImportNext>(`/import/sessions/${idSegment(sessionId)}/next`);
}

export function fetchImportOrphans(sessionId: string): Promise<ImportOrphans> {
  return request<ImportOrphans>(`/import/sessions/${idSegment(sessionId)}/orphans`);
}

export function confirmImportRecord(sessionId: string, lineNumber: number, person: ImportConfirmPerson): Promise<{ personId: number }> {
  return request<{ personId: number }>(`/import/sessions/${idSegment(sessionId)}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ lineNumber, person }),
  });
}

export function skipImportRecord(sessionId: string, lineNumber: number): Promise<void> {
  return request<void>(`/import/sessions/${idSegment(sessionId)}/skip`, {
    method: 'POST',
    body: JSON.stringify({ lineNumber }),
  });
}

export function reopenImportRecords(sessionId: string, lineNumbers: number[]): Promise<{ reopened: number }> {
  return request<{ reopened: number }>(`/import/sessions/${idSegment(sessionId)}/reopen`, {
    method: 'POST',
    body: JSON.stringify({ lineNumbers }),
  });
}
