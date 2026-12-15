import type {
  AuditLog,
  PagedPersons,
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
async function request<T>(path: string, init?: RequestInit): Promise<T> {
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

/** Restauração individual de contato/endereço. */
export function restoreItem(kind: 'contacts' | 'addresses', id: number): Promise<void> {
  return request<void>(`/restores/items/${encodeURIComponent(kind)}/${idSegment(id)}`, {
    method: 'POST',
  });
}
