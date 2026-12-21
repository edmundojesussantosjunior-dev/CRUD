import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/*
 * Adversarial E2E (Round 2) — tentativas de quebra contra o sandbox 127.0.0.1:3935.
 * workers=1: testes em ordem, DB do sandbox compartilhado, nome/CPF únicos por teste.
 * Cada teste e um ataque independente. Assercoes NAO sao afrouxadas para passar:
 * onde o produto aceita entrada abusiva, o teste falha registrando a evidencia.
 * Semeadura via API do sandbox (POST /api/persons) so onde indicado no titulo/comentario,
 * para velocidade; mutacoes reais de UI continuam sendo exercitadas pela tela.
 * Excecao declarada: teste 8 semeia direto no SQLite do sandbox (dado legado).
 */

const RUN = String(Date.now()).slice(-6);
const BIRTH = '1990-05-20';
const CELL = '11987654321';
const LANDLINE = '1132654321';

function cpfDigitsFromBase9(base9: string): string {
  const d = base9.split('').map(Number);
  const check = (upTo: number): number => {
    let total = 0;
    for (let i = 0; i < upTo; i++) total += d[i] * (upTo + 1 - i);
    const r = total % 11;
    return r < 2 ? 0 : 11 - r;
  };
  d.push(check(9));
  d.push(check(10));
  return d.join('');
}
function formatCpf(digits: string): string {
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}
let cpfSeq = 0;
function nextCpfDigits(): string {
  cpfSeq += 1;
  // RUN ao contrário: a busca também casa dígitos do CPF, e os nomes de teste contêm RUN.
  // A cada 100 CPFs muda o primeiro dígito: com 3 casas, o contador seria cortado e repetiria.
  const base9 = `${9 - Math.floor(cpfSeq / 100)}${[...String(RUN)].reverse().join('')}${String(cpfSeq % 100).padStart(2, '0')}`;
  return cpfDigitsFromBase9(base9);
}
const uName = (tag: string) => `Aadv${RUN} ${tag}`;

const nomeInput = (page: Page) => page.getByLabel('Nome *', { exact: true });
const cpfInput = (page: Page) => page.getByLabel('CPF *', { exact: true });
const birthInput = (page: Page) => page.getByLabel('Data de nascimento *', { exact: true });
const searchInput = (page: Page) => page.getByLabel('Busca (nome ou CPF)');
const saveButton = (page: Page) => page.getByRole('button', { name: /Salvar pessoa/ });
const rowByName = (page: Page, name: string) =>
  page.locator('tbody tr').filter({ has: page.getByRole('cell', { name, exact: true }) }).first();
const contactRow = (page: Page, idx = 1) => page.locator('.contact-row').nth(idx - 1);
const addressRow = (page: Page, idx = 1) => page.locator('.address-row').nth(idx - 1);

/* ---------- coleta de console/pageerror/dialog ---------- */
interface Watch {
  pageErrors: string[];
  consoleErrors: string[];
  dialogs: string[];
}
function watch(page: Page): Watch {
  const w: Watch = { pageErrors: [], consoleErrors: [], dialogs: [] };
  page.on('pageerror', (err) => w.pageErrors.push(String(err?.stack ?? err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') w.consoleErrors.push(`${msg.text()} @${msg.location().url}`);
  });
  page.on('dialog', async (dialog) => {
    w.dialogs.push(dialog.message());
    await dialog.dismiss().catch(() => undefined);
  });
  return w;
}
function relevantConsole(w: Watch): string[] {
  // "Failed to load resource" e o log de rede do browser para status HTTP
  // (ViaCEP bloqueado; 409/404/400 da 2a tentativa nos duplos cliques — esses
  // status sao afirmados explicitamente nos testes 5a/5b/6c). Erros JS de
  // console continuam contando como defeito.
  return w.consoleErrors.filter((c) => !/Failed to load resource|viacep\.com\.br|ERR_FAILED|ERR_INTERNET|ERR_ABORTED/i.test(c));
}
async function expectClean(w: Watch): Promise<void> {
  expect(w.dialogs, 'nenhum dialog/alert pode disparar').toEqual([]);
  expect(w.pageErrors, 'sem pageerror nao tratado').toEqual([]);
  expect(relevantConsole(w), 'sem erro de console (exceto ViaCEP bloqueado)').toEqual([]);
}

/* ---------- API do sandbox (semeadura declarada) ---------- */
async function searchPersonsApi(request: APIRequestContext, term: string): Promise<any> {
  const res = await request.get(`/api/persons?search=${encodeURIComponent(term)}`);
  expect(res.ok(), `GET /api/persons?search=${term} -> ${res.status()}`).toBeTruthy();
  return res.json();
}
async function getPersonApi(request: APIRequestContext, id: number): Promise<any> {
  const res = await request.get(`/api/persons/${id}`);
  expect(res.ok(), `GET /api/persons/${id} -> ${res.status()}`).toBeTruthy();
  return res.json();
}
function seedPayload(name: string, cpfDigits: string, contacts: any[], addresses: any[]): any {
  return {
    name,
    cpf: cpfDigits,
    birthDate: BIRTH,
    additionalInfo: 'seed via API do sandbox (Round 2 adversarial)',
    contacts,
    addresses,
  };
}
const addrPayload = (number: string, street = 'Avenida Paulista') => ({
  zipCode: '01310100', street, number, complement: '', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP',
});
const cellPayload = { type: 'CellPhone', value: '(11) 98765-4321', digitsValue: CELL };
async function seedPerson(
  request: APIRequestContext, name: string, cpfDigits: string, contacts: any[], addresses: any[],
): Promise<any> {
  const res = await request.post('/api/persons', { data: seedPayload(name, cpfDigits, contacts, addresses) });
  const body = await res.json().catch(() => ({}));
  expect(res.ok(), `seed POST /api/persons ${name} -> ${res.status()} ${JSON.stringify(body)}`).toBeTruthy();
  return body;
}

/**
 * Semeadura DIRETA no SQLite do sandbox (mesmo diretorio do prepare.mjs) —
 * bypass deliberado da validacao da API, so para o dado legado hostil do
 * teste 8: desde o D1 a API rejeita nomes com `<`/`>`, mas um registro assim
 * pode existir em repouso (criado antes da regra) e a UI deve exibi-lo escapado.
 * Schema minimo conforme server/db.ts (Persons + 1 contato + 1 endereco).
 */
function seedLegacyHostilePersonDirectSqlite(name: string, cpfDigits: string): void {
  const sandboxDb = path.join(os.tmpdir(), 'cadastro-smoke-sandbox', 'database.sqlite');
  const db = new DatabaseSync(sandboxDb);
  try {
    db.exec('PRAGMA busy_timeout = 5000;');
    const person = db
      .prepare('INSERT INTO Persons (Name, Cpf, BirthDate, AdditionalInfo, IsDeleted) VALUES (?, ?, ?, ?, 0)')
      .run(name, cpfDigits, BIRTH, 'dado legado hostil semeado direto no SQLite do sandbox (teste 8)');
    const personId = Number(person.lastInsertRowid);
    db.prepare('INSERT INTO Contacts (PersonId, Type, FormattedValue, DigitsValue, IsDeleted) VALUES (?, ?, ?, ?, 0)')
      .run(personId, 'CellPhone', '(11) 98765-4321', CELL);
    db.prepare(
      'INSERT INTO Addresses (PersonId, ZipCode, Street, Number, Complement, Neighborhood, City, State, IsDeleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)',
    ).run(personId, '01310100', 'Avenida Paulista', '1000', '', 'Bela Vista', 'São Paulo', 'SP');
  } finally {
    db.close();
  }
}

/* ---------- helpers de UI (mesmos seletores do Round 1) ---------- */
async function expandIfClosed(page: Page, name: RegExp): Promise<void> {
  const btn = page.getByRole('button', { name });
  await btn.scrollIntoViewIfNeeded();
  if ((await btn.getAttribute('aria-expanded')) !== 'true') await btn.click();
}
async function openNewPerson(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Cadastro de Pessoas' })).toBeVisible();
  await page.getByRole('button', { name: 'Nova pessoa', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nova pessoa' })).toBeVisible();
}
async function fillPersonal(page: Page, name: string, cpfFormattedOrDigits: string, birth = BIRTH): Promise<void> {
  await nomeInput(page).fill(name);
  await cpfInput(page).fill(cpfFormattedOrDigits);
  await birthInput(page).fill(birth);
}
async function confirmContactRow(page: Page, idx: number, typeLabel: string, value: string): Promise<void> {
  await expandIfClosed(page, /Contatos \(/);
  await page.getByLabel(`Tipo do contato ${idx} *`).selectOption({ label: typeLabel });
  await page.getByLabel(`Valor do contato ${idx} *`).fill(value);
  await contactRow(page, idx).getByRole('button', { name: 'Confirmar' }).click();
  await expect(contactRow(page, idx).getByText('Confirmado nesta tela')).toBeVisible();
}
async function fillAddressRow(page: Page, idx: number, opts: { number?: string; street?: string; cep?: string } = {}): Promise<void> {
  await expandIfClosed(page, /Endereços \(/);
  await page.getByLabel(`CEP do endereço ${idx} *`).fill(opts.cep ?? '01310100');
  await page.getByLabel(`Número do endereço ${idx} *`).fill(opts.number ?? '1000');
  await page.getByLabel(`Logradouro do endereço ${idx} *`).fill(opts.street ?? 'Avenida Paulista');
  await page.getByLabel(`Bairro do endereço ${idx} *`).fill('Bela Vista');
  await page.getByLabel(`Cidade do endereço ${idx} *`).fill('São Paulo');
  await page.getByLabel(`UF do endereço ${idx} *`).selectOption('SP');
}
async function confirmAddressRow(page: Page, idx: number, opts: { number?: string; street?: string; cep?: string } = {}): Promise<void> {
  await fillAddressRow(page, idx, opts);
  await addressRow(page, idx).getByRole('button', { name: 'Confirmar' }).click();
  await expect(addressRow(page, idx).getByText('Confirmado nesta tela')).toBeVisible();
}
/** Formulario valido completo (1 celular + 1 endereco manual, sem rede) pronto para Salvar. */
async function fillValidPerson(page: Page, name: string, cpfDigits: string, birth = BIRTH): Promise<void> {
  await fillPersonal(page, name, formatCpf(cpfDigits), birth);
  await confirmContactRow(page, 1, 'Celular', CELL);
  await confirmAddressRow(page, 1);
}
async function expectPersonInList(page: Page, name: string): Promise<void> {
  await page.goto('/');
  await searchInput(page).fill(name.toLowerCase());
  await expect(rowByName(page, name)).toBeVisible();
}
async function openEditByName(page: Page, name: string): Promise<void> {
  await page.goto('/');
  await searchInput(page).fill(name.toLowerCase());
  await expect(rowByName(page, name)).toBeVisible();
  await rowByName(page, name).getByRole('button', { name: /^Editar/ }).click();
  await expect(page.getByRole('heading', { name: 'Editar pessoa' })).toBeVisible();
}
/**
 * Clica Salvar e exige erro inline (nao aceita sucesso silencioso).
 * Se o produto salvar mesmo assim, o poll registra 'unexpected-success' na falha.
 */
async function expectRejectedInlineOnSave(page: Page, errorLocator: Locator): Promise<void> {
  await saveButton(page).scrollIntoViewIfNeeded();
  await saveButton(page).click();
  // Loop manual ate o PRIMEIRO desfecho (o toast de sucesso dura 5s; expect.poll
  // com .toBe seguiria ate ele expirar e mascararia o desfecho real).
  let outcome = 'pending';
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline && outcome === 'pending') {
    if ((await errorLocator.count()) > 0) outcome = 'inline-error';
    else if ((await page.getByText('Pessoa cadastrada com sucesso.').count()) > 0) outcome = 'unexpected-success';
    else if ((await page.getByText('Alterações salvas com sucesso.').count()) > 0) outcome = 'unexpected-success';
    else await page.waitForTimeout(200);
  }
  expect(outcome).toBe('inline-error');
  await expect(saveButton(page)).toBeVisible(); // formulario continua aberto
}
async function createPersonViaUi(page: Page, name: string, cpfDigits: string): Promise<void> {
  await openNewPerson(page);
  await fillValidPerson(page, name, cpfDigits);
  await saveButton(page).click();
  await expect(page.getByText('Pessoa cadastrada com sucesso.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nova pessoa', exact: true })).toBeVisible();
}

/* ================= 1. Inputs abusivos no cadastro ================= */

test('1a. nome com <script>alert(1)</script> e rejeitado inline, sem dialog e sem criar', async ({ page }) => {
  const w = watch(page);
  const name = `<script>alert(1)</script> ${uName('XssScript')}`;
  await openNewPerson(page);
  await fillValidPerson(page, name, nextCpfDigits());
  await expectRejectedInlineOnSave(page, page.locator('#person-name-error'));
  expect(w.dialogs).toEqual([]);
  expect((await searchPersonsApi(page.request, name)).total).toBe(0);
});

test('1b. nome com <img onerror> e rejeitado inline, sem executar e sem criar', async ({ page }) => {
  const w = watch(page);
  const name = `<img src=x onerror="alert(1)"> ${uName('XssImg')}`;
  await openNewPerson(page);
  await fillValidPerson(page, name, nextCpfDigits());
  await expectRejectedInlineOnSave(page, page.locator('#person-name-error'));
  expect(w.dialogs).toEqual([]);
  expect(await page.locator('img').count()).toBe(0);
  expect((await searchPersonsApi(page.request, name)).total).toBe(0);
});

test('1c. nome gigante (~5000 chars) e rejeitado inline sem criar lixo', async ({ page }) => {
  const w = watch(page);
  const name = `${'A'.repeat(5000)}${RUN}`;
  await openNewPerson(page);
  await fillValidPerson(page, name, nextCpfDigits());
  await expectRejectedInlineOnSave(page, page.locator('#person-name-error'));
  await expectClean(w);
});

test('1d. nome so com espacos e rejeitado inline (Informe o nome.)', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await fillValidPerson(page, '     ', nextCpfDigits());
  await saveButton(page).click();
  await expect(page.getByText('Informe o nome.')).toBeVisible();
  await expect(saveButton(page)).toBeVisible();
  await expectClean(w);
});

test('1e. nome com acentos e emoji e aceito e aparece correto na lista', async ({ page }) => {
  const w = watch(page);
  const name = `José Áéí ${uName('AcentEmoji')} 😀`;
  await createPersonViaUi(page, name, nextCpfDigits());
  await expectPersonInList(page, name);
  expect((await searchPersonsApi(page.request, name)).total).toBe(1);
  await expectClean(w);
});

test('1f. CPF 111.111.111-11 (digitos iguais) e rejeitado inline', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await fillValidPerson(page, uName('CpfRepetido'), nextCpfDigits());
  await cpfInput(page).fill('111.111.111-11');
  await saveButton(page).click();
  await expect(page.getByText('CPF inválido.')).toBeVisible();
  await expect(saveButton(page)).toBeVisible();
  await expectClean(w);
});

test('1g. CPF curto e rejeitado inline (11 digitos)', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await fillValidPerson(page, uName('CpfCurto'), nextCpfDigits());
  await cpfInput(page).fill('12345');
  await saveButton(page).click();
  await expect(page.getByText('O CPF deve ter 11 dígitos.')).toBeVisible();
  await expect(saveButton(page)).toBeVisible();
  await expectClean(w);
});

test('1h. CPF com letras e rejeitado inline', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await fillValidPerson(page, uName('CpfLetras'), nextCpfDigits());
  await cpfInput(page).fill('12a34b56c');
  await saveButton(page).click();
  await expect(page.locator('#person-cpf-error')).toBeVisible();
  await expect(page.getByText('O CPF deve ter 11 dígitos.')).toBeVisible();
  await expect(saveButton(page)).toBeVisible();
  await expectClean(w);
});

test('1i. nascimento futuro e rejeitado inline', async ({ page }) => {
  const w = watch(page);
  const future = `${new Date().getFullYear() + 1}-01-01`;
  await openNewPerson(page);
  await fillValidPerson(page, uName('NascFuturo'), nextCpfDigits(), future);
  await saveButton(page).click();
  await expect(page.getByText('A data de nascimento não pode ser futura.')).toBeVisible();
  await expect(saveButton(page)).toBeVisible();
  await expectClean(w);
});

test('1j. nascimento em ano muito antigo (1800) e rejeitado inline', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await fillValidPerson(page, uName('NascAntigo'), nextCpfDigits(), '1800-01-01');
  await expect(page.locator('#person-age')).toContainText('—');
  await expectRejectedInlineOnSave(page, page.locator('#person-birthdate-error'));
  await expectClean(w);
});

test('1j2. idade de exatamente 115 anos e aceita', async ({ page }) => {
  const w = watch(page);
  const now = new Date();
  const p2 = (v: number) => String(v).padStart(2, '0');
  const fmt = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const d115 = fmt(new Date(now.getFullYear() - 115, now.getMonth(), now.getDate()));
  await openNewPerson(page);
  await fillValidPerson(page, uName('Limite115'), nextCpfDigits(), d115);
  await expect(page.locator('#person-age')).toContainText('115 anos');
  await saveButton(page).click();
  await expect(page.getByText('Pessoa cadastrada com sucesso.')).toBeVisible();
  await expectClean(w);
});

test('1j3. idade de 116 anos e rejeitada inline (limite de 115)', async ({ page }) => {
  const w = watch(page);
  const now = new Date();
  const p2 = (v: number) => String(v).padStart(2, '0');
  const fmt = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const d116 = fmt(new Date(now.getFullYear() - 116, now.getMonth(), now.getDate()));
  await openNewPerson(page);
  await fillValidPerson(page, uName('Acima115'), nextCpfDigits(), d116);
  await expect(page.locator('#person-age')).toContainText('—');
  await expectRejectedInlineOnSave(page, page.locator('#person-birthdate-error'));
  await expect(page.getByText('idade de até 115 anos')).toBeVisible();
  await expectClean(w);
});

test('1j4. API espelha teto de 115 anos e futuro (anti-drift cliente×servidor)', async ({ request }) => {
  const now = new Date();
  const p2 = (v: number) => String(v).padStart(2, '0');
  const fmt = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const d116 = fmt(new Date(now.getFullYear() - 116, now.getMonth(), now.getDate()));

  const payload116 = seedPayload(uName('Api116'), nextCpfDigits(), [cellPayload], [addrPayload('1000')]);
  payload116.birthDate = d116;
  const res116 = await request.post('/api/persons', { data: payload116 });
  expect(res116.status(), '116 anos via API deve ser 400').toBe(400);
  expect((await res116.json()).message).toBe('A data de nascimento deve corresponder a uma idade de até 115 anos.');

  const payloadFuturo = seedPayload(uName('ApiFuturo'), nextCpfDigits(), [cellPayload], [addrPayload('1000')]);
  payloadFuturo.birthDate = `${now.getFullYear() + 1}-01-01`;
  const resFuturo = await request.post('/api/persons', { data: payloadFuturo });
  expect(resFuturo.status(), 'futuro via API deve ser 400').toBe(400);
  expect((await resFuturo.json()).message).toBe('A data de nascimento não pode ser futura.');
});

test('1k. e-mail malformado no tipo E-mail: Confirmar e Salvar mostram E-mail invalido', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await fillPersonal(page, uName('EmailRuim'), formatCpf(nextCpfDigits()));
  await confirmAddressRow(page, 1);
  await expandIfClosed(page, /Contatos \(/);
  await page.getByLabel('Tipo do contato 1 *').selectOption({ label: 'E-mail' });
  await page.getByLabel('Valor do contato 1 *').fill('nao-e-email');
  await contactRow(page, 1).getByRole('button', { name: 'Confirmar' }).click();
  await expect(contactRow(page, 1).getByText('E-mail inválido.')).toBeVisible();
  await expect(contactRow(page, 1).getByText('Confirmado nesta tela')).toHaveCount(0);
  await saveButton(page).click();
  await expect(contactRow(page, 1).getByText('E-mail inválido.')).toBeVisible();
  await expect(saveButton(page)).toBeVisible();
  await expectClean(w);
});

test('1l. celular com letras: Confirmar mostra erro tipado de tamanho', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await expandIfClosed(page, /Contatos \(/);
  await page.getByLabel('Valor do contato 1 *').fill('11abc98765xyz');
  await contactRow(page, 1).getByRole('button', { name: 'Confirmar' }).click();
  await expect(contactRow(page, 1).getByText('Celular deve ter DDD + 9 dígitos.')).toBeVisible();
  await expect(contactRow(page, 1).getByText('Confirmado nesta tela')).toHaveCount(0);
  await expectClean(w);
});

test('1m. Telefone fixo com 9 digitos de assinante (valor de celular) e rejeitado ao confirmar', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await expandIfClosed(page, /Contatos \(/);
  await page.getByLabel('Tipo do contato 1 *').selectOption({ label: 'Telefone (fixo)' });
  await page.getByLabel('Valor do contato 1 *').fill(CELL);
  await contactRow(page, 1).getByRole('button', { name: 'Confirmar' }).click();
  await expect(contactRow(page, 1).getByText('Telefone fixo deve ter DDD + 8 dígitos.')).toBeVisible();
  await expect(contactRow(page, 1).getByText('Confirmado nesta tela')).toHaveCount(0);
  await expectClean(w);
});

test('1n. contato Outro so com espacos e rejeitado; texto valido confirma em seguida', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await expandIfClosed(page, /Contatos \(/);
  await page.getByLabel('Tipo do contato 1 *').selectOption({ label: 'Outro' });
  await page.getByLabel('Valor do contato 1 *').fill('   ');
  await contactRow(page, 1).getByRole('button', { name: 'Confirmar' }).click();
  await expect(contactRow(page, 1).getByText('Informe o contato.')).toBeVisible();
  await page.getByLabel('Valor do contato 1 *').fill('WhatsApp da loja');
  await contactRow(page, 1).getByRole('button', { name: 'Confirmar' }).click();
  await expect(contactRow(page, 1).getByText('Confirmado nesta tela')).toBeVisible();
  await expectClean(w);
});

/* ================= 2. Linhas multiplas e bordas de linha ================= */

test('2a. dois contatos (Celular+E-mail) e dois enderecos salvos e conferidos via API', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('MultiLinhas');
  const cpfDigits = nextCpfDigits();
  const email = `multi${RUN}@exemplo.com`;
  await openNewPerson(page);
  await fillPersonal(page, name, formatCpf(cpfDigits));
  await confirmContactRow(page, 1, 'Celular', CELL);
  await expect(page.getByRole('button', { name: 'Adicionar contato' })).toBeEnabled();
  await page.getByRole('button', { name: 'Adicionar contato' }).click();
  await confirmContactRow(page, 2, 'E-mail', email);
  await confirmAddressRow(page, 1);
  await expect(page.getByRole('button', { name: 'Adicionar endereço' })).toBeEnabled();
  await page.getByRole('button', { name: 'Adicionar endereço' }).click();
  await confirmAddressRow(page, 2, { number: '2000', street: 'Rua Augusta' });
  await expect(page.getByText('Contatos prontos 2/2')).toBeVisible();
  await expect(page.getByText('Endereços prontos 2/2')).toBeVisible();
  await saveButton(page).click();
  await expect(page.getByText('Pessoa cadastrada com sucesso.')).toBeVisible();
  // Sonda inequívoca: o nome completo contém os dígitos do RUN e a busca OR
  // nome/CPF casaria CPFs de outros testes (ex.: 1e). Fragmento só de letras,
  // único desta pessoa, + conferência do CPF exato no item retornado.
  const found = await searchPersonsApi(request, 'MultiLinhas');
  expect(found.total).toBe(1);
  expect(found.items[0].cpf).toBe(formatCpf(cpfDigits));
  const detail = await getPersonApi(request, found.items[0].id);
  expect(detail.contacts.map((c: any) => c.type).sort()).toEqual(['CellPhone', 'Email']);
  expect(detail.contacts.map((c: any) => c.value)).toContain(email);
  expect(detail.addresses).toHaveLength(2);
  expect(detail.addresses.map((a: any) => a.street)).toContain('Rua Augusta');
  await expectClean(w);
});

test('2b. remover linha preenchida e Desfazer restaura contato e endereco', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await fillPersonal(page, uName('UndoLinhas'), formatCpf(nextCpfDigits()));
  await confirmContactRow(page, 1, 'Celular', CELL);
  await contactRow(page, 1).getByRole('button', { name: 'Remover' }).click();
  await expect(page.getByText('Contato removido.')).toBeVisible();
  await expect(page.locator('.contact-row')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.locator('.contact-row')).toHaveCount(1);
  await expect(contactRow(page, 1).getByText('Confirmado nesta tela')).toBeVisible();
  await expect(page.getByLabel('Valor do contato 1 *')).toHaveValue(/98765/);
  // O aviso vanilla sai com animacao (~0,5s ate remover do DOM): o proximo "Desfazer"
  // so e unico depois que o anterior termina de sair (no React a remocao era imediata).
  await expect(page.locator('.ef-aviso').filter({ hasText: 'Contato removido.' })).toHaveCount(0);

  await confirmAddressRow(page, 1);
  await addressRow(page, 1).getByRole('button', { name: 'Remover' }).click();
  await expect(page.getByText('Endereço removido.')).toBeVisible();
  await expect(page.locator('.address-row')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.locator('.address-row')).toHaveCount(1);
  await expect(page.getByLabel('Logradouro do endereço 1 *')).toHaveValue('Avenida Paulista');
  await expectClean(w);
});

test('2c. remover TODOS os contatos: Salvar bloqueia com erro de secao e nao cria', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('SemContatos');
  await openNewPerson(page);
  await fillValidPerson(page, name, nextCpfDigits());
  await contactRow(page, 1).getByRole('button', { name: 'Remover' }).click();
  await expect(page.locator('.contact-row')).toHaveCount(0);
  await saveButton(page).click();
  await expect(page.getByText('Cadastre ao menos 1 contato válido.')).toBeVisible();
  await expect(page.getByText(/Contatos — 1 erro/)).toBeVisible();
  await expect(saveButton(page)).toBeVisible();
  // Sonda por trecho SEM digitos: digitos na busca casam CPF por design (OR nome/CPF).
  expect((await searchPersonsApi(request, 'SemContatos')).total).toBe(0);
  await expectClean(w);
});

test('2d. Salvar aceita linhas válidas sem Confirmar e segue barrando as inválidas', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('NaoConfirmadas');
  const mail = `naoconf${RUN}@exemplo.com`;
  await openNewPerson(page);
  await fillPersonal(page, name, formatCpf(nextCpfDigits()));
  await confirmContactRow(page, 1, 'Celular', CELL);
  await page.getByRole('button', { name: 'Adicionar contato' }).click();
  await page.getByLabel('Tipo do contato 2 *').selectOption({ label: 'E-mail' });
  await page.getByLabel('Valor do contato 2 *').fill('a..b@exemplo.com');
  await expandIfClosed(page, /Endereços \(/);
  await fillAddressRow(page, 1, { number: '3000', street: 'Rua Oscar Freire' });
  await expect(page.getByText('Contatos prontos 1/2')).toBeVisible();
  await expect(page.getByText('Endereços prontos 1/1')).toBeVisible();
  await saveButton(page).click();
  await expect(contactRow(page, 2).getByText('E-mail inválido.')).toBeVisible();
  await expect(page.getByText(/antes de salvar a pessoa/)).toHaveCount(0);
  await expect(page.locator('.form-errors li')).toHaveCount(1);
  expect((await searchPersonsApi(request, name)).total).toBe(0);

  await page.getByLabel('Valor do contato 2 *').fill(mail);
  await expect(page.getByText('Contatos prontos 2/2')).toBeVisible();
  await saveButton(page).click();
  await expect(page.getByText('Pessoa cadastrada com sucesso.')).toBeVisible();
  const id = (await searchPersonsApi(request, name)).items[0].id;
  const saved = await (await request.get(`/api/persons/${id}`)).json();
  expect(saved.contacts.map((c: any) => c.value)).toContain(mail);
  expect(saved.addresses[0]).toMatchObject({ number: '3000', street: 'Rua Oscar Freire' });

  // Editar uma linha gravada e salvar sem confirmar grava o valor novo; vínculo válido também.
  const outro = uName('NaoConfOutro');
  await seedPerson(request, outro, nextCpfDigits(), [cellPayload], [addrPayload('2401')]);
  await openEditByName(page, name);
  await contactRow(page, 2).getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('Valor do contato 2 *').fill(`novo${mail}`);
  await page.getByRole('button', { name: 'Adicionar vínculo' }).click();
  await page.getByLabel('Pessoa do vínculo 1 *').fill(outro);
  await page.locator('.link-picker-results button').first().click();
  await page.locator('.link-row select').selectOption({ index: 1 });
  await saveButton(page).click();
  await expect(page.getByText('Alterações salvas com sucesso.')).toBeVisible();
  const edited = await (await request.get(`/api/persons/${id}`)).json();
  expect(edited.contacts.map((c: any) => c.value)).toContain(`novo${mail}`);
  expect(edited.links).toHaveLength(1);
  await expectClean(w);
});

test('2h. Salvar espera a busca de CEP em andamento', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('CepAndando');
  await seedPerson(request, name, nextCpfDigits(), [cellPayload], [addrPayload('2402')]);
  let solta: () => void = () => {};
  const espera = new Promise<void>((ok) => { solta = ok; });
  await page.route('**/viacep.com.br/**', async (r) => {
    await espera;
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cep: '20040-020', logradouro: 'Praça Pio X', bairro: 'Centro', localidade: 'Rio de Janeiro', uf: 'RJ' }) });
  });
  await openEditByName(page, name);
  await addressRow(page, 1).getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('CEP do endereço 1 *').fill('20040020');
  await addressRow(page, 1).getByRole('button', { name: 'Buscar' }).click();
  const aguarde = page.getByText('Aguarde a busca do CEP do endereço 1.');
  await saveButton(page).click();
  await expect(aguarde).toBeVisible();
  // Editar outro campo cancela a busca e apaga a mensagem.
  await page.getByLabel('Complemento do endereço 1').fill('sala 1');
  await expect(aguarde).toHaveCount(0);
  await addressRow(page, 1).getByRole('button', { name: 'Buscar' }).click();
  await saveButton(page).click();
  await expect(aguarde).toBeVisible();
  solta();
  await expect(page.getByLabel('Logradouro do endereço 1 *')).toHaveValue('Praça Pio X');
  await expect(aguarde).toHaveCount(0);
  await saveButton(page).click();
  await expect(page.getByText('Alterações salvas com sucesso.')).toBeVisible();
  await expectClean(w);
});

test('2e. confirmar e-mail com pontos duplos mostra erro tipado (E-mail invalido.)', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await expandIfClosed(page, /Contatos \(/);
  await page.getByLabel('Tipo do contato 1 *').selectOption({ label: 'E-mail' });
  await page.getByLabel('Valor do contato 1 *').fill('a..b@exemplo.com');
  await contactRow(page, 1).getByRole('button', { name: 'Confirmar' }).click();
  await expect(contactRow(page, 1).getByText('E-mail inválido.')).toBeVisible();
  await expect(contactRow(page, 1).getByText('Confirmado nesta tela')).toHaveCount(0);
  await expectClean(w);
});

/* ================= 3. Rede/ViaCEP hostil (route interception) ================= */

async function viaCepFallbackSaves(page: Page, name: string, cep: string): Promise<void> {
  await fillPersonal(page, name, formatCpf(nextCpfDigits()));
  await confirmContactRow(page, 1, 'Celular', CELL);
  await expandIfClosed(page, /Endereços \(/);
  await page.getByLabel('CEP do endereço 1 *').fill(cep);
  await page.getByLabel('Número do endereço 1 *').fill('1000');
  await addressRow(page, 1).getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByText('Não foi possível buscar o CEP. Preencha logradouro, bairro, cidade e UF manualmente.')).toBeVisible();
  // searching nao pode travar: o botao volta a Buscar/habilitado
  await expect(addressRow(page, 1).getByRole('button', { name: 'Buscar' })).toBeEnabled();
  await page.getByLabel('Logradouro do endereço 1 *').fill('Avenida Paulista');
  await page.getByLabel('Bairro do endereço 1 *').fill('Bela Vista');
  await page.getByLabel('Cidade do endereço 1 *').fill('São Paulo');
  await page.getByLabel('UF do endereço 1 *').selectOption('SP');
  await addressRow(page, 1).getByRole('button', { name: 'Confirmar' }).click();
  await expect(addressRow(page, 1).getByText('Confirmado nesta tela')).toBeVisible();
  await saveButton(page).click();
  await expect(page.getByText('Pessoa cadastrada com sucesso.')).toBeVisible();
}

test('3a. ViaCEP abortado (route.abort): toast de fallback, manual salva, searching destrava', async ({ page }) => {
  const w = watch(page);
  await page.route('**/viacep.com.br/**', async (route) => { await route.abort('failed'); });
  await openNewPerson(page);
  await viaCepFallbackSaves(page, uName('ViaCepAbort'), '01310100');
  await expectClean(w);
});

test('3b. ViaCEP erro:true (CEP 99999999 simulado): mesmo fallback manual e salva', async ({ page }) => {
  const w = watch(page);
  await page.route('**/viacep.com.br/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ erro: true }) });
  });
  await openNewPerson(page);
  await viaCepFallbackSaves(page, uName('ViaCepInexistente'), '99999999');
  await expectClean(w);
});

/* ================= 4. Storage (localStorage) adulterado ================= */

const DRAFT_KEY = 'cadastro-pessoas:draft:v1:new';

test('4a. rascunho lixo nao-JSON e JSON com tipos errados no topo degradam para formulario limpo', async ({ page }) => {
  const w = watch(page);
  await page.goto('/');
  await page.evaluate((key) => localStorage.setItem(key, '{{{ nao-json ###'), DRAFT_KEY);
  await page.getByRole('button', { name: 'Nova pessoa', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nova pessoa' })).toBeVisible();
  await expect(nomeInput(page)).toHaveValue('');
  await expect(birthInput(page)).toHaveValue('');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('button', { name: 'Nova pessoa', exact: true })).toBeVisible();

  const wrongTop = JSON.stringify({ name: 123, cpf: [], birthDate: null, additionalInfo: {}, contacts: 'x', addresses: 42 });
  await page.evaluate((payload: string) => localStorage.setItem('cadastro-pessoas:draft:v1:new', payload), wrongTop);
  await page.getByRole('button', { name: 'Nova pessoa', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nova pessoa' })).toBeVisible();
  await expect(nomeInput(page)).toHaveValue('');
  await nomeInput(page).fill(uName('DraftLimpo'));
  await expect(nomeInput(page)).toHaveValue(uName('DraftLimpo'));
  await expectClean(w);
});

test('4b. rascunho JSON valido com linhas SEM campos nao trava a tela ao abrir nem ao Confirmar', async ({ page }) => {
  const w = watch(page);
  await page.goto('/');
  const draft = JSON.stringify({
    name: uName('DraftSemCampos'), cpf: formatCpf(nextCpfDigits()), birthDate: BIRTH, additionalInfo: '',
    contacts: [{}], addresses: [{}],
  });
  await page.evaluate((payload: string) => localStorage.setItem('cadastro-pessoas:draft:v1:new', payload), draft);
  await page.getByRole('button', { name: 'Nova pessoa', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nova pessoa' })).toBeVisible();
  await page.waitForTimeout(500);
  expect(w.pageErrors, 'abrir form com linhas sem campos nao pode gerar pageerror').toEqual([]);
  await expandIfClosed(page, /Contatos \(/);
  await contactRow(page, 1).getByRole('button', { name: 'Confirmar' }).click();
  await page.waitForTimeout(700);
  expect(w.pageErrors, 'Confirmar contato com value ausente nao pode lancar excecao nao tratada').toEqual([]);
  await expect(contactRow(page, 1).locator('.field__error').first()).toBeVisible();
  await expectClean(w);
});

test('4c. rascunho JSON valido com tipos errados nas linhas (value numero etc) nao trava ao Confirmar', async ({ page }) => {
  const w = watch(page);
  await page.goto('/');
  const draft = JSON.stringify({
    name: uName('DraftTiposErrados'), cpf: formatCpf(nextCpfDigits()), birthDate: BIRTH, additionalInfo: '',
    contacts: [{ key: 900001, type: 'CellPhone', value: 11987654321, saved: false, touched: true }],
    addresses: [{ key: 900002, zipCode: 1310100, number: 1000, complement: null, street: 123, neighborhood: true, city: 456, state: 'SP', saved: false, searching: false, touched: true }],
  });
  await page.evaluate((payload: string) => localStorage.setItem('cadastro-pessoas:draft:v1:new', payload), draft);
  await page.getByRole('button', { name: 'Nova pessoa', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nova pessoa' })).toBeVisible();
  await page.waitForTimeout(500);
  expect(w.pageErrors, 'abrir form com tipos errados nao pode gerar pageerror').toEqual([]);
  await expandIfClosed(page, /Contatos \(/);
  await contactRow(page, 1).getByRole('button', { name: 'Confirmar' }).click();
  await page.waitForTimeout(700);
  expect(w.pageErrors, 'Confirmar contato com value numerico nao pode lancar excecao nao tratada').toEqual([]);
  await expect(contactRow(page, 1).locator('.field__error').first()).toBeVisible();
  await expectClean(w);
});

/* ================= 5. Cliques repetidos / duplo submit ================= */

test('5a. duplo clique rapido em Salvar cria UMA pessoa (sem duplicar em silencio)', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('DuploSalvar');
  const cpf = nextCpfDigits();
  let postCount = 0;
  await page.route('**/api/persons', async (route) => {
    if (route.request().method() === 'POST') postCount += 1;
    await route.continue();
  });
  await openNewPerson(page);
  await fillValidPerson(page, name, cpf);
  await saveButton(page).evaluate((el) => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });
  await expect(page.getByText('Pessoa cadastrada com sucesso.')).toBeVisible();
  await page.waitForTimeout(1000);
  await test.info().attach('adv-5a-double-save-post-count', {
    body: `POST /api/persons disparados pelo duplo clique: ${postCount}\n`,
    contentType: 'text/plain',
  });
  expect((await searchPersonsApi(request, cpf)).total).toBe(1);
  expect((await searchPersonsApi(request, 'DuploSalvar')).total).toBe(1);
  await expectClean(w);
});

test('5b. duplo clique em Excluir pessoa no modal exclui uma unica vez', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('DuploExcluir');
  const seeded = await seedPerson(request, name, nextCpfDigits(), [cellPayload], [addrPayload('1000')]);
  const statuses: number[] = [];
  await page.route('**/api/persons/**', async (route) => {
    if (route.request().method() === 'DELETE') {
      const resp = await route.fetch();
      statuses.push(resp.status());
      await route.fulfill({ response: resp });
      return;
    }
    await route.continue();
  });
  await page.goto('/');
  await searchInput(page).fill(name.toLowerCase());
  await expect(rowByName(page, name)).toBeVisible();
  await rowByName(page, name).getByRole('button', { name: /^Excluir/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Excluir pessoa', exact: true }).evaluate((el) => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });
  await expect(page.getByText(`Pessoa “${name}” excluída com sucesso.`)).toBeVisible();
  await page.waitForTimeout(800);
  await test.info().attach('adv-5b-delete-statuses', {
    body: `DELETE statuses=${JSON.stringify(statuses)}\n`, contentType: 'text/plain',
  });
  expect(statuses.filter((s) => s >= 200 && s < 300)).toHaveLength(1);
  const detail = await request.get(`/api/persons/${seeded.id}`);
  expect(detail.status()).toBe(404);
  await expectClean(w);
});

test('5c. duplo clique em Confirmar do contato e idempotente (uma linha, confirmada)', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await expandIfClosed(page, /Contatos \(/);
  await page.getByLabel('Valor do contato 1 *').fill(CELL);
  await contactRow(page, 1).getByRole('button', { name: 'Confirmar' }).evaluate((el) => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });
  await expect(contactRow(page, 1).getByText('Confirmado nesta tela')).toBeVisible();
  await expect(page.locator('.contact-row')).toHaveCount(1);
  await expect(page.getByLabel('Valor do contato 1 *')).toHaveValue(/98765/);
  await expectClean(w);
});

test('5d. Enter repetido no Nome nao submete nem altera o valor', async ({ page }) => {
  const w = watch(page);
  const name = uName('EnterRepetido');
  await openNewPerson(page);
  await nomeInput(page).fill(name);
  for (let i = 0; i < 5; i += 1) await nomeInput(page).press('Enter');
  await expect(page.getByRole('heading', { name: 'Nova pessoa' })).toBeVisible();
  await expect(nomeInput(page)).toHaveValue(name);
  await expect(page.getByText('Pessoa cadastrada com sucesso.')).toHaveCount(0);
  await expectClean(w);
});

/* ================= 6. Restauracao abusiva ================= */

test('6a. contato removido na edicao volta pela Restaurar individual da Auditoria', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('RestoreIndiv');
  const email = `restore${RUN}@exemplo.com`;
  const seeded = await seedPerson(
    request, name, nextCpfDigits(),
    [cellPayload, { type: 'Email', value: email, digitsValue: null }],
    [addrPayload('1000')],
  );
  await openEditByName(page, name);
  await expandIfClosed(page, /Contatos \(/);
  await expect(page.locator('.contact-row')).toHaveCount(2);
  await contactRow(page, 2).getByRole('button', { name: 'Remover' }).click();
  await expect(page.getByText('Contato removido.')).toBeVisible();
  await saveButton(page).click();
  await expect(page.getByText('Alterações salvas com sucesso.')).toBeVisible();
  let detail = await getPersonApi(request, seeded.id);
  expect(detail.contacts.map((c: any) => c.value)).not.toContain(email);

  await page.getByRole('tab', { name: 'Auditoria' }).click();
  await expandIfClosed(page, /Restaurar individual/);
  const restoreRow = page.locator('.restore-row').filter({ hasText: email }).first();
  await expect(restoreRow).toBeVisible();
  await restoreRow.getByRole('button', { name: 'Restaurar item' }).click();
  await expect(page.getByText('Item restaurado com sucesso.')).toBeVisible();
  detail = await getPersonApi(request, seeded.id);
  expect(detail.contacts.map((c: any) => c.value)).toContain(email);
  await expectClean(w);
});

test('6b. item de pessoa EXCLUIDA nao aparece na Restaurar individual e a API bloqueia (404)', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('RestoreDeExcluida');
  const email = `blocked${RUN}@exemplo.com`;
  const seeded = await seedPerson(
    request, name, nextCpfDigits(),
    [cellPayload, { type: 'Email', value: email, digitsValue: null }],
    [addrPayload('1000')],
  );
  const emailContactId = seeded.contacts.find((c: any) => c.value === email).id as number;
  // Remove o e-mail individualmente (UI), depois exclui a pessoa inteira (UI).
  await openEditByName(page, name);
  await expandIfClosed(page, /Contatos \(/);
  await contactRow(page, 2).getByRole('button', { name: 'Remover' }).click();
  await saveButton(page).click();
  await expect(page.getByText('Alterações salvas com sucesso.')).toBeVisible();
  /* O aviso aparece antes de a ficha fechar; navegar com a ficha ainda aberta
     dispara o alerta de saída e o goto é cancelado. Espera a ficha sair. */
  await expect(saveButton(page)).toHaveCount(0);
  await page.goto('/');
  await searchInput(page).fill(name.toLowerCase());
  await rowByName(page, name).getByRole('button', { name: /^Excluir/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir pessoa', exact: true }).click();
  await expect(page.getByText(`Pessoa “${name}” excluída com sucesso.`)).toBeVisible();

  await page.getByRole('tab', { name: 'Auditoria' }).click();
  await expandIfClosed(page, /Restaurar individual/);
  await expect(page.locator('.restore-row').filter({ hasText: email })).toHaveCount(0);
  // Sondagem declarada: a API tambem deve bloquear a restauracao individual.
  const blocked = await request.post(`/api/restores/items/contacts/${emailContactId}`);
  expect(blocked.status()).toBe(404);
  expect(await blocked.json()).toMatchObject({ message: 'Item não encontrado para restauração individual.' });
  await expect(page.getByRole('heading', { name: 'Cadastro de Pessoas' })).toBeVisible();
  await expectClean(w);
});

test('6c. Restaurar total em duplo clique: um unico 200, 2a tentativa rejeitada sem quebrar a tela', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('RestoreTotalDuas');
  const seeded = await seedPerson(request, name, nextCpfDigits(), [cellPayload], [addrPayload('1000')]);
  const del = await request.delete(`/api/persons/${seeded.id}`);
  expect(del.ok()).toBeTruthy();
  const statuses: number[] = [];
  await page.route('**/restore-total', async (route) => {
    if (route.request().method() !== 'POST') { await route.continue(); return; }
    const resp = await route.fetch();
    statuses.push(resp.status());
    await route.fulfill({ response: resp });
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  await expandIfClosed(page, /Restaurar total/);
  const row = page.locator('.restore-row').filter({ hasText: name }).first();
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Restaurar', exact: true }).evaluate((el) => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });
  await expect(page.getByText(`Pessoa “${name}” restaurada com sucesso.`)).toBeVisible();
  await page.waitForTimeout(1000);
  await test.info().attach('adv-6c-restore-total-statuses', {
    body: `POST restore-total statuses=${JSON.stringify(statuses)}\n`, contentType: 'text/plain',
  });
  expect(statuses.filter((s) => s >= 200 && s < 300)).toHaveLength(1);
  for (const s of statuses) expect([200, 400, 404]).toContain(s);
  const detail = await getPersonApi(request, seeded.id);
  expect(detail.name).toBe(name);
  await expect(page.getByRole('heading', { name: 'Cadastro de Pessoas' })).toBeVisible();
  await expectClean(w);
});

/* ================= 7. Duas abas ================= */

test('7. mesma pessoa editada em duas abas: ultimo Salvar vence, sem corrupcao nem auditoria fantasma', async ({ browser, request }) => {
  const ctx = await browser.newContext();
  const p1 = await ctx.newPage();
  const p2 = await ctx.newPage();
  const w1 = watch(p1);
  const w2 = watch(p2);
  try {
    const name = uName('DuasAbas');
    const nameA = uName('DuasAbasA');
    const nameB = uName('DuasAbasUltima');
    const seeded = await seedPerson(
      request, name, nextCpfDigits(),
      [cellPayload, { type: 'Email', value: `duasabas${RUN}@exemplo.com`, digitsValue: null }],
      [addrPayload('1000')],
    );
    for (const p of [p1, p2]) {
      await p.goto('/');
      await searchInput(p).fill(name.toLowerCase());
      await expect(rowByName(p, name)).toBeVisible();
      await rowByName(p, name).getByRole('button', { name: /^Editar/ }).click();
      await expect(p.getByRole('heading', { name: 'Editar pessoa' })).toBeVisible();
      await expect(nomeInput(p)).toHaveValue(name);
    }
    await nomeInput(p1).fill(nameA);
    await saveButton(p1).click();
    await expect(p1.getByText('Alterações salvas com sucesso.')).toBeVisible();

    await nomeInput(p2).fill(nameB);
    await saveButton(p2).click();
    await expect(p2.getByText('Alterações salvas com sucesso.')).toBeVisible();

    const detail = await getPersonApi(request, seeded.id);
    expect(detail.name).toBe(nameB);
    expect(detail.contacts).toHaveLength(2);
    expect(detail.addresses).toHaveLength(1);
    const audit = await (await request.get('/api/audit')).json();
    const nameUpdates = audit.filter((r: any) => r.personId === seeded.id && r.fieldName === 'Name' && r.operation === 'Update');
    expect(nameUpdates.map((r: any) => r.newValue).sort()).toEqual([nameA, nameB].sort());
    for (const r of audit.filter((r: any) => r.personId === seeded.id)) {
      expect(typeof r.fieldName).toBe('string');
      expect(r.fieldName.length).toBeGreaterThan(0);
    }
    await test.info().attach('adv-7-duas-abas-final', {
      body: `final=${detail.name} contacts=${detail.contacts.length} addresses=${detail.addresses.length} nameUpdates=${nameUpdates.length}\n`,
      contentType: 'text/plain',
    });
    await expectClean(w1);
    await expectClean(w2);
  } finally {
    await ctx.close();
  }
});

/* ================= 8. Busca hostil ================= */

test('8. busca hostil: aspas/script, CPF parcial pontuado, acento x sem acento, limpar restaura', async ({ page, request }) => {
  const w = watch(page);
  const accented = `José Águia ${uName('Busca')}`;
  const accentedCpf = nextCpfDigits();
  await seedPerson(request, accented, accentedCpf, [cellPayload], [addrPayload('1000')]);
  // Dado hostil em repouso (legado): a API rejeita nomes com `<`/`>` desde o
  // D1, então a semeadura é direta no SQLite do sandbox; a renderização deve escapar.
  const payload = `<img src=x onerror="alert(1)"> ${uName('BuscaImg')}`;
  seedLegacyHostilePersonDirectSqlite(payload, nextCpfDigits());

  await page.goto('/');
  await searchInput(page).fill('jose');
  await expect(rowByName(page, accented)).toBeVisible();
  await searchInput(page).fill('ÁGUIA');
  await expect(rowByName(page, accented)).toBeVisible();
  // Parcial longo (base9 completa pontuada): o sequencial único no fim da base
  // evita colisão com os demais CPFs da suíte, que empurraria a pessoa p/ a
  // pagina 2 da paginacao (10/pagina) — fragilidade da sonda, nao do produto.
  await searchInput(page).fill(formatCpf(accentedCpf).slice(0, 12));
  await expect(rowByName(page, accented)).toBeVisible();

  // Sem digitos de proposito: digitos no termo casam CPF por design (busca OR nome/CPF).
  await searchInput(page).fill('"<script>alert</script>');
  await expect(page.getByText(/Nenhuma pessoa encontrada para/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cadastro de Pessoas' })).toBeVisible();
  expect(w.dialogs).toEqual([]);

  await searchInput(page).fill('onerror');
  await expect(page.getByText(payload, { exact: true })).toBeVisible();
  expect(await page.locator('img').count()).toBe(0);
  expect(w.dialogs).toEqual([]);

  await searchInput(page).fill('');
  await expect(searchInput(page)).toHaveValue('');
  await expect(page.getByText(/Nenhuma pessoa encontrada para/)).toHaveCount(0);
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await expectClean(w);
});

/* ================= 9. Teclado + 320px ================= */

async function tabUntil(page: Page, needle: string, exactText = false): Promise<void> {
  const n = needle.toLowerCase();
  for (let i = 0; i < 150; i += 1) {
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return {
        id: el?.id ?? '',
        aria: el?.getAttribute('aria-label') ?? '',
        text: (el?.textContent ?? '').trim().replace(/\s+/g, ' '),
      };
    });
    const matched = exactText
      ? focused.text.toLowerCase() === n
      : `${focused.id} ${focused.aria} ${focused.text}`.toLowerCase().includes(n);
    if (matched) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`tabUntil: elemento nao focado com teclado: ${needle}`);
}
async function noHorizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth ?? 0));
}

test('9. viewport 320x640: criar pessoa so com Tab/Enter/teclado ate salvar, sem overflow horizontal', async ({ page }) => {
  const w = watch(page);
  const name = uName('Teclado');
  const cpf = nextCpfDigits();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  expect(await noHorizontalOverflow(page)).toBeLessThanOrEqual(320);

  await tabUntil(page, 'Nova pessoa', true);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Nova pessoa' })).toBeVisible();
  await expect(nomeInput(page)).toBeFocused();
  await page.keyboard.type(name);

  await tabUntil(page, 'person-cpf');
  await page.keyboard.type(cpf);
  await tabUntil(page, 'person-birthdate');
  // Chrome do sistema (UI pt-BR) usa segmentos DD/MM/AAAA mesmo com Intl em en-US
  // sob o Playwright — a 1a rodada isolada digitou MMDD e o input leu 1990-02-05.
  await page.keyboard.type('20051990');
  await expect(birthInput(page)).toHaveValue(BIRTH);

  await tabUntil(page, 'Contatos');
  await page.keyboard.press('Enter');
  await tabUntil(page, 'Tipo do contato 1');
  await tabUntil(page, 'Valor do contato 1');
  await page.keyboard.type(CELL);
  await tabUntil(page, 'Confirmar', true);
  await page.keyboard.press('Enter');
  await expect(contactRow(page, 1).getByText('Confirmado nesta tela')).toBeVisible();

  await tabUntil(page, 'Endereços');
  await page.keyboard.press('Enter');
  await tabUntil(page, 'CEP do endereço 1');
  await page.keyboard.type('01310100');
  await tabUntil(page, 'Número do endereço 1');
  await page.keyboard.type('1000');
  await tabUntil(page, 'Logradouro do endereço 1');
  await page.keyboard.type('Avenida Paulista');
  await tabUntil(page, 'Bairro do endereço 1');
  await page.keyboard.type('Bela Vista');
  await tabUntil(page, 'Cidade do endereço 1');
  await page.keyboard.type('São Paulo');
  await tabUntil(page, 'UF do endereço 1');
  await page.keyboard.type('SP');
  await expect.poll(async () => page.getByLabel('UF do endereço 1 *').inputValue()).toBe('SP');
  await tabUntil(page, 'Confirmar', true);
  await page.keyboard.press('Enter');
  await expect(addressRow(page, 1).getByText('Confirmado nesta tela')).toBeVisible();

  expect(await noHorizontalOverflow(page)).toBeLessThanOrEqual(320);
  await tabUntil(page, 'Salvar pessoa');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Pessoa cadastrada com sucesso.')).toBeVisible();
  expect(await noHorizontalOverflow(page)).toBeLessThanOrEqual(320);
  await expectPersonInList(page, name);
  await expectClean(w);
});

test('10. aviso vanilla: sucesso renderiza .ef-aviso no canto inferior, hover pausa a barra, fechar dispensa', async ({ page }) => {
  const w = watch(page);
  await openNewPerson(page);
  await fillValidPerson(page, uName('AvisoVanilla'), nextCpfDigits());
  await saveButton(page).click();
  const aviso = page.locator('.ef-aviso').filter({ hasText: 'Pessoa cadastrada com sucesso.' });
  await expect(aviso).toBeVisible();
  // Pausa primeiro (hover logo ao aparecer, dentro dos 5s) para nao expirar durante as assercoes.
  await aviso.hover();
  const box = await aviso.boundingBox();
  const viewport = page.viewportSize();
  expect(box, 'boundingBox do .ef-aviso').not.toBeNull();
  expect(viewport, 'viewportSize').not.toBeNull();
  // Terco inferior direito da viewport.
  expect(box!.x).toBeGreaterThan((viewport!.width * 2) / 3);
  expect(box!.y).toBeGreaterThan((viewport!.height * 2) / 3);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height);
  const tempo = aviso.locator('.ef-aviso-tempo');
  await expect(tempo).toHaveCount(1);
  const playState = () =>
    tempo.evaluate((el) => el.getAnimations()[0]?.playState);
  await expect.poll(playState).toBe('paused');
  // IMP-034: Geist auto-hospedada aplicada no body e no texto do aviso (poll ate o computed style refletir).
  const familyOf = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).fontFamily);
  await expect.poll(() => familyOf(page.locator('body'))).toContain('Geist');
  await expect.poll(() => familyOf(aviso.locator('.ef-aviso-texto'))).toContain('Geist');
  await page.mouse.move(0, 0);
  await expect.poll(playState).toBe('running');
  await aviso.locator('.ef-aviso-fechar').click();
  await expect(aviso).toHaveCount(0);
  await expectClean(w);
});

test('11. aviso vanilla com acao: excluir mostra Restaurar em Auditoria e restaura pela Auditoria', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('AvisoAcaoExcluir');
  const seeded = await seedPerson(request, name, nextCpfDigits(), [cellPayload], [addrPayload('1000')]);
  await page.goto('/');
  await searchInput(page).fill(name.toLowerCase());
  await expect(rowByName(page, name)).toBeVisible();
  await rowByName(page, name).getByRole('button', { name: /^Excluir/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir pessoa', exact: true }).click();

  // O toast de exclusao e o aviso vanilla (data-tipo ok), com o botao de acao dentro dele.
  const aviso = page.locator('.ef-aviso[data-tipo="ok"]').filter({
    hasText: `Pessoa “${name}” excluída com sucesso.`,
  });
  await expect(aviso).toBeVisible();
  const acao = aviso.getByRole('button', { name: 'Restaurar em Auditoria' });
  await expect(acao).toBeVisible();

  // Clicar na acao: aba Auditoria ativa com "Restaurar total" expandido (IMP-017R).
  await acao.click();
  await expect(page.getByRole('tab', { name: 'Auditoria' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', { name: /Restaurar total/ })).toHaveAttribute('aria-expanded', 'true');
  const row = page.locator('.restore-row').filter({ hasText: name }).first();
  await expect(row).toBeVisible();

  // Restaurar funciona: a pessoa volta a lista.
  await row.getByRole('button', { name: 'Restaurar', exact: true }).click();
  await expect(page.getByText(`Pessoa “${name}” restaurada com sucesso.`)).toBeVisible();
  await expectPersonInList(page, name);
  expect((await getPersonApi(request, seeded.id)).name).toBe(name);
  await expectClean(w);
});

/* IMP-035: erro não desloca o campo (slot reservado + alinhamento pelo topo). */
test('12. erro em contato/endereco nao desloca campo (sem layout shift)', async ({ page }) => {
  const w = watch(page);
  // Offset DENTRO da linha (rect do campo − rect da linha): o bloco-resumo "Corrija os
  // campos" pode empurrar o formulário inteiro p/ baixo (esperado), mas o campo não
  // pode subir DENTRO da sua linha — esse é o defeito relatado (IMP-035).
  const relTop = async (loc: ReturnType<typeof contactRow>, anchor: ReturnType<typeof contactRow>) => {
    // Mesmo instante para os dois: a tela pode rolar entre duas medições separadas.
    const row = await anchor.elementHandle();
    return loc.evaluate((el, r) => el.getBoundingClientRect().top - r!.getBoundingClientRect().top, row);
  };
  await openNewPerson(page);

  await expandIfClosed(page, /Contatos \(/);
  const valor = page.getByLabel('Valor do contato 1 *');
  const tipo = page.getByLabel('Tipo do contato 1 *');
  const confirmarC = contactRow(page, 1).getByRole('button', { name: 'Confirmar' });
  await expect(contactRow(page, 1).locator('.field__error--empty')).toHaveCount(1);
  const cValor = await relTop(valor, contactRow(page, 1));
  const cTipo = await relTop(tipo, contactRow(page, 1));
  const cBtn = await relTop(confirmarC, contactRow(page, 1));
  await confirmarC.click();
  await expect(contactRow(page, 1).locator('.field__error').first()).toBeVisible();
  await expect(contactRow(page, 1).getByText('Informe o celular.')).toBeVisible();
  expect(Math.abs((await relTop(valor, contactRow(page, 1))) - cValor), 'Valor do contato nao pode subir com o erro').toBeLessThanOrEqual(1);
  expect(Math.abs((await relTop(tipo, contactRow(page, 1))) - cTipo), 'Tipo do contato nao pode se mover com o erro').toBeLessThanOrEqual(1);
  expect(Math.abs((await relTop(confirmarC, contactRow(page, 1))) - cBtn), 'Confirmar nao pode se mover com o erro').toBeLessThanOrEqual(1);

  await expandIfClosed(page, /Endereços \(/);
  const cep = page.getByLabel('CEP do endereço 1 *');
  const numero = page.getByLabel('Número do endereço 1 *');
  const buscar = addressRow(page, 1).getByRole('button', { name: 'Buscar' });
  const eCep = await relTop(cep, addressRow(page, 1));
  const eNum = await relTop(numero, addressRow(page, 1));
  const eBuscar = await relTop(buscar, addressRow(page, 1));
  await addressRow(page, 1).getByRole('button', { name: 'Confirmar' }).click();
  await expect(addressRow(page, 1).getByText('Informe um CEP válido com 8 dígitos.')).toBeVisible();
  await expect(addressRow(page, 1).getByText('Informe o número.')).toBeVisible();
  expect(Math.abs((await relTop(cep, addressRow(page, 1))) - eCep), 'CEP nao pode subir com o erro').toBeLessThanOrEqual(1);
  expect(Math.abs((await relTop(numero, addressRow(page, 1))) - eNum), 'Numero nao pode subir com o erro').toBeLessThanOrEqual(1);
  expect(Math.abs((await relTop(buscar, addressRow(page, 1))) - eBuscar), 'Buscar nao pode se mover com o erro').toBeLessThanOrEqual(1);
  await expectClean(w);
});

/* IMP-036 (toast): com nome longo + rótulo longo, o texto não pode ser espremido ao lado
   do botão de ação — a ação vai p/ a linha de baixo (container do toast tem máx. 360px). */
test('13. toast com acao em viewport estreita: texto largo e acao na linha de baixo', async ({ page }) => {
  const w = watch(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.evaluate(() => {
    (window as any).Efeitos.avisar('Pessoa “Edmundo Jesus Santos Junior” excluída com sucesso.', {
      tipo: 'ok',
      tempo: 60000,
      acao: { rotulo: 'Restaurar em Auditoria', aoClicar: () => {} },
    });
  });
  const aviso = page.locator('.ef-aviso').first();
  await expect(aviso).toBeVisible();
  await aviso.hover();
  const texto = await aviso.locator('.ef-aviso-texto').boundingBox();
  const acao = await aviso.getByRole('button', { name: 'Restaurar em Auditoria' }).boundingBox();
  expect(texto, 'boundingBox do texto').not.toBeNull();
  expect(acao, 'boundingBox da ação').not.toBeNull();
  expect(texto!.width, 'texto nao pode ficar espremido ao lado da acao').toBeGreaterThan(140);
  expect(acao!.y, 'acao deve estar abaixo do texto').toBeGreaterThanOrEqual(texto!.y + texto!.height - 1);
  await expectClean(w);
});

/* IMP-036: Buscar CEP exige CEP válido E número — sem os dois, nenhuma requisição sai. */
test('14. Buscar CEP sem numero nao busca; com CEP+numero busca e preenche', async ({ page }) => {
  const w = watch(page);
  let viaCepHits = 0;
  await page.route('**/viacep.com.br/**', async (route) => {
    viaCepHits += 1;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        cep: '01310-100', logradouro: 'Avenida Paulista', bairro: 'Bela Vista', localidade: 'São Paulo', uf: 'SP',
      }),
    });
  });
  await openNewPerson(page);
  await expandIfClosed(page, /Endereços \(/);
  const buscar = addressRow(page, 1).getByRole('button', { name: 'Buscar CEP' });

  // Sem CEP e sem número: os dois erros aparecem e nada é buscado.
  await buscar.click();
  await expect(addressRow(page, 1).getByText('Informe um CEP válido com 8 dígitos.')).toBeVisible();
  await expect(addressRow(page, 1).getByText('Informe o número.')).toBeVisible();
  expect(viaCepHits, 'sem CEP+numero nenhuma busca pode disparar').toBe(0);

  // CEP válido, número vazio: só o erro do número; busca continua bloqueada.
  await page.getByLabel('CEP do endereço 1 *').fill('01310100');
  await buscar.click();
  await expect(addressRow(page, 1).getByText('Informe o número.')).toBeVisible();
  expect(viaCepHits, 'sem numero a busca continua bloqueada').toBe(0);

  // CEP + número: busca e preenche logradouro/bairro/cidade/UF.
  await page.getByLabel('Número do endereço 1 *').fill('1000');
  await buscar.click();
  await expect(page.getByLabel('Logradouro do endereço 1 *')).toHaveValue('Avenida Paulista');
  await expect(page.getByLabel('Bairro do endereço 1 *')).toHaveValue('Bela Vista');
  await expect(page.getByLabel('Cidade do endereço 1 *')).toHaveValue('São Paulo');
  await expect(page.getByLabel('UF do endereço 1 *')).toHaveValue('SP');
  expect(viaCepHits).toBe(1);
  await expectClean(w);
});

/* IMP-037: cabeçalho da História comprimido — sem overflow horizontal e chevron na 1ª linha do título. */
test('15. cabecalho da auditoria comprimido: sem overflow e chevron alinhado ao topo', async ({ page }) => {
  const w = watch(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  const trigger = page.locator('#audit-history-panel .accordion__trigger').first();
  await expect(trigger).toBeVisible();
  const titulo = trigger.locator('> span').first();
  const chevron = trigger.locator('.accordion__chevron');
  const tBox = await titulo.boundingBox();
  const cBox = await chevron.boundingBox();
  expect(tBox, 'boundingBox do titulo').not.toBeNull();
  expect(cBox, 'boundingBox do chevron').not.toBeNull();
  expect(Math.abs(cBox!.y - tBox!.y), 'chevron deve ancorar na 1a linha do titulo').toBeLessThanOrEqual(2);
  const overflow = await trigger.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow, 'trigger sem overflow horizontal').toBeLessThanOrEqual(1);
  const docOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(docOverflow, 'pagina sem overflow horizontal a 320px').toBeLessThanOrEqual(1);
  await expectClean(w);
});

/* IMP-039: backup — snapshot da abertura listado, cópia manual soma item e exportação JSON baixa com pessoas.
   Não clica Restaurar aqui (restauração real é sondada fora da suíte, item 11 do escopo). */
test('16. backup: snapshot da abertura listado, cópia manual soma item e exportação JSON baixa com pessoas', async ({ page, request }) => {
  const w = watch(page);
  const seededName = uName('BackupExport');
  const seeded = await seedPerson(request, seededName, nextCpfDigits(), [cellPayload], [addrPayload('1000')]);
  // IMP-042: vínculo semeado p/ o export JSON cobrir links dos dois lados.
  const linkedName = uName('BackupExportLink');
  const linked = await seedPerson(request, linkedName, nextCpfDigits(), [cellPayload], [addrPayload('1000')]);
  const seededDetail = await getPersonApi(request, seeded.id);
  const linkPut = await request.put(`/api/persons/${seeded.id}`, {
    data: {
      name: seededDetail.name, cpf: seededDetail.cpf, birthDate: seededDetail.birthDate,
      additionalInfo: seededDetail.additionalInfo, contacts: seededDetail.contacts,
      addresses: seededDetail.addresses,
      links: [{ otherPersonId: linked.id, type: 'sibling', observation: 'export 16' }],
    },
  });
  expect(linkPut.ok(), `PUT vinculo p/ export -> ${linkPut.status()}`).toBeTruthy();

  await page.goto('/');
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  await expandIfClosed(page, /Cópias de segurança/);

  const panel = page.locator('#audit-backups-panel');
  const rows = panel.locator('.restore-row');
  await expect(rows.first()).toBeVisible();
  const before = await rows.count();
  expect(before, 'ao menos o snapshot da abertura do sandbox').toBeGreaterThanOrEqual(1);

  await panel.getByRole('button', { name: 'Fazer cópia agora' }).click();
  await expect(page.getByText(/Cópia de segurança feita:/)).toBeVisible();
  await expect.poll(async () => rows.count()).toBeGreaterThan(before);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    panel.getByRole('button', { name: 'Exportar dados (JSON)' }).click(),
  ]);
  expect(download.suggestedFilename()).toContain('cadastro-exportacao.json');
  const downloadPath = await download.path();
  expect(downloadPath, 'arquivo baixado deve existir no disco').toBeTruthy();
  const parsed = JSON.parse(fs.readFileSync(downloadPath!, 'utf8')) as any;
  expect(parsed.exportedAt).toBeTruthy();
  expect(Array.isArray(parsed.persons)).toBe(true);
  expect(parsed.persons.some((p: any) => p.name === seededName)).toBe(true);
  expect(Array.isArray(parsed.auditLogs)).toBe(true);
  expect(parsed.persons.length).toBeGreaterThanOrEqual(1);
  // IMP-042: toda pessoa sai com links[]; o par semeado vem dos dois lados, mesmo pairId.
  expect(parsed.persons.every((p: any) => Array.isArray(p.links))).toBe(true);
  const exportedSeeded = parsed.persons.find((p: any) => p.name === seededName);
  expect(exportedSeeded.links).toHaveLength(1);
  expect(exportedSeeded.links[0]).toMatchObject({
    otherPersonId: linked.id, type: 'sibling', observation: 'export 16', isDeleted: false,
    deleteOrigin: null, cascadeGroupId: null,
  });
  expect(exportedSeeded.links[0].pairId).toBeTruthy();
  expect(exportedSeeded.links[0].id).toBeTruthy();
  const exportedLinked = parsed.persons.find((p: any) => p.name === linkedName);
  expect(exportedLinked.links).toHaveLength(1);
  expect(exportedLinked.links[0]).toMatchObject({
    otherPersonId: seeded.id, type: 'sibling', observation: 'export 16', isDeleted: false,
  });
  expect(exportedLinked.links[0].pairId).toBe(exportedSeeded.links[0].pairId);
  await expectClean(w);
});

/* IMP-039 REVISE: backups/ bloqueado por um arquivo no lugar da pasta não pode virar 500
   na listagem (mascarava o startupError). Só API — nada de UI neste teste. */
test('16b. backups/ bloqueado: GET /api/backups devolve 200 com lista vazia', async ({ request }) => {
  const sandboxDir = path.join(os.tmpdir(), 'cadastro-smoke-sandbox');
  const backupsDir = path.join(sandboxDir, 'backups');
  const backupsOrig = path.join(sandboxDir, 'backups-orig');
  const hadDir = fs.existsSync(backupsDir);
  try {
    if (hadDir) {
      fs.rmSync(backupsOrig, { recursive: true, force: true });
      fs.renameSync(backupsDir, backupsOrig);
    }
    fs.writeFileSync(backupsDir, 'arquivo no lugar da pasta backups/ (teste 16b)', 'utf8');
    const res = await request.get('/api/backups');
    expect(res.status(), 'GET /api/backups com backups/ bloqueado deve ser 200, nunca 500').toBe(200);
    const body = await res.json();
    expect(body.items).toEqual([]);
    expect('startupError' in body).toBe(true);
  } finally {
    fs.rmSync(backupsDir, { force: true });
    if (hadDir && fs.existsSync(backupsOrig)) fs.renameSync(backupsOrig, backupsDir);
  }
  // Sanidade pós-cleanup: a pasta voltou e a listagem enxerga as cópias outra vez.
  const restored = await request.get('/api/backups');
  expect(restored.status()).toBe(200);
  expect((await restored.json()).items.length).toBeGreaterThanOrEqual(1);
});

/* IMP-040: vínculos espelhados — criar pela ficha de A, reverso em B, conflito nomeado,
   auto-vínculo 400, cascata na exclusão, restauração total e individual, auditoria nas duas. */
test('17. vínculos entre pessoas: espelho, conflito nomeado, cascata, restaurações e auditoria espelhada', async ({ page, request }) => {
  const w = watch(page);
  const nameA = uName('VinculoA');
  const nameB = uName('VinculoB');
  const a = await seedPerson(request, nameA, nextCpfDigits(), [cellPayload], [addrPayload('1000')]);
  const b = await seedPerson(request, nameB, nextCpfDigits(), [cellPayload], [addrPayload('1000')]);
  expect(a.links).toEqual([]);
  expect(b.links).toEqual([]);

  // Busca por fragmento SEM dígitos (com o RUN, o filtro OR por CPF traz a suíte inteira
  // e esta pessoa cairia na página 2 — mesma armadilha registrada no teste 2a).
  const openEditByFragment = async (fragment: string, name: string) => {
    await page.goto('/');
    await searchInput(page).fill(fragment);
    await expect(rowByName(page, name)).toBeVisible();
    await rowByName(page, name).getByRole('button', { name: /^Editar/ }).click();
    await expect(page.getByRole('heading', { name: 'Editar pessoa' })).toBeVisible();
  };

  // UI: editar A, picker busca B, tipo Pai ou mãe, observação, Confirmar + Salvar.
  await openEditByFragment('VinculoA', nameA);
  await expandIfClosed(page, /Vínculos \(/);
  await page.getByRole('button', { name: 'Adicionar vínculo' }).click();
  await page.getByLabel('Pessoa do vínculo 1 *').fill('VinculoB');
  const resultBtn = page.locator('.link-picker-results button').filter({ hasText: nameB }).first();
  await expect(resultBtn).toBeVisible();
  await resultBtn.click();
  const linkRow = page.locator('.link-row').first();
  await expect(linkRow).toContainText(nameB);
  await page.getByLabel('Tipo do vínculo 1 *').selectOption({ label: 'Pai ou mãe' });
  await page.getByLabel('Observação do vínculo 1').fill('obs vinculo 17');
  await linkRow.getByRole('button', { name: 'Confirmar' }).click();
  await expect(linkRow.getByText('Confirmado nesta tela')).toBeVisible();
  await saveButton(page).click();
  await expect(page.getByText('Alterações salvas com sucesso.')).toBeVisible();

  // GET dos dois lados: reverso automático Filho ou filha, mesma observação e mesmo pairId.
  let detailA = await getPersonApi(request, a.id);
  let detailB = await getPersonApi(request, b.id);
  expect(detailA.links).toHaveLength(1);
  expect(detailA.links[0]).toMatchObject({ otherPersonId: b.id, otherName: nameB, type: 'parent', observation: 'obs vinculo 17' });
  expect(detailB.links).toHaveLength(1);
  expect(detailB.links[0]).toMatchObject({ otherPersonId: a.id, otherName: nameA, type: 'child', observation: 'obs vinculo 17' });
  expect(detailB.links[0].pairId).toBe(detailA.links[0].pairId);
  expect(detailB.links[0].pairId).toBeTruthy();

  const payloadA = (links: any) => ({
    name: detailA.name, cpf: detailA.cpf, birthDate: detailA.birthDate, additionalInfo: detailA.additionalInfo,
    contacts: detailA.contacts, addresses: detailA.addresses,
    ...(links !== undefined ? { links } : {}),
  });

  // PUT sem a chave links mantém o conjunto.
  const semChave = await request.put(`/api/persons/${a.id}`, { data: payloadA(undefined) });
  expect(semChave.ok()).toBeTruthy();
  expect((await semChave.json()).links).toHaveLength(1);

  // Duplicata/conflito via API (novo vínculo para par já ativo): 400 nomeando a outra pessoa.
  const confl = await request.put(`/api/persons/${a.id}`, { data: payloadA([{ otherPersonId: b.id, type: 'spouse', observation: '' }]) });
  expect(confl.status()).toBe(400);
  const conflBody = await confl.json();
  expect(conflBody.message).toContain(nameB);
  expect(conflBody.message).toContain('já está vinculada');

  // Auto-vínculo via API: 400.
  const auto = await request.put(`/api/persons/${a.id}`, { data: payloadA([{ otherPersonId: a.id, type: 'parent', observation: '' }]) });
  expect(auto.status()).toBe(400);

  // Excluir A (UI): cascata — B fica sem links.
  await page.goto('/');
  await searchInput(page).fill('VinculoA');
  await expect(rowByName(page, nameA)).toBeVisible();
  await rowByName(page, nameA).getByRole('button', { name: /^Excluir/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir pessoa', exact: true }).click();
  await expect(page.getByText(`Pessoa “${nameA}” excluída com sucesso.`)).toBeVisible();
  detailB = await getPersonApi(request, b.id);
  expect(detailB.links).toEqual([]);

  // Restaurar total (UI Auditoria): volta dos dois lados.
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  await expandIfClosed(page, /Restaurar total/);
  const totalRow = page.locator('.restore-row').filter({ hasText: nameA }).first();
  await expect(totalRow).toBeVisible();
  await totalRow.getByRole('button', { name: 'Restaurar', exact: true }).click();
  await expect(page.getByText(`Pessoa “${nameA}” restaurada com sucesso.`)).toBeVisible();
  detailA = await getPersonApi(request, a.id);
  detailB = await getPersonApi(request, b.id);
  expect(detailA.links).toHaveLength(1);
  expect(detailA.links[0].type).toBe('parent');
  expect(detailB.links).toHaveLength(1);
  expect(detailB.links[0].type).toBe('child');

  // Remover pela ficha de B: A perde o lado também.
  await openEditByFragment('VinculoB', nameB);
  await expandIfClosed(page, /Vínculos \(/);
  const linkRowB = page.locator('.link-row').first();
  await expect(linkRowB).toContainText(nameA);
  await linkRowB.getByRole('button', { name: 'Remover' }).click();
  await expect(page.getByText('Vínculo removido.')).toBeVisible();
  await saveButton(page).click();
  await expect(page.getByText('Alterações salvas com sucesso.')).toBeVisible();
  detailA = await getPersonApi(request, a.id);
  detailB = await getPersonApi(request, b.id);
  expect(detailA.links).toEqual([]);
  expect(detailB.links).toEqual([]);

  // Restaurar individual do vínculo na Auditoria: volta dos dois lados.
  const items = await (await request.get('/api/restores/items')).json();
  const linkItems = items.filter((i: any) => i.kind === 'links');
  expect(linkItems.length).toBeGreaterThanOrEqual(1);
  expect(linkItems.some((i: any) => i.label.includes(nameA) && i.label.includes('Vínculo:'))).toBe(true);
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  await expandIfClosed(page, /Restaurar individual/);
  const indivRow = page.locator('.restore-row').filter({ hasText: 'Vínculo:' }).filter({ hasText: nameA }).first();
  await expect(indivRow).toBeVisible();
  await indivRow.getByRole('button', { name: 'Restaurar item' }).click();
  await expect(page.getByText('Item restaurado com sucesso.')).toBeVisible();
  detailA = await getPersonApi(request, a.id);
  detailB = await getPersonApi(request, b.id);
  expect(detailA.links).toHaveLength(1);
  expect(detailB.links).toHaveLength(1);

  // Auditoria espelhada nas duas pessoas, com 'lançado na ficha de' nos dois lados.
  const audit = await (await request.get('/api/audit')).json();
  const linkAuditA = audit.filter((r: any) => r.personId === a.id && r.tableName === 'PersonLinks');
  const linkAuditB = audit.filter((r: any) => r.personId === b.id && r.tableName === 'PersonLinks');
  expect(linkAuditA.length).toBeGreaterThan(0);
  expect(linkAuditB.length).toBeGreaterThan(0);
  const hasLancado = (rows: any[]) => rows.some((r: any) => String(r.newValue ?? '').includes('lançado na ficha de') || String(r.oldValue ?? '').includes('lançado na ficha de'));
  expect(hasLancado(linkAuditA)).toBe(true);
  expect(hasLancado(linkAuditB)).toBe(true);
  expect(linkAuditA.some((r: any) => r.fieldName === 'Vínculo' && String(r.newValue ?? '').includes(`${nameB} — Pai ou mãe`))).toBe(true);

  await expectClean(w);
});

/* IMP-041b: importação em lote — wizard 3 CSVs atômico, conferência e duplicata sinalizada. */
test('18. importação: wizard 3 CSVs atômico com conferência e duplicata sinalizada', async ({ page, request }) => {
  const w = watch(page);
  const name1 = uName('ImportaUm');
  const name2 = uName('ImportaDois');
  const cpf1 = nextCpfDigits();
  const cpf2 = nextCpfDigits();
  const phone = '(11) 98765-4321';
  const pessoasCsv = [
    'nome,cpf,data_nascimento,informacoes_adicionais',
    `${name1},${formatCpf(cpf1)},20/05/1990,primeira importada`,
    `${name2},${cpf2},1990-05-20,segunda importada`,
    '',
  ].join('\n');
  const contatosCsv = [
    'cpf,tipo,valor',
    `${formatCpf(cpf1)},celular,${phone}`,
    `${cpf1},e-mail,importa18@exemplo.com`,
    `${cpf2},celular,${phone}`,
    '',
  ].join('\n');
  const enderecosCsv = [
    'cpf,cep,numero,complemento,logradouro,bairro,cidade,uf',
    `${cpf1},01310-100,1000,,Avenida Paulista,Bela Vista,São Paulo,SP`,
    `${cpf2},01310100,2000,,Rua Augusta,Consolação,São Paulo,SP`,
    '',
  ].join('\n');
  const csvFile = (name: string, content: string) => ({
    name, mimeType: 'text/csv', buffer: Buffer.from(content, 'utf8'),
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Cadastro de Pessoas' })).toBeVisible();
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Importar pessoas' })).toBeVisible();
  // Ordem das seções: sem pessoas, contatos está desabilitado.
  await expect(page.getByLabel(/Arquivo de contatos/)).toBeDisabled();
  await expect(page.getByLabel(/Arquivo de endereços/)).toBeDisabled();

  await page.getByLabel(/Arquivo de pessoas/).setInputFiles(csvFile('pessoas.csv', pessoasCsv));
  await expect(page.getByText('pessoas.csv', { exact: true })).toBeVisible();
  await expect(page.getByLabel(/Arquivo de contatos/)).toBeEnabled();
  await page.getByLabel(/Arquivo de contatos/).setInputFiles(csvFile('contatos.csv', contatosCsv));
  await expect(page.getByText('contatos.csv', { exact: true })).toBeVisible();
  await page.getByLabel(/Arquivo de endereços/).setInputFiles(csvFile('enderecos.csv', enderecosCsv));
  await expect(page.getByText('enderecos.csv', { exact: true })).toBeVisible();

  // Grade por pessoa: uma de cada vez, em ordem de linha.
  await page.getByRole('button', { name: 'Iniciar importação' }).click();
  await expect(page.getByText('Registro 1 de 2')).toBeVisible();
  await expect(page.getByLabel('Nome *', { exact: true })).toHaveValue(name1);
  // CEP na grade: só o clique consulta o ViaCEP; sair do campo preserva o que foi digitado.
  let cepHits = 0;
  let releaseCep = () => {};
  const cepGate = new Promise<void>((resolve) => { releaseCep = resolve; });
  await page.route('**/viacep.com.br/**', async (route) => {
    cepHits += 1;
    await cepGate;
    await route.fulfill({ json: { cep: '01310-100', logradouro: 'Avenida Paulista', bairro: 'Bela Vista', localidade: 'São Paulo', uf: 'SP' } });
  });
  const street = page.getByLabel('Logradouro do endereço 1');
  await street.fill('Rua Corrigida');
  await page.getByLabel('CEP do endereço 1', { exact: true }).fill('01310200');
  await page.getByLabel('Número do endereço 1').focus();
  await expect(street).toHaveValue('Rua Corrigida');
  expect(cepHits, 'sair do campo CEP não pode consultar').toBe(0);
  await page.getByRole('button', { name: 'Buscar CEP do endereço 1' }).click();
  // Durante a busca, o que ela preenche fica travado: nada digitado pode ser sobrescrito.
  for (const campo of ['Logradouro', 'Bairro', 'Cidade', 'UF']) {
    await expect(page.getByLabel(`${campo} do endereço 1`)).toBeDisabled();
  }
  await expect(page.getByRole('button', { name: 'Confirmar e próximo' })).toBeDisabled();
  releaseCep();
  await expect(street).toHaveValue('Avenida Paulista');
  await expect(street).toBeEnabled();
  expect(cepHits).toBe(1);
  // Erro: telefone incompleto é recusado no Confirmar, na própria grade, sem avançar.
  const contactPhone = page.getByLabel('Valor do contato 1');
  await contactPhone.fill('(11) 98');
  await page.getByRole('button', { name: 'Confirmar e próximo' }).click();
  await expect(page.locator('.import-wizard [role="alert"]')).toBeVisible();
  await expect(page.getByText('Registro 1 de 2')).toBeVisible();
  // Corrige na grade e confirma.
  await contactPhone.fill(phone);
  await page.getByRole('button', { name: 'Confirmar e próximo' }).click();
  await expect(page.getByText('Registro 2 de 2')).toBeVisible();
  await expect(page.getByLabel('Nome *', { exact: true })).toHaveValue(name2);
  await page.getByRole('button', { name: 'Confirmar e próximo' }).click();
  await expect(page.getByText('2 pessoas importadas, pendentes de conferência.')).toBeVisible();

  await page.getByRole('button', { name: 'Ir para a Conferência' }).click();
  await expect(page.getByRole('heading', { name: 'Conferência de importação' })).toBeVisible();
  // Filtra pelo checkbox de cada pessoa: a observação de duplicata de uma linha cita o nome da outra.
  const rowOf = (n: string) => page.locator('.conference-row').filter({ has: page.getByRole('checkbox', { name: `Selecionar ${n}` }) });
  const confRow1 = rowOf(name1);
  const confRow2 = rowOf(name2);
  await expect(confRow1).toBeVisible();
  await expect(confRow2).toBeVisible();
  await expect(confRow2).toContainText(/possível cadastro duplicado pelos registros:/);
  await expect(page.locator('.conference-row')).toHaveCount(2);

  // Abrir ficha da 1ª e salvar quita a pendência (servidor já faz); banner aparece na ficha.
  await confRow1.getByRole('button', { name: 'Abrir ficha' }).click();
  await expect(page.getByRole('heading', { name: 'Editar pessoa' })).toBeVisible();
  await expect(page.getByText('Cadastro importado, ainda não conferido — confira os dados e salve para concluir a revisão.')).toBeVisible();
  await saveButton(page).click();
  await expect(page.getByText('Alterações salvas com sucesso.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Conferência de importação' })).toBeVisible();
  await expect(rowOf(name1)).toHaveCount(0);
  await expect(confRow2).toBeVisible();

  // Checkbox na 2ª + marcar conferidos (modal de confirmação nomeando a quantidade).
  await confRow2.getByRole('checkbox', { name: new RegExp(name2) }).check();
  await page.getByRole('button', { name: 'Marcar selecionados como conferidos (1)' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Marcar 1 pessoa como conferidas?');
  await dialog.getByRole('button', { name: 'Marcar como conferidas', exact: true }).click();
  await expect(page.locator('.conference-row')).toHaveCount(0);

  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await expect(page.getByRole('button', { name: /Conferência de importação/ })).toHaveCount(0);

  // API: pessoas existem, pending=0, auditoria contém a conferência em lote.
  expect((await searchPersonsApi(request, 'ImportaUm')).total).toBe(1);
  const found2 = await searchPersonsApi(request, 'ImportaDois');
  expect(found2.total).toBe(1);
  const person2Id = found2.items[0].id as number;
  const pendingRes = await request.get('/api/import/pending');
  expect(pendingRes.ok()).toBeTruthy();
  expect(await pendingRes.json()).toEqual([]);
  const audit = await (await request.get('/api/audit')).json();
  expect(audit.some((r: any) => r.personId === person2Id && r.fieldName === 'Conferência de importação')).toBe(true);
  await expectClean(w);
});

test('18b. importação inválida: prévia nomeia linhas e confirmar não grava', async ({ request }) => {
  const nameBad = uName('ImportaInvalida');
  const nameNoAddr = uName('ImportaSemEndereco');
  const nameDupDb = uName('ImportaJaCadastrada');
  const existingName = uName('ImportaExistente');
  const goodBad = nextCpfDigits();
  // Checksum inválido: troca o último dígito verificador.
  const badCpf = `${goodBad.slice(0, 10)}${String((Number(goodBad[10]) + 1) % 10)}`;
  const cpfNoAddr = nextCpfDigits();
  const cpfOrphan = nextCpfDigits();
  const cpfExisting = nextCpfDigits();
  // Pessoa já existente no banco (via API): a prévia deve nomeá-la como bloqueio.
  await seedPerson(request, existingName, cpfExisting, [cellPayload], [addrPayload('1000')]);
  const pessoasCsv = [
    'nome,cpf,data_nascimento,informacoes_adicionais',
    `${nameBad},${badCpf},20/05/1990,checksum invalido`,
    `${nameNoAddr},${cpfNoAddr},20/05/1990,sem endereco`,
    `${nameDupDb},${cpfExisting},20/05/1990,cpf ja cadastrado`,
    '',
  ].join('\n');
  const contatosCsv = [
    'cpf,tipo,valor',
    `${badCpf},celular,(11) 98765-4321`,
    `${cpfNoAddr},celular,(11) 98765-4321`,
    `${cpfOrphan},celular,(11) 98765-4321`,
    `${cpfExisting},celular,(11) 98765-4321`,
    '',
  ].join('\n');
  const enderecosCsv = [
    'cpf,cep,numero,complemento,logradouro,bairro,cidade,uf',
    `${badCpf},01310100,1000,,Avenida Paulista,Bela Vista,São Paulo,SP`,
    `${cpfExisting},01310100,1000,,Avenida Paulista,Bela Vista,São Paulo,SP`,
    '',
  ].join('\n');
  const payload = { peopleCsv: pessoasCsv, contactsCsv: contatosCsv, addressesCsv: enderecosCsv };

  const previewRes = await request.post('/api/import/preview', { data: payload });
  expect(previewRes.ok(), `preview -> ${previewRes.status()}`).toBeTruthy();
  const preview = await previewRes.json();
  expect(preview.canImport).toBe(false);
  expect(preview.errors.length).toBeGreaterThanOrEqual(4);
  expect(preview.errors.every((e: any) => e.line >= 2)).toBe(true);
  // (a) Checksum inválido nomeado na prévia: fonte pessoas, campo cpf, linha real 2.
  expect(preview.errors.some((e: any) => e.source === 'pessoas' && e.field === 'cpf' && e.line === 2 && String(e.message).includes('CPF inválido'))).toBe(true);
  // (b) CPF já existente no banco nomeado na prévia (linha real 4), com o nome da pessoa existente.
  expect(preview.errors.some((e: any) => e.source === 'pessoas' && e.field === 'cpf' && e.line === 4 && String(e.message).includes(existingName) && String(e.message).includes('já cadastrada'))).toBe(true);
  expect(preview.errors.some((e: any) => e.source === 'contatos' && e.line >= 2 && String(e.message).includes('órfão'))).toBe(true);
  expect(preview.errors.some((e: any) => e.source === 'pessoas' && e.line >= 2 && String(e.message).includes('sem endereço'))).toBe(true);

  const confirmRes = await request.post('/api/import/confirm', { data: payload });
  expect(confirmRes.status()).toBe(400);
  expect((await searchPersonsApi(request, 'ImportaInvalida')).total).toBe(0);
  expect((await searchPersonsApi(request, 'ImportaSemEndereco')).total).toBe(0);
  expect((await searchPersonsApi(request, 'ImportaJaCadastrada')).total).toBe(0);
});

/* MT-02 (onda 2): lembretes de aniversário — servidor. Virada de ano e 29-fev
   são asseridos na MT-04, sobre este mesmo teste. */
test('19. lembretes: /api/birthdays janela padrão, ordenação, excluída fora, days inválido e seção na lista abre a ficha', async ({ page, request }) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const isoLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const inDays = (n: number) => { const d = new Date(today); d.setDate(d.getDate() + n); return d; };
  const birthYearsAgo = (target: Date, yearsAgo: number) => {
    const d = new Date(target);
    d.setFullYear(d.getFullYear() - yearsAgo);
    return isoLocal(d);
  };
  const seedBday = async (name: string, birthDate: string) => {
    const res = await request.post('/api/persons', {
      data: {
        name, cpf: nextCpfDigits(), birthDate, additionalInfo: 'aniversario teste 19',
        contacts: [cellPayload], addresses: [addrPayload('1000')],
      },
    });
    const body = await res.json().catch(() => ({}));
    expect(res.ok(), `seed aniversario ${name} -> ${res.status()} ${JSON.stringify(body)}`).toBeTruthy();
    return body;
  };
  const nameHoje = uName('BdayHoje');
  const name5 = uName('Bday5');
  const name40 = uName('Bday40');
  const nameDel = uName('BdayDel');
  await seedBday(nameHoje, birthYearsAgo(today, 30));
  await seedBday(name5, birthYearsAgo(inDays(5), 40));
  await seedBday(name40, birthYearsAgo(inDays(40), 35));
  const del = await seedBday(nameDel, birthYearsAgo(today, 30));
  const delRes = await request.delete(`/api/persons/${del.id}`);
  expect(delRes.ok(), `excluir pessoa do teste 19 -> ${delRes.status()}`).toBeTruthy();

  const defRes = await request.get('/api/birthdays');
  expect(defRes.ok(), `GET /api/birthdays -> ${defRes.status()}`).toBeTruthy();
  const def = await defRes.json();
  expect(def.days).toBe(30);
  const byName = (items: any[]) => Object.fromEntries(items.map((i) => [i.name, i]));
  const defByName = byName(def.items);
  expect(defByName[nameHoje]).toMatchObject({ nextBirthday: isoLocal(today), turningAge: 30, daysUntil: 0 });
  expect(defByName[name5]).toMatchObject({ nextBirthday: isoLocal(inDays(5)), turningAge: 40, daysUntil: 5 });
  expect(defByName[name40]).toBeUndefined();
  expect(def.items.findIndex((i: any) => i.name === nameHoje))
    .toBeLessThan(def.items.findIndex((i: any) => i.name === name5));

  const wide = await (await request.get('/api/birthdays?days=60')).json();
  expect(wide.days).toBe(60);
  expect(byName(wide.items)[name40]).toMatchObject({ daysUntil: 40, turningAge: 35 });
  expect(byName(wide.items)[nameDel]).toBeUndefined();

  for (const bad of ['days=abc', 'days=366']) {
    const badRes = await request.get(`/api/birthdays?${bad}`);
    expect(badRes.status(), `${bad} deve ser 400`).toBe(400);
    expect((await badRes.json()).message).toContain('days');
  }

  // MT-04: virada de ano (janeiro após dezembro), 29-fev e limites exatos da
  // janela — expectativas calculadas a partir de hoje, independentes da data.
  const expectedOccurrence = (bm: number, bd: number) => {
    const isLeap = (y: number) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    const occ = (y: number) => new Date(y, bm - 1, bm === 2 && bd === 29 && !isLeap(y) ? 28 : bd);
    let year = today.getFullYear();
    let date = occ(year);
    if (date.getTime() < today.getTime()) { year += 1; date = occ(year); }
    return { year, iso: isoLocal(date), daysUntil: Math.round((date.getTime() - today.getTime()) / 86400000) };
  };
  const nameVirada = uName('BdayViradaJan');
  await seedBday(nameVirada, '1990-01-10');
  const name29 = uName('Bday29Fev');
  await seedBday(name29, '2000-02-29');
  const wide365 = await (await request.get('/api/birthdays?days=365')).json();
  const wide365ByName = byName(wide365.items);
  const expJan = expectedOccurrence(1, 10);
  expect(wide365ByName[nameVirada]).toMatchObject({
    nextBirthday: expJan.iso, turningAge: expJan.year - 1990, daysUntil: expJan.daysUntil,
  });
  const exp29 = expectedOccurrence(2, 29);
  expect(wide365ByName[name29]).toMatchObject({
    nextBirthday: exp29.iso, turningAge: exp29.year - 2000, daysUntil: exp29.daysUntil,
  });
  // Regra MT-02: em ano não-bissexto, 29-fev ocorre em 28-fev.
  const y29Leap = exp29.year % 4 === 0 && (exp29.year % 100 !== 0 || exp29.year % 400 === 0);
  if (!y29Leap) expect(exp29.iso.endsWith('-02-28')).toBe(true);

  // Limites exatos: +30 dentro do padrão, +31 só com days=31; days=0 só hoje.
  const name30 = uName('Bday30');
  await seedBday(name30, birthYearsAgo(inDays(30), 28));
  const name31 = uName('Bday31');
  await seedBday(name31, birthYearsAgo(inDays(31), 28));
  const def2 = await (await request.get('/api/birthdays')).json();
  expect(byName(def2.items)[name30]).toMatchObject({ daysUntil: 30 });
  expect(byName(def2.items)[name31]).toBeUndefined();
  const d31 = await (await request.get('/api/birthdays?days=31')).json();
  expect(byName(d31.items)[name31]).toMatchObject({ daysUntil: 31 });
  const d0 = await (await request.get('/api/birthdays?days=0')).json();
  expect(d0.items.every((i: any) => i.daysUntil === 0)).toBe(true);
  expect(byName(d0.items)[nameHoje]).toMatchObject({ daysUntil: 0 });
  expect(byName(d0.items)[name5]).toBeUndefined();
  expect(byName(d0.items)[name30]).toBeUndefined();

  // MT-03 (UI): seção na tela de Pessoas lista a aniversariante de hoje e
  // clicar no item abre a ficha em edição.
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Aniversários próximos \(/ })).toBeVisible();
  await page.getByRole('button', { name: /^Ver todos \(/ }).click();
  const bdayItem = page.getByRole('button', { name: `Abrir ficha de ${nameHoje}` });
  await expect(bdayItem).toBeVisible();
  await expect(bdayItem).toContainText('completa 30 anos');
  await expect(bdayItem).toContainText('hoje');
  await bdayItem.click();
  await expect(page.getByRole('heading', { name: 'Editar pessoa' })).toBeVisible();
});

/* MT-05 (onda 2): anexos — servidor. Cascata/auditoria/UI entram na MT-06/07
   sobre este mesmo teste 20. */
test('20. anexos: upload, lista, download, remoção, limites, UI, cascata/auditoria e restore', async ({ request, page }) => {
  const nameA = uName('AnexoSrv');
  const a = await seedPerson(request, nameA, nextCpfDigits(), [cellPayload], [addrPayload('1000')]);
  const conteudo = 'conteudo do anexo 20';
  const b64 = Buffer.from(conteudo, 'utf8').toString('base64');

  const up = await request.post(`/api/persons/${a.id}/attachments`, {
    data: { fileName: 'nota.txt', contentType: 'text/plain', dataBase64: b64 },
  });
  expect(up.status(), `upload anexo -> ${up.status()}`).toBe(201);
  const att = await up.json();
  expect(att).toMatchObject({
    personId: a.id, fileName: 'nota.txt', contentType: 'text/plain',
    sizeBytes: Buffer.byteLength(conteudo, 'utf8'),
  });
  expect(att.id).toBeTruthy();
  expect(att.createdAt).toBeTruthy();

  // Nome com caminho é reduzido ao basename (anti-traversal no nome original).
  const up2 = await request.post(`/api/persons/${a.id}/attachments`, {
    data: { fileName: '../../evil.txt', dataBase64: b64 },
  });
  expect(up2.status()).toBe(201);
  expect((await up2.json()).fileName).toBe('evil.txt');

  const list1 = await (await request.get(`/api/persons/${a.id}/attachments`)).json();
  expect(list1.items.map((i: any) => i.fileName)).toEqual(expect.arrayContaining(['nota.txt', 'evil.txt']));

  const dl = await request.get(`/api/attachments/${att.id}/download`);
  expect(dl.ok(), `download anexo -> ${dl.status()}`).toBeTruthy();
  expect(await dl.text()).toBe(conteudo);
  expect(dl.headers()['content-disposition']).toContain('nota.txt');
  expect(dl.headers()['content-type']).toContain('text/plain');

  // Inválidos/limites: base64 quebrado, vazio, >2 MiB e pessoa inexistente.
  const badB64 = await request.post(`/api/persons/${a.id}/attachments`, {
    data: { fileName: 'x.txt', dataBase64: '!!!nao-e-base64' },
  });
  expect(badB64.status()).toBe(400);
  const empty = await request.post(`/api/persons/${a.id}/attachments`, {
    data: { fileName: 'x.txt', dataBase64: '' },
  });
  expect(empty.status()).toBe(400);
  const big = Buffer.alloc(2 * 1024 * 1024 + 1, 97).toString('base64');
  const upBig = await request.post(`/api/persons/${a.id}/attachments`, {
    data: { fileName: 'grande.bin', dataBase64: big },
  });
  expect(upBig.status()).toBe(400);
  expect((await upBig.json()).message).toContain('limite');
  const noPerson = await request.post('/api/persons/999999/attachments', {
    data: { fileName: 'x.txt', dataBase64: b64 },
  });
  expect(noPerson.status()).toBe(404);

  const del = await request.delete(`/api/attachments/${att.id}`);
  expect(del.ok(), `remover anexo -> ${del.status()}`).toBeTruthy();
  expect((await del.json()).removed).toBe(true);
  const list2 = await (await request.get(`/api/persons/${a.id}/attachments`)).json();
  expect(list2.items.some((i: any) => i.id === att.id)).toBe(false);
  expect((await request.get(`/api/attachments/${att.id}/download`)).status()).toBe(404);
  expect((await request.delete(`/api/attachments/${att.id}`)).status()).toBe(404);

  // MT-06 (UI): seção de anexos na ficha — upload via input, lista com nome/tamanho/data,
  // download(remove) com confirmação. Person a continua ativa.
  await openEditByName(page, nameA);
  await expect(page.getByRole('heading', { name: 'Anexos' })).toBeVisible();
  const fileInput = page.getByLabel('Adicionar anexo');
  await fileInput.setInputFiles({ name: 'ui-nota.txt', mimeType: 'text/plain', buffer: Buffer.from('ui conteudo') });
  await expect(page.locator('.attachment-item', { hasText: 'ui-nota.txt' })).toBeVisible();
  await expect(page.locator('.attachment-item', { hasText: 'ui-nota.txt' })).toContainText('11 B');
  await page.getByRole('button', { name: 'Remover ui-nota.txt' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar anexo' }).click();
  await expect(page.locator('.attachment-item', { hasText: 'ui-nota.txt' })).toHaveCount(0);

  // MT-07 (cascata/auditoria/restore): pessoa nova com anexo via API.
  const nameC = uName('AnexoCascata');
  const c = await seedPerson(request, nameC, nextCpfDigits(), [cellPayload], [addrPayload('1000')]);
  const conteudoC = 'conteudo cascata anexo 20';
  const upC = await request.post(`/api/persons/${c.id}/attachments`, {
    data: { fileName: 'cascata.txt', contentType: 'text/plain', dataBase64: Buffer.from(conteudoC, 'utf8').toString('base64') },
  });
  expect(upC.status(), `upload cascata -> ${upC.status()}`).toBe(201);
  const attC = await upC.json();
  expect(attC.fileName).toBe('cascata.txt');

  // Auditoria do upload (Insert/Arquivo) e download íntegro antes de excluir.
  let audit = await (await request.get('/api/audit')).json();
  const attAudit = (rows: any[], recordId: number) =>
    rows.filter((r: any) => r.tableName === 'PersonAttachments' && r.recordId === recordId);
  expect(attAudit(audit, attC.id).some((r: any) =>
    r.operation === 'Insert' && r.fieldName === 'Arquivo' && r.newValue === 'cascata.txt' && r.personId === c.id)).toBe(true);
  // Remoção individual anterior (nota.txt) também auditou com o nome antigo.
  expect(attAudit(audit, att.id).some((r: any) =>
    r.operation === 'Delete' && r.origin === 'Individual' && r.fieldName === 'Arquivo' && r.oldValue === 'nota.txt')).toBe(true);
  expect(await (await request.get(`/api/attachments/${attC.id}/download`)).text()).toBe(conteudoC);

  // Soft delete da pessoa: anexo some da lista/download, entra na prévia do restore total.
  const delPerson = await request.delete(`/api/persons/${c.id}`);
  expect(delPerson.ok(), `excluir pessoa -> ${delPerson.status()}`).toBeTruthy();
  expect((await request.get(`/api/persons/${c.id}/attachments`)).status()).toBe(404);
  expect((await request.get(`/api/attachments/${attC.id}/download`)).status()).toBe(404);
  const restores = await (await request.get('/api/restores/persons')).json();
  const restoreEntry = restores.find((p: any) => p.id === c.id);
  expect(restoreEntry).toBeTruthy();
  expect((restoreEntry.cascadeItems ?? []).map((i: any) => i.label)).toContain('Anexo: cascata.txt');
  audit = await (await request.get('/api/audit')).json();
  expect(attAudit(audit, attC.id).some((r: any) =>
    r.operation === 'Delete' && r.origin === 'Cascade' && r.fieldName === 'IsDeleted')).toBe(true);

  // Restore total: mesma linha volta e o arquivo (preservado) baixa com o mesmo conteúdo.
  const restored = await request.post(`/api/persons/${c.id}/restore-total`);
  expect(restored.ok(), `restore-total -> ${restored.status()}`).toBeTruthy();
  const listC = await (await request.get(`/api/persons/${c.id}/attachments`)).json();
  expect(listC.items.map((i: any) => i.id)).toContain(attC.id);
  expect(listC.items.map((i: any) => i.fileName)).toContain('cascata.txt');
  expect(await (await request.get(`/api/attachments/${attC.id}/download`)).text()).toBe(conteudoC);
  audit = await (await request.get('/api/audit')).json();
  expect(attAudit(audit, attC.id).some((r: any) =>
    r.operation === 'Restore' && r.origin === 'Cascade' && r.fieldName === 'IsDeleted')).toBe(true);
});

/* MT-09 (servidor): fusão base — endpoint POST /api/merge (contatos/endereços movem com dedup, perdedor em Merge) */
test('21a. fusão base (servidor): endpoint /api/merge com dedup de contatos/endereços e Merge no perdedor', async ({ request }) => {

  const RUN = String(Date.now()).slice(-6);

  const BIRTH = '1990-05-20';




  const nameA = uName('FusaoA');

  const nameB = uName('FusaoB');

  const cpfA = nextCpfDigits();

  const cpfB = nextCpfDigits();



  const cellPayload = { type: 'CellPhone', value: CELL, digitsValue: CELL };



  async function createPersonViaApi(name: string, cpfDigits: string): Promise<any> {

    const res = await request.post('/api/persons', {

      data: { name, cpf: cpfDigits, birthDate: BIRTH, additionalInfo: 'x', 

        contacts: [{ type: 'CellPhone', value: CELL, digitsValue: CELL }],

        addresses: [{ zipCode: '01310100', street: 'Avenida Paulista', number: '1000', 
          complement: '', neighborhood: 'Bela Vista', city: 'Sao Paulo', state: 'SP' }]
      }
    });

    expect(res.ok(), `seed ${name} -> ${res.status()}`).toBeTruthy();

    const body = await res.json().catch(() => ({}));

    return { id: body.id ?? body.id, name: body.name ?? name };

  }



  const { id: aId, name: aName } = await createPersonViaApi(nameA, cpfA);

  const { id: bId, name: bName } = await createPersonViaApi(nameB, cpfB);



  const mergeRes = await request.post('/api/merge', { data: { survivorId: aId, loserId: bId } });

  expect(mergeRes.ok(), `merge endpoint -> ${mergeRes.status()}`).toBeTruthy();

  expect(mergeRes.status()).toBe(201);

  const mergeBody = await mergeRes.json();

  expect(mergeBody.message).toBe('Fusão concluída com sucesso.');



  const getB = await request.get(`/api/persons/${bId}`);

  expect(getB.status()).toBe(404);



  const detailA = await (await request.get(`/api/persons/${aId}`)).json();

  expect(detailA.contacts?.length).toBe(1);

  expect(detailA.addresses?.length).toBe(1);



  const newCpfCheck = await request.post('/api/persons', { 

    data: { name: 'TestaCPF', cpf: cpfB, birthDate: BIRTH, additionalInfo: 'x', 

      contacts: [{ type: 'Email', value: 'testacpf@exemplo.com' }], addresses: [{ zipCode: '01310100', street: 'Avenida Paulista', number: '1000', complement: '', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP' }] } 

  });

  expect(newCpfCheck.status(), await newCpfCheck.text()).toBe(409);



  let audit = await (await request.get('/api/audit')).json();

  const personsMerge = audit.filter((r: any) => 

    r.tableName === 'Persons' && r.origin === 'Merge' && r.operation === 'Delete' && r.personId === bId

  );

  expect(personsMerge).toHaveLength(1);



  const contactsMerge = audit.filter((r: any) => 

    r.tableName === 'Contacts' && r.origin === 'Merge' && r.operation === 'Delete' && r.personId === bId

  );

  expect(contactsMerge).toHaveLength(1);



  const addressesMerge = audit.filter((r: any) => 

    r.tableName === 'Addresses' && r.origin === 'Merge' && r.operation === 'Delete' && r.personId === bId

  );

  expect(addressesMerge).toHaveLength(1);



  console.log('MT-09 done');

});


/* MT-09 (servidor): fusão base — endpoint POST /api/merge (contatos/endereços movem com dedup, perdedor em Merge) */
test('21. fusão base (servidor): endpoint /api/merge com dedup de contatos/endereços e Merge no perdedor', async ({ request }) => {
  const RUN = String(Date.now()).slice(-6);
  const BIRTH = '1990-05-20';

  const nameA = uName('FusaoA');
  const nameB = uName('FusaoB');
  const cpfA = nextCpfDigits();
  const cpfB = nextCpfDigits();
  const CELL = '11987654321';

  // Seed person A via API
  const resA = await request.post('/api/persons', {
    data: { name: nameA, cpf: cpfA, birthDate: BIRTH, additionalInfo: 'x',
      contacts: [{ type: 'CellPhone', value: CELL, digitsValue: CELL }],
      addresses: [{ zipCode: '01310100', street: 'Avenida Paulista', number: '1000',
        complement: '', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP' }]
    }
  });
  expect(resA.ok(), `seed A -> ${resA.status()}`).toBeTruthy();
  const bodyA = await resA.json().catch(() => ({}));
  const aId = bodyA.id ?? 0;

  // Seed person B via API (identical cell + address → dedup)
  const resB = await request.post('/api/persons', {
    data: { name: nameB, cpf: cpfB, birthDate: BIRTH, additionalInfo: 'x',
      contacts: [{ type: 'CellPhone', value: CELL, digitsValue: CELL }],
      addresses: [{ zipCode: '01310100', street: 'Avenida Paulista', number: '1000',
        complement: '', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP' }]
    }
  });
  expect(resB.ok(), `seed B -> ${resB.status()}`).toBeTruthy();
  const bodyB = await resB.json().catch(() => ({}));
  const bId = bodyB.id ?? 0;

  // Merge: sobrevivente A, perdedora B
  const mergeRes = await request.post('/api/merge', { data: { survivorId: aId, loserId: bId } });
  expect(mergeRes.ok(), `merge endpoint -> ${mergeRes.status()}`).toBeTruthy();
  expect(mergeRes.status()).toBe(201);
  const mergeBody = await mergeRes.json();
  expect(mergeBody.message).toBe('Fusão concluída com sucesso.');

  // B deve ter sido soft-deleted (GET ativa devolve 404)
  const getB = await request.get(`/api/persons/${bId}`);
  expect(getB.status()).toBe(404);

  // A deve manter seus contatos/endereços (o duplicato de B é soft-deletado)
  const detailA = await (await request.get(`/api/persons/${aId}`)).json();
  expect(detailA.contacts?.length).toBe(1);
  expect(detailA.addresses?.length).toBe(1);

  // CPF de B deve ser reservado: criar pessoa com cpfB deve falhar 409
  const newCpfCheck = await request.post('/api/persons', {
    data: { name: 'TestaCPF', cpf: cpfB, birthDate: BIRTH, additionalInfo: 'x',
      contacts: [{ type: 'Email', value: 'testacpf@exemplo.com' }], addresses: [{ zipCode: '01310100', street: 'Avenida Paulista', number: '1000', complement: '', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP' }] }
  });
  expect(newCpfCheck.status(), await newCpfCheck.text()).toBe(409);

  // Auditoria: operação Delete com origin Merge para B
  let audit = await (await request.get('/api/audit')).json();
  const personsMerge = audit.filter((r: any) =>
    r.tableName === 'Persons' && r.origin === 'Merge' && r.operation === 'Delete' && r.personId === bId
  );
  expect(personsMerge).toHaveLength(1);

  const contactsMerge = audit.filter((r: any) =>
    r.tableName === 'Contacts' && r.origin === 'Merge' && r.operation === 'Delete' && r.personId === bId
  );
  expect(contactsMerge).toHaveLength(1);

  const addressesMerge = audit.filter((r: any) =>
    r.tableName === 'Addresses' && r.origin === 'Merge' && r.operation === 'Delete' && r.personId === bId
  );
  expect(addressesMerge).toHaveLength(1);

  console.log('MT-09 done');
});

/* IMP-060: a fusão leva vínculos (sem duplicar par) e anexos (registro + arquivo). */
test('22. fusão (servidor): vínculos e anexos passam para a pessoa mantida', async ({ request }) => {
  const mk = (tag: string, n: string) => seedPerson(request, uName(tag), nextCpfDigits(), [cellPayload], [addrPayload(n)]);
  const a = await mk('FusVincA', '2201');
  const b = await mk('FusVincB', '2202');
  const x = await mk('FusVincX', '2203');
  const y = await mk('FusVincY', '2204');
  const setLinks = async (p: any, links: any[]) => {
    const d = await getPersonApi(request, p.id);
    const res = await request.put(`/api/persons/${p.id}`, { data: {
      name: d.name, cpf: d.cpf, birthDate: d.birthDate, additionalInfo: d.additionalInfo, contacts: d.contacts, addresses: d.addresses, links,
    } });
    expect(res.ok(), await res.text()).toBeTruthy();
  };
  await setLinks(a, [{ otherPersonId: x.id, type: 'spouse', observation: 'de A' }]);
  await setLinks(b, [
    { otherPersonId: a.id, type: 'parent', observation: '' },
    { otherPersonId: x.id, type: 'parent', observation: 'de B' },
    { otherPersonId: y.id, type: 'parent', observation: 'so de B' },
  ]);
  const up = await request.post(`/api/persons/${b.id}/attachments`, {
    data: { fileName: 'fusao.txt', contentType: 'text/plain', dataBase64: Buffer.from('conteudo da fusao').toString('base64') },
  });
  expect(up.status()).toBe(201);
  const att = await up.json();

  const merged = await request.post('/api/merge', { data: { survivorId: a.id, loserId: b.id } });
  expect(merged.status(), await merged.text()).toBe(201);

  const links = (await getPersonApi(request, a.id)).links;
  expect(links.map((l: any) => [l.otherPersonId, l.type, l.observation]).sort()).toEqual(
    [[x.id, 'spouse', 'de A'], [y.id, 'parent', 'so de B']].sort());
  const ofX = (await getPersonApi(request, x.id)).links;
  expect(ofX).toHaveLength(1);
  expect(ofX[0]).toMatchObject({ otherPersonId: a.id, type: 'spouse' });
  const ofY = (await getPersonApi(request, y.id)).links;
  expect(ofY).toHaveLength(1);
  expect(ofY[0]).toMatchObject({ otherPersonId: a.id, type: 'child', observation: 'so de B' });
  // PairKey recalculada: novo vínculo A–Y é recusado como duplicado.
  const d = await getPersonApi(request, a.id);
  const dup = await request.put(`/api/persons/${a.id}`, { data: {
    name: d.name, cpf: d.cpf, birthDate: d.birthDate, additionalInfo: d.additionalInfo, contacts: d.contacts, addresses: d.addresses,
    links: [...d.links, { otherPersonId: y.id, type: 'spouse', observation: '' }],
  } });
  expect(dup.status()).toBe(400);

  const list = await (await request.get(`/api/persons/${a.id}/attachments`)).json();
  expect(list.items.map((i: any) => i.id)).toEqual([att.id]);
  const dl = await request.get(`/api/attachments/${att.id}/download`);
  expect(dl.ok(), `download -> ${dl.status()}`).toBeTruthy();
  expect(await dl.text()).toBe('conteudo da fusao');

  const audit = await (await request.get('/api/audit')).json();
  const ofB = audit.filter((r: any) => r.personId === b.id);
  expect(ofB.filter((r: any) => r.tableName === 'PersonLinks' && r.operation === 'Delete' && r.origin === 'Merge')).toHaveLength(2);
  expect(ofB.some((r: any) => r.tableName === 'PersonLinks' && r.operation === 'Update' && r.fieldName === 'Pessoa')).toBe(true);
  expect(ofB.some((r: any) => r.tableName === 'PersonAttachments' && r.operation === 'Update' && r.fieldName === 'Pessoa')).toBe(true);
  // A excluída continua restaurável, sem quebrar os vínculos atuais.
  expect((await request.post(`/api/persons/${b.id}/restore-total`)).ok()).toBeTruthy();
  expect((await getPersonApi(request, a.id)).links).toHaveLength(2);
});

/* IMP-061: tela de fusão na ficha. */
test('23. fusão (tela): busca, bloqueio com alterações, modal, erro, clique duplo e sucesso', async ({ page, request }) => {
  const w = watch(page);
  const nameA = uName('FusTelaManter');
  const nameB = uName('FusTelaExcluir');
  const cpfB = nextCpfDigits();
  const a = await seedPerson(request, nameA, nextCpfDigits(), [cellPayload], [addrPayload('2301')]);
  const b = await seedPerson(request, nameB, cpfB, [{ type: 'Email', value: 'fusao23@exemplo.com' }], [addrPayload('2302')]);
  let puts = 0;
  let merges = 0;
  page.on('request', (r) => {
    if (r.method() === 'PUT') puts += 1;
    if (r.url().endsWith('/api/merge')) merges += 1;
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Cadastro de Pessoas' })).toBeVisible();
  await page.getByRole('button', { name: 'Nova pessoa' }).click();
  await expect(page.getByRole('heading', { name: 'Fundir com outra pessoa' })).toHaveCount(0);
  await page.goto('/');
  await searchInput(page).fill('FusTelaManter');
  await rowByName(page, nameA).getByRole('button', { name: /^Editar/ }).click();
  await expect(page.getByRole('heading', { name: 'Fundir com outra pessoa' })).toBeVisible();

  const merge = page.getByRole('button', { name: 'Fundir pessoas', exact: true });
  const search = page.getByLabel('Pessoa duplicada');
  await expect(merge).toBeDisabled();
  await expect(search).not.toBeFocused();
  await search.fill('FusTela');
  const results = page.locator('.link-picker-results button');
  await expect(results.filter({ hasText: nameB })).toBeVisible();
  await expect(results.filter({ hasText: nameA })).toHaveCount(0);
  await search.press('Enter');
  await page.waitForTimeout(300);
  expect(puts, 'Enter na busca não salva a pessoa').toBe(0);
  await results.filter({ hasText: nameB }).click();
  // O foco acompanha a troca entre a busca e a pessoa escolhida.
  const another = page.getByRole('button', { name: 'Escolher outra' });
  await expect(another).toBeFocused();
  await another.press('Enter');
  await expect(search).toBeFocused();
  await search.fill('FusTela');
  await results.filter({ hasText: nameB }).click();
  await expect(another).toBeFocused();
  await expect(merge).toBeEnabled();

  // Alterações não salvas bloqueiam a fusão.
  await nomeInput(page).fill(`${nameA} x`);
  await expect(merge).toBeDisabled();
  await expect(page.getByText('Salve ou descarte as alterações antes de fundir.')).toBeVisible();
  await nomeInput(page).fill(nameA);
  await expect(merge).toBeEnabled();

  // Cancelar não funde; Ctrl+Enter com o modal aberto não salva.
  const dialog = page.getByRole('dialog');
  await merge.click();
  await expect(dialog.getByRole('heading', { name: 'Fundir pessoas?' })).toBeVisible();
  await expect(dialog).toContainText(nameA);
  await expect(dialog).toContainText(nameB);
  await expect(dialog).toContainText(formatCpf(cpfB));
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  expect(puts, 'Ctrl+Enter com o modal aberto não salva').toBe(0);
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toHaveCount(0);
  expect(merges).toBe(0);

  // Erro do servidor fica no modal.
  await page.route('**/api/merge', (route) => route.fulfill({ status: 500, json: { message: 'Falha simulada.' } }), { times: 1 });
  await merge.click();
  await dialog.getByRole('button', { name: 'Fundir', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Falha simulada.');

  // Resposta lenta: um clique duplo dispara uma fusão; Esc não fecha.
  let release = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/merge', async (route) => { await gate; await route.continue(); });
  merges = 0;
  await dialog.getByRole('button', { name: 'Fundir', exact: true }).dblclick();
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  release();
  await expect(page.getByText('Pessoas fundidas com sucesso.')).toBeVisible();
  expect(merges).toBe(1);
  await expect(page.getByText('Alterações salvas com sucesso.')).toHaveCount(0);
  await expect(dialog).toHaveCount(0);

  // Volta à lista, sem a pessoa excluída.
  await expect(searchInput(page)).toBeVisible();
  await searchInput(page).fill('FusTela');
  await expect(rowByName(page, nameA)).toBeVisible();
  await expect(rowByName(page, nameB)).toHaveCount(0);
  expect((await request.get(`/api/persons/${b.id}`)).status()).toBe(404);
  expect((await getPersonApi(request, a.id)).contacts).toHaveLength(2);
  await expectClean(w);
});

test('24. importação: contatos e endereços sem pessoa aparecem como aviso, sem travar', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('Orfaos');
  const cpf = nextCpfDigits();
  const solto = nextCpfDigits();
  const pessoas = `nome,cpf,data_nascimento,informacoes_adicionais\n${name},${cpf},1990-05-20,\n`;
  const contatos = ['cpf,tipo,valor', `${cpf},celular,(11) 98765-4321`, `${formatCpf(solto)},celular,(11) 98765-4321`, ',outro,"sem\ncpf"',
    ...Array.from({ length: 51 }, () => `${solto},outro,x`), ''].join('\n');
  const enderecos = `cpf,cep,numero,complemento,logradouro,bairro,cidade,uf\n${cpf},01310100,10,,Avenida Paulista,Bela Vista,São Paulo,SP\n${solto},01310100,1,,Rua A,Centro,São Paulo,SP\n`;
  const soPessoa = (csv: string) => csv.split('\n').slice(0, 2).join('\n') + '\n';
  const file = (n: string, content: string) => ({ name: n, mimeType: 'text/csv', buffer: Buffer.from(content, 'utf8') });
  /* Sair no meio da conferência agora pede confirmação do navegador. */
  page.removeAllListeners('dialog');
  page.on('dialog', (d) => void d.accept());
  const start = async (c: string, e: string) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    await page.getByLabel(/Arquivo de pessoas/).setInputFiles(file('pessoas.csv', pessoas));
    await page.getByLabel(/Arquivo de contatos/).setInputFiles(file('contatos.csv', c));
    await page.getByLabel(/Arquivo de endereços/).setInputFiles(file('enderecos.csv', e));
    const reply = page.waitForResponse('**/orphans');
    await page.getByRole('button', { name: 'Iniciar importação' }).click();
    await expect(page.getByText('Registro 1 de 1')).toBeVisible();
    return (await reply).url();
  };
  const notice = page.locator('.import-orphans');
  const group = (title: string) => notice.locator('div').filter({ has: page.getByRole('heading', { name: title, includeHidden: true }) });
  const inContacts = group('Arquivo de contatos');

  // Sem órfãos: nenhum aviso.
  await start(soPessoa(contatos), soPessoa(enderecos));
  await page.waitForTimeout(200);
  await expect(notice).toHaveCount(0);

  // Com órfãos: totais, linhas físicas e CPF; a pessoa segue importável.
  const url = await start(contatos, enderecos);
  await expect(notice.locator('summary')).toContainText('53 contatos e 1 endereço sem pessoa correspondente não serão importados.');
  await expect(inContacts.getByText('Linha 3 —')).toBeHidden();
  await notice.locator('summary').click();
  await expect(inContacts.getByText(`Linha 3 — CPF ${formatCpf(solto)}`, { exact: true })).toBeVisible();
  await expect(inContacts.getByText('Linha 4 — sem CPF', { exact: true })).toBeVisible();
  await expect(inContacts.getByText('Linha 6 —')).toBeVisible();
  await expect(inContacts.getByText('Linha 5 —')).toHaveCount(0);
  await expect(inContacts.getByText('e mais 3', { exact: true })).toBeVisible();
  await expect(group('Arquivo de endereços').getByRole('listitem')).toHaveText([`Linha 3 — CPF ${formatCpf(solto)}`]);
  await page.getByRole('button', { name: 'Confirmar e próximo' }).click();
  await expect(page.getByText('1 pessoa importada, pendente de conferência.')).toBeVisible();
  await expect(notice).toBeVisible();

  // Rota: sessão inválida ou inexistente.
  expect((await request.get(url.replace(/sessions\/[^/]+/, 'sessions/xx'))).status()).toBe(400);
  expect((await request.get(url.replace(/sessions\/[^/]+/, 'sessions/20200101-000000-abcd'))).status()).toBe(404);
  await expectClean(w);

  // Falha na verificação avisa, mas não impede a importação.
  await page.route('**/orphans', (route) => route.fulfill({ status: 500, json: { message: 'x' } }));
  await start(soPessoa(contatos), enderecos);
  await expect(page.getByRole('alert')).toContainText('Não foi possível verificar');
  await expect(page.getByRole('button', { name: 'Confirmar e próximo' })).toBeEnabled();
});

/* IMP-064: vínculo só fica ativo com as duas pessoas ativas; a última a ser restaurada o traz de volta. */
test('25. restaurar total: vínculo com pessoa ainda excluída espera por ela e não se perde', async ({ request }) => {
  const mk = (tag: string, n: string) => seedPerson(request, uName(tag), nextCpfDigits(), [cellPayload], [addrPayload(n)]);
  const x = await mk('RestVincX', '2501');
  const y = await mk('RestVincY', '2502');
  const z = await mk('RestVincZ', '2503');
  const save = async (id: number, links: any[]) => {
    const d = await getPersonApi(request, id);
    const res = await request.put(`/api/persons/${id}`, { data: {
      name: d.name, cpf: d.cpf, birthDate: d.birthDate, additionalInfo: d.additionalInfo, contacts: d.contacts, addresses: d.addresses, links,
    } });
    expect(res.ok(), await res.text()).toBeTruthy();
  };
  const del = async (id: number) => expect((await request.delete(`/api/persons/${id}`)).ok()).toBeTruthy();
  const restore = async (id: number) => {
    const res = await request.post(`/api/persons/${id}/restore-total`);
    expect(res.ok(), await res.text()).toBeTruthy();
  };
  const linksOf = async (id: number) => (await getPersonApi(request, id)).links;
  const previewLinks = async (id: number) => {
    const p = (await (await request.get('/api/restores/persons')).json()).find((r: any) => r.id === id);
    return p.cascadeItems.filter((i: any) => i.label.startsWith('Vínculo:')).length;
  };
  const bothLinked = async () => {
    expect(await linksOf(x.id)).toMatchObject([{ otherPersonId: y.id, type: 'parent', observation: 'obs 25' }]);
    expect(await linksOf(y.id)).toMatchObject([{ otherPersonId: x.id, type: 'child', observation: 'obs 25' }]);
  };
  await save(x.id, [{ otherPersonId: y.id, type: 'parent', observation: 'obs 25' }]);

  // X sai antes de Y. A prévia de X não promete o vínculo; salvar X não pode apagá-lo.
  await del(x.id);
  expect(await previewLinks(x.id)).toBe(1);
  await del(y.id);
  expect(await previewLinks(x.id)).toBe(0);
  await restore(x.id);
  expect(await linksOf(x.id)).toEqual([]);
  await save(x.id, []);
  expect(await previewLinks(y.id)).toBe(1);
  await restore(y.id);
  await bothLinked();

  // X volta e sai de novo antes de Y voltar: o vínculo passa de um para o outro.
  await del(x.id);
  await del(y.id);
  await restore(x.id);
  await del(x.id);
  await restore(y.id);
  expect(await linksOf(y.id)).toEqual([]);
  await restore(x.id);
  await bothLinked();

  // Y foi fundida em outra pessoa enquanto X estava excluída.
  await del(x.id);
  const merge = await request.post('/api/merge', { data: { survivorId: z.id, loserId: y.id } });
  expect(merge.ok(), await merge.text()).toBeTruthy();
  await restore(x.id);
  await save(x.id, []);
  await restore(y.id);
  await bothLinked();
});

/* ================= Front (critique 2026-12-19), onda 1 ================= */

async function inViewport(page: Page, loc: Locator): Promise<boolean> {
  const b = await loc.boundingBox();
  const v = page.viewportSize()!;
  return !!b && b.y >= 0 && b.y + b.height <= v.height;
}

test('26. importação (tela): foco acompanha cada registro, erro visível, saída confirmada e resumo', async ({ page }) => {
  const w = watch(page);
  const cpfs = [nextCpfDigits(), nextCpfDigits(), nextCpfDigits()];
  const csv = (name: string, head: string, rows: string[]) => ({ name, mimeType: 'text/csv', buffer: Buffer.from([head, ...rows, ''].join('\n'), 'utf8') });
  const start = async () => {
    await page.getByRole('button', { name: 'Importar', exact: true }).press('Enter');
    await expect(page.getByRole('heading', { name: 'Importar pessoas' })).toBeFocused();
    await page.getByLabel(/Arquivo de pessoas/).setInputFiles(csv('pessoas.csv', 'nome,cpf,data_nascimento,informacoes_adicionais', cpfs.map((c, i) => `${uName(`ImpTela${i}`)},${c},1990-05-20,`)));
    await page.getByLabel(/Arquivo de contatos/).setInputFiles(csv('contatos.csv', 'cpf,tipo,valor', cpfs.map((c) => `${c},celular,(11) 98765-4321`)));
    await page.getByLabel(/Arquivo de endereços/).setInputFiles(csv('enderecos.csv', 'cpf,cep,numero,complemento,logradouro,bairro,cidade,uf', cpfs.map((c) => `${c},01310100,10,,Avenida Paulista,Bela Vista,São Paulo,SP`)));
    await page.getByRole('button', { name: 'Iniciar importação' }).click();
  };
  const summary = page.locator('.import-summary');
  const onRecord = async (n: number) => {
    await expect(summary).toHaveText(`Registro ${n} de 3`);
    await expect(summary).toBeFocused();
    await expect.poll(() => inViewport(page, summary)).toBe(true);
  };
  const cpf = page.locator('#imp-cpf');
  const name = page.locator('#imp-name');
  const confirm = page.getByRole('button', { name: /^Confirmar e próximo/ });
  await page.goto('/');
  await start();
  await onRecord(1);

  // Erro: foco e rolagem vão até a mensagem.
  await cpf.fill('123');
  await confirm.click();
  const alert = page.getByRole('alert');
  await expect(alert).toBeFocused();
  await expect.poll(() => inViewport(page, alert)).toBe(true);

  // Ctrl+Enter confirma, e o próximo registro recebe o foco no topo.
  await cpf.fill(cpfs[0]);
  await name.press('Control+Enter');
  await onRecord(2);
  await page.getByRole('button', { name: 'Pular' }).click();
  await onRecord(3);

  // Sair pede confirmação e não perde a edição.
  let confirms = 0;
  page.on('request', (q) => { if (q.method() === 'POST' && /\/confirm/.test(q.url())) confirms += 1; });
  await name.fill(uName('ImpTelaEditado'));
  const back = page.getByRole('button', { name: 'Voltar', exact: true });
  await back.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Sair da importação?' })).toBeVisible();
  await expect(dialog).toContainText('1 pessoa já foi gravada');
  await expect(dialog.getByRole('button', { name: 'Continuar importação' })).toBeFocused();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  expect(confirms, 'Ctrl+Enter no modal não grava o registro').toBe(0);
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: 'Continuar importação' }).click();
  await expect(dialog).toHaveCount(0);
  await back.click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(back).toBeFocused();
  await expect(name).toHaveValue(uName('ImpTelaEditado'));
  await confirm.click();
  await expect(summary).toHaveText('2 pessoas importadas, pendentes de conferência.');
  await expect(summary).toBeFocused();
  await expect(page.getByText('1 pessoa pulada: linha 3.')).toBeVisible();

  await page.getByRole('button', { name: 'Voltar às Pessoas' }).click();
  await start();
  await onRecord(1);
  await back.click();
  await expect(dialog).toContainText('Nenhuma pessoa foi gravada');
  await dialog.getByRole('button', { name: 'Sair da importação' }).click();
  await expect(page.getByRole('button', { name: 'Nova pessoa' })).toBeVisible();
  // O 400 é o CPF inválido digitado de propósito.
  await expectClean(w);
});

test('27. lista e avisos: aniversários recolhidos, busca livre e aviso sem cobrir Salvar', async ({ page, request }) => {
  const now = new Date();
  const md = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  for (let i = 0; i < 5; i++) {
    const res = await request.post('/api/persons', { data: { ...seedPayload(uName(`Aniv${i}`), nextCpfDigits(), [cellPayload], [addrPayload(`27${i}`)]), birthDate: `1992-${md}` } });
    expect(res.ok(), await res.text()).toBeTruthy();
  }
  await page.goto('/');
  const section = page.locator('.birthdays');
  const items = section.getByRole('listitem');
  await expect(items).toHaveCount(0);
  const total = Number((await section.getByRole('heading').textContent())!.match(/\((\d+)\)/)![1]);
  expect(total).toBeGreaterThanOrEqual(5);
  const more = section.getByRole('button', { name: `Ver todos (${total})` });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await more.click();
  await expect(items).toHaveCount(total);
  await section.getByRole('button', { name: 'Ver menos' }).click();
  await expect(items).toHaveCount(0);
  await more.click();
  expect(await items.first().evaluate((e) => getComputedStyle(e.parentElement!).listStyleType)).toBe('none');
  await page.locator('#panel-pessoas').getByLabel(/^Busca/).fill(uName('Aniv0'));
  await expect(section).toHaveCount(0);
  await page.locator('#panel-pessoas').getByLabel(/^Busca/).fill('');
  await expect(section).toBeVisible();

  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await openEditByName(page, uName('Aniv1'));
    await page.locator('.contact-row').first().getByRole('button', { name: 'Remover' }).click();
    const toast = page.locator('.ef-aviso').filter({ hasText: 'Contato removido.' });
    await expect(toast).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const save = page.getByRole('button', { name: /^Salvar pessoa/ });
    await expect.poll(() => save.evaluate((e) => {
      const b = e.getBoundingClientRect();
      const t = [...document.querySelectorAll('.ef-aviso')].map((a) => a.getBoundingClientRect());
      return b.bottom <= innerHeight && t.length > 0 && t.every((a) => a.top >= b.bottom || a.bottom <= b.top || a.left >= b.right || a.right <= b.left);
    }), { message: `aviso cobre Salvar em ${size.width}px` }).toBe(true);
    await page.getByRole('button', { name: 'Desfazer' }).click();
  }
});

test('28. anexo e fusão (tela): modal avisa que é definitivo e vermelho sólido só no modal', async ({ page, request }) => {
  const file = `nota28${'x'.repeat(110)}.txt`;
  const name = uName('AnexoModal');
  const a = await seedPerson(request, name, nextCpfDigits(), [cellPayload], [addrPayload('2801')]);
  const other = await seedPerson(request, uName('FusaoModal'), nextCpfDigits(), [cellPayload], [addrPayload('2802')]);
  const up = await request.post(`/api/persons/${a.id}/attachments`, { data: { fileName: file, contentType: 'text/plain', dataBase64: Buffer.from('x').toString('base64') } });
  expect(up.ok(), await up.text()).toBeTruthy();
  let puts = 0;
  page.on('request', (q) => { if (q.method() === 'PUT') puts += 1; });
  await page.goto('/');
  await openEditByName(page, name);
  const remove = page.getByRole('button', { name: `Remover ${file}` });
  await expect(remove).toHaveClass(/btn--danger-ghost/);
  await expect(page.getByRole('button', { name: 'Fundir pessoas' })).toHaveClass(/btn--danger-outline/);
  const dialog = page.getByRole('dialog');
  await remove.click();
  await expect(dialog.getByRole('heading', { name: 'Apagar anexo?' })).toBeVisible();
  await expect(dialog).toContainText(file);
  await expect(dialog).toContainText('em definitivo');
  expect(await dialog.evaluate((e) => e.scrollWidth - e.clientWidth), 'nome longo não vaza do modal').toBe(0);
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  expect(puts, 'Ctrl+Enter com o modal aberto não salva a pessoa').toBe(0);
  if (await dialog.isVisible()) await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Editar pessoa' })).toBeVisible();

  await page.route('**/api/attachments/*', (route) => route.fulfill({ status: 500, json: { message: 'Falha simulada.' } }), { times: 1 });
  await remove.click();
  await dialog.getByRole('button', { name: 'Apagar anexo' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Falha simulada.');
  await dialog.getByRole('button', { name: 'Apagar anexo' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.attachment-item')).toHaveCount(0);

  await page.getByLabel('Pessoa duplicada').fill(uName('FusaoModal'));
  await page.locator('.link-picker-results button').first().click();
  await page.getByRole('button', { name: 'Fundir pessoas' }).click();
  await expect(dialog).toContainText('A fusão não pode ser desfeita');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  expect(other.id).toBeTruthy();
});

/* ================= Front (critique 2026-12-19), onda 2 ================= */

async function startImport(page: Page, rows: Array<{ name: string; cpf: string }>): Promise<void> {
  const csv = (name: string, head: string, lines: string[]) => ({ name, mimeType: 'text/csv', buffer: Buffer.from([head, ...lines, ''].join('\n'), 'utf8') });
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page.getByLabel(/Arquivo de pessoas/).setInputFiles(csv('pessoas.csv', 'nome,cpf,data_nascimento,informacoes_adicionais', rows.map((r) => `${r.name},${r.cpf},1990-05-20,`)));
  await page.getByLabel(/Arquivo de contatos/).setInputFiles(csv('contatos.csv', 'cpf,tipo,valor', rows.map((r) => `${r.cpf},celular,(11) 98765-4321`)));
  await page.getByLabel(/Arquivo de endereços/).setInputFiles(csv('enderecos.csv', 'cpf,cep,numero,complemento,logradouro,bairro,cidade,uf', rows.map((r) => `${r.cpf},01310100,10,,Avenida Paulista,Bela Vista,São Paulo,SP`)));
}
const sideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('29. importação (ficha): obrigatórios, erro no campo, CPF formatado e sem rolagem lateral', async ({ page, request }) => {
  const w = watch(page);
  const dup = nextCpfDigits();
  await seedPerson(request, uName('DonoDoCpf'), dup, [cellPayload], [addrPayload('2901')]);
  const rows = [{ name: uName('ImpFicha'), cpf: nextCpfDigits() }, { name: uName('ImpRepetido'), cpf: dup }];
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  await startImport(page, rows);
  expect(await sideScroll(page), 'seleção dos arquivos em 320px').toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Iniciar importação' }).click();
  await expect(page.locator('.import-summary')).toHaveText('Registro 1 de 2');
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await sideScroll(page), `página em ${width}px`).toBeLessThanOrEqual(0);
    for (const grid of await page.locator('.import-grid').all())
      expect(await grid.evaluate((e) => e.scrollWidth - e.clientWidth), `tabela em ${width}px`).toBeLessThanOrEqual(0);
    const b = (await page.getByRole('button', { name: 'Buscar CEP do endereço 1' }).boundingBox())!;
    expect(b.x >= 0 && b.x + b.width <= width, `Buscar CEP visível em ${width}px`).toBe(true);
  }
  const name = page.getByLabel('Nome *', { exact: true });
  const cpf = page.getByLabel('CPF *', { exact: true });
  await expect(page.getByLabel('Data de nascimento *', { exact: true })).toBeVisible();
  await expect(cpf).toHaveValue(formatCpf(rows[0].cpf));

  const confirms: any[] = [];
  page.on('request', (q) => { if (q.method() === 'POST' && /\/confirm$/.test(q.url())) confirms.push(q.postDataJSON()); });
  const confirm = page.getByRole('button', { name: /^Confirmar e próximo/ });
  const contact = page.getByLabel('Valor do contato 1');
  await name.fill('');
  await contact.fill('');
  await page.getByLabel('Número do endereço 1').fill('');
  await confirm.click();
  await expect(page.getByRole('alert')).toBeFocused();
  expect(confirms.length, 'campo inválido não vai ao servidor').toBe(0);
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  const described = await name.getAttribute('aria-describedby');
  await expect(page.locator(`[id="${described}"]`)).not.toBeEmpty();
  const number = page.getByLabel('Número do endereço 1');
  for (const field of [contact, number]) {
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator(`[id="${await field.getAttribute('aria-describedby')}"]`)).not.toBeEmpty();
  }
  await expect(cpf).not.toHaveAttribute('aria-invalid', 'true');
  await name.fill(rows[0].name);
  await expect(page.getByRole('alert'), 'o resumo não pode listar erro já corrigido').toHaveCount(0);
  await expect(contact).toHaveAttribute('aria-invalid', 'true');
  await contact.fill('(11) 98765-4321');
  await number.fill('10');
  await confirm.click();
  await expect(page.locator('.import-summary')).toHaveText('Registro 2 de 2');
  expect(confirms[0].person.cpf.replace(/\D/g, '')).toBe(rows[0].cpf);

  await confirm.click();
  await expect(page.getByRole('alert')).toContainText('CPF já cadastrado');
  await expect(page.getByRole('alert')).toContainText('pule este registro');
  await expect(cpf).toHaveAttribute('aria-invalid', 'true');
  await expectClean(w);
});

test('30. auditoria (tela): foco depois de restaurar, sem códigos internos, botões alinhados e títulos em ordem', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('AudTela');
  const a = await seedPerson(request, name, nextCpfDigits(), [cellPayload, { type: 'Email', value: `aud${RUN}@exemplo.com`, digitsValue: null }], [addrPayload('3001')]);
  const b = await seedPerson(request, uName('AudTela Nome Bem Mais Comprido Para Variar a Largura da Linha'), nextCpfDigits(), [cellPayload], [addrPayload('3002')]);
  const d = await getPersonApi(request, a.id);
  const put = await request.put(`/api/persons/${a.id}`, { data: { name: d.name, cpf: d.cpf, birthDate: d.birthDate, additionalInfo: d.additionalInfo, contacts: d.contacts.filter((c: any) => c.type !== 'Email'), addresses: d.addresses, links: [] } });
  expect(put.ok(), await put.text()).toBeTruthy();
  expect((await request.delete(`/api/persons/${b.id}`)).ok()).toBeTruthy();
  await page.goto('/');
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  const panel = page.locator('.audit-panel');
  await expect(panel.getByRole('heading', { level: 2, name: 'Auditoria' })).toBeAttached();
  for (const p of (await panel.locator('.audit-help').allTextContents())) expect(p.length, p).toBeLessThanOrEqual(260);

  const person = panel.getByRole('button', { name: new RegExp(name) }).first();
  await person.click();
  await expect(panel.locator('.audit-record__label').first()).toBeVisible();
  for (const t of await panel.locator('.audit-record__label, .accordion__title').allTextContents()) expect(t).not.toMatch(/#\s*\d/);

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const recuos = await panel.locator('#audit-restore-items-panel .restore-row, #audit-restore-total-panel .restore-row').evaluateAll((els) =>
      els.map((e) => {
        const [linha, botao] = [e.getBoundingClientRect(), e.querySelector('button')!.getBoundingClientRect()];
        // Até 560 px o botão fica abaixo do texto, alinhado à esquerda.
        return Math.round(innerWidth <= 560 ? botao.left - linha.left : linha.right - botao.right);
      }));
    expect(recuos.length).toBeGreaterThan(1);
    expect(new Set(recuos).size, `botões alinhados em ${width}px: ${recuos}`).toBe(1);
    expect(await sideScroll(page)).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  const item = panel.locator('.restore-row').filter({ hasText: `aud${RUN}@exemplo.com` });
  const restoreItem = item.getByRole('button', { name: 'Restaurar item' });
  await page.route('**/api/restores/items/**', (route) => route.fulfill({ status: 500, json: { message: 'Falha simulada.' } }), { times: 1 });
  await restoreItem.press('Enter');
  await expect(page.getByText('Falha simulada.')).toBeVisible();
  await expect(restoreItem).toBeFocused();
  await restoreItem.press('Enter');
  await expect(item).toHaveCount(0);
  await expect(panel.getByRole('button', { name: /^Restaurar individual/ })).toBeFocused();
  const total = panel.locator('.restore-row').filter({ hasText: b.name ?? 'Nome Bem Mais Comprido' });
  await total.getByRole('button', { name: 'Restaurar', exact: true }).press('Enter');
  await expect(total).toHaveCount(0);
  await expect(panel.getByRole('button', { name: /^Restaurar total/ })).toBeFocused();
  await expectClean(w);
});

test('31. ficha (tela): foco ao remover e desfazer, Ctrl+Enter segue valendo e erro de CPF diz de quem é', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('FocoFicha');
  const a = await seedPerson(request, name, nextCpfDigits(), [cellPayload, { type: 'Email', value: `foco${RUN}@exemplo.com`, digitsValue: null }], [addrPayload('3101'), addrPayload('3102')]);
  const owner = uName('DonoFicha');
  const taken = nextCpfDigits();
  await seedPerson(request, owner, taken, [cellPayload], [addrPayload('3103')]);
  await page.goto('/');
  await openEditByName(page, name);
  await page.locator('.contact-row').nth(1).getByRole('button', { name: 'Remover' }).press('Enter');
  await expect(page.locator('.contact-row')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Adicionar contato' })).toBeFocused();
  await page.getByRole('button', { name: 'Desfazer' }).press('Enter');
  await expect(page.locator('.contact-row')).toHaveCount(2);
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.contact-row')].findIndex((r) => r.contains(document.activeElement)))).toBe(1);
  await expect(page.locator('.ef-aviso')).toHaveCount(0);
  // Com uma linha nova em aberto, "Adicionar contato" fica desabilitado: o foco vai para ela.
  await page.getByRole('button', { name: 'Adicionar contato' }).click();
  await page.locator('.contact-row').nth(1).getByRole('button', { name: 'Remover' }).press('Enter');
  await expect(page.locator('.contact-row')).toHaveCount(2);
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.contact-row')].findIndex((r) => r.contains(document.activeElement)))).toBe(1);
  await page.locator('.contact-row').nth(1).getByRole('button', { name: 'Remover' }).press('Enter');
  await page.getByRole('button', { name: 'Desfazer' }).press('Enter');
  await expect(page.locator('.contact-row')).toHaveCount(2);
  await expect(page.locator('.ef-aviso')).toHaveCount(0);
  await page.locator('.address-row').nth(1).getByRole('button', { name: 'Remover' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Adicionar endereço' })).toBeFocused();
  await page.keyboard.press('Control+Enter');
  await expect(page.getByText('Alterações salvas com sucesso.')).toBeVisible();
  expect((await getPersonApi(request, a.id)).addresses).toHaveLength(1);

  await openEditByName(page, name);
  await cpfInput(page).fill(formatCpf(taken));
  await page.getByRole('button', { name: /^Salvar pessoa/ }).click();
  const summaryLink = page.locator('.form-errors a').first();
  await expect(summaryLink).toBeVisible();
  expect((await summaryLink.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(page.locator('.field__error').filter({ hasText: `CPF já cadastrado para ${owner}` })).toBeVisible();
  await expectClean(w);
});

test('32. servidor: hora local na importação e CPF repetido diz de quem é', async ({ page, request }) => {
  const ativo = uName('CpfAtivo');
  const cpfAtivo = nextCpfDigits();
  await seedPerson(request, ativo, cpfAtivo, [cellPayload], [addrPayload('3201')]);
  const excluida = uName('CpfExcluida');
  const cpfExcluida = nextCpfDigits();
  const e = await seedPerson(request, excluida, cpfExcluida, [cellPayload], [addrPayload('3202')]);
  expect((await request.delete(`/api/persons/${e.id}`)).ok()).toBeTruthy();
  const post = async (cpf: string) => {
    const res = await request.post('/api/persons', { data: seedPayload(uName('CpfNovo'), cpf, [cellPayload], [addrPayload('3203')]) });
    expect(res.status()).toBe(409);
    return (await res.json()).message;
  };
  expect(await post(cpfAtivo)).toBe(`CPF já cadastrado para ${ativo}.`);
  expect(await post(cpfExcluida)).toBe(`CPF já cadastrado para ${excluida}, que está excluída. Para usar este CPF, restaure a pessoa na Auditoria.`);

  const name = uName('ImpHora');
  await page.goto('/');
  await startImport(page, [{ name, cpf: nextCpfDigits() }]);
  await page.getByRole('button', { name: 'Iniciar importação' }).click();
  await page.getByRole('button', { name: /^Confirmar e próximo/ }).click();
  await expect(page.locator('.import-summary')).toHaveText(/1 pessoa importada/);
  const reply = page.waitForResponse((r) => /pending/.test(r.url()) && r.request().method() === 'GET');
  await page.reload();
  const body = await (await reply).json();
  const item = (body.items ?? body).find((p: any) => p.name === name);
  const diff = Math.abs(Date.now() - new Date(String(item.importedAt).replace(' ', 'T')).getTime());
  expect(diff, `importedAt ${item.importedAt} na hora local`).toBeLessThan(120_000);
});

/* ================= Front (critique 2026-12-19), onda 3 ================= */

test('33. conferência: possível duplicata abre a fusão com a pessoa já escolhida', async ({ page, request }) => {
  const w = watch(page);
  await seedPerson(request, uName('DupBase'), nextCpfDigits(), [cellPayload], [addrPayload('3301')]);
  const name = uName('DupImportada');
  await page.goto('/');
  await startImport(page, [{ name, cpf: nextCpfDigits() }]);
  await page.getByRole('button', { name: 'Iniciar importação' }).click();
  await page.getByRole('button', { name: /^Confirmar e próximo/ }).click();
  await page.getByRole('button', { name: 'Ir para a Conferência' }).click();
  const pending = await (await request.get('/api/import/pending')).json();
  const dup = pending.find((p: any) => p.name === name).duplicateOf;
  expect(dup).toMatchObject({ id: expect.any(Number), name: expect.any(String), cpf: expect.any(String) });
  const row = page.locator('.conference-row').filter({ has: page.getByRole('checkbox', { name: `Selecionar ${name}`, exact: true }) });
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await sideScroll(page), `conferência em ${width}px`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 800 });
  await row.getByRole('button', { name: `Fundir ${name} com ${dup.name}`, exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Editar pessoa' })).toBeVisible();
  await expect(nomeInput(page)).toHaveValue(name);
  const merge = page.locator('section.merge');
  await expect(merge.locator('.field__read-only')).toContainText(dup.name);
  await expect(merge.getByRole('heading')).toBeInViewport();
  await expect.poll(() => merge.evaluate((e) => e.contains(document.activeElement))).toBe(true);
  await page.waitForTimeout(200);
  expect(await merge.evaluate((e) => e.contains(document.activeElement)), 'o foco inicial no Nome não pode tomar o lugar').toBe(true);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(merge.getByRole('button', { name: 'Fundir pessoas' })).toBeEnabled();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Conferência de importação' })).toBeVisible();

  // Pelo caminho comum, a ficha abre sem ninguém escolhido e com o foco no Nome.
  await row.getByRole('button', { name: 'Abrir ficha' }).click();
  await expect(nomeInput(page)).toBeFocused();
  await expect(page.locator('#person-merge-search')).toBeVisible();
  await expectClean(w);
});

test('34. acabamento: trilho contínuo, CPF numa linha, fechar aviso com 44px e chip "Salvo"', async ({ page, request }) => {
  const w = watch(page);
  const name = uName('Acabamento');
  const cpfs: string[] = [];
  for (const n of [name, uName('AcabamentoB'), uName('AcabamentoC')]) {
    cpfs.push(nextCpfDigits());
    await seedPerson(request, n, cpfs[cpfs.length - 1], [cellPayload], [addrPayload('3401')]);
  }
  await page.goto('/');
  await searchInput(page).fill(name.toLowerCase());
  await expect(page.locator('.people-table tbody tr')).toHaveCount(3);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const segs = await page.locator('.people-table tbody .station-cell').evaluateAll((els) => els.map((e) => {
      const cs = getComputedStyle(e, '::before');
      const top = e.getBoundingClientRect().top + parseFloat(cs.top);
      const node = e.querySelector('.station-node')!.getBoundingClientRect();
      return { top, bottom: top + parseFloat(cs.height), nodeTop: node.top, nodeBottom: node.bottom };
    }));
    for (let i = 0; i < segs.length - 1; i += 1) expect(segs[i + 1].top - segs[i].bottom, `trilho entre ${i + 1} e ${i + 2} em ${width}px`).toBeLessThanOrEqual(1.01);
    expect(segs[0].top, `início em ${width}px`).toBeGreaterThanOrEqual(segs[0].nodeTop - 1);
    expect(segs[2].bottom, `fim em ${width}px`).toBeLessThanOrEqual(segs[2].nodeBottom + 1);
    expect(await sideScroll(page)).toBeLessThanOrEqual(0);
  }
  const row = rowByName(page, name);
  const lines = await row.getByRole('cell', { name: formatCpf(cpfs[0]), exact: true }).evaluate((e) => {
    const range = document.createRange(); range.selectNodeContents(e);
    return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
  });
  expect(lines, 'CPF numa linha só').toBe(1);
  const edit = (await row.getByRole('button', { name: /^Editar/ }).boundingBox())!;
  const del = (await row.getByRole('button', { name: 'Excluir' }).boundingBox())!;
  expect(Math.abs(edit.y - del.y), 'Editar e Excluir lado a lado').toBeLessThanOrEqual(1);

  await row.getByRole('button', { name: /^Editar/ }).click();
  const chip = page.locator('.contact-row .row-chip').first();
  await expect(chip).toHaveText('Salvo');
  await expect(page.locator('.address-row .row-chip').first()).toHaveText('Salvo');
  await contactRow(page).getByRole('button', { name: 'Editar' }).click();
  await expect(chip).toHaveText('Em edição');
  await contactRow(page).getByRole('button', { name: 'Confirmar' }).click();
  await expect(chip).toHaveText('Confirmado nesta tela');
  await contactRow(page).getByRole('button', { name: 'Remover' }).click();
  const close = page.getByRole('button', { name: 'Fechar aviso' });
  await expect(close).toBeVisible();
  const size = await close.evaluate((e) => [(e as HTMLElement).offsetWidth, (e as HTMLElement).offsetHeight]);
  expect(Math.min(...size), `fechar ${size}`).toBeGreaterThanOrEqual(44);
  await expectClean(w);
});

/* ================= Importação (critique 2, 2026-12-19) ================= */

const csvFile = (name: string, lines: string[]) => ({ name, mimeType: 'text/csv', buffer: Buffer.from([...lines, ''].join('\n'), 'utf8') });

test('35. importação: a data do arquivo aparece no campo e data ilegível não é gravada calada', async ({ page, request }) => {
  const w = watch(page);
  const [br, ruim, branco] = [0, 1, 2].map(() => nextCpfDigits());
  const nomes = [uName('DataBr'), uName('DataRuim'), uName('DataBranca')];
  await page.goto('/');
  await startImport(page, [{ name: 'x', cpf: br }]);
  await page.getByLabel(/Arquivo de pessoas/).setInputFiles(csvFile('pessoas.csv', [
    'nome,cpf,data_nascimento,informacoes_adicionais',
    `${nomes[0]},${br},04/03/1982,`, `${nomes[1]},${ruim},31/02/1982,`, `${nomes[2]},${branco},,`,
  ]));
  await page.getByLabel(/Arquivo de contatos/).setInputFiles(csvFile('contatos.csv', ['cpf,tipo,valor', ...[br, ruim, branco].map((c) => `${c},celular,(11) 98765-4321`)]));
  await page.getByLabel(/Arquivo de endereços/).setInputFiles(csvFile('enderecos.csv', [
    'cpf,cep,numero,complemento,logradouro,bairro,cidade,uf', ...[br, ruim, branco].map((c) => `${c},01310100,10,,Avenida Paulista,Bela Vista,São Paulo,SP`),
  ]));
  await page.getByRole('button', { name: 'Iniciar importação' }).click();
  const birth = page.locator('#imp-birth');
  const confirm = page.getByRole('button', { name: /^Confirmar e próximo/ });
  const summary = page.locator('.import-summary');

  await expect(birth).toHaveValue('1982-03-04');
  await expect(birth).not.toHaveAttribute('aria-invalid', 'true');
  await confirm.click();
  await expect(summary).toHaveText('Registro 2 de 3');

  const msg = 'A data do arquivo ("31/02/1982") não é válida. Informe a data correta.';
  await expect(birth).toHaveValue('');
  await expect(birth).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#imp-birth-error')).toHaveText(msg);
  await expect(page.locator('.import-wizard .inline-error')).toHaveCount(0);
  await confirm.click();
  await expect(page.getByRole('alert')).toContainText(msg);
  await expect(page.locator('#imp-birth-error')).toHaveText(msg);
  await expect(summary).toHaveText('Registro 2 de 3');
  await birth.fill('1982-02-28');
  await expect(page.locator('#imp-birth-error')).toHaveCount(0);
  await confirm.click();
  await expect(summary).toHaveText('Registro 3 de 3');

  await expect(birth).toHaveValue('');
  await expect(birth).not.toHaveAttribute('aria-invalid', 'true');
  await confirm.click();
  await expect(page.locator('#imp-birth-error')).toHaveText('Informe a data de nascimento.');

  const saved = async (cpf: string) => (await (await request.get(`/api/persons?search=${cpf}`)).json()).items[0].birthDate;
  expect(await saved(br)).toBe('1982-03-04');
  expect(await saved(ruim)).toBe('1982-02-28');
  await expectClean(w);
});

test('36. importação: arquivo trocado é recusado com as colunas que faltam', async ({ page, request }) => {
  const cpf = nextCpfDigits();
  const pessoas = csvFile('pessoas.csv', ['nome,cpf,data_nascimento', `${uName('Colunas')},${cpf},1990-05-20`]);
  const contatos = csvFile('contatos.csv', ['cpf,tipo,valor', `${cpf},celular,(11) 98765-4321`]);
  await page.goto('/');
  await startImport(page, [{ name: 'x', cpf }]);
  await page.getByLabel(/Arquivo de pessoas/).setInputFiles(contatos);
  await page.getByRole('button', { name: 'Iniciar importação' }).click();
  await expect(page.getByRole('alert')).toHaveText('O arquivo de pessoas não tem as colunas esperadas. Faltam: nome, data_nascimento. Confira se não trocou os arquivos.');
  await page.getByLabel(/Arquivo de pessoas/).setInputFiles(pessoas);
  await page.getByRole('button', { name: 'Iniciar importação' }).click();
  await expect(page.locator('.import-summary')).toHaveText('Registro 1 de 1');

  const { sessionId } = await (await request.post('/api/import/sessions')).json();
  const put = async (kind: string, body: string) => {
    const res = await request.put(`/api/import/sessions/${sessionId}/files/${kind}`, { headers: { 'Content-Type': 'text/csv' }, data: Buffer.from(body, 'utf8') });
    return { status: res.status(), message: res.status() === 204 ? '' : (await res.json()).message };
  };
  expect((await put('pessoas', `\uFEFF"CPF"; Data_Nascimento ;extra;Nome\n${cpf};1990-05-20;z;${uName('Ordem')}\n`)).status, 'BOM, ponto e vírgula, outra ordem e coluna a mais').toBe(204);
  expect(await put('contatos', `cpf,tipo\n${cpf},celular\n`)).toEqual({ status: 400, message: 'O arquivo de contatos não tem as colunas esperadas. Falta: valor. Confira se não trocou os arquivos.' });
  expect(await put('enderecos', '')).toEqual({ status: 400, message: 'O arquivo de endereços não tem as colunas esperadas. Faltam: cpf, cep. Confira se não trocou os arquivos.' });
  expect((await put('pessoas', 'cpf,tipo,valor\n1,2,3\n')).status).toBe(400);
  const next = await (await request.get(`/api/import/sessions/${sessionId}/next`)).json();
  expect(next.record.person.nome, 'o arquivo certo, enviado antes, continua valendo').toBe(uName('Ordem'));
});

test('37. Buscar CEP não apaga o que a resposta não traz e avisa o que manteve', async ({ page }) => {
  const w = watch(page);
  let reply = { cep: '18150-000', logradouro: '', bairro: '', localidade: 'Ibiúna', uf: 'SP' };
  await page.route('**/viacep.com.br/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply) }));
  const aviso = 'O CEP não informa logradouro e bairro. Confira o que já estava preenchido.';
  await openNewPerson(page);
  await expandIfClosed(page, /Endereços \(/);
  const f = (campo: string) => page.getByLabel(`${campo} do endereço 1 *`);
  const buscar = addressRow(page, 1).getByRole('button', { name: 'Buscar CEP' });
  await f('CEP').fill('18150000');
  await f('Número').fill('10');
  await buscar.click();
  await expect(f('Cidade')).toHaveValue('Ibiúna');
  await expect(f('Logradouro')).toHaveValue('');
  await expect(page.getByText(/O CEP não informa/), 'nada mantido, nenhum aviso').toHaveCount(0);
  await f('Logradouro').fill('Rua da Represa');
  await f('Bairro').fill('Centro');
  await buscar.click();
  await expect(page.getByText(aviso)).toBeVisible();
  await expect(f('Logradouro')).toHaveValue('Rua da Represa');
  await expect(f('Bairro')).toHaveValue('Centro');
  reply = { cep: '01310-100', logradouro: 'Avenida Paulista', bairro: 'Bela Vista', localidade: 'São Paulo', uf: 'SP' };
  await f('CEP').fill('01310100');
  await buscar.click();
  await expect(f('Logradouro'), 'valor que veio na resposta substitui').toHaveValue('Avenida Paulista');
  await expect(f('Bairro')).toHaveValue('Bela Vista');
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.getByRole('button', { name: /^Descartar/ }).click();

  reply = { cep: '18150-000', logradouro: '', bairro: '', localidade: 'Ibiúna', uf: 'SP' };
  await startImport(page, [{ name: uName('ImpCep'), cpf: nextCpfDigits() }]);
  await page.getByRole('button', { name: 'Iniciar importação' }).click();
  await page.getByRole('button', { name: 'Buscar CEP do endereço 1' }).click();
  await expect(page.getByLabel('Cidade do endereço 1')).toHaveValue('Ibiúna');
  await expect(page.getByLabel('Logradouro do endereço 1')).toHaveValue('Avenida Paulista');
  await expect(page.getByLabel('Bairro do endereço 1')).toHaveValue('Bela Vista');
  await expect(page.getByText(aviso).last()).toBeVisible();
  await expectClean(w);
});

test('38. importação: tipo de contato desconhecido pede escolha e não vira "Outro" calado', async ({ page, request }) => {
  const w = watch(page);
  const cpf = nextCpfDigits();
  await page.goto('/');
  await startImport(page, [{ name: uName('ImpTipo'), cpf }]);
  await page.getByLabel(/Arquivo de contatos/).setInputFiles(csvFile('contatos.csv', [
    'cpf,tipo,valor', `${cpf},whatsapp,(11) 98765-4321`, `${cpf},,a@b.com`, `${cpf},Outros,recado`, `${cpf},Telefone Celular,(11) 98765-4322`,
  ]));
  const confirms: any[] = [];
  page.on('request', (q) => { if (q.method() === 'POST' && /\/confirm$/.test(q.url())) confirms.push(q.postDataJSON()); });
  await page.getByRole('button', { name: 'Iniciar importação' }).click();
  const tipo = (n: number) => page.getByLabel(`Tipo do contato ${n}`);
  const msg = 'Tipo "whatsapp" não reconhecido. Escolha um tipo.';
  await expect(tipo(1)).toHaveValue('');
  await expect(tipo(1)).toHaveAttribute('aria-invalid', 'true');
  const errId = await tipo(1).getAttribute('aria-describedby');
  await expect(page.locator(`[id="${errId}"]`)).toHaveText(msg);
  await expect(page.getByText('Escolha o tipo do contato.')).toBeVisible();
  await expect(tipo(3)).toHaveValue('Other');
  await expect(tipo(4)).toHaveValue('CellPhone');
  await expect(tipo(3).locator('option', { hasText: 'Selecione' })).toHaveCount(0);
  await expect(page.locator('.import-wizard .inline-error')).toHaveCount(0);

  const confirm = page.getByRole('button', { name: /^Confirmar e próximo/ });
  await confirm.click();
  await expect(page.getByRole('alert')).toContainText(`Contato 1: ${msg}`);
  await expect(page.getByRole('alert')).toContainText('Contato 2: Escolha o tipo do contato.');
  expect(confirms.length, 'sem tipo, nada vai ao servidor').toBe(0);
  await page.getByLabel('Valor do contato 1').fill('(11) 98765-4329');
  await expect(tipo(1), 'mexer no valor não limpa o erro do tipo').toHaveAttribute('aria-invalid', 'true');
  await tipo(1).selectOption('CellPhone');
  await expect(tipo(1)).not.toHaveAttribute('aria-invalid', 'true');
  await tipo(2).selectOption('Email');
  await confirm.click();
  await expect(page.locator('.import-summary')).toHaveText(/1 pessoa importada/);
  expect(confirms[0].person.contacts.map((c: any) => c.type)).toEqual(['CellPhone', 'Email', 'Other', 'CellPhone']);
  const saved = await getPersonApi(request, (await searchPersonsApi(request, cpf)).items[0].id);
  expect(saved.contacts.map((c: any) => c.type).sort()).toEqual(['CellPhone', 'CellPhone', 'Email', 'Other']);
  await expectClean(w);
});

test('39. vínculo: começa sem tipo e a frase diz quem é o quê', async ({ page, request }) => {
  const w = watch(page);
  const [ana, bruno] = [uName('VincAna'), uName('VincBruno')];
  const a = await seedPerson(request, ana, nextCpfDigits(), [cellPayload], [addrPayload('3901')]);
  const b = await seedPerson(request, bruno, nextCpfDigits(), [cellPayload], [addrPayload('3902')]);
  await page.goto('/');
  await openEditByName(page, ana);
  await expandIfClosed(page, /Vínculos \(/);
  await page.getByRole('button', { name: 'Adicionar vínculo' }).click();
  const row = page.locator('.link-row').first();
  const tipo = page.getByLabel('Tipo do vínculo 1 *');
  await expect(tipo).toHaveValue('');
  await page.getByLabel('Pessoa do vínculo 1 *').fill(bruno);
  await page.locator('.link-picker-results button').filter({ hasText: bruno }).click();
  await row.getByRole('button', { name: 'Confirmar' }).click();
  await expect(row.getByText('Selecione o tipo do vínculo.')).toBeVisible();
  await expect(tipo).toBeFocused();
  await expect(row.getByText('Confirmado nesta tela')).toHaveCount(0);

  // Recarregar com o tipo em branco não perde a linha.
  await expect.poll(() => page.evaluate(() => Object.values(localStorage).join(' '))).toContain(bruno);
  await page.waitForTimeout(700);
  page.removeAllListeners('dialog'); // o watch recusa a saída; aqui ela é aceita
  page.on('dialog', (d) => void d.accept());
  await page.reload();
  await openEditByName(page, ana);
  await expandIfClosed(page, /Vínculos \(/);
  await expect(row).toContainText(bruno);
  await expect(tipo).toHaveValue('');

  await tipo.selectOption({ label: 'Pai ou mãe' });
  const frase = row.getByText(`${bruno} é pai ou mãe de ${ana}.`);
  await expect(frase).toBeVisible();
  await expect(tipo.locator('option', { hasText: 'Selecione' })).toHaveCount(0);
  expect(await tipo.getAttribute('aria-describedby')).toContain(await frase.getAttribute('id'));
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await sideScroll(page), `página em ${width}px`).toBeLessThanOrEqual(0);
  }
  await row.getByRole('button', { name: 'Confirmar' }).click();
  await expect(frase).toBeVisible();
  await page.getByRole('button', { name: /^Salvar pessoa/ }).click();
  await expect(page.getByText('Alterações salvas com sucesso.')).toBeVisible();
  expect((await getPersonApi(request, a.id)).links[0]).toMatchObject({ otherPersonId: b.id, type: 'parent' });
  expect((await getPersonApi(request, b.id)).links[0]).toMatchObject({ otherPersonId: a.id, type: 'child' });
  await openEditByName(page, bruno);
  await expandIfClosed(page, /Vínculos \(/);
  await expect(row.getByText(`${ana} é filho ou filha de ${bruno}.`), 'do outro lado, a frase inverte').toBeVisible();
  await expectClean(w);
});

test('40. busca: texto com letra procura só no nome; só dígitos procura nome ou CPF', async ({ request }) => {
  const cpf = nextCpfDigits();
  const trecho = cpf.slice(0, 6);
  const dono = await seedPerson(request, uName('BuscaCpf'), cpf, [cellPayload], [addrPayload('4001')]);
  const nomeado = await seedPerson(request, `${uName('BuscaÉlia')} ${trecho}`, nextCpfDigits(), [cellPayload], [addrPayload('4002')]);
  const ids = async (term: string) => (await searchPersonsApi(request, term)).items.map((p: any) => p.id);
  expect(await ids(`elia ${trecho}`)).toEqual([nomeado.id]);
  expect(await ids(`É ${trecho}xyz`), 'letra sem nome igual não traz ninguém').toEqual([]);
  const porDigitos = await ids(trecho);
  expect(porDigitos).toEqual(expect.arrayContaining([dono.id, nomeado.id]));
  expect(await ids(formatCpf(cpf))).toEqual([dono.id]);
});

test('41. Restaurar em Auditoria: com a lista carregada, o botão fica na tela e com o foco', async ({ page, request }) => {
  const w = watch(page);
  const alvos = [uName('AtalhoAud1'), uName('AtalhoAud2'), uName('AtalhoAud4')];
  let delay = 1200;
  for (const n of alvos) await seedPerson(request, n, nextCpfDigits(), [cellPayload], [addrPayload('4101')]);
  await page.route(/\/api\/audit/, async (route) => { await new Promise((r) => setTimeout(r, delay)); await route.continue(); });
  const trigger = page.getByRole('button', { name: /Restaurar total/ });
  const excluirEAbrir = async (n: string) => {
    await page.getByRole('tab', { name: 'Pessoas' }).click();
    await searchInput(page).fill(n.toLowerCase());
    await rowByName(page, n).getByRole('button', { name: /^Excluir/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Excluir pessoa', exact: true }).click();
    const loaded = page.waitForResponse((r) => /\/api\/audit/.test(r.url()));
    await page.locator('.ef-aviso').filter({ hasText: n }).getByRole('button', { name: 'Restaurar em Auditoria' }).click();
    await loaded;
    await page.waitForTimeout(700);
  };
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto('/');
  for (const n of alvos) { // a segunda volta já encontra a lista antiga; na terceira a resposta vem antes de o aviso sair
    if (n === alvos[2]) delay = 0;
    await excluirEAbrir(n);
    await expect(trigger).toBeFocused();
    await expect(trigger).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY), 'a lista é longa: precisa ter rolado').toBeGreaterThan(0);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  // Sair da aba antes de a lista chegar descarta o pedido: ele não age na volta.
  const saida = uName('AtalhoAud3');
  delay = 1200;
  await seedPerson(request, saida, nextCpfDigits(), [cellPayload], [addrPayload('4102')]);
  await page.getByRole('tab', { name: 'Pessoas' }).click();
  await searchInput(page).fill(saida.toLowerCase());
  await rowByName(page, saida).getByRole('button', { name: /^Excluir/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir pessoa', exact: true }).click();
  const lateReply = page.waitForResponse((r) => /\/api\/audit/.test(r.url()));
  await page.locator('.ef-aviso').filter({ hasText: saida }).getByRole('button', { name: 'Restaurar em Auditoria' }).click();
  await page.getByRole('tab', { name: 'Pessoas' }).click();
  await lateReply;
  // Pelo caminho comum, nada rola nem muda o foco.
  await page.getByRole('tab', { name: 'Pessoas' }).click();
  const tab = page.getByRole('tab', { name: 'Auditoria' });
  const again = page.waitForResponse((r) => /\/api\/audit/.test(r.url()));
  await tab.click();
  await again;
  await page.waitForTimeout(700);
  await expect(tab).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expectClean(w);
});

test('42. lista: total de pessoas visível, anunciado e coerente com a busca', async ({ page, request }) => {
  const w = watch(page);
  const tag = uName('Contagem');
  for (let i = 0; i < 12; i += 1) await seedPerson(request, `${tag} ${String.fromCharCode(65 + i)}`, nextCpfDigits(), [cellPayload], [addrPayload('4201')]);
  const total = (await searchPersonsApi(request, '')).total;
  await page.goto('/');
  const count = page.locator('.people-count');
  await expect(count).toHaveAttribute('role', 'status');
  await expect(count).toHaveText(`${total} pessoas cadastradas`);
  await expect(count).toBeVisible();
  // Com a resposta atrasada, número e palavra só mudam juntos, quando ela chega.
  await page.route(/\/api\/persons\?/, async (route) => { await new Promise((r) => setTimeout(r, 900)); await route.continue(); });
  await searchInput(page).fill(tag.toLowerCase());
  for (let i = 0; i < 6; i += 1) {
    expect(['', `${total} pessoas cadastradas`, '12 pessoas encontradas']).toContain((await count.textContent())!.trim());
    await page.waitForTimeout(100);
  }
  await expect(count).toHaveText('12 pessoas encontradas');
  await page.unroute(/\/api\/persons\?/);
  await page.getByRole('button', { name: 'Próxima' }).click();
  await expect(page.locator('.people-table tbody tr')).toHaveCount(2);
  await expect(count).toHaveText('12 pessoas encontradas');
  await searchInput(page).fill(`${tag} A`.toLowerCase());
  await expect(count).toHaveText('1 pessoa encontrada');
  await searchInput(page).fill('zzzz ninguem');
  await expect(page.getByText(/Nenhuma pessoa encontrada/)).toBeVisible();
  await expect(count).toHaveText('');
  await expectClean(w);
});

for (const modo of ['animado', 'movimento reduzido', 'sem suporte'] as const) {
  test(`43. ficha: abre da linha e volta à mesma linha (${modo})`, async ({ page, request }) => {
    const w = watch(page);
    const tag = uName(`Estacao ${modo}`);
    for (let i = 0; i < 9; i += 1) await seedPerson(request, `${tag} ${String.fromCharCode(65 + i)}`, nextCpfDigits(), [cellPayload], [addrPayload('4301')]);
    await page.emulateMedia({ reducedMotion: modo === 'movimento reduzido' ? 'reduce' : 'no-preference' });
    await page.addInitScript((semSuporte) => {
      const alvo = window as unknown as { morphs: string[][] };
      alvo.morphs = [];
      if (semSuporte) { Object.defineProperty(Document.prototype, 'startViewTransition', { value: undefined }); return; }
      const nativo = Document.prototype.startViewTransition;
      Document.prototype.startViewTransition = function (cb) {
        const t = nativo.call(this, cb);
        void t.ready.then(() => alvo.morphs.push(
          document.getAnimations()
            .map((a) => (a.effect as KeyframeEffect).pseudoElement ?? '')
            .filter((p) => p.startsWith('::view-transition-group(person-')).sort(),
        ), () => alvo.morphs.push(['pulada']));
        return t;
      };
    }, modo === 'sem suporte');
    await page.setViewportSize({ width: 1000, height: 500 });
    await page.goto('/');
    await searchInput(page).fill(tag.toLowerCase());
    await expect(page.locator('.people-table tbody tr')).toHaveCount(9);
    const nome = `${tag} H`;
    const editar = rowByName(page, nome).getByRole('button', { name: /^Editar/ });
    await editar.scrollIntoViewIfNeeded();
    const antes = await page.evaluate(() => window.scrollY);
    expect(antes).toBeGreaterThan(0);

    await editar.click();
    await expect(page.locator('.form-station')).toHaveText('08');
    await expect(page.locator('.form-person-name')).toHaveText(nome);
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(editar).toBeFocused();
    await expect(editar).toBeInViewport();
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - antes)).toBeLessThanOrEqual(2);

    // Salvar recarrega a lista: a volta ainda acha a linha.
    await page.waitForTimeout(400);
    await editar.click();
    await expect(nomeInput(page)).toHaveValue(nome);
    await saveButton(page).click();
    await expect(editar).toBeFocused();
    await expect(editar).toBeInViewport();
    await page.waitForTimeout(400);
    const pares = ['::view-transition-group(person-name)', '::view-transition-group(person-station)'];
    expect(await page.evaluate(() => (window as unknown as { morphs: string[][] }).morphs))
      .toEqual(modo === 'animado' ? [pares, pares, pares, pares] : []);
    await expectClean(w);
  });
}

test('44. ficha: lista lenta após salvar devolve o foco; abertura atrasada não troca a ficha; outra aba não rola', async ({ page, request }) => {
  const w = watch(page);
  const tag = uName('Corrida');
  for (const l of ['A', 'B']) await seedPerson(request, `${tag} ${l}`, nextCpfDigits(), [cellPayload], [addrPayload('4401')]);
  await page.setViewportSize({ width: 1000, height: 400 });
  await page.goto('/');
  await searchInput(page).fill(tag.toLowerCase());
  await expect(page.locator('.people-table tbody tr')).toHaveCount(2);
  const editar = (l: string) => rowByName(page, `${tag} ${l}`).getByRole('button', { name: /^Editar/ });

  await editar('B').click();
  await expect(nomeInput(page)).toHaveValue(`${tag} B`);
  await page.route(/\/api\/persons\?/, async (route) => { await new Promise((r) => setTimeout(r, 1200)); await route.continue(); });
  await saveButton(page).click();
  await expect(editar('B')).toBeFocused();
  await expect(editar('B')).toBeInViewport();
  await page.unroute(/\/api\/persons\?/);

  // A demora mais que B: quem vale é o último clique.
  let primeira = true;
  await page.route(/\/api\/persons\/\d+$/, async (route) => {
    const atrasa = primeira; primeira = false;
    if (atrasa) await new Promise((r) => setTimeout(r, 1000));
    await route.continue();
  });
  await editar('A').click();
  await editar('B').click();
  await expect(nomeInput(page)).toHaveValue(`${tag} B`);
  await page.waitForTimeout(1300);
  await expect(nomeInput(page)).toHaveValue(`${tag} B`);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(editar('B')).toBeFocused();

  // Trocar de aba durante a abertura: a Auditoria não rola e a ficha espera em Pessoas.
  primeira = true;
  await page.waitForTimeout(400);
  const resposta = page.waitForResponse((r) => /\/api\/persons\/\d+$/.test(r.url()));
  await editar('A').click();
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  await page.evaluate(() => window.scrollTo(0, 120));
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(0);
  await resposta;
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.scrollY)).toBe(y);
  await page.getByRole('tab', { name: 'Pessoas' }).click();
  await expect(nomeInput(page)).toHaveValue(`${tag} A`);
  await expectClean(w);
});

async function iniciarImportacao(page: Page, cpfs: string[], tag: string, opts: { tipo?: string; uf?: string } = {}): Promise<void> {
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page.getByLabel(/^Arquivo de pessoas/).setInputFiles(csvFile('pessoas.csv', ['nome,cpf,data_nascimento,informacoes_adicionais', ...cpfs.map((d, i) => `${uName(`${tag}${i}`)},${d},1990-05-20,"a, ""b"""`)]));
  await page.getByLabel(/^Arquivo de contatos/).setInputFiles(csvFile('contatos.csv', ['cpf,tipo,valor', ...cpfs.map((d) => `${d},${opts.tipo ?? 'celular'},(11) 98765-4321`)]));
  await page.getByLabel(/^Arquivo de endereços/).setInputFiles(csvFile('enderecos.csv', ['cpf,cep,numero,complemento,logradouro,bairro,cidade,uf', ...cpfs.map((d) => `${d},01310100,10,,Avenida Paulista,Bela Vista,São Paulo,${opts.uf ?? 'SP'}`)]));
  await page.getByRole('button', { name: 'Iniciar importação' }).click();
  await expect(page.locator('#imp-name')).toBeVisible();
}

test('45. importação: remover oferece Desfazer, mantém o foco e o Ctrl+Enter', async ({ page }) => {
  const w = watch(page);
  const cpfs = [nextCpfDigits(), nextCpfDigits(), nextCpfDigits()];
  await page.goto('/');
  await iniciarImportacao(page, cpfs, 'ImpDesf');
  const valor = page.getByLabel('Valor do contato 1');
  const undo = page.locator('.ef-aviso').getByRole('button', { name: 'Desfazer' });

  await page.getByRole('button', { name: 'Remover contato 1' }).click();
  await expect(page.getByRole('button', { name: 'Adicionar contato' })).toBeFocused();
  await undo.click();
  await expect(valor).toHaveValue('(11) 98765-4321');
  await expect(page.getByLabel('Tipo do contato 1')).toBeFocused();

  // Linha vazia sai calada; com o foco no lugar, o Ctrl+Enter confirma.
  await page.getByRole('button', { name: 'Adicionar contato' }).click();
  await page.getByRole('button', { name: 'Remover contato 2' }).click();
  await expect(page.getByRole('button', { name: 'Adicionar contato' })).toBeFocused();

  await page.getByRole('button', { name: 'Remover endereço 1' }).click();
  await expect(page.getByRole('button', { name: 'Adicionar endereço' })).toBeFocused();
  await expect(page.locator('.ef-aviso').filter({ hasText: 'Endereço removido.' })).toBeVisible();
  await page.locator('.ef-aviso').filter({ hasText: 'Endereço removido.' }).getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByLabel('Logradouro do endereço 1')).toHaveValue('Avenida Paulista');
  await page.getByRole('button', { name: 'Adicionar endereço' }).click();
  await page.getByRole('button', { name: 'Remover endereço 2' }).click();
  await page.keyboard.press('Control+Enter');
  await expect(page.locator('.import-summary')).toHaveText('Registro 2 de 3');

  // Desfazer de um registro que já saiu da tela não mexe no atual.
  await page.getByRole('button', { name: 'Remover contato 1' }).click();
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect(page.locator('.import-summary')).toHaveText('Registro 3 de 3');
  await page.locator('.ef-aviso').filter({ hasText: 'Contato removido.' }).last().getByRole('button', { name: 'Desfazer' }).click();
  await page.waitForTimeout(200);
  await expect(page.getByLabel(/^Valor do contato/)).toHaveCount(1);
  await expectClean(w);
});

test('46. importação: pessoas puladas podem ser revistas antes de concluir', async ({ page, request }) => {
  const w = watch(page);
  const cpfs = [nextCpfDigits(), nextCpfDigits(), nextCpfDigits()];
  await page.goto('/');
  await iniciarImportacao(page, cpfs, 'ImpPula');
  const summary = page.locator('.import-summary');
  const skip = page.getByRole('button', { name: 'Pular' });
  const confirm = page.getByRole('button', { name: /^Confirmar e próximo/ });
  await skip.click();
  await expect(summary).toHaveText('Registro 2 de 3');
  await confirm.click();
  await expect(summary).toHaveText('Registro 3 de 3');
  await skip.click();
  await expect(page.getByText('2 pessoas puladas: linhas 2 e 4.')).toBeVisible();

  // Se o servidor falhar, a lista de puladas continua ali.
  await page.route(/\/reopen$/, (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"falhou"}' }), { times: 1 });
  await page.getByRole('button', { name: 'Rever as puladas' }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(page.getByText('2 pessoas puladas: linhas 2 e 4.')).toBeVisible();

  await page.getByRole('button', { name: 'Rever as puladas' }).click();
  await expect(page.locator('#imp-name')).toHaveValue(uName('ImpPula0'));
  await expect(page.locator('#imp-info')).toHaveValue('a, "b"');
  await expect(summary).toHaveText('Registro 2 de 3');
  await expect(page.getByLabel('Valor do contato 1')).toHaveValue('(11) 98765-4321');
  await confirm.click();
  await expect(page.locator('#imp-name')).toHaveValue(uName('ImpPula2'));
  await skip.click();
  await expect(summary).toHaveText('2 pessoas importadas, pendentes de conferência.');
  await expect(page.getByText('1 pessoa pulada: linha 4.')).toBeVisible();
  expect((await searchPersonsApi(request, uName('ImpPula'))).total).toBe(2);
  expect(w.pageErrors).toEqual([]);
});

test('47. importação (servidor): reabrir só mexe nas linhas puladas pedidas', async ({ request }) => {
  const { sessionId } = await (await request.post('/api/import/sessions')).json();
  const cpfs = [nextCpfDigits(), nextCpfDigits(), nextCpfDigits(), nextCpfDigits()];
  const put = async (kind: string, body: string) => expect((await request.put(`/api/import/sessions/${sessionId}/files/${kind}`, { headers: { 'content-type': 'text/csv' }, data: body })).ok()).toBe(true);
  await put('pessoas', ['nome;cpf;data_nascimento;informacoes_adicionais;isimported', ...cpfs.map((d, i) => `${uName(`Reab${i}`)};${d};1990-05-20;"x; y";${i === 3 ? 1 : ''}`), ''].join('\n'));
  await put('contatos', 'cpf,tipo,valor\n');
  await put('enderecos', 'cpf,cep,numero,complemento,logradouro,bairro,cidade,uf\n');
  const next = async () => (await request.get(`/api/import/sessions/${sessionId}/next`)).json();
  const reopen = (lineNumbers?: unknown) => request.post(`/api/import/sessions/${sessionId}/reopen`, { data: { lineNumbers } });
  for (const line of [2, 3, 4]) expect((await request.post(`/api/import/sessions/${sessionId}/skip`, { data: { lineNumber: line } })).status()).toBe(204);
  expect((await next()).done).toBe(true);
  const back = await reopen([4, 2, 5, 99]);
  expect(back.status()).toBe(200);
  expect(await back.json()).toEqual({ reopened: 2 });
  const first = await next();
  expect(first.record).toMatchObject({ lineNumber: 2, position: 3, total: 4 });
  expect(first.record.person.informacoes_adicionais).toBe('x; y');
  await request.post(`/api/import/sessions/${sessionId}/skip`, { data: { lineNumber: 2 } });
  expect((await next()).record).toMatchObject({ lineNumber: 4, position: 4, total: 4 });
  for (const bad of [undefined, [], ['x'], [0], 'abc']) {
    const r = await reopen(bad);
    expect(r.status(), JSON.stringify(bad)).toBe(400);
    expect((await r.json()).message).toBeTruthy();
  }
});

test('48. importação: ajuda, modelos livres, UF em lista, erros com link e aviso ao recarregar', async ({ page }) => {
  const w = watch(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByText('Colunas: nome, cpf, data_nascimento (dd/mm/aaaa ou aaaa-mm-dd) e informacoes_adicionais.')).toBeVisible();
  await expect(page.getByText('Colunas: cpf, tipo (celular, telefone, email ou outro) e valor.')).toBeVisible();
  await expect(page.getByText('Colunas: cpf, cep, numero, complemento, logradouro, bairro, cidade e uf (sigla).')).toBeVisible();
  const modelos = page.getByRole('button', { name: 'Baixar modelo CSV' });
  for (let i = 0; i < 3; i += 1) await expect(modelos.nth(i)).toBeEnabled();
  await expect(page.getByLabel(/^Arquivo de contatos/)).toBeDisabled();
  const guarda = () => page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  expect(await guarda()).toBe(false);
  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Importar', exact: true })).toBeFocused();

  await iniciarImportacao(page, [nextCpfDigits(), nextCpfDigits()], 'ImpUf', { uf: 'XX' });
  expect(await guarda()).toBe(true);
  const uf = page.getByLabel('UF do endereço 1');
  await expect(uf).toHaveValue('');
  await expect(uf).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('UF "XX" não reconhecida. Escolha a UF.')).toBeVisible();

  await page.locator('#imp-name').fill('');
  await page.getByLabel('Valor do contato 1').fill('123');
  await page.getByRole('button', { name: /^Confirmar e próximo/ }).click();
  const alert = page.getByRole('alert');
  await expect(alert).toHaveCount(1);
  await expect(alert).toBeFocused();
  await expect(alert).toContainText('Corrija antes de confirmar');
  await expect(alert.getByRole('listitem')).toHaveCount(3);
  const alvos = [page.locator('#imp-name'), page.getByLabel('Valor do contato 1'), uf];
  for (let i = 0; i < 3; i += 1) {
    await alert.getByRole('listitem').nth(i).locator('a, button').click();
    await expect(alvos[i]).toBeFocused();
    await expect.poll(() => inViewport(page, alvos[i])).toBe(true);
  }
  await page.locator('#imp-name').fill(uName('ImpUf0'));
  await page.getByLabel('Valor do contato 1').fill('(11) 98765-4321');
  await uf.selectOption('SP');
  await expect(uf).not.toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: /^Confirmar e próximo/ }).click();
  await expect(page.locator('.import-summary')).toHaveText('Registro 2 de 2');
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect(page.getByRole('button', { name: 'Voltar às Pessoas' })).toBeVisible();
  expect(await guarda()).toBe(false);
  await page.getByRole('button', { name: 'Voltar às Pessoas' }).click();
  await expect(page.getByRole('button', { name: 'Importar', exact: true })).toBeFocused();

  await iniciarImportacao(page, [nextCpfDigits()], 'ImpUfMin', { uf: ' rj ' });
  await expect(uf).toHaveValue('RJ');
  await expectClean(w);
});

test('49. vínculo, fusão e anexo: busca responde, foco na linha nova e textos no lugar', async ({ page, request }) => {
  const w = watch(page);
  const nome = uName('BuscaVinc');
  await seedPerson(request, nome, nextCpfDigits(), [cellPayload], [addrPayload('4901')]);
  await seedPerson(request, uName('BuscaOutro'), nextCpfDigits(), [cellPayload], [addrPayload('4902')]);
  await page.goto('/');
  await openEditByName(page, nome);
  await expect(page.getByText('Até 2 MB por arquivo.')).toBeVisible();
  const add = page.getByRole('button', { name: 'Adicionar vínculo' });
  await add.click();
  const campo = page.getByLabel('Pessoa do vínculo 1 *');
  await expect(campo).toBeFocused();
  // Alterar a ficha sem escolher ninguém para fundir não acende aviso.
  await nomeInput(page).fill(`${nome} x`);
  await expect(page.getByText('Salve ou descarte as alterações antes de fundir.')).toHaveCount(0);

  const vazio = page.getByText('Nenhuma pessoa encontrada.');
  await page.route(/\/api\/persons\?.*zzz/, async (r) => { await new Promise((ok) => setTimeout(ok, 700)); await r.continue(); });
  await campo.fill('zzz ninguem');
  await page.waitForTimeout(200);
  await expect(vazio).toHaveCount(0);
  await expect(vazio).toBeVisible();
  await campo.fill('zzz outra');
  await expect(vazio).toHaveCount(0);
  // Resposta atrasada da busca anterior não vale.
  await campo.fill(uName('BuscaOutro'));
  await expect(page.locator('.link-picker-results li')).toHaveCount(1);
  await page.waitForTimeout(900);
  await expect(vazio).toHaveCount(0);
  await expect(page.locator('.link-picker-results li')).toHaveCount(1);
  await page.route(/\/api\/persons\?.*falha/, (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
  await campo.fill('falha');
  await expect(page.locator('.link-row').getByRole('alert')).toBeVisible();
  await campo.fill('');
  await expect(page.locator('.link-row').getByRole('alert')).toHaveCount(0);
  await expect(vazio).toHaveCount(0);

  await page.locator('#person-merge-search').fill(uName('BuscaOutro'));
  await page.locator('.merge .link-picker-results button').first().click();
  const frase = page.getByText('Salve ou descarte as alterações antes de fundir.');
  await expect(frase).toBeVisible();
  await expect(frase).not.toHaveClass(/field__error/);
  await expect(page.getByRole('button', { name: 'Fundir pessoas' })).toBeDisabled();
  expect(w.pageErrors).toEqual([]);
});

test('50. conferência: seleção e foco sobrevivem à ficha e o botão em lote fica à vista', async ({ page, request }) => {
  const w = watch(page);
  const cpfs = Array.from({ length: 8 }, () => nextCpfDigits());
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/');
  await iniciarImportacao(page, cpfs, 'ImpConf');
  for (let i = 0; i < cpfs.length; i += 1) {
    await expect(page.locator('#imp-name')).toHaveValue(uName(`ImpConf${i}`));
    await page.getByRole('button', { name: /^Confirmar e próximo/ }).click();
  }
  await page.getByRole('button', { name: 'Ir para a Conferência' }).click();
  await expect(page.getByRole('heading', { name: 'Conferência de importação' })).toBeFocused();
  const linha = (i: number) => page.locator('.conference-row').filter({ hasText: uName(`ImpConf${i}`) });
  const lote = page.getByRole('button', { name: /^Marcar selecionados/ });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(lote).toBeInViewport({ ratio: 1 });
  await linha(1).getByRole('checkbox').check();
  await linha(2).getByRole('checkbox').check();
  await expect(lote).toHaveText('Marcar selecionados como conferidos (2)');

  // Cancelar a ficha: seleção e foco voltam, e o foco não fica atrás do rodapé.
  const abrir = linha(5).getByRole('button', { name: 'Abrir ficha' });
  await abrir.click();
  await expect(nomeInput(page)).toHaveValue(uName('ImpConf5'));
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(lote).toHaveText('Marcar selecionados como conferidos (2)');
  await expect(abrir).toBeFocused();
  await expect.poll(async () => {
    const b = (await abrir.boundingBox())!; const r = (await lote.boundingBox())!;
    return b.y >= 0 && b.y + b.height <= r.y;
  }).toBe(true);

  // Salvar confere a pessoa: ela sai da lista e da seleção.
  await linha(1).getByRole('button', { name: 'Abrir ficha' }).click();
  await saveButton(page).click();
  await expect(linha(1)).toHaveCount(0);
  await expect(lote).toHaveText('Marcar selecionados como conferidos (1)');
  await expect(page.getByRole('heading', { name: 'Conferência de importação' })).toBeFocused();
  await lote.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Marcar como conferidas' }).click();
  await expect(linha(2)).toHaveCount(0);
  await expect(lote).toHaveText('Marcar selecionados como conferidos (0)');
  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Conferência de importação \(/ })).toBeFocused();
  expect((await searchPersonsApi(request, uName('ImpConf'))).total).toBe(8);
  await expectClean(w);
});

test('51. lista: aniversários em uma linha, botões com nome e foco depois de excluir', async ({ page, request }) => {
  const w = watch(page);
  const now = new Date();
  const md = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const nome = (l: string) => `${uName('ExcFoco')} ${l}`;
  for (const l of ['A', 'B', 'C']) {
    const res = await request.post('/api/persons', { data: { ...seedPayload(nome(l), nextCpfDigits(), [cellPayload], [addrPayload(`51${l}`)]), birthDate: `1992-${md}` } });
    expect(res.ok(), await res.text()).toBeTruthy();
  }
  for (const [size, max] of [[{ width: 390, height: 844 }, 160], [{ width: 1440, height: 900 }, 90]] as const) {
    await page.setViewportSize(size);
    await page.goto('/');
    const section = page.locator('.birthdays');
    await expect(section).toContainText(/Próximo: .+, hoje/);
    await expect(section.getByRole('listitem')).toHaveCount(0);
    expect((await section.boundingBox())!.height).toBeLessThanOrEqual(max);
    const ver = section.getByRole('button', { name: /^Ver todos \(\d+\)$/ });
    await expect(ver).toHaveAttribute('aria-expanded', 'false');
  }
  await searchInput(page).fill(uName('ExcFoco'));
  await expect(page.locator('.people-table tbody tr')).toHaveCount(3);
  const excluir = async (l: string) => {
    const b = page.getByRole('button', { name: `Excluir ${nome(l)}`, exact: true });
    await expect(b).toHaveText('Excluir');
    await b.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Excluir pessoa', exact: true }).click();
  };
  const editar = (l: string) => page.getByRole('button', { name: `Editar ${nome(l)}`, exact: true });
  await excluir('B');
  await expect(editar('C')).toBeFocused();
  await excluir('C');
  await expect(editar('A')).toBeFocused();
  await excluir('A');
  await expect(searchInput(page)).toBeFocused();
  await expectClean(w);
});

test('52. aviso no celular: uma linha, ação ao lado do texto e alvos de 44px', async ({ page, request }) => {
  const nome = uName('AvisoCel');
  await seedPerson(request, nome, nextCpfDigits(), [cellPayload], [addrPayload('5201')]);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await openEditByName(page, nome);
    await page.locator('.contact-row').first().getByRole('button', { name: /^Remover/ }).click();
    const aviso = page.locator('.ef-aviso').filter({ hasText: 'Contato removido.' });
    await expect(aviso).toBeVisible();
    await page.waitForTimeout(600);
    expect((await aviso.boundingBox())!.height, `${width}px`).toBeLessThanOrEqual(56);
    for (const n of ['Desfazer', 'Fechar aviso']) {
      const b = (await aviso.getByRole('button', { name: n }).boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
    }
    await aviso.getByRole('button', { name: 'Desfazer' }).click();
  }
});

test('53. auditoria: restaurações vêm antes da História', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  await expect(page.locator('#audit-history-trigger')).toBeVisible();
  const ids = await page.locator('.audit-panel > .accordion .accordion__trigger').evaluateAll((els) => els.map((e) => e.id).filter((i) => /^audit-(backups|restore|history)/.test(i)));
  expect(ids).toEqual(['audit-backups-trigger', 'audit-restore-total-trigger', 'audit-restore-items-trigger', 'audit-history-trigger']);
});

test('54. ficha em edição sem quadro de etapas e com Remover identificado; lista com coluna Nº', async ({ page, request }) => {
  const name = uName('SeisAjustes');
  await seedPerson(request, name, nextCpfDigits(), [cellPayload, { type: 'Email', value: `seis${RUN}@exemplo.com`, digitsValue: null }], [addrPayload('2501')]);
  await openEditByName(page, name);
  await expect(page.locator('.form-steps')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Remover contato 1', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remover contato 2', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remover endereço 1', exact: true })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('columnheader', { name: 'Nº', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Nova pessoa' }).click();
  await expect(page.locator('.form-steps')).toBeVisible();
});

test('55. em 320 px, o botão da restauração fica abaixo do texto', async ({ page, request }) => {
  const name = uName('RestauraEstreita');
  const p = await seedPerson(request, name, nextCpfDigits(), [cellPayload], [addrPayload('2502')]);
  expect((await request.delete(`/api/persons/${p.id}`)).ok()).toBeTruthy();
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  const row = page.locator('#audit-restore-total-panel .restore-row', { hasText: name });
  const texto = (await row.locator(':scope > span').boundingBox())!;
  const botao = (await row.getByRole('button').boundingBox())!;
  expect(botao.y).toBeGreaterThanOrEqual(texto.y + texto.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
