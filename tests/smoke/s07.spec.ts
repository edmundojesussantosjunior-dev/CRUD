import { expect, test, type APIRequestContext } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/* S07: importação endurecida (codificação, confirmação dupla) e nome atual na Auditoria. */
const RUN = String(Date.now()).slice(-6);
const LET = RUN.replace(/\d/g, (d) => 'abcdefghij'[Number(d)]);
let seq = 0;
function cpf(): string {
  seq += 1;
  const d = `5${RUN}${String(seq).padStart(2, '0')}`.split('').map(Number);
  for (const n of [9, 10]) { const r = d.slice(0, n).reduce((t, x, i) => t + x * (n + 1 - i), 0) % 11; d.push(r < 2 ? 0 : 11 - r); }
  return d.join('');
}
async function sessao(request: APIRequestContext, pessoas: Buffer | string): Promise<string> {
  const { sessionId } = await (await request.post('/api/import/sessions')).json();
  const put = async (kind: string, data: Buffer | string) => { const r = await request.put(`/api/import/sessions/${sessionId}/files/${kind}`, { headers: { 'content-type': 'text/csv' }, data }); expect(r.ok(), await r.text()).toBe(true); };
  await put('pessoas', pessoas); await put('contatos', 'cpf,tipo,valor\n'); await put('enderecos', 'cpf,cep,numero,complemento,logradouro,bairro,cidade,uf\n');
  return sessionId;
}
const payload = (name: string, doc: string) => ({ name, cpf: doc, birthDate: '1990-05-20', additionalInfo: '',
  contacts: [{ type: 'Email', value: `i${RUN}${seq}@x.com`, digitsValue: null }],
  addresses: [{ zipCode: '01310100', street: 'Avenida Paulista', number: '1', complement: '', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP' }] });

test('76. importação: CSV em Latin-1 e em UTF-16 chega com acentos', async ({ request }) => {
  const doc = cpf();
  const csv = `nome;cpf;data_nascimento;informacoes_adicionais\nJoão Ávila ${LET};${doc};1990-05-20;ação\n`;
  for (const [nome, buf] of [['latin1', Buffer.from(csv, 'latin1')], ['utf16', Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(csv, 'utf16le')])]] as const) {
    const id = await sessao(request, buf);
    const next = await (await request.get(`/api/import/sessions/${id}/next`)).json();
    expect(next.record?.person?.nome, nome).toBe(`João Ávila ${LET}`);
    expect(next.record?.person?.informacoes_adicionais, nome).toBe('ação');
  }
  const { sessionId } = await (await request.post('/api/import/sessions')).json();
  const ruim = await request.put(`/api/import/sessions/${sessionId}/files/pessoas`, { headers: { 'content-type': 'text/csv' }, data: Buffer.from([0xff, 0xfe, 0x41, 0x00, 0x00, 0xd8, 0x41]) });
  expect(ruim.status()).toBe(400);
  expect((await ruim.json()).message).toContain('UTF-16');
});

test('77. importação: a mesma linha não é confirmada duas vezes', async ({ request }) => {
  const [d1, d2] = [cpf(), cpf()];
  const id = await sessao(request, `nome;cpf;data_nascimento;informacoes_adicionais\nDupla ${LET};${d1};1990-05-20;\n`);
  const r1 = await request.post(`/api/import/sessions/${id}/confirm`, { data: { lineNumber: 2, person: payload(`Dupla ${LET}`, d1) } });
  expect(r1.status(), await r1.text()).toBe(201);
  const r2 = await request.post(`/api/import/sessions/${id}/confirm`, { data: { lineNumber: 2, person: payload(`Outra ${LET}`, d2) } });
  expect(r2.status()).toBe(409);
  expect((await r2.json()).message).toBe('Este registro já foi importado ou pulado.');
  const busca = await (await request.get(`/api/persons?search=${d2}`)).json();
  expect(busca.total).toBe(0);
  const r3 = await request.post(`/api/import/sessions/${id}/confirm`, { data: { lineNumber: 9, person: payload(`Nada ${LET}`, d2) } });
  expect(r3.status()).toBe(409);
});

test('78. auditoria: cartão mostra o nome atual depois de renomear', async ({ page, request }) => {
  const doc = cpf();
  const antigo = `Ren${LET} Antigo`, novo = `Ren${LET} Novo Nome`;
  const id = (await (await request.post('/api/persons', { data: payload(antigo, doc) })).json()).id;
  const atual = await (await request.get(`/api/persons/${id}`)).json();
  const put = await request.put(`/api/persons/${id}`, { data: { ...payload(novo, doc), contacts: atual.contacts, addresses: atual.addresses } });
  expect(put.ok(), await put.text()).toBe(true);
  await page.goto('/');
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  const hist = page.locator('#audit-history-panel');
  await page.getByLabel('Buscar na história').fill(`ren${LET} novo`);
  await expect(hist.locator('.accordion__trigger', { hasText: novo }).first()).toBeVisible();
  await expect(hist.locator('.accordion__trigger', { hasText: antigo })).toHaveCount(0);
});

test('79. pendências: e-mail repetido abre a fusão já escolhida e cria acompanhamento', async ({ page, request }) => {
  const [d1, d2] = [cpf(), cpf()];
  const mail = `dup${RUN}${LET}@x.com`;
  const p1 = { ...payload(`Pen${LET} Um`, d1), contacts: [{ type: 'Email', value: mail, digitsValue: null }] };
  const p2 = { ...payload(`Pen${LET} Dois`, d2), contacts: [{ type: 'Email', value: mail.toUpperCase(), digitsValue: null }] };
  const ids: number[] = [];
  for (const p of [p1, p2]) { const r = await request.post('/api/persons', { data: p }); expect(r.ok(), await r.text()).toBe(true); ids.push((await r.json()).id); }
  await page.goto('/');
  await page.getByRole('tab', { name: 'Pendências' }).click();
  await page.getByRole('button', { name: /^E-mail repetido \(\d+\)$/ }).click();
  const linha = page.locator('.pending-row').filter({ has: page.locator('strong', { hasText: `Pen${LET} Dois` }) });
  await expect(page.locator('ul.restore-list')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.pending-row').first()).toBeVisible();
  while (!(await linha.count())) { await page.getByRole('button', { name: /Próxima/ }).click(); await expect(page.locator('ul.restore-list')).toHaveAttribute('aria-busy', 'false'); }
  await expect(linha).toContainText(`também está em Pen${LET} Um`);
  await linha.getByRole('button', { name: `Fundir Pen${LET} Dois com outra pessoa` }).click();
  await expect(page.locator('#person-merge-heading')).toBeVisible();
  await expect(page.locator('.field__read-only', { hasText: `Pen${LET} Um` })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).first().click();
  await expect(page.getByRole('tab', { name: 'Pendências' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: /^E-mail repetido \(\d+\)$/ }).click();
  await expect(page.locator('ul.restore-list')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.pending-row').first()).toBeVisible();
  while (!(await linha.count())) { await page.getByRole('button', { name: /Próxima/ }).click(); await expect(page.locator('ul.restore-list')).toHaveAttribute('aria-busy', 'false'); }
  await linha.getByRole('button', { name: `Criar acompanhamento para Pen${LET} Dois` }).click();
  await expect(page.getByLabel('Título *')).toBeVisible();
  await page.getByRole('tab', { name: 'Pessoas' }).click();
  await page.getByRole('tab', { name: 'Pendências' }).click();
  await expect(page.getByLabel('Título *')).toHaveCount(0);
  await page.getByRole('button', { name: /^E-mail repetido \(\d+\)$/ }).click();
  await expect(page.locator('ul.restore-list')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.pending-row').first()).toBeVisible();
  while (!(await linha.count())) { await page.getByRole('button', { name: /Próxima/ }).click(); await expect(page.locator('ul.restore-list')).toHaveAttribute('aria-busy', 'false'); }
  await linha.getByRole('button', { name: `Criar acompanhamento para Pen${LET} Dois` }).click();
  await page.getByLabel('Título *').fill(`Conferir ${LET}`);
  await page.getByRole('button', { name: /Salvar/ }).click();
  await expect.poll(async () => ((await (await request.get(`/api/persons/${ids[1]}/followups`)).json()).items as Array<{ title: string }>).some((x) => x.title === `Conferir ${LET}`)).toBe(true);
  const items = (await (await request.get(`/api/persons/${ids[1]}/followups`)).json()).items as Array<{ title: string; status: string; personName: string }>;
  const c = items.find((x) => x.title === `Conferir ${LET}`);
  await expect(linha.getByRole('button', { name: `Criar acompanhamento para Pen${LET} Dois` })).toBeFocused();
  expect(c?.status).toBe('todo');
  expect(c?.personName).toBe(`Pen${LET} Dois`);
});

test('80. pendências no celular: tipo escolhido numa lista, sem os oito botões', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Pendências' }).click();
  const lista = page.getByRole('combobox', { name: 'Tipo de pendência' });
  await expect(lista).toBeVisible();
  await expect(page.getByRole('button', { name: /^Dado suspeito \(\d+\)$/ })).toBeHidden();
  await expect(lista.locator('option')).toHaveCount(8);
  await expect(lista.locator('option').nth(1)).toHaveText(/^E-mail repetido \(\d+\)$/);
  await lista.selectOption({ label: (await lista.locator('option').nth(7).textContent())! });
  await expect(lista).toHaveValue('suspicious');
  await expect(page.getByRole('button', { name: /^Abertas \(\d+\)$/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole('button', { name: /^Dado suspeito \(\d+\)$/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(lista).toBeHidden();
});

test('81. importação: se o arquivo não aceita a marca, a pessoa não fica gravada', async ({ request }) => {
  const doc = cpf();
  const id = await sessao(request, `nome;cpf;data_nascimento;informacoes_adicionais\nTrava ${LET};${doc};1990-05-20;\n`);
  // Mesmo caminho do servidor do smoke (tests/smoke/prepare.mjs): <tmp>/cadastro-smoke-sandbox/importacoes/<sessão>.
  const arquivo = path.join(os.tmpdir(), 'cadastro-smoke-sandbox', 'importacoes', id, 'pessoas.csv');
  expect(fs.existsSync(arquivo)).toBe(true);
  fs.chmodSync(arquivo, 0o444); // só leitura: a troca do arquivo pela versão marcada falha
  try {
    const r = await request.post(`/api/import/sessions/${id}/confirm`, { data: { lineNumber: 2, person: payload(`Trava ${LET}`, doc) } });
    expect(r.status()).toBe(500);
    expect((await r.json()).message).toContain('nada foi gravado');
    expect((await (await request.get(`/api/persons?search=${doc}`)).json()).total).toBe(0);
  } finally {
    fs.chmodSync(arquivo, 0o666);
  }
  const ok = await request.post(`/api/import/sessions/${id}/confirm`, { data: { lineNumber: 2, person: payload(`Trava ${LET}`, doc) } });
  expect(ok.status(), await ok.text()).toBe(201);
  expect((await (await request.get(`/api/persons?search=${doc}`)).json()).total).toBe(1);
});

test('82. pendências: lote depois da lista e com concordância, CPF inteiro, seleção e tipos zerados visíveis', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Pendências' }).click();
  await expect(page.locator('ul.restore-list')).toHaveAttribute('aria-busy', 'false');
  const linhas = page.locator('.pending-row');
  await expect(linhas.first()).toBeVisible();
  const n = await linhas.count();
  const lote = page.getByRole('button', { name: n === 1 ? 'Ignorar esta pendência' : `Ignorar as ${n} desta página` });
  await expect(lote).toBeVisible();
  // O lote vem depois da lista, não acima dela.
  expect(await lote.evaluate((b) => !!(document.querySelector('ul.restore-list')!.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  // CPF num trecho que não quebra.
  const cpf = linhas.first().locator('.nowrap');
  await expect(cpf).toContainText(/CPF \d{3}\.\d{3}\.\d{3}-\d{2}/);
  expect(await cpf.evaluate((e) => getComputedStyle(e).whiteSpace)).toBe('nowrap');
  // Tipo selecionado com borda mais grossa; tipo zerado discreto.
  const ativo = page.locator('.pending-kind-group .pending-choice[aria-pressed="true"]');
  expect(await ativo.evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe('2px');
  const zerado = page.locator('.pending-kind-group .pending-choice[data-empty="true"]').first();
  await expect(zerado).toHaveText(/\(0\)$/);
  const corZero = await zerado.evaluate((e) => getComputedStyle(e).color);
  const corAtivo = await ativo.evaluate((e) => getComputedStyle(e).color);
  expect(corZero).not.toBe(corAtivo);
});

test('83. exportar: CSV da busca com nome datado, auditoria e ida e volta na importação', async ({ request }) => {
  const doc = cpf();
  const nome = `Exporta ${LET}`;
  const r = await request.post('/api/persons', { data: { ...payload(nome, doc), additionalInfo: '=1+1' } });
  expect(r.ok(), await r.text()).toBe(true);
  const ruim = await request.get('/api/export/planilha?search=x');
  expect(ruim.status()).toBe(400);
  const res = await request.get(`/api/export/pessoas?search=${encodeURIComponent(nome)}`);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('text/csv');
  expect(res.headers()['content-disposition']).toMatch(/attachment; filename="pessoas_\d{4}-\d{2}-\d{2}_\d{4}\.csv"/);
  const csv = await res.text();
  const linhas = csv.replace(/^\uFEFF/, '').split('\r\n').filter(Boolean);
  expect(linhas).toEqual(['nome;cpf;data_nascimento;informacoes_adicionais', `${nome};${doc.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')};20/05/1990;'=1+1`]);
  const cont = await (await request.get(`/api/export/contatos?search=${encodeURIComponent(nome)}`)).text();
  expect(cont).toContain(';email;');
  const audit = await (await request.get('/api/audit')).json();
  expect(audit.some((a: { tableName: string; newValue: string }) => a.tableName === 'Export' && a.newValue === `pessoas:1:${nome}`)).toBe(true);
  const id = await sessao(request, csv);
  const next = await (await request.get(`/api/import/sessions/${id}/next`)).json();
  expect(next.record?.person?.informacoes_adicionais).toBe('=1+1');
});

test('84. exportar: menu na lista com a contagem e registro legível na Auditoria', async ({ page, request }) => {
  const nome = `Menu ${LET}`;
  const r = await request.post('/api/persons', { data: payload(nome, cpf()) });
  expect(r.ok(), await r.text()).toBe(true);
  await page.goto('/');
  await page.getByLabel('Busca (nome ou CPF)').fill(nome);
  await expect(page.locator('.people-view').getByText(nome)).toBeVisible();
  await page.getByText('Exportar CSV', { exact: true }).click();
  const menu = page.locator('.export-menu');
  await expect(menu).toContainText('1 pessoa da busca atual');
  const link = menu.getByRole('link', { name: 'Pessoas' });
  await expect(menu.getByRole('link')).toHaveText(['Pessoas', 'Contatos', 'Endereços']);
  expect(await link.getAttribute('href')).toBe(`/api/export/pessoas?search=${encodeURIComponent(nome)}`);
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(download.suggestedFilename()).toMatch(/^pessoas_\d{4}-\d{2}-\d{2}_\d{4}\.csv$/);
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  await page.getByLabel('Buscar na história').fill('Exportação');
  await page.locator('.person-timelines').getByRole('button').first().click();
  await expect(page.getByText('Lista exportada').first()).toBeVisible();
  await expect(page.getByText(`Pessoas: 1 pessoa, busca "${nome}"`).first()).toBeVisible();
});
