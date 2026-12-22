/** Tipos do contrato de API (PRODUCT.md). Nenhum tipo depende de DOM/React. */

export type ContactType = 'LandlinePhone' | 'CellPhone' | 'Email' | 'Other';

export interface PersonListItem {
  id: number;
  name: string;
  cpf: string;
  birthDate: string;
  /** Contato principal (valor formatado) e cidade do endereço principal (D16). */
  primaryContact?: string | null;
  city?: string | null;
}

export interface ContactPayload {
  id?: number;
  type: ContactType;
  value: string;
  /** Só dígitos (DDI 55 opcional) para telefones; `null` para Email/Other. */
  digitsValue: string | null;
  isPrimary?: boolean;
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
  isPrimary?: boolean;
}

export type PersonLinkType = 'spouse' | 'parent' | 'child' | 'sibling';

export interface PersonLinkPayload {
  id?: number;
  otherPersonId: number;
  type: PersonLinkType;
  observation: string;
}

export interface PersonLinkDetail {
  id: number;
  pairId: string;
  otherPersonId: number;
  otherName: string;
  otherCpf: string;
  type: PersonLinkType;
  observation: string | null;
}

export interface PersonPayload {
  name: string;
  cpf: string;
  birthDate: string;
  additionalInfo: string;
  contacts: ContactPayload[];
  addresses: AddressPayload[];
  links?: PersonLinkPayload[];
}

export interface PersonDetail extends Omit<PersonPayload, 'links'> {
  id: number;
  links: PersonLinkDetail[];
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
  kind: 'contacts' | 'addresses' | 'links';
  id: number;
  pairId?: string;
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

export interface ImportError {
  source: 'pessoas' | 'contatos' | 'enderecos';
  line: number;
  field?: string;
  message: string;
}
export interface ImportWarning { message: string; }
export interface ImportCounts { people: number; validPeople: number; errors: number; warnings: number; }
export interface ImportPreviewResult {
  canImport: boolean;
  errors: ImportError[];
  warnings: ImportWarning[];
  counts: ImportCounts;
  // NEW FIELDS ADDED FOR PER-CPF ERROR GROUPING
  perRecordValid?: boolean;
  perCPFErrors: Record<string, ImportError[]>;
  perCPFWarnings: Record<string, ImportWarning[]>;
  allCPFsValid: boolean;
}
export interface ImportConfirmResult {
  importedCount: number;
  archivedFolder: string;
  operationId: string;
}
export interface PendingImportDuplicate {
  id: number;
  name: string;
  cpf: string;
}
export interface PendingImportPerson {
  id: number;
  name: string;
  cpf: string;
  birthDate: string;
  importedAt: string | null;
  duplicateHint: string | null;
  duplicateOf: PendingImportDuplicate | null;
}

export interface PagedPersons {
  total: number;
  page: number;
  pageSize: number;
  items: PersonListItem[];
}

export interface BirthdayItem {
  id: number;
  name: string;
  birthDate: string;
  /** Próxima ocorrência do aniversário (YYYY-MM-DD). */
  nextBirthday: string;
  /** Idade que a pessoa completa nessa ocorrência. */
  turningAge: number;
  daysUntil: number;
}

export interface BirthdaysResponse {
  days: number;
  items: BirthdayItem[];
}

export interface AttachmentItem {
  id: number;
  personId: number;
  fileName: string;
  contentType: string | null;
  sizeBytes: number;
  createdAt: string;
}
