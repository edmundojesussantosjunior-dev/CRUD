import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

/* Acompanhamento com kanban (S05): tela, servidor e banco juntos, no sandbox. */
const RUN = String(Date.now()).slice(-6);
let seq = 0;
function cpf(): string {
  seq += 1;
  const d = `8${RUN}${String(seq).padStart(2, '0')}`.split('').map(Number);
  for (const n of [9, 10]) { const r = d.slice(0, n).reduce((t, x, i) => t + x * (n + 1 - i), 0) % 11; d.push(r < 2 ? 0 : 11 - r); }
  return d.join('');
}
const nome = (t: string) => `Kbn${RUN} ${t}`;
async function pessoa(request: APIRequestContext, name: string): Promise<number> {
  const res = await request.post('/api/persons', { data: { name, cpf: cpf(), birthDate: '1990-05-20', additionalInfo: '',
    contacts: [{ type: 'Email', value: `k${RUN}${seq}@x.com`, digitsValue: null }],
    addresses: [{ zipCode: '01310100', street: 'Avenida Paulista', number: '1', complement: '', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP' }] } });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).id;
}
const dia = (n: number) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const br = (iso: string) => iso.split('-').reverse().join('/');
const aba = async (page: Page) => { await page.goto('/'); await page.getByRole('tab', { name: 'Acompanhamento' }).click(); };
const coluna = (page: Page, t: string) => page.locator('#panel-acompanhamento .kanban-col').filter({ has: page.getByRole('heading', { name: new RegExp(`^${t}( \\(\\d+\\))?$`) }) });
const cartao = (page: Page, titulo: string) => page.locator('#panel-acompanhamento .followup-card', { hasText: titulo });

test('67. criar acompanhamento pelo quadro, com busca de pessoa e validação', async ({ page, request }) => {
  const n = nome('Ana Criar'); await pessoa(request, n);
  await aba(page);
  await page.getByRole('button', { name: 'Novo acompanhamento' }).click();
  await page.getByRole('button', { name: 'Salvar acompanhamento' }).click();
  await expect(page.getByText('Informe o título.')).toBeVisible();
  await page.getByLabel('Pessoa *').fill(n);
  await page.getByRole('option', { name: new RegExp(n) }).click();
  await page.getByLabel('Título *').fill(`Ligar ${RUN}`);
  await page.getByLabel('Observação').fill('sobre o contrato');
  await page.getByLabel('Data de retorno').fill(dia(3));
  await page.getByRole('button', { name: 'Salvar acompanhamento' }).click();
  await expect(page.getByText('Acompanhamento criado.')).toBeVisible();
  const c = coluna(page, 'A fazer').locator('.followup-card', { hasText: `Ligar ${RUN}` });
  await expect(c).toContainText(n);
  await expect(c).toContainText(br(dia(3)));
  await expect(c).not.toContainText('Atrasado');
});

test('68. atrasado é sinalizado por texto; concluído não', async ({ page, request }) => {
  const id = await pessoa(request, nome('Bia Atraso'));
  await request.post('/api/followups', { data: { personId: id, title: `Vencido ${RUN}`, dueDate: dia(-2) } });
  await request.post('/api/followups', { data: { personId: id, title: `Feito ${RUN}`, dueDate: dia(-2), status: 'done' } });
  await aba(page);
  await page.getByLabel('Buscar acompanhamento').fill(nome('Bia Atraso'));
  await expect(cartao(page, `Vencido ${RUN}`)).toContainText('Atrasado');
  await expect(coluna(page, 'Concluído').locator('.followup-card', { hasText: `Feito ${RUN}` })).not.toContainText('Atrasado');
});

test('69. mover por botão, desfazer e foco', async ({ page, request }) => {
  const n = nome('Caio Mover'); const id = await pessoa(request, n);
  await request.post('/api/followups', { data: { personId: id, title: `Mover ${RUN}` } });
  await aba(page);
  await page.getByLabel('Buscar acompanhamento').fill(n);
  await page.getByRole('button', { name: `Mover Mover ${RUN} de ${n}` }).click();
  await page.getByRole('menuitem', { name: 'Aguardando retorno' }).click();
  await expect(page.getByText('Movido para Aguardando retorno.')).toBeVisible();
  await expect(coluna(page, 'Aguardando retorno').locator('.followup-card', { hasText: `Mover ${RUN}` })).toBeVisible();
  expect(await page.evaluate(() => document.activeElement !== document.body), 'foco não se perde').toBe(true);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(coluna(page, 'A fazer').locator('.followup-card', { hasText: `Mover ${RUN}` })).toBeVisible();
});

test('70. arrastar entre colunas usa a mesma ação', async ({ page, request }) => {
  const n = nome('Davi Arrasta'); const id = await pessoa(request, n);
  await request.post('/api/followups', { data: { personId: id, title: `Arrasta ${RUN}` } });
  await aba(page);
  await page.getByLabel('Buscar acompanhamento').fill(n);
  await cartao(page, `Arrasta ${RUN}`).dragTo(coluna(page, 'Em andamento'));
  await expect(page.getByText('Movido para Em andamento.')).toBeVisible();
  await expect(coluna(page, 'Em andamento').locator('.followup-card', { hasText: `Arrasta ${RUN}` })).toBeVisible();
});

test('71. editar, excluir e desfazer', async ({ page, request }) => {
  const n = nome('Eva Editar'); const id = await pessoa(request, n);
  await request.post('/api/followups', { data: { personId: id, title: `Editar ${RUN}` } });
  await aba(page);
  await page.getByLabel('Buscar acompanhamento').fill(n);
  await page.getByRole('button', { name: `Editar Editar ${RUN} de ${n}` }).click();
  await expect(page.getByLabel('Título *')).toHaveValue(`Editar ${RUN}`);
  await page.getByLabel('Título *').fill(`Editado ${RUN}`);
  await page.getByRole('button', { name: 'Salvar acompanhamento' }).click();
  await expect(page.getByText('Acompanhamento atualizado.')).toBeVisible();
  await page.getByRole('button', { name: `Editar Editado ${RUN} de ${n}` }).click();
  await page.getByRole('button', { name: 'Excluir acompanhamento' }).click();
  await expect(page.getByText('Acompanhamento excluído.')).toBeVisible();
  await expect(cartao(page, `Editado ${RUN}`)).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(cartao(page, `Editado ${RUN}`)).toBeVisible();
});

test('72. seção na ficha: lista e cria já ligado à pessoa', async ({ page, request }) => {
  const n = nome('Fabi Ficha'); const id = await pessoa(request, n);
  await request.post('/api/followups', { data: { personId: id, title: `Na ficha ${RUN}` } });
  await page.goto('/');
  await page.getByRole('searchbox').first().fill(n);
  await page.getByRole('button', { name: new RegExp(`Editar ${n}`) }).first().click();
  const sec = page.locator('.person-followups');
  await expect(sec.getByRole('heading', { name: 'Acompanhamentos' })).toBeVisible();
  await expect(sec).toContainText(`Na ficha ${RUN}`);
  await sec.getByRole('button', { name: 'Novo acompanhamento' }).click();
  await expect(page.getByLabel('Pessoa *')).toHaveCount(0);
  await page.getByLabel('Título *').fill(`Da ficha ${RUN}`);
  await page.getByRole('button', { name: 'Salvar acompanhamento' }).click();
  await expect(sec).toContainText(`Da ficha ${RUN}`);
  const lista = await (await request.get(`/api/persons/${id}/followups`)).json();
  expect(lista.items.map((x: any) => x.title).sort()).toEqual([`Da ficha ${RUN}`, `Na ficha ${RUN}`]);
});

test('73. fusão leva os acompanhamentos; exportação os inclui; 320 px sem rolagem lateral', async ({ page, request }) => {
  const [fica, sai] = [await pessoa(request, nome('Gil Fica')), await pessoa(request, nome('Gil Sai'))];
  const f = await (await request.post('/api/followups', { data: { personId: sai, title: `Fusão ${RUN}` } })).json();
  expect((await request.post('/api/merge', { data: { survivorId: fica, loserId: sai } })).ok()).toBeTruthy();
  expect((await (await request.get(`/api/persons/${fica}/followups`)).json()).items.map((x: any) => x.id)).toContain(f.id);
  const exp = await (await request.get('/api/export')).json();
  expect(exp.followups.find((x: any) => x.id === f.id).personId).toBe(fica);
  await page.setViewportSize({ width: 320, height: 700 });
  await aba(page);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
