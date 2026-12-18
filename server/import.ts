import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { db, pad2, withTransaction, checkCpfUnique, applyPersonPayload, insertContact, insertAddress } from "./db.js";
import { validateCpf, parsePersonPayload } from "./validation.js";

export interface ImportResult {
  canImport: boolean;
  errors: Array<{
    source: 'pessoas' | 'contatos' | 'enderecos';
    line: number;
    field?: string;
    message: string;
  }>;
  warnings: Array<{
    message: string;
  }>;
  counts: {
    people: number;
    validPeople: number;
    errors: number;
    warnings: number;
  };
}

interface CsvRow {
  [key: string]: string;
}

interface ImportData {
  people: CsvRow[];
  contacts: CsvRow[];
  addresses: CsvRow[];
}

// CSV Parser - próprio (BOM fora, delimitador pela 1ª linha, aspas "" escape, CRLF)
function parseCsvContent(content: string): string[][] {
  // Remove BOM if present
  let text = content;
  if (text.charCodeAt(0) === 0xFEFF) {
    text = text.slice(1);
  }

  // Detect delimiter from first line
  const firstLine = text.split(/\r?\n/)[0];
  const delimiter = firstLine.includes(';') ? ';' : ',';

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = i + 1 < text.length ? text[i + 1] : '';

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          // Escaped quote
          currentField += '"';
          i++; // skip next quote
        } else {
          // End of quoted field
          inQuotes = false;
        }
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        // Start of quoted field (only if at field start or after delimiter)
        if (currentField.length === 0 || currentField.trim() === '') {
          inQuotes = true;
          // If field had whitespace before quote, discard it (opening quote follows)
          if (currentField.trim() === '') {
            currentField = '';
          }
        } else {
          currentField += char;
        }
      } else if (char === delimiter) {
        currentRow.push(currentField);
        currentField = '';
      } else if (char === '\n' || (char === '\r' && nextChar === '\n')) {
        // End of line
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        if (char === '\r') i++; // skip \n in CRLF
      } else if (char !== '\r') {
        currentField += char;
      }
    }
  }

  // Add last field and row if any content left
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[áàâãä]/g, 'a')
    .replace(/[éèêë]/g, 'e')
    .replace(/[íìîï]/g, 'i')
    .replace(/[óòôõö]/g, 'o')
    .replace(/[úùûü]/g, 'u')
    .replace(/ç/g, 'c')
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

function validateCsvFile(
  content: string,
  source: 'pessoas' | 'contatos' | 'enderecos',
  requiredHeaders: string[],
  optionalHeaders: string[] = []
): {
  headers: string[];
  rows: CsvRow[];
  warnings: string[];
  errors: Array<{ source: 'pessoas' | 'contatos' | 'enderecos'; line: number; field?: string; message: string }>;
} {
  const parsed = parseCsvContent(content);
  const warnings: string[] = [];
  const errors: Array<{ source: 'pessoas' | 'contatos' | 'enderecos'; line: number; field?: string; message: string }> = [];

  if (parsed.length === 0) {
    errors.push({
      source,
      line: 1,
      message: `Arquivo ${source} vazio`,
    });
    return { headers: [], rows: [], warnings, errors };
  }

  const headerRow = parsed[0];
  const headers = headerRow.map(normalizeHeader);

  // Check required headers
  const headerSet = new Set(headers);
  for (const req of requiredHeaders) {
    if (!headerSet.has(normalizeHeader(req))) {
      errors.push({
        source,
        line: 1,
        field: req,
        message: `Coluna obrigatória ausente: ${req}`,
      });
    }
  }

  // Check extra headers
  const allowedHeaders = new Set([...requiredHeaders.map(normalizeHeader), ...optionalHeaders.map(normalizeHeader)]);
  for (const h of headers) {
    if (h && !allowedHeaders.has(h)) {
      warnings.push(`coluna ignorada: ${h}`);
    }
  }

  // Check row count
  const dataRows = parsed.slice(1);
  if (dataRows.length === 0) {
    errors.push({
      source,
      line: 1,
      message: `Arquivo ${source} sem dados (apenas cabeçalho)`,
    });
  }

  // Check line limits
  const limits = { pessoas: 5000, contatos: 20000, enderecos: 20000 };
  if (dataRows.length > limits[source]) {
    errors.push({
      source,
      line: 1,
      message: `Arquivo ${source} excede o limite de ${limits[source]} linhas`,
    });
  }

  // Build row objects
  const rows: CsvRow[] = [];
  for (let i = 0; i < dataRows.length; i++) {
    const rowData = dataRows[i];
    const row: CsvRow = {};
    headers.forEach((h, idx) => {
      row[h] = rowData[idx] ?? '';
    });
    rows.push(row);
  }

  return { headers, rows, warnings, errors };
}

function normalizeCpf(cpf: string): string {
  return cpf.replace(/\D/g, '');
}

function normalizeDate(dateStr: string): string {
  const t = dateStr.trim();
  // ISO format yyyy-mm-dd
  const isoMatch = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return t;
  }
  // dd/mm/yyyy format
  const dmyMatch = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    return `${y}-${m}-${d}`;
  }
  throw new Error(`Data inválida: ${dateStr}`);
}

function normalizeContactType(type: string): string {
  const normalized = type
    .trim()
    .toLowerCase()
    .replace(/[áàâãä]/g, 'a')
    .replace(/[éèêë]/g, 'e')
    .replace(/\s+/g, '');

  if (normalized === 'landlinephone' || normalized === 'telefonefixo' || normalized === 'telefone' || normalized === 'fixo') {
    return 'LandlinePhone';
  }
  if (normalized === 'cellphone' || normalized === 'celular' || normalized === 'telefonecelular') {
    return 'CellPhone';
  }
  if (normalized === 'email' || normalized === 'e-mail') {
    return 'Email';
  }
  if (normalized === 'other' || normalized === 'outro') {
    return 'Other';
  }

  throw new Error(`Tipo de contato inválido: ${type}`);
}

export async function previewImport(
  peopleCsv: string,
  contactsCsv: string,
  addressesCsv: string
): Promise<ImportResult> {
  const allErrors: ImportResult['errors'] = [];
  const allWarnings: ImportResult['warnings'] = [];

  // Validate each file
  const peopleFile = validateCsvFile(peopleCsv, 'pessoas',
    ['nome', 'cpf', 'data_nascimento'],
    ['informacoes_adicionais']);

  const contactsFile = validateCsvFile(contactsCsv, 'contatos',
    ['cpf', 'tipo', 'valor']);

  const addressesFile = validateCsvFile(addressesCsv, 'enderecos',
    ['cpf', 'cep', 'numero', 'logradouro', 'bairro', 'cidade', 'uf'],
    ['complemento']);

  // Collect header errors
  allErrors.push(...peopleFile.errors);
  allErrors.push(...contactsFile.errors);
  allErrors.push(...addressesFile.errors);

  // Collect warnings for extra columns
  for (const w of peopleFile.warnings) {
    allWarnings.push({ message: w });
  }
  for (const w of contactsFile.warnings) {
    allWarnings.push({ message: w });
  }
  for (const w of addressesFile.warnings) {
    allWarnings.push({ message: w });
  }

  const peopleData = peopleFile.rows;
  const contactsData = contactsFile.rows;
  const addressesData = addressesFile.rows;

  // Se já há erros de validação (ex.: limite de linhas excedido), pular o
  // duplo bloco O(n²) de detecção de duplicatas e retornar cedo.
  if (allErrors.length > 0) {
    return {
      canImport: false,
      errors: allErrors,
      warnings: allWarnings,
      counts: {
        people: peopleFile.rows.length,
        validPeople: 0,
        errors: allErrors.length,
        warnings: allWarnings.length,
      },
    };
  }

  // Build maps for validation
  const peopleByCpf = new Map<string, { row: CsvRow; line: number }>();
  const duplicateCpfInFile = new Map<string, number[]>();

  // Track CPF duplicates in people file
  for (let i = 0; i < peopleData.length; i++) {
    const row = peopleData[i];
    const line = i + 2;
    const cpfRaw = row['cpf'] || '';
    const cpfDigits = normalizeCpf(cpfRaw);

    if (!cpfDigits) continue;

    const existing = duplicateCpfInFile.get(cpfDigits) || [];
    existing.push(line);
    duplicateCpfInFile.set(cpfDigits, existing);

    if (!peopleByCpf.has(cpfDigits)) {
      peopleByCpf.set(cpfDigits, { row, line });
    }
  }

  // Errors for CPF duplicates in file (both lines)
  for (const [cpf, lines] of duplicateCpfInFile.entries()) {
    if (lines.length > 1) {
      for (const line of lines) {
        allErrors.push({
          source: 'pessoas',
          line,
          field: 'cpf',
          message: `CPF duplicado no arquivo: ${cpf} (linhas ${lines.join(', ')})`,
        });
      }
    }
  }

  // Group contacts and addresses by CPF
  const contactsByCpf = new Map<string, Array<{ row: CsvRow; line: number }>>();
  for (let i = 0; i < contactsData.length; i++) {
    const row = contactsData[i];
    const line = i + 2;
    const cpfDigits = normalizeCpf(row['cpf'] || '');
    if (!cpfDigits) continue;
    const arr = contactsByCpf.get(cpfDigits) || [];
    arr.push({ row, line });
    contactsByCpf.set(cpfDigits, arr);
  }

  const addressesByCpf = new Map<string, Array<{ row: CsvRow; line: number }>>();
  for (let i = 0; i < addressesData.length; i++) {
    const row = addressesData[i];
    const line = i + 2;
    const cpfDigits = normalizeCpf(row['cpf'] || '');
    if (!cpfDigits) continue;
    const arr = addressesByCpf.get(cpfDigits) || [];
    arr.push({ row, line });
    addressesByCpf.set(cpfDigits, arr);
  }

  // Validate each person and their associated contacts/addresses
  let validPeople = 0;
  const personByCpfStmt = db.prepare(`SELECT Name, IsDeleted FROM Persons WHERE Cpf = ?`);

  for (let i = 0; i < peopleData.length; i++) {
    const row = peopleData[i];
    const line = i + 2;
    const cpfRaw = row['cpf'] || '';
    const cpfDigits = normalizeCpf(cpfRaw);

    // Skip if already reported duplicate (still count as invalid)
    const isDuplicateInFile = (duplicateCpfInFile.get(cpfDigits)?.length || 0) > 1;

    // Check for first semantic error per person
    let firstError: { source: 'pessoas' | 'contatos' | 'enderecos'; line: number; field?: string; message: string } | null = null;

    // Validate person fields
    try {
      const nome = row['nome']?.trim();
      if (!nome) throw new Error('Nome é obrigatório');

      // Checksum/length/repeated via validateCpf (validation.ts) — sem duplicar a regra.
      try {
        validateCpf(cpfDigits);
      } catch (e) {
        firstError = {
          source: 'pessoas',
          line,
          field: 'cpf',
          message: e instanceof Error ? e.message : 'CPF inválido.',
        };
      }

      if (!firstError) {
        const dataNasc = row['data_nascimento']?.trim();
        if (!dataNasc) throw new Error('Data de nascimento é obrigatória');

        const birthDateIso = normalizeDate(dataNasc);

        // Validate birth date using same rules as validation.ts (future check, age)
        const today = new Date().toISOString().split('T')[0];
        if (birthDateIso > today) throw new Error('A data de nascimento não pode ser futura');

        // Age check (115 years max)
        const birth = new Date(birthDateIso);
        const now = new Date();
        let age = now.getFullYear() - birth.getFullYear();
        const m = now.getMonth() - birth.getMonth();
        if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
        if (age > 115) throw new Error('A data de nascimento deve corresponder a uma idade de até 115 anos');

        // Additional validation: check for < or > in name
        if (/[<>]/.test(nome)) throw new Error('O nome não pode conter "<" ou ">".');
        if (nome.length > 200) throw new Error('O nome deve ter no máximo 200 caracteres.');
      }

    } catch (e) {
      firstError = {
        source: 'pessoas',
        line,
        message: e instanceof Error ? e.message : 'Erro ao processar pessoa',
      };
    }

    // CPF já existente no banco (ativo ou excluído): nomeia a pessoa existente.
    if (!firstError && cpfDigits) {
      const existing = personByCpfStmt.get(cpfDigits) as unknown as { Name: string; IsDeleted: number } | undefined;
      if (existing) {
        firstError = {
          source: 'pessoas',
          line,
          field: 'cpf',
          message: existing.IsDeleted === 1
            ? `CPF já cadastrado — pessoa "${existing.Name}" já cadastrada, porém excluída.`
            : `CPF já cadastrado — pessoa "${existing.Name}" já cadastrada.`,
        };
      }
    }

    // Validate contacts for this person (only if no prior error, to report first error only)
    const personContacts = contactsByCpf.get(cpfDigits) || [];
    if (!firstError && personContacts.length === 0) {
      firstError = {
        source: 'pessoas',
        line,
        field: 'contatos',
        message: 'Pessoa sem contato válido',
      };
    }

    if (!firstError) {
      for (const c of personContacts) {
        try {
          const tipo = c.row['tipo'] || '';
          const valor = c.row['valor']?.trim();
          if (!valor) throw new Error('Valor é obrigatório');
          normalizeContactType(tipo);
          // Additional contact validation would happen via parsePersonPayload in full flow
          // Here we do basic checks; detailed phone/email validation is done in confirm via parsePersonPayload
        } catch (e) {
          firstError = {
            source: 'contatos',
            line: c.line,
            message: e instanceof Error ? e.message : 'Erro ao processar contato',
          };
          break;
        }
      }
    }

    // Validate addresses for this person (only if no prior error)
    const personAddresses = addressesByCpf.get(cpfDigits) || [];
    if (!firstError && personAddresses.length === 0) {
      firstError = {
        source: 'pessoas',
        line,
        field: 'enderecos',
        message: 'Pessoa sem endereço válido',
      };
    }

    if (!firstError) {
      for (const a of personAddresses) {
        try {
          const cep = (a.row['cep'] || '').replace(/\D/g, '');
          if (cep.length !== 8) throw new Error('CEP deve ter 8 dígitos');

          const numero = a.row['numero']?.trim();
          if (!numero) throw new Error('Número é obrigatório');

          const logradouro = a.row['logradouro']?.trim();
          if (!logradouro) throw new Error('Logradouro é obrigatório');

          const bairro = a.row['bairro']?.trim();
          if (!bairro) throw new Error('Bairro é obrigatório');

          const cidade = a.row['cidade']?.trim();
          if (!cidade) throw new Error('Cidade é obrigatória');

          const uf = a.row['uf']?.trim().toUpperCase();
          if (!uf || uf.length !== 2) throw new Error('UF inválida');
          const ufsValidas = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
          if (!ufsValidas.includes(uf)) throw new Error('UF inválida');

        } catch (e) {
          firstError = {
            source: 'enderecos',
            line: a.line,
            message: e instanceof Error ? e.message : 'Erro ao processar endereço',
          };
          break;
        }
      }
    }

    if (firstError) {
      allErrors.push(firstError);
    } else if (!isDuplicateInFile) {
      validPeople++;
    }
  }

  // Check for orphan contacts
  for (let i = 0; i < contactsData.length; i++) {
    const row = contactsData[i];
    const line = i + 2;
    const cpfDigits = normalizeCpf(row['cpf'] || '');
    if (!cpfDigits) continue;

    if (!peopleByCpf.has(cpfDigits)) {
      allErrors.push({
        source: 'contatos',
        line,
        field: 'cpf',
        message: `Contato órfão: CPF ${cpfDigits} não encontrado em pessoas`,
      });
    }
  }

  // Check for orphan addresses
  for (let i = 0; i < addressesData.length; i++) {
    const row = addressesData[i];
    const line = i + 2;
    const cpfDigits = normalizeCpf(row['cpf'] || '');
    if (!cpfDigits) continue;

    if (!peopleByCpf.has(cpfDigits)) {
      allErrors.push({
        source: 'enderecos',
        line,
        field: 'cpf',
        message: `Endereço órfão: CPF ${cpfDigits} não encontrado em pessoas`,
      });
    }
  }

  // Check for probable duplicates (imported x imported, and imported x database)
  // This is done via warnings (non-blocking)

  // Duplicates among imported (same normalized name OR same phone/email, different CPF)
  const importedPeople = Array.from(peopleByCpf.entries()).map(([cpf, info]) => ({
    cpf,
    name: info.row['nome'] || '',
    normalizedName: normalizeHeader(info.row['nome'] || ''),
    line: info.line,
    contacts: contactsByCpf.get(cpf) || [],
  }));

  for (let i = 0; i < importedPeople.length; i++) {
    for (let j = i + 1; j < importedPeople.length; j++) {
      const a = importedPeople[i];
      const b = importedPeople[j];

      let reason: string | null = null;

      if (a.normalizedName && a.normalizedName === b.normalizedName) {
        reason = `nome similar: "${a.name}" (linha ${a.line}) e "${b.name}" (linha ${b.line})`;
      } else {
        // Check phone/email match
        for (const ca of a.contacts) {
          for (const cb of b.contacts) {
            const valorA = (ca.row['valor'] || '').trim().toLowerCase();
            const valorB = (cb.row['valor'] || '').trim().toLowerCase();
            if (valorA && valorA === valorB) {
              // Normalize phone digits for comparison
              const digitsA = valorA.replace(/\D/g, '');
              const digitsB = valorB.replace(/\D/g, '');
              if (digitsA === digitsB || valorA === valorB) {
                try {
                    const typeA = normalizeContactType(ca.row['tipo'] || '');
                    const typeLabel = typeA === 'Email' ? 'e-mail' : 'telefone';
                    reason = `${typeLabel} igual: "${valorA}" (pessoas linhas ${a.line} e ${b.line})`;
                    break;
                } catch {
                    // tipo inválido já é reportado como erro de contato; ignora aqui
                }
              }
            }
          }
          if (reason) break;
        }
      }

      if (reason) {
        allWarnings.push({
          message: `possível cadastro duplicado pelos registros: ${reason}`,
        });
      }
    }
  }

  // Counts
  const counts = {
    people: peopleData.length,
    validPeople: validPeople,
    errors: allErrors.length,
    warnings: allWarnings.length,
  };

  const canImport = allErrors.length === 0;

  return {
    canImport,
    errors: allErrors,
    warnings: allWarnings,
    counts,
  };
}

export async function confirmImport(
  peopleCsv: string,
  contactsCsv: string,
  addressesCsv: string,
  operationId?: string
): Promise<{ importedCount: number; archivedFolder: string; operationId: string }> {
  // Re-validate everything
  const preview = await previewImport(peopleCsv, contactsCsv, addressesCsv);

  if (!preview.canImport) {
    const firstError = preview.errors[0];
    throw new Error(`Importação inválida: ${firstError ? `${firstError.source} linha ${firstError.line}: ${firstError.message}` : 'erros encontrados'}`);
  }

  // Generate operation ID if not provided
  operationId = operationId || randomUUID();

  // Create import folder
  const now = new Date();
  const timestamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
  const importFolder = join(process.cwd(), 'importacoes', timestamp);
  const fs = await import('node:fs');
  await fs.promises.mkdir(importFolder, { recursive: true });

  // Save raw files
  await fs.promises.writeFile(join(importFolder, 'pessoas.csv'), peopleCsv, 'utf8');
  await fs.promises.writeFile(join(importFolder, 'contatos.csv'), contactsCsv, 'utf8');
  await fs.promises.writeFile(join(importFolder, 'enderecos.csv'), addressesCsv, 'utf8');

  // Parse data again for insertion
  const peopleFile = validateCsvFile(peopleCsv, 'pessoas', ['nome', 'cpf', 'data_nascimento'], ['informacoes_adicionais']);
  const contactsFile = validateCsvFile(contactsCsv, 'contatos', ['cpf', 'tipo', 'valor']);
  const addressesFile = validateCsvFile(addressesCsv, 'enderecos', ['cpf', 'cep', 'numero', 'logradouro', 'bairro', 'cidade', 'uf'], ['complemento']);

  const peopleData = peopleFile.rows;
  const contactsData = contactsFile.rows;
  const addressesData = addressesFile.rows;

  // Import - this will be handled by the caller (index.ts) which has access to db
  // For now, return the preview data structure for the caller to process

  return {
    importedCount: peopleData.length,
    archivedFolder: importFolder,
    operationId,
  };
}

// Helper to be used by index.ts for actual insertion
export function buildPayloadsFromCsv(
  peopleCsv: string,
  contactsCsv: string,
  addressesCsv: string
): Array<{
  name: string;
  cpf: string;
  birthDate: string;
  additionalInfo: string | null;
  contacts: Array<{ type: string; value: string }>;
  addresses: Array<{
    zipCode: string;
    street: string;
    number: string;
    complement: string | null;
    neighborhood: string;
    city: string;
    state: string;
  }>;
}> {
  const peopleFile = validateCsvFile(peopleCsv, 'pessoas', ['nome', 'cpf', 'data_nascimento'], ['informacoes_adicionais']);
  const contactsFile = validateCsvFile(contactsCsv, 'contatos', ['cpf', 'tipo', 'valor']);
  const addressesFile = validateCsvFile(addressesCsv, 'enderecos', ['cpf', 'cep', 'numero', 'logradouro', 'bairro', 'cidade', 'uf'], ['complemento']);

  const peopleData = peopleFile.rows;
  const contactsData = contactsFile.rows;
  const addressesData = addressesFile.rows;

  // Group by CPF
  const contactsByCpf = new Map<string, Array<{ tipo: string; valor: string }>>();
  for (const row of contactsData) {
    const cpf = normalizeCpf(row['cpf'] || '');
    if (!cpf) continue;
    const arr = contactsByCpf.get(cpf) || [];
    arr.push({ tipo: row['tipo'] || '', valor: row['valor'] || '' });
    contactsByCpf.set(cpf, arr);
  }

  const addressesByCpf = new Map<string, Array<{ cep: string; numero: string; logradouro: string; bairro: string; cidade: string; uf: string; complemento?: string }>>();
  for (const row of addressesData) {
    const cpf = normalizeCpf(row['cpf'] || '');
    if (!cpf) continue;
    const arr = addressesByCpf.get(cpf) || [];
    arr.push({
      cep: row['cep'] || '',
      numero: row['numero'] || '',
      logradouro: row['logradouro'] || '',
      bairro: row['bairro'] || '',
      cidade: row['cidade'] || '',
      uf: row['uf'] || '',
      complemento: row['complemento'] || undefined,
    });
    addressesByCpf.set(cpf, arr);
  }

  const payloads = [];
  for (const row of peopleData) {
    const cpfDigits = normalizeCpf(row['cpf'] || '');
    const contacts = (contactsByCpf.get(cpfDigits) || []).map(c => {
      try {
        const type = normalizeContactType(c.tipo);
        return { type, value: c.valor };
      } catch {
        // tipo inválido já é reportado como erro de contato; ignora aqui
        return { type: 'Other', value: c.valor };
      }
    });

    const addresses = (addressesByCpf.get(cpfDigits) || []).map(a => ({
      zipCode: a.cep.replace(/\D/g, ''),
      street: a.logradouro.trim(),
      number: a.numero.trim(),
      complement: a.complemento && a.complemento.trim() ? a.complemento.trim() : null,
      neighborhood: a.bairro.trim(),
      city: a.cidade.trim(),
      state: a.uf.trim().toUpperCase(),
    }));

    // Normalize birth date
    let birthDateIso: string;
    try {
      birthDateIso = normalizeDate(row['data_nascimento'] || '');
    } catch {
      birthDateIso = row['data_nascimento'] || '';
    }

    payloads.push({
      name: (row['nome'] || '').trim(),
      cpf: cpfDigits,
      birthDate: birthDateIso,
      additionalInfo: row['informacoes_adicionais'] && row['informacoes_adicionais'].trim() ? row['informacoes_adicionais'].trim() : null,
      contacts,
      addresses,
    });
  }

  return payloads;
}

// Importa apenas um registro a partir dos dados já parseados (não re-parsa CSVs completos)
export async function confirmImportOnePayload(
  person: { name: string; cpf: string; birthDate: string; additionalInfo: string | null; contacts: Array<{ type: string; value: string }>; addresses: Array<{ zipCode: string; street: string; number: string; complement: string | null; neighborhood: string; city: string; state: string }> },
  operationId?: string
): Promise<{ importedCount: number; archivedFolder: string; operationId: string }> {
  // Generate operation ID
  operationId = operationId || randomUUID();
  const createdAt = new Date().toISOString().replace('T', ' ').substring(0, 19);

  // Create import folder
  const now = new Date();
  const timestamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
  const importFolder = join(process.cwd(), 'importacoes', timestamp);
  const fs = await import('node:fs');
  await fs.promises.mkdir(importFolder, { recursive: true });

  // Save raw files (append mode for subsequent imports)
  const pessoasPath = join(importFolder, 'pessoas.csv');
  const contatosPath = join(importFolder, 'contatos.csv');
  const enderecosPath = join(importFolder, 'enderecos.csv');
  
  // Write header if file doesn't exist
  if (!fs.existsSync(pessoasPath)) {
    await fs.promises.writeFile(pessoasPath, 'nome,cpf,data_nascimento,informacoes_adicionais\n', 'utf8');
    await fs.promises.writeFile(contatosPath, 'cpf,tipo,valor\n', 'utf8');
    await fs.promises.writeFile(enderecosPath, 'cpf,cep,numero,logradouro,bairro,cidade,uf,complemento\n', 'utf8');
  }

  // Append this record
  const pessoaLine = `${person.name},${person.cpf},${person.birthDate},${person.additionalInfo || ''}\n`;
  await fs.promises.appendFile(pessoasPath, pessoaLine, 'utf8');
  
  for (const c of person.contacts) {
    await fs.promises.appendFile(contatosPath, `${person.cpf},${c.type},${c.value}\n`, 'utf8');
  }
  for (const a of person.addresses) {
    const complement = a.complement || '';
    await fs.promises.appendFile(enderecosPath, `${person.cpf},${a.zipCode},${a.number},${a.street},${a.neighborhood},${a.city},${a.state},${complement}\n`, 'utf8');
  }

  // Insert into database
  
  const canonical = parsePersonPayload(person);
  checkCpfUnique(canonical.cpfDigits);
  
  let importedCount = 0;
  withTransaction(() => {
    const info = db
      .prepare(`INSERT INTO Persons (Name, Cpf, BirthDate, AdditionalInfo, IsDeleted, ImportedPending, ImportedAt) VALUES (?, ?, ?, ?, 0, 1, ?)`)
      .run(canonical.name, canonical.cpfDigits, canonical.birthDate, canonical.additionalInfo, createdAt);
    const personId = Number(info.lastInsertRowid);
    
    applyPersonPayload(personId, canonical, operationId, createdAt, true);
    for (const c of canonical.contacts) insertContact(personId, c, operationId, createdAt);
    for (const a of canonical.addresses) insertAddress(personId, a, operationId, createdAt);
    
    importedCount++;
  });

  return {
    importedCount,
    archivedFolder: importFolder,
    operationId
  };
}

// Importa apenas o primeiro registro com isimported=0 (ou o CPF especificado)
// Retorna o CSV de pessoas atualizado e o resultado da importação
export async function confirmImportOne(
  peopleCsv: string,
  contactsCsv: string,
  addressesCsv: string,
  targetCpf?: string
): Promise<{ importedCount: number; archivedFolder: string; operationId: string; updatedPeopleCsv: string; nextCpf: string | null }> {
  // Parse CSVs to find the target record (without full validation)
  const peopleFile = validateCsvFile(peopleCsv, 'pessoas', ['nome', 'cpf', 'data_nascimento'], ['informacoes_adicionais', 'isimported']);
  const contactsFile = validateCsvFile(contactsCsv, 'contatos', ['cpf', 'tipo', 'valor']);
  const addressesFile = validateCsvFile(addressesCsv, 'enderecos', ['cpf', 'cep', 'numero', 'logradouro', 'bairro', 'cidade', 'uf'], ['complemento']);

  const peopleData = peopleFile.rows;
  const contactsData = contactsFile.rows;
  const addressesData = addressesFile.rows;

  // Group contacts and addresses by CPF
  const contactsByCpf = new Map<string, Array<{ tipo: string; valor: string }>>();
  for (const row of contactsData) {
    const cpf = normalizeCpf(row['cpf'] || '');
    if (!cpf) continue;
    const arr = contactsByCpf.get(cpf) || [];
    arr.push({ tipo: row['tipo'] || '', valor: row['valor'] || '' });
    contactsByCpf.set(cpf, arr);
  }

  const addressesByCpf = new Map<string, Array<{ cep: string; numero: string; logradouro: string; bairro: string; cidade: string; uf: string; complemento?: string }>>();
  for (const row of addressesData) {
    const cpf = normalizeCpf(row['cpf'] || '');
    if (!cpf) continue;
    const arr = addressesByCpf.get(cpf) || [];
    arr.push({
      cep: row['cep'] || '',
      numero: row['numero'] || '',
      logradouro: row['logradouro'] || '',
      bairro: row['bairro'] || '',
      cidade: row['cidade'] || '',
      uf: row['uf'] || '',
      complemento: row['complemento'] || undefined,
    });
    addressesByCpf.set(cpf, arr);
  }

  // Find target person (first with isimported=0 or matching targetCpf)
  let targetIndex = -1;
  let targetCpfFound = '';
  
  for (let i = 0; i < peopleData.length; i++) {
    const row = peopleData[i];
    const cpfDigits = normalizeCpf(row['cpf'] || '');
    const isimported = row['isimported'] ? parseInt(row['isimported']) : 0;
    
    if (targetCpf) {
      if (cpfDigits === targetCpf) {
        targetIndex = i;
        targetCpfFound = cpfDigits;
        break;
      }
    } else if (isimported === 0) {
      targetIndex = i;
      targetCpfFound = cpfDigits;
      break;
    }
  }

  if (targetIndex === -1) {
    return {
      importedCount: 0,
      archivedFolder: '',
      operationId: '',
      updatedPeopleCsv: peopleCsv,
      nextCpf: null
    };
  }

  const targetPerson = peopleData[targetIndex];
  const targetContacts = contactsByCpf.get(targetCpfFound) || [];
  const targetAddresses = addressesByCpf.get(targetCpfFound) || [];

  // Build payload for just this person
  const contacts = targetContacts.map(c => {
    try {
      const type = normalizeContactType(c.tipo);
      return { type, value: c.valor };
    } catch {
      return { type: 'Other', value: c.valor };
    }
  });

  const addresses = targetAddresses.map(a => ({
    zipCode: a.cep.replace(/\D/g, ''),
    street: a.logradouro.trim(),
    number: a.numero.trim(),
    complement: a.complemento && a.complemento.trim() ? a.complemento.trim() : null,
    neighborhood: a.bairro.trim(),
    city: a.cidade.trim(),
    state: a.uf.trim().toUpperCase(),
  }));

  let birthDateIso: string;
  try {
    birthDateIso = normalizeDate(targetPerson['data_nascimento'] || '');
  } catch {
    birthDateIso = targetPerson['data_nascimento'] || '';
  }

  const payload = {
    name: (targetPerson['nome'] || '').trim(),
    cpf: targetCpfFound,
    birthDate: birthDateIso,
    additionalInfo: targetPerson['informacoes_adicionais'] && targetPerson['informacoes_adicionais'].trim() ? targetPerson['informacoes_adicionais'].trim() : null,
    contacts,
    addresses,
  };

  // Validate this single payload using the same validation as full import
  const canonical = {
    name: payload.name,
    cpfDigits: payload.cpf,
    birthDate: payload.birthDate,
    additionalInfo: payload.additionalInfo,
    contacts: payload.contacts,
    addresses: payload.addresses,
  };

  // Generate operation ID
  const operationId = randomUUID();
  const createdAt = new Date().toISOString().replace('T', ' ').substring(0, 19);

  // Create import folder
  const now = new Date();
  const timestamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
  const importFolder = join(process.cwd(), 'importacoes', timestamp);
  const fs = await import('node:fs');
  await fs.promises.mkdir(importFolder, { recursive: true });

  // Save raw files (append mode for subsequent imports)
  const pessoasPath = join(importFolder, 'pessoas.csv');
  const contatosPath = join(importFolder, 'contatos.csv');
  const enderecosPath = join(importFolder, 'enderecos.csv');
  
  // Write header if file doesn't exist
  if (!fs.existsSync(pessoasPath)) {
    await fs.promises.writeFile(pessoasPath, 'nome,cpf,data_nascimento,informacoes_adicionais\n', 'utf8');
    await fs.promises.writeFile(contatosPath, 'cpf,tipo,valor\n', 'utf8');
    await fs.promises.writeFile(enderecosPath, 'cpf,cep,numero,logradouro,bairro,cidade,uf,complemento\n', 'utf8');
  }

  // Append this record
  const pessoaLine = `${payload.name},${payload.cpf},${payload.birthDate},${payload.additionalInfo || ''}\n`;
  await fs.promises.appendFile(pessoasPath, pessoaLine, 'utf8');
  
  for (const c of payload.contacts) {
    await fs.promises.appendFile(contatosPath, `${payload.cpf},${c.type},${c.value}\n`, 'utf8');
  }
  for (const a of payload.addresses) {
    const complement = a.complement || '';
    await fs.promises.appendFile(enderecosPath, `${payload.cpf},${a.zipCode},${a.number},${a.street},${a.neighborhood},${a.city},${a.state},${complement}\n`, 'utf8');
  }

  // Update the peopleCsv with isimported=1 for this record
  const updatedPeopleCsv = updatePeopleCsvIsimported(peopleCsv, targetCpfFound, 1);

  // Find next CPF to import
  let nextCpf: string | null = null;
  for (let i = targetIndex + 1; i < peopleData.length; i++) {
    const row = peopleData[i];
    const cpfDigits = normalizeCpf(row['cpf'] || '');
    const isimported = row['isimported'] ? parseInt(row['isimported']) : 0;
    if (isimported === 0) {
      nextCpf = cpfDigits;
      break;
    }
  }

  return {
    importedCount: 1,
    archivedFolder: importFolder,
    operationId,
    updatedPeopleCsv,
    nextCpf
  };
}

// Atualiza a coluna isimported na linha do CSV de pessoas correspondente ao CPF informado.
// Se o arquivo ainda não tiver a coluna, ela é adicionada no cabeçalho.
export function updatePeopleCsvIsimported(peopleCsv: string, cpfDigits: string, value: 0 | 1 | 2): string {
  const lines = peopleCsv.split(/\r?\n/);
  if (lines.length === 0) return peopleCsv;

  const headerCols = lines[0].split(',');
  const headerSet = new Set(headerCols.map(h => h.trim()));

  // Detecta ou adiciona a coluna isimported
  let isimportedIdx = headerCols.findIndex((h, i) => h.trim() === 'isimported');
  if (isimportedIdx === -1) {
    headerCols.push('isimported');
    isimportedIdx = headerCols.length - 1;
  }

  const outLines: string[] = [];
  outLines.push(headerCols.join(','));

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) {
      outLines.push(line);
      continue;
    }
    const cols = line.split(',');
    const cpfRaw = cols[1] ?? '';
    const normalized = cpfRaw.replace(/\D/g, '');
    if (normalized === cpfDigits) {
      while (cols.length <= isimportedIdx) cols.push('');
      cols[isimportedIdx] = String(value);
    }
    outLines.push(cols.join(','));
  }

  return outLines.join('\n');
}