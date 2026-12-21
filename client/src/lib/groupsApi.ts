import { request } from './api';

export interface GroupItem { id: number; name: string; description: string | null; memberCount: number }
export interface GroupPerson { id: number; name: string; cpf: string; birthDate: string }
export interface GroupPeoplePage { total: number; page: number; pageSize: number; items: GroupPerson[] }

const json = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const people = (id: number, path: string, search: string, page: number) =>
  request<GroupPeoplePage>(`/groups/${id}/${path}?${new URLSearchParams({ search, page: String(page) })}`);

export const fetchGroups = (deleted = false) => request<{ items: GroupItem[] }>(`/groups${deleted ? '?deleted=1' : ''}`).then((r) => r.items);
export const createGroup = (name: string, description: string) => request<GroupItem>('/groups', json('POST', { name, description }));
export const updateGroup = (id: number, name: string, description: string) => request<GroupItem>(`/groups/${id}`, json('PUT', { name, description }));
export const deleteGroup = (id: number) => request<void>(`/groups/${id}`, json('DELETE'));
export const restoreGroup = (id: number) => request<GroupItem>(`/groups/${id}/restore`, json('POST'));
export const fetchMembers = (id: number, search: string, page: number) => people(id, 'members', search, page);
export const fetchCandidates = (id: number, search: string, page: number) => people(id, 'candidates', search, page);
export const addMembers = (id: number, personIds: number[]) => request<{ added: number; already: number }>(`/groups/${id}/members`, json('POST', { personIds }));
export const removeMembers = (id: number, personIds: number[]) => request<{ removed: number }>(`/groups/${id}/members/remove`, json('POST', { personIds }));
