/** Tipos do contrato de API (PRODUCT.md). Nenhum tipo depende de DOM/React. */

export type ContactType = 'LandlinePhone' | 'CellPhone' | 'Email' | 'Other';

export interface PersonListItem {
  id: number;
  name: string;
  cpf: string;
  birthDate: string;
}

export interface ContactPayload {
  id?: number;
  type: ContactType;
  value: string;
  /** Só dígitos (DDI 55 opcional) para telefones; `null` para Email/Other. */
  digitsValue: string | null;
}

export interface AddressPayload {
  id?: number;
  zipCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
}

export interface PersonPayload {
  name: string;
  cpf: string;
  birthDate: string;
  additionalInfo: string;
  contacts: ContactPayload[];
  addresses: AddressPayload[];
}

export interface PersonDetail extends PersonPayload {
  id: number;
}

export type AuditOperation = 'Insert' | 'Update' | 'Delete' | 'Restore';

export interface AuditLog {
  id: number;
  operationId: number;
  operation: AuditOperation;
  /** Origem do soft delete/restauração quando aplicável (ex.: Individual/Cascade); senão null. */
  origin: string | null;
  personId: number | null;
  tableName: string;
  recordId: number;
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
}

export interface RestorePerson {
  id: number;
  name: string;
  cpf: string;
  deletedAt?: string | null;
  /** Contatos/endereços que voltarão junto na restauração total (IMP-025; aditivo). */
  cascadeItems?: Array<{ label: string }>;
}

export interface RestoreItem {
  kind: 'contacts' | 'addresses';
  id: number;
  personId: number;
  personName: string;
  personCpf: string;
  label: string;
}

export interface BackupItem {
  fileName: string;
  createdAt: string;
  sizeBytes: number;
}

export interface BackupsResponse {
  items: BackupItem[];
  startupError: string | null;
}

export interface PagedPersons {
  total: number;
  page: number;
  pageSize: number;
  items: PersonListItem[];
}
