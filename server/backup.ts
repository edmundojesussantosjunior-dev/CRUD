import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { db, dbPath, pad2 } from "./db.js";

export interface BackupItem {
  fileName: string;
  createdAt: string;
  sizeBytes: number;
}

export const BACKUP_NAME_RE = /^(backup|pre-restore)-\d{8}-\d{6}(-\d+)?\.sqlite$/;
const KEEP_BACKUPS = 10;

export function backupsDir(): string {
  return path.join(path.dirname(dbPath), "backups");
}

function stamp(d = new Date()): string {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
}

function nextBackupPath(prefix: "backup" | "pre-restore"): string {
  const dir = backupsDir();
  fs.mkdirSync(dir, { recursive: true });
  const base = `${prefix}-${stamp()}`;
  let candidate = path.join(dir, `${base}.sqlite`);
  let n = 2;
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${base}-${n}.sqlite`);
    n += 1;
  }
  return candidate;
}

function createSnapshot(prefix: "backup" | "pre-restore"): BackupItem {
  const target = nextBackupPath(prefix);
  const escaped = target.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}'`);
  const st = fs.statSync(target);
  return { fileName: path.basename(target), createdAt: st.mtime.toISOString(), sizeBytes: st.size };
}

export function listBackups(): BackupItem[] {
  const dir = backupsDir();
  /* Diretório inexistente, não-diretório (ex.: arquivo no lugar de backups/) ou
     ilegível = lista vazia; nunca mascarar o startupError com um 500 (IMP-039 REVISE). */
  let names: string[];
  try {
    if (!fs.statSync(dir).isDirectory()) return [];
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  const items: BackupItem[] = [];
  for (const name of names) {
    if (!BACKUP_NAME_RE.test(name)) continue;
    const full = path.join(dir, name);
    try {
      const st = fs.statSync(full);
      if (!st.isFile()) continue;
      items.push({ fileName: name, createdAt: st.mtime.toISOString(), sizeBytes: st.size });
    } catch {
      // arquivo sumiu entre readdir e stat: ignora
    }
  }
  items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : a.fileName < b.fileName ? 1 : -1));
  return items;
}

export function rotateBackups(): void {
  const onlyBackups = listBackups().filter((i) => i.fileName.startsWith("backup-"));
  // listBackups já vem desc por mtime; apaga tudo além dos 10 mais recentes.
  for (const item of onlyBackups.slice(KEEP_BACKUPS)) {
    try {
      fs.unlinkSync(path.join(backupsDir(), item.fileName));
    } catch {
      // rotação não deve derrubar quem chamou (startup/manual tratam o snapshot em si)
    }
  }
}

export function createBackupSnapshot(): BackupItem {
  const item = createSnapshot("backup");
  rotateBackups();
  return item;
}

export function createPreRestoreSnapshot(): BackupItem {
  return createSnapshot("pre-restore");
}

/** Valida nome (regex + basename + dentro de backups/) e devolve o caminho absoluto. */
export function resolveBackupPath(fileName: unknown): string | null {
  if (typeof fileName !== "string") return null;
  if (path.basename(fileName) !== fileName) return null;
  if (!BACKUP_NAME_RE.test(fileName)) return null;
  const dir = backupsDir();
  const full = path.join(dir, fileName);
  if (path.dirname(full) !== dir) return null;
  if (!fs.existsSync(full)) return null;
  return full;
}

export function shouldAutoRestart(entry: string | undefined): boolean {
  if (process.env.CADASTRO_NO_RESTART) return false;
  if (!entry) return false;
  const normalized = entry.replace(/\\/g, "/");
  return normalized.endsWith("server-dist/index.js");
}

export function spawnRestart(): void {
  const child = spawn(process.execPath, [process.argv[1]], {
    cwd: process.cwd(),
    env: process.env,
    detached: true,
    stdio: "ignore",
  });
  child.unref();
}
