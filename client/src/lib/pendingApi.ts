import { request } from './api';

export type PendingKind = 'duplicate-phone' | 'no-email' | 'import-pending';
export interface PendingKey { kind: PendingKind; personId: number; fingerprint: string }
export interface PendingItem extends PendingKey { personName: string; cpf: string; detail: string }
export interface PendingPage { total: number; page: number; pageSize: number; items: PendingItem[] }
export interface PendingCount { kind: PendingKind; open: number; ignored: number }

export const fetchPendingSummary = () => request<{ items: PendingCount[] }>('/pending/summary').then((r) => r.items);
export const fetchPendingItems = (kind: PendingKind, ignored: boolean, page: number) =>
  request<PendingPage>(`/pending?${new URLSearchParams({ kind, status: ignored ? 'ignored' : 'open', page: String(page) })}`);
export const setPendingIgnored = (items: PendingKey[], ignored: boolean) =>
  request<{ changed: number }>(`/pending/${ignored ? 'ignore' : 'unignore'}`, { method: 'POST', body: JSON.stringify({ items }) });
