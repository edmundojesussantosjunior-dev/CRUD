import { expect, test, type APIRequestContext } from '@playwright/test';

/* S09: contato e endereço principal (D16). */
const RUN = String(Date.now()).slice(-6);
const LET = RUN.replace(/\d/g, (d) => 'abcdefghij'[Number(d)]);
let seq = 0;
function cpf(): string {
  seq += 1;
  const d = `6${RUN}${String(seq).padStart(2, '0')}`.split('').map(Number);
  for (const n of [9, 10]) { const r = d.slice(0, n).reduce((t, x, i) => t + x * (n + 1 - i), 0) % 11; d.push(r < 2 ? 0 : 11 - r); }
  return d.join('');
}
const end = (n: string, city: string, isPrimary?: boolean) => ({ zipCode: '01310100', street: 'Avenida Paulista', number: n, complement: '', neighborhood: 'Bela Vista', city, state: 'SP', ...(isPrimary === undefined ? {} : { isPrimary }) });
const ct = (v: string, isPrimary?: boolean) => ({ type: 'Email', value: v, digitsValue: null, ...(isPrimary === undefined ? {} : { isPrimary }) });
async function criar(request: APIRequestContext, contacts: unknown[], addresses: unknown[]) {
  const r = await request.post('/api/persons', { data: { name: `Principal ${LET} ${seq}`, cpf: cpf(), birthDate: '1990-05-20', additionalInfo: '', contacts, addresses } });
  expect(r.ok(), await r.text()).toBe(true);
  return r.json();
}
const flags = (xs: Array<{ isPrimary: boolean }>) => xs.map((x) => x.isPrimary);

test('85. principal: criar, trocar, apagar e fundir mantêm um principal por pessoa', async ({ request }) => {
  const a = await criar(request, [ct(`a1${RUN}@x.com`), ct(`a2${RUN}@x.com`, true)], [end('1', 'Santos'), end('2', 'Campinas')]);
  expect(flags(a.contacts)).toEqual([false, true]);
  expect(flags(a.addresses)).toEqual([true, false]);
  const dois = await criar(request, [ct(`d1${RUN}@x.com`, true), ct(`d2${RUN}@x.com`, true)], [end('5', 'Itu')]);
  expect(flags(dois.contacts)).toEqual([true, false]);
  const contacts = a.contacts.map((c: any, i: number) => ({ id: c.id, type: c.type, value: c.value, digitsValue: c.digitsValue ?? null, isPrimary: i === 0 }));
  const put = await request.put(`/api/persons/${a.id}`, { data: { name: a.name, cpf: a.cpf, birthDate: a.birthDate, additionalInfo: '', contacts, addresses: a.addresses } });
  expect(put.ok(), await put.text()).toBe(true);
  expect(flags((await put.json()).contacts)).toEqual([true, false]);
  const audit = await (await request.get('/api/audit')).json();
  expect(audit.filter((x: any) => x.personId === a.id && x.tableName === 'Contacts' && x.fieldName === 'IsPrimary').map((x: any) => x.newValue).sort()).toEqual(['0', '1']);
  const put2 = await request.put(`/api/persons/${a.id}`, { data: { name: a.name, cpf: a.cpf, birthDate: a.birthDate, additionalInfo: '', contacts: [contacts[1]].map((c) => ({ ...c, isPrimary: false })), addresses: [a.addresses[1]] } });
  expect(put2.ok(), await put2.text()).toBe(true);
  const depois = await put2.json();
  expect(flags(depois.contacts)).toEqual([true]);
  expect(flags(depois.addresses)).toEqual([true]);
  const b = await criar(request, [ct(`b1${RUN}@x.com`)], [end('9', 'Sorocaba')]);
  expect((await request.post('/api/merge', { data: { survivorId: a.id, loserId: b.id } })).ok()).toBeTruthy();
  const fundida = await (await request.get(`/api/persons/${a.id}`)).json();
  expect(fundida.contacts.filter((c: any) => c.isPrimary).map((c: any) => c.value)).toEqual([`a2${RUN}@x.com`]);
  expect(fundida.addresses.filter((x: any) => x.isPrimary).map((x: any) => x.city)).toEqual(['Campinas']);
});

test('86. principal: a lista devolve o contato principal e a cidade do endereço principal', async ({ request }) => {
  const p = await criar(request, [ct(`l1${RUN}@x.com`), ct(`l2${RUN}@x.com`, true)], [end('1', 'Santos'), end('2', 'Campinas', true)]);
  const lista = await (await request.get(`/api/persons?search=${encodeURIComponent(p.name)}`)).json();
  expect(lista.items.map((i: any) => [i.id, i.primaryContact, i.city])).toEqual([[p.id, `l2${RUN}@x.com`, 'Campinas']]);
});

test('87. principal: na ficha o principal vem primeiro e a marca troca com um clique', async ({ page, request }) => {
  const p = await criar(request, [ct(`f1${RUN}@x.com`), ct(`f2${RUN}@x.com`, true)], [end('1', 'Santos'), end('2', 'Campinas')]);
  await page.goto('/');
  await page.getByLabel('Busca (nome ou CPF)').fill(p.name);
  await page.locator('.people-view').getByRole('button', { name: /^Editar/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Editar pessoa' })).toBeVisible();
  await expect(page.getByLabel('Valor do contato 1 *')).toHaveValue(`f2${RUN}@x.com`);
  await expect(page.getByRole('button', { name: 'Contato 1 principal' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Contato 2 principal' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Contato 2 principal' }).click();
  await expect(page.getByRole('button', { name: 'Contato 1 principal' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Endereço 2 principal' }).click();
  await page.getByRole('button', { name: /Salvar pessoa/ }).click();
  await expect.poll(async () => {
    const d = await (await request.get(`/api/persons/${p.id}`)).json();
    return [d.contacts.find((c: any) => c.isPrimary)?.value, d.addresses.find((a: any) => a.isPrimary)?.city];
  }).toEqual([`f1${RUN}@x.com`, 'Campinas']);
});

test('88. principal: a lista mostra Contato e Cidade, também no cartão do celular', async ({ page, request }) => {
  const p = await criar(request, [ct(`v1${RUN}@x.com`, true)], [end('1', 'Ribeirão Preto', true)]);
  await page.goto('/');
  await page.getByLabel('Busca (nome ou CPF)').fill(p.name);
  const linha = page.locator('.people-table tbody tr').filter({ hasText: p.name });
  await expect(page.locator('.people-table thead th')).toHaveText(['Nº', 'Nome', 'CPF', 'Contato', 'Cidade', 'Nascimento', 'Idade', 'Ações']);
  await expect(linha.locator('td[data-label="Contato"]')).toHaveText(`v1${RUN}@x.com`);
  await expect(linha.locator('td[data-label="Cidade"]')).toHaveText('Ribeirão Preto');
  await page.setViewportSize({ width: 375, height: 800 });
  const antes = await linha.locator('td[data-label="Contato"]').evaluate((e) => getComputedStyle(e, '::before').content);
  expect(antes).toContain('Contato');
  const editar = linha.getByRole('button', { name: /^Editar/ });
  expect((await editar.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('89. modo escuro: segue o sistema, data-theme força, e o CSS só usa tokens', async ({ page }) => {
  const fundo = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const sup = () => page.locator('.table-wrap').first().evaluate((e) => getComputedStyle(e).backgroundColor);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.locator('.people-table tbody tr').first().waitFor();
  expect(await fundo()).toBe('rgb(255, 255, 255)');
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await fundo()).toBe('rgb(15, 23, 34)');
  expect(await sup()).toBe('rgb(22, 32, 45)');
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  expect(await fundo()).toBe('rgb(255, 255, 255)');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  expect(await fundo()).toBe('rgb(15, 23, 34)');
  const css = (await import('node:fs')).readFileSync('client/src/styles.css', 'utf8');
  // Fora dos tokens, só as regras da faixa do topo (escura nos dois temas) usam cor fixa.
  const semTopo = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/[^{}]*\.(app-header|theme-picker)[^{}]*\{[^}]*\}/g, '');
  const soltas = semTopo.split('\n').filter((l) => /#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(l) && !/^\s*--/.test(l));
  expect(soltas).toEqual([]);
});

test('90. seletor de tema no cabeçalho: Sistema, Claro e Escuro, guardado no navegador', async ({ page }) => {
  const fundo = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const tema = page.locator('.app-header').getByLabel('Tema');
  await expect(tema).toHaveValue('system');
  expect(await tema.locator('option').allTextContents()).toEqual(['Sistema', 'Claro', 'Escuro']);
  await tema.selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await fundo()).toBe('rgb(15, 23, 34)');
  await page.reload();
  await expect(page.locator('.app-header').getByLabel('Tema')).toHaveValue('dark');
  expect(await fundo()).toBe('rgb(15, 23, 34)');
  await page.locator('.app-header').getByLabel('Tema').selectOption('system');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);
  expect(await fundo()).toBe('rgb(255, 255, 255)');
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
