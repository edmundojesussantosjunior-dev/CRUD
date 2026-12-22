import { createReadStream, createWriteStream, existsSync, type WriteStream } from 'node:fs';
import { open, rename, rm, stat } from 'node:fs/promises';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { validateCpf } from './validation.js';

export type RawRow = Record<string, string>; // chaves = cabeçalho em minúsculas, sem espaços nas pontas
export interface PendingRecord {
  person: RawRow;
  cpfDigits: string;
  lineNumber: number;
  contacts: RawRow[];
  addresses: RawRow[];
  position: number;
  total: number;
}

export interface OrphanGroup {
  total: number;
  sample: Array<{ lineNumber: number; cpf: string }>;
}

export interface OrphanReport {
  contacts: OrphanGroup;
  addresses: OrphanGroup;
}

// Parser de linha/registro CSV com aspas "" (aceita quebra de linha interna via \n).
export function splitCsvLine(line: string, delim: string): string[] {
  const out: string[] = [];
  const unquoteGuard = (f: string) => (f.length >= 2 && f[0] === "'" && '=+-@'.includes(f[1]) ? f.slice(1) : f);
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cur += c;
      }
    } else if (c === '"' && cur.trim() === '') {
      quoted = true;
      cur = '';
    } else if (c === delim) {
      out.push(unquoteGuard(cur));
      cur = '';
    } else {
      cur += c;
    }
  }
  out.push(unquoteGuard(cur));
  return out;
}

const MAX_RECORD_LINES = 200;

interface QuoteState {
  quoted: boolean;
  curEmpty: boolean;
}

// Acompanha aspas abertas seguindo a mesma regra de splitCsvLine.
function advanceQuotes(line: string, delim: string, state: QuoteState): void {
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (state.quoted) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          state.curEmpty = false;
          i++;
        } else {
          state.quoted = false;
        }
      } else if (c.trim() !== '') {
        state.curEmpty = false;
      }
    } else if (c === '"' && state.curEmpty) {
      state.quoted = true;
      state.curEmpty = true;
    } else if (c === delim) {
      state.curEmpty = true;
    } else if (c.trim() !== '') {
      state.curEmpty = false;
    }
  }
}

// Agrupa linhas físicas em registros lógicos em stream (máximo MAX_RECORD_LINES linhas em memória).
async function* readCsvRecords(
  rl: AsyncIterable<string>,
): AsyncGenerator<{ raw: string; lineNumber: number; delim: string }> {
  const it = rl[Symbol.asyncIterator]();
  const queue: string[] = [];
  let eof = false;
  let physLine = 1;
  let delim = ',';

  const pull = async (): Promise<boolean> => {
    if (eof) return false;
    const step = await it.next();
    if (step.done) {
      eof = true;
      return false;
    }
    queue.push(step.value);
    return true;
  };

  while (queue.length > 0 || (await pull())) {
    if (physLine === 1) {
      queue[0] = queue[0].replace(/^\uFEFF/, '');
      delim = detectDelim(queue[0]);
    }
    const startLine = physLine;
    const state: QuoteState = { quoted: false, curEmpty: true };
    advanceQuotes(queue[0], delim, state);
    let len = 1;
    while (state.quoted && len < MAX_RECORD_LINES) {
      if (len >= queue.length && !(await pull())) break;
      advanceQuotes(queue[len], delim, state);
      len++;
    }
    if (state.quoted) {
      // Aspa não fechou em MAX_RECORD_LINES ou EOF: trata só a primeira linha e retoma na seguinte.
      yield { raw: queue.shift()!, lineNumber: startLine, delim };
      physLine++;
    } else {
      const lines = queue.splice(0, len);
      physLine += len;
      yield { raw: lines.join('\n'), lineNumber: startLine, delim };
    }
  }
}

function quoteField(f: string, delim: string): string {
  return /["\r\n]/.test(f) || f.includes(delim) ? `"${f.replace(/"/g, '""')}"` : f;
}

function detectDelim(headerLine: string): string {
  let semi = 0;
  let comma = 0;
  let quoted = false;
  for (let i = 0; i < headerLine.length; i++) {
    const c = headerLine[i];
    if (quoted) {
      if (c === '"') {
        if (headerLine[i + 1] === '"') {
          i++;
        } else {
          quoted = false;
        }
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ';') {
      semi++;
    } else if (c === ',') {
      comma++;
    }
  }
  return semi > comma ? ';' : ',';
}

// Lê o valor da coluna `isimported` do registro que começa na linha física
// `lineNumber` de pessoas.csv (mesmo tratamento de BOM, aspas e separador).
// Devolve null para a linha 1 (cabeçalho), linha em branco e linha inexistente.
export async function lineState(
  dir: string,
  lineNumber: number,
): Promise<0 | 1 | 2 | null> {
  const file = join(dir, 'pessoas.csv');
  if (!existsSync(file)) return null;
  const stream = createReadStream(file, { encoding: 'utf8' });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  let header: string[] | null = null;
  try {
    for await (const { raw, lineNumber: n, delim } of readCsvRecords(rl)) {
      if (n === 1) {
        header = splitCsvLine(raw, delim).map((h) => h.trim().toLowerCase());
        if (lineNumber === 1) return null;
        continue;
      }
      if (n > lineNumber) break;
      if (n < lineNumber) continue;
      if (raw.trim() === '') return null;
      const idx = header ? header.indexOf('isimported') : -1;
      const v = idx >= 0 ? (splitCsvLine(raw, delim)[idx] ?? '').trim() : '';
      if (v === '1') return 1;
      if (v === '2') return 2;
      return 0;
    }
    return null;
  } finally {
    rl.close();
    stream.destroy();
    if (!stream.closed) await once(stream, 'close');
  }
}

// Lê só o cabeçalho do CSV, com as mesmas regras de scanCsv (BOM, delimitador, aspas, trim, minúsculas).
export async function readCsvHeader(file: string): Promise<string[]> {
  const stream = createReadStream(file, { encoding: 'utf8' });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  try {
    for await (const { raw, delim } of readCsvRecords(rl)) {
      return splitCsvLine(raw, delim).map((h) => h.trim().toLowerCase());
    }
    return [];
  } finally {
    rl.close();
    stream.destroy();
    if (!stream.closed) await once(stream, 'close');
  }
}

// Lê o arquivo registro a registro (stream). Cabeçalho começa na linha 1. Linhas em branco fora de
// aspas são ignoradas em onRow, mas contam no número da linha física.
async function scanCsv(
  file: string,
  onRow: (row: RawRow, lineNumber: number) => boolean | void,
): Promise<void> {
  if (!existsSync(file)) return;
  const stream = createReadStream(file, { encoding: 'utf8' });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  let header: string[] = [];
  let fileDelim = ',';
  try {
    for await (const { raw, lineNumber, delim } of readCsvRecords(rl)) {
      if (lineNumber === 1) {
        fileDelim = delim;
        header = splitCsvLine(raw, fileDelim).map((h) => h.trim().toLowerCase());
        continue;
      }
      if (raw.trim() === '') continue;
      const fields = splitCsvLine(raw, fileDelim);
      const row: RawRow = {};
      header.forEach((h, i) => {
        row[h] = (fields[i] ?? '').trim();
      });
      if (onRow(row, lineNumber) === false) break;
    }
  } finally {
    rl.close();
    stream.destroy();
    if (!stream.closed) await once(stream, 'close');
  }
}

function digitsOf(s: string | undefined): string {
  return (s ?? '').replace(/\D/g, '');
}

function normalizeCpf(raw: string): string {
  try {
    return validateCpf(raw);
  } catch {
    return digitsOf(raw);
  }
}

// Cache por diretório: total e concluídos de pessoas.csv, válido enquanto o mtime não mudar.
const pendingCache = new Map<string, { total: number; processed: number; mtimeMs: number; size: number }>();

const MAX_INDEX_SESSIONS = 2;

interface ByteLine {
  text: string;
  start: number;
  end: number;
}

interface CsvIndex {
  mtimeMs: number;
  size: number;
  delim: string;
  header: string[];
  // CPF (só dígitos) -> pares [start, end] em bytes no arquivo.
  rows: Map<string, number[]>;
}

const csvIndexCache = new Map<string, Record<string, CsvIndex>>();

// Lê linhas físicas em bytes (UTF-8), devolvendo posições [start, end) sem o terminador (\r, \n ou \r\n).
async function* readByteLines(file: string): AsyncGenerator<ByteLine> {
  const stream = createReadStream(file);
  let offset = 0;
  let lineStart = 0;
  let parts: Buffer[] = [];
  let pendingCr = false;

  const flush = (end: number): ByteLine => {
    const text =
      parts.length === 0
        ? ''
        : parts.length === 1
          ? parts[0].toString('utf8')
          : Buffer.concat(parts).toString('utf8');
    parts = [];
    return { text, start: lineStart, end };
  };

  try {
    for await (const rawChunk of stream) {
      const chunk = rawChunk as Buffer;
      let pos = 0;
      while (pos < chunk.length) {
        if (pendingCr) {
          pendingCr = false;
          if (chunk[pos] === 0x0a) {
            pos++;
            offset++;
          }
          lineStart = offset;
          continue;
        }
        const nl = chunk.indexOf(0x0a, pos);
        const cr = chunk.indexOf(0x0d, pos);
        if (nl === -1 && cr === -1) {
          parts.push(pos === 0 ? chunk : chunk.subarray(pos));
          offset += chunk.length - pos;
          break;
        }
        const isCr = cr !== -1 && (nl === -1 || cr < nl);
        const term = isCr ? cr : nl;
        if (term > pos) parts.push(chunk.subarray(pos, term));
        const end = offset + (term - pos);
        yield flush(end);
        pos = term + 1;
        offset = end + 1;
        if (isCr) {
          if (pos < chunk.length && chunk[pos] === 0x0a) {
            pos++;
            offset++;
            lineStart = offset;
          } else {
            pendingCr = true;
          }
        } else {
          lineStart = offset;
        }
      }
    }
    if (!pendingCr && parts.length > 0) {
      yield flush(offset);
    }
  } finally {
    stream.destroy();
  }
}

async function buildCsvIndex(file: string, mtimeMs: number, size: number): Promise<CsvIndex> {
  const it = readByteLines(file);
  const queue: ByteLine[] = [];
  let eof = false;
  let physLine = 1;
  let delim = ',';
  let header: string[] = [];
  let cpfIdx = -1;
  const rows = new Map<string, number[]>();

  const pull = async (): Promise<boolean> => {
    if (eof) return false;
    const step = await it.next();
    if (step.done) {
      eof = true;
      return false;
    }
    queue.push(step.value);
    return true;
  };

  try {
    while (queue.length > 0 || (await pull())) {
      if (physLine === 1) {
        queue[0].text = queue[0].text.replace(/^\uFEFF/, '');
        delim = detectDelim(queue[0].text);
      }
      const startLine = physLine;
      const state: QuoteState = { quoted: false, curEmpty: true };
      advanceQuotes(queue[0].text, delim, state);
      let len = 1;
      while (state.quoted && len < MAX_RECORD_LINES) {
        if (len >= queue.length && !(await pull())) break;
        advanceQuotes(queue[len].text, delim, state);
        len++;
      }

      let raw: string;
      let recStart: number;
      let recEnd: number;
      if (state.quoted) {
        const item = queue.shift()!;
        raw = item.text;
        recStart = item.start;
        recEnd = item.end;
        physLine++;
      } else {
        const items = queue.splice(0, len);
        raw = items.map((x) => x.text).join('\n');
        recStart = items[0].start;
        recEnd = items[items.length - 1].end;
        physLine += len;
      }

      if (startLine === 1) {
        header = splitCsvLine(raw, delim).map((h) => h.trim().toLowerCase());
        cpfIdx = header.lastIndexOf('cpf');
        continue;
      }
      if (raw.trim() === '') continue;
      const fields = splitCsvLine(raw, delim);
      const cpf = digitsOf(cpfIdx >= 0 ? fields[cpfIdx] : undefined);
      let list = rows.get(cpf);
      if (!list) {
        list = [];
        rows.set(cpf, list);
      }
      list.push(recStart, recEnd);
    }
  } finally {
    await it.return(undefined);
  }

  return { mtimeMs, size, delim, header, rows };
}

function getSessionIndexes(dir: string): Record<string, CsvIndex> {
  let session = csvIndexCache.get(dir);
  if (session) {
    csvIndexCache.delete(dir);
    csvIndexCache.set(dir, session);
    return session;
  }
  while (csvIndexCache.size >= MAX_INDEX_SESSIONS) {
    const oldest = csvIndexCache.keys().next().value;
    if (oldest === undefined) break;
    csvIndexCache.delete(oldest);
  }
  session = {};
  csvIndexCache.set(dir, session);
  return session;
}

async function readIndexedRows(dir: string, fileName: string, cpfDigits: string): Promise<RawRow[]> {
  const file = join(dir, fileName);
  if (!existsSync(file)) {
    const session = csvIndexCache.get(dir);
    if (session) delete session[fileName];
    return [];
  }
  const { mtimeMs, size } = await stat(file);
  const session = getSessionIndexes(dir);
  let index = session[fileName];
  if (!index || index.mtimeMs !== mtimeMs || index.size !== size) {
    index = await buildCsvIndex(file, mtimeMs, size);
    session[fileName] = index;
  }
  const offsets = index.rows.get(cpfDigits);
  if (!offsets || offsets.length === 0) return [];

  const fh = await open(file, 'r');
  try {
    const out: RawRow[] = [];
    for (let i = 0; i < offsets.length; i += 2) {
      const start = offsets[i];
      const len = offsets[i + 1] - start;
      const buf = Buffer.allocUnsafe(len);
      let read = 0;
      while (read < len) {
        const res = await fh.read(buf, read, len - read, start + read);
        if (res.bytesRead === 0) break;
        read += res.bytesRead;
      }
      const raw = buf.subarray(0, read).toString('utf8').replace(/\r\n|\r/g, '\n');
      const fields = splitCsvLine(raw, index.delim);
      const row: RawRow = {};
      index.header.forEach((h, j) => {
        row[h] = (fields[j] ?? '').trim();
      });
      out.push(row);
    }
    return out;
  } finally {
    await fh.close();
  }
}

const ORPHAN_SAMPLE_LIMIT = 50;

async function collectOrphans(file: string, knownCpfs: Set<string>): Promise<OrphanGroup> {
  const group: OrphanGroup = { total: 0, sample: [] };
  await scanCsv(file, (row, lineNumber) => {
    const cpf = normalizeCpf(row.cpf ?? '');
    if (!knownCpfs.has(cpf)) {
      group.total++;
      if (group.sample.length < ORPHAN_SAMPLE_LIMIT) {
        group.sample.push({ lineNumber, cpf });
      }
    }
  });
  return group;
}

export async function listOrphans(dir: string, peopleFile?: string): Promise<OrphanReport> {
  const knownCpfs = new Set<string>();
  await scanCsv(peopleFile ?? join(dir, 'pessoas.csv'), (row) => {
    knownCpfs.add(normalizeCpf(row.cpf ?? '')); // vazio também conta: nextPending associa linhas sem CPF a pessoa sem CPF
  });
  const contacts = await collectOrphans(join(dir, 'contatos.csv'), knownCpfs);
  const addresses = await collectOrphans(join(dir, 'enderecos.csv'), knownCpfs);
  return { contacts, addresses };
}

export async function nextPending(dir: string): Promise<PendingRecord | null> {
  const src = join(dir, 'pessoas.csv');
  if (!existsSync(src)) {
    pendingCache.delete(dir);
    return null;
  }
  const { mtimeMs, size } = await stat(src);
  let found: { person: RawRow; lineNumber: number } | null = null;
  let entry = pendingCache.get(dir);

  if (entry && entry.mtimeMs === mtimeMs && entry.size === size) {
    // Caminho rápido: para no primeiro pendente.
    await scanCsv(src, (row, lineNumber) => {
      const v = (row.isimported ?? '').trim();
      if (v === '' || v === '0') {
        found = { person: row, lineNumber };
        return false;
      }
    });
  } else {
    // Varredura completa (primeira chamada ou arquivo alterado por fora).
    let total = 0;
    let processed = 0;
    await scanCsv(src, (row, lineNumber) => {
      total++;
      const v = (row.isimported ?? '').trim();
      if (v === '1' || v === '2') processed++;
      else if (!found && (v === '' || v === '0')) found = { person: row, lineNumber };
    });
    entry = { total, processed, mtimeMs, size };
    pendingCache.set(dir, entry);
  }

  if (!found || !entry) return null;
  const { person, lineNumber } = found as { person: RawRow; lineNumber: number };
  const { processed, total } = entry;
  const cpfDigits = normalizeCpf(person.cpf ?? '');

  const contacts = await readIndexedRows(dir, 'contatos.csv', cpfDigits);
  const addresses = await readIndexedRows(dir, 'enderecos.csv', cpfDigits);

  return { person, cpfDigits, lineNumber, contacts, addresses, position: processed + 1, total };
}

// Espera 'drain' ou 'finish'; um 'error' em `out` rejeita (sem listeners sobrando).
function waitWrite(out: WriteStream, event: 'drain' | 'finish'): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      out.off('error', fail);
      resolve();
    };
    const fail = (e: Error) => {
      out.off(event, done);
      reject(e);
    };
    out.once(event, done);
    out.once('error', fail);
  });
}

// Reescreve o CSV em stream: lê src linha a linha, aplica `transform` a cada
// linha e grava em tmp; ao final renomeia tmp sobre src com segurança (fd
// fechado antes do rename, limpeza em caso de erro). Reaproveitado por
// markImported e reopenSkipped.
async function rewriteCsvTemp(
  src: string,
  tmp: string,
  transform: (raw: string, lineNumber: number, delim: string) => string,
): Promise<void> {
  const out = createWriteStream(tmp, { encoding: 'utf8' });
  let outErr = null as Error | null;
  out.on('error', (e) => {
    outErr = e;
  });
  const put = async (s: string) => {
    if (outErr) throw outErr;
    if (!out.write(s)) await waitWrite(out, 'drain');
  };

  const stream = createReadStream(src, { encoding: 'utf8' });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  try {
    for await (const { raw, lineNumber: n, delim } of readCsvRecords(rl)) {
      await put(transform(raw, n, delim));
    }
    // Fecha o leitor antes do rename (no Windows, rename sobre arquivo aberto falha).
    rl.close();
    stream.destroy();
    if (!stream.closed) await once(stream, 'close');
    if (outErr) throw outErr;
    out.end();
    await waitWrite(out, 'finish');
    // Espera o fd fechar antes do rename (no Windows, rename com fd aberto falha com EPERM/EBUSY).
    if (!out.closed) await once(out, 'close');
    if (outErr) throw outErr;
    await rename(tmp, src);
  } catch (err) {
    rl.close();
    stream.destroy();
    out.destroy();
    if (!out.closed) await once(out, 'close').catch(() => {});
    await rm(tmp, { force: true, recursive: true }).catch(() => {});
    throw err;
  } finally {
    rl.close();
    stream.destroy();
  }
}

export async function markImported(dir: string, lineNumber: number, value: 1 | 2 = 1): Promise<void> {
  const src = join(dir, 'pessoas.csv');
  const tmp = `${src}.tmp`;
  // Cache só vale se mtime e size de pessoas.csv ainda batem com ele antes da reescrita.
  const before = await stat(src);
  const cacheOk = (() => {
    const e = pendingCache.get(dir);
    return !!e && e.mtimeMs === before.mtimeMs && e.size === before.size;
  })();
  let idx = -1;
  let becameDone = false;

  await rewriteCsvTemp(src, tmp, (raw, n, delim) => {
    if (n === 1) {
      const header = splitCsvLine(raw, delim).map((h) => h.trim().toLowerCase());
      idx = header.indexOf('isimported');
      return idx < 0 ? `${raw}${delim}isimported\n` : `${raw}\n`;
    }
    if (n === lineNumber) {
      if (idx >= 0) {
        const fields = splitCsvLine(raw, delim);
        while (fields.length <= idx) fields.push('');
        const prev = (fields[idx] ?? '').trim();
        becameDone = !(prev === '1' || prev === '2');
        fields[idx] = String(value);
        return fields.map((f) => quoteField(f, delim)).join(delim) + '\n';
      } else {
        becameDone = true; // sem coluna, a linha era pendente
        return `${raw}${delim}${value}\n`;
      }
    } else {
      return idx < 0 && raw.trim() !== '' ? `${raw}${delim}\n` : `${raw}\n`;
    }
  });

  const entry = pendingCache.get(dir);
  if (entry && cacheOk) {
    if (becameDone) entry.processed++;
    const after = await stat(src);
    entry.mtimeMs = after.mtimeMs;
    entry.size = after.size;
  } else {
    pendingCache.delete(dir);
  }
}

export async function reopenSkipped(dir: string, lineNumbers: number[]): Promise<number> {
  const src = join(dir, 'pessoas.csv');
  const tmp = `${src}.tmp`;
  if (!existsSync(src)) return 0;

  const before = await stat(src);
  const cacheOk = (() => {
    const e = pendingCache.get(dir);
    return !!e && e.mtimeMs === before.mtimeMs && e.size === before.size;
  })();

  const targets = new Set(lineNumbers);
  let changed = 0;
  let idx = -1;

  await rewriteCsvTemp(src, tmp, (raw, n, delim) => {
    if (n === 1) {
      const header = splitCsvLine(raw, delim).map((h) => h.trim().toLowerCase());
      idx = header.indexOf('isimported');
      return `${raw}\n`;
    }
    if (idx >= 0 && targets.has(n)) {
      const fields = splitCsvLine(raw, delim);
      while (fields.length <= idx) fields.push('');
      const prev = (fields[idx] ?? '').trim();
      if (prev === '2') {
        fields[idx] = '0';
        changed++;
        return fields.map((f) => quoteField(f, delim)).join(delim) + '\n';
      }
    }
    return `${raw}\n`;
  });

  const entry = pendingCache.get(dir);
  if (entry && cacheOk) {
    entry.processed -= changed;
    const after = await stat(src);
    entry.mtimeMs = after.mtimeMs;
    entry.size = after.size;
  } else {
    pendingCache.delete(dir);
  }

  return changed;
}
