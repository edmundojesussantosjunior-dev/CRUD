// Prepara o sandbox descartável do smoke: copia o database.sqlite real e o
// dist/ buildado para os.tmpdir()/cadastro-smoke-sandbox.
// O servidor (server-dist/index.js) resolve o DB e o dist pelo cwd
// (server/db.ts:55 `path.join(process.cwd(), "database.sqlite")` e
// server/index.ts:544 `path.join(process.cwd(), "dist")`), então basta subir o
// servidor com cwd=sandbox: ele nunca abre o DB real. O arquivo real é apenas
// lido (copyFile); nada aqui escreve em C:\CRUD\database.sqlite.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)); // tests/smoke
const root = path.resolve(here, '..', '..'); // raiz do projeto (C:\CRUD)
const sandbox = path.join(os.tmpdir(), 'cadastro-smoke-sandbox');
const realDb = path.join(root, 'database.sqlite');
const realDist = path.join(root, 'dist');
const serverEntry = path.join(root, 'server-dist', 'index.js');

for (const required of [realDb, realDist, serverEntry]) {
  if (!fs.existsSync(required)) {
    console.error(`[prepare] faltando: ${required} — rode "npm run build" antes do smoke.`);
    process.exit(1);
  }
}

fs.rmSync(sandbox, { recursive: true, force: true });
fs.mkdirSync(sandbox, { recursive: true });
fs.copyFileSync(realDb, path.join(sandbox, 'database.sqlite'));
fs.cpSync(realDist, path.join(sandbox, 'dist'), { recursive: true });

const dbBytes = fs.statSync(path.join(sandbox, 'database.sqlite')).size;
console.log(`[prepare] sandbox pronto em ${sandbox} (database.sqlite de ${dbBytes} bytes + dist/)`);
