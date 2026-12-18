import { createReadStream, createWriteStream, existsSync, type WriteStream } from 'node:fs';
import { rename, rm, stat } from 'node:fs/promises';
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

// Parser de linha CSV simples com aspas "" (uma linha por registro).
function splitCsvLine(line: string, delim: string): string[] {
  const out: string[] = [];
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
      out.push(cur);
      cur = '';
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out;
}

function quoteField(f: string, delim: string): string {
  return /["\r\n]/.test(f) || f.includes(delim) ? `"${f.replace(/"/g, '""')}"` : f;
}

function detectDelim(headerLine: string): string {
  return headerLine.includes(';') ? ';' : ',';
}

// Lê o arquivo linha a linha (stream). Linha 1 = cabeçalho. Linhas em branco são ignoradas
// em onRow, mas contam no número da linha física.
async function scanCsv(
  file: string,
  onRow: (row: RawRow, lineNumber: number) => boolean | void,
): Promise<void> {
  if (!existsSync(file)) return;
  const stream = createReadStream(file, { encoding: 'utf8' });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  let header: string[] = [];
  let delim = ',';
  let n = 0;
  try {
    for await (const raw of rl) {
      n++;
      const line = n === 1 ? raw.replace(/^\uFEFF/, '') : raw;
      if (n === 1) {
        delim = detectDelim(line);
        header = splitCsvLine(line, delim).map((h) => h.trim().toLowerCase());
        continue;
      }
      if (line.trim() === '') continue;
      const fields = splitCsvLine(line, delim);
      const row: RawRow = {};
      header.forEach((h, i) => {
        row[h] = (fields[i] ?? '').trim();
      });
      if (onRow(row, n) === false) break;
    }
  } finally {
    rl.close();
    stream.destroy();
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

  const contacts: RawRow[] = [];
  const addresses: RawRow[] = [];
  await scanCsv(join(dir, 'contatos.csv'), (row) => {
    if (digitsOf(row.cpf) === cpfDigits) contacts.push(row);
  });
  await scanCsv(join(dir, 'enderecos.csv'), (row) => {
    if (digitsOf(row.cpf) === cpfDigits) addresses.push(row);
  });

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

export async function markImported(dir: string, lineNumber: number, value: 1 | 2 = 1): Promise<void> {
  const src = join(dir, 'pessoas.csv');
  const tmp = `${src}.tmp`;
  // Cache só vale se mtime e size de pessoas.csv ainda batem com ele antes da reescrita.
  const before = await stat(src);
  const cacheOk = (() => {
    const e = pendingCache.get(dir);
    return !!e && e.mtimeMs === before.mtimeMs && e.size === before.size;
  })();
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
  let delim = ',';
  let idx = -1;
  let n = 0;
  let becameDone = false;
  try {
    for await (const raw of rl) {
      n++;
      if (n === 1) {
        const line = raw.replace(/^\uFEFF/, '');
        delim = detectDelim(line);
        const header = splitCsvLine(line, delim).map((h) => h.trim().toLowerCase());
        idx = header.indexOf('isimported');
        await put(idx < 0 ? `${line}${delim}isimported\n` : `${line}\n`);
        continue;
      }
      if (n === lineNumber) {
        if (idx >= 0) {
          const fields = splitCsvLine(raw, delim);
          while (fields.length <= idx) fields.push('');
          const prev = (fields[idx] ?? '').trim();
          becameDone = !(prev === '1' || prev === '2');
          fields[idx] = String(value);
          await put(fields.map((f) => quoteField(f, delim)).join(delim) + '\n');
        } else {
          becameDone = true; // sem coluna, a linha era pendente
          await put(`${raw}${delim}${value}\n`);
        }
      } else {
        await put(idx < 0 && raw.trim() !== '' ? `${raw}${delim}\n` : `${raw}\n`);
      }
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
    const entry = pendingCache.get(dir);
    if (entry && cacheOk) {
      if (becameDone) entry.processed++;
      const after = await stat(src);
      entry.mtimeMs = after.mtimeMs;
      entry.size = after.size;
    } else {
      pendingCache.delete(dir);
    }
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
