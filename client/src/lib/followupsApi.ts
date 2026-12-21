import { request } from './api';

export type FollowupStatus = 'todo' | 'doing' | 'waiting' | 'done';
export const FOLLOWUP_STATUSES: FollowupStatus[] = ['todo', 'doing', 'waiting', 'done'];
export const STATUS_LABEL: Record<FollowupStatus, string> = {
  todo: 'A fazer', doing: 'Em andamento', waiting: 'Aguardando retorno', done: 'Concluído',
};
export interface FollowupItem {
  id: number; personId: number; personName: string; title: string; notes: string | null;
  status: FollowupStatus; dueDate: string | null; overdue: boolean; updatedAt: string;
}
export interface BoardColumn { status: FollowupStatus; total: number; items: FollowupItem[] }
export interface FollowupInput { title: string; notes: string | null; dueDate: string | null }

const json = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const fetchBoard = (search: string) => request<{ columns: BoardColumn[] }>(`/followups?${new URLSearchParams({ search })}`).then((r) => r.columns);
export const fetchPersonFollowups = (personId: number) => request<{ items: FollowupItem[] }>(`/persons/${personId}/followups`).then((r) => r.items);
export const createFollowup = (personId: number, input: FollowupInput, status: FollowupStatus = 'todo') => request<FollowupItem>('/followups', json('POST', { personId, ...input, status }));
export const updateFollowup = (id: number, input: FollowupInput) => request<FollowupItem>(`/followups/${id}`, json('PUT', input));
export const moveFollowup = (id: number, status: FollowupStatus) => request<{ item: FollowupItem; previous: FollowupStatus }>(`/followups/${id}/move`, json('POST', { status }));
export const deleteFollowup = (id: number) => request<void>(`/followups/${id}`, json('DELETE'));
export const restoreFollowup = (id: number) => request<FollowupItem>(`/followups/${id}/restore`, json('POST'));
