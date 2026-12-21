import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

/* Grupos (IMP-098) e Pendências (IMP-099): tela, servidor e banco juntos, no sandbox. */
const RUN = String(Date.now()).slice(-6);
let seq = 0;
function cpf(): string {
  seq += 1;
  const d = `7${RUN}${String(seq).padStart(2, '0')}`.split('').map(Number);
  for (const n of [9, 10]) {
    const r = d.slice(0, n).reduce((t, x, i) => t + x * (n + 1 - i), 0) % 11;
    d.push(r < 2 ? 0 : 11 - r);
  }
  return d.join('');
}
const nome = (t: string) => `Agp${RUN} ${t}`;
async function pessoa(request: APIRequestContext, name: string, phone: string, email?: string): Promise<number> {
  const contacts: any[] = [{ type: 'CellPhone', value: phone, digitsValue: phone }];
  if (email) contacts.push({ type: 'Email', value: email, digitsValue: null });
  const res = await request.post('/api/persons', {
    data: { name, cpf: cpf(), birthDate: '1990-05-20', additionalInfo: '', contacts, addresses: [{ zipCode: '01310100', street: 'Avenida Paulista', number: '1', complement: '', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP' }] },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).id;
}
const abrir = async (page: Page, aba: string) => { await page.goto('/'); await page.getByRole('tab', { name: aba }).click(); };
const botao = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const lateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const fone = () => `119${String(10000000 + Number(RUN) * 10 + (seq % 10)).slice(-8)}`;

test('60. grupo: criar, repetir nome, editar, excluir e desfazer', async ({ page }) => {
  const g = nome('Família');
  await abrir(page, 'Grupos');
  await botao(page, 'Novo grupo').click();
  await page.getByLabel('Nome do grupo *').fill(g);
  await page.getByLabel('Descrição').fill('da casa');
  await botao(page, 'Salvar grupo').click();
  await expect(page.getByText('Grupo criado.')).toBeVisible();
  const linha = page.locator('.group-row', { hasText: g });
  await expect(linha).toContainText('0 pessoas');
  await expect(linha).toContainText('da casa');

  await botao(page, 'Novo grupo').click();
  await page.getByLabel('Nome do grupo *').fill(g.toUpperCase());
  await botao(page, 'Salvar grupo').click();
  await expect(page.locator('.field__error', { hasText: 'Já existe um grupo com esse nome.' })).toBeVisible();
  await expect(page.getByLabel('Nome do grupo *')).toHaveAttribute('aria-invalid', 'true');
  await botao(page, 'Cancelar').click();

  await botao(page, `Editar grupo ${g}`).click();
  await expect(page.getByLabel('Nome do grupo *')).toHaveValue(g);
  await page.getByLabel('Nome do grupo *').fill(`${g} 2`);
  await botao(page, 'Salvar grupo').click();
  await expect(page.getByText('Grupo atualizado.')).toBeVisible();

  await botao(page, `Excluir grupo ${g} 2`).click();
  await expect(page.getByText('Grupo excluído.')).toBeVisible();
  await expect(botao(page, `Excluir grupo ${g} 2`)).toHaveCount(0);
  await botao(page, 'Desfazer').click();
  await expect(page.locator('.group-row', { hasText: `${g} 2` })).toBeVisible();

  await botao(page, `Excluir grupo ${g} 2`).click();
  const sanfona = page.locator('#groups-deleted-trigger');
  if ((await sanfona.getAttribute('aria-expanded')) !== 'true') await sanfona.click();
  await botao(page, `Restaurar grupo ${g} 2`).click();
  await expect(page.locator('.group-row', { hasText: `${g} 2` })).toBeVisible();
});

test('61. grupo aberto: incluir em lote, buscar, remover, desfazer e abrir ficha', async ({ page, request }) => {
  const nomes = ['Bia', 'Caio', 'Davi'].map((n) => nome(`Lote ${n}`));
  for (const n of nomes) await pessoa(request, n, fone());
  const g = nome('Lote');
  await request.post('/api/groups', { data: { name: g } });
  await abrir(page, 'Grupos');
  await botao(page, `Abrir grupo ${g}`).click();
  await expect(page.getByRole('heading', { name: g })).toBeFocused();
  await expect(page.getByText('Nenhuma pessoa neste grupo.')).toBeVisible();
  await botao(page, 'Adicionar pessoas').click();
  const painel = page.locator('.group-add');
  await painel.getByLabel('Buscar pessoas para adicionar').fill(`Agp${RUN} Lote`);
  await expect(painel.locator('.member-row')).toHaveCount(3);
  await expect(painel.getByRole('button', { name: 'Adicionar selecionadas (0)' })).toBeDisabled();
  for (const n of nomes) await painel.getByLabel(`Selecionar ${n}`).check();
  await painel.getByRole('button', { name: 'Adicionar selecionadas (3)' }).click();
  await expect(page.getByText('3 pessoas entraram no grupo.')).toBeVisible();
  const membros = page.locator('.member-row').filter({ has: page.getByRole('button', { name: /^Abrir ficha de/ }) });
  await expect(membros).toHaveCount(3);
  await expect(painel.locator('.member-row')).toHaveCount(0);

  await page.getByLabel('Buscar no grupo').fill('caio');
  await expect(membros).toHaveCount(1);
  await membros.first().getByRole('checkbox').check();
  await page.getByLabel('Buscar no grupo').fill('');
  await expect(membros).toHaveCount(3);
  await botao(page, 'Remover selecionadas (1)').click();
  await expect(page.getByText('1 pessoa saiu do grupo.')).toBeVisible();
  await expect(membros).toHaveCount(2);
  await botao(page, 'Desfazer').click();
  await expect(membros).toHaveCount(3);

  await botao(page, `Abrir ficha de ${nomes[0]}`).click();
  await expect(page.getByLabel('Nome *', { exact: true })).toHaveValue(nomes[0]);
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('tab', { name: 'Grupos' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: g })).toBeVisible();
  await botao(page, 'Voltar para grupos').click();
  await expect(botao(page, `Abrir grupo ${g}`)).toBeFocused();
  await expect(page.locator('.group-row', { hasText: g })).toContainText('3 pessoas');
});

test('62. grupo com mais de 20: a seleção atravessa as páginas', async ({ page, request }) => {
  const ids: number[] = [];
  for (let i = 1; i <= 22; i++) ids.push(await pessoa(request, nome(`Pag ${String(i).padStart(2, '0')}`), fone()));
  const g = await (await request.post('/api/groups', { data: { name: nome('Paginado') } })).json();
  await request.post(`/api/groups/${g.id}/members`, { data: { personIds: ids } });
  await abrir(page, 'Grupos');
  await botao(page, `Abrir grupo ${g.name}`).click();
  await page.getByLabel(`Selecionar ${nome('Pag 01')}`).check();
  await expect(page.getByText('Página 1 de 2')).toBeVisible();
  await page.locator('#panel-grupos').getByRole('button', { name: 'Próxima' }).click();
  await page.getByLabel(`Selecionar ${nome('Pag 22')}`).check();
  await botao(page, 'Remover selecionadas (2)').click();
  await expect(page.getByText('2 pessoas saíram do grupo.')).toBeVisible();
  await expect(page.locator('.member-row')).toHaveCount(20);
  await expect(page.locator('#panel-grupos').getByText(/Página \d de \d/)).toHaveCount(0);
});

test('63. fusão leva os grupos, e a História nomeia grupo e participação', async ({ page, request }) => {
  const [fica, sai] = [await pessoa(request, nome('Fus Fica'), fone()), await pessoa(request, nome('Fus Sai'), fone())];
  const g = await (await request.post('/api/groups', { data: { name: nome('Fundidas') } })).json();
  await request.post(`/api/groups/${g.id}/members`, { data: { personIds: [sai] } });
  expect((await request.post('/api/merge', { data: { survivorId: fica, loserId: sai } })).ok()).toBeTruthy();
  const m = await (await request.get(`/api/groups/${g.id}/members`)).json();
  expect(m.items.map((x: any) => x.id)).toEqual([fica]);
  const exp = await (await request.get('/api/export')).json();
  expect(exp.groups.find((x: any) => x.id === g.id).members.map((x: any) => x.personId)).toEqual([fica]);
  await abrir(page, 'Auditoria');
  await expect(page.getByRole('button', { name: `Grupo — ${nome('Fundidas')}` })).toBeVisible();
  await page.locator('#audit-history-panel').getByRole('button', { name: new RegExp(nome('Fus Fica')) }).click();
  await expect(page.getByText('Entrada em grupo').filter({ visible: true }).first()).toBeVisible();
});

test('64. pendências: telefone repetido, ignorar, desfazer, voltar a mostrar e abrir ficha', async ({ page, request }) => {
  const tel = `119${RUN}77`;
  const [a, b] = [nome('AA Dup Ana'), nome('AA Dup Bia')];
  await pessoa(request, a, tel, `a${RUN}@x.com`);
  await pessoa(request, b, tel, `b${RUN}@x.com`);
  await abrir(page, 'Pendências');
  const painel = page.locator('#panel-pendencias');
  // A tela abre no primeiro tipo com algo aberto; aqui há telefone repetido, mas escolhemos de propósito.
  await botao(page, /^Telefone repetido \(\d+\)$/).click();
  await expect(botao(page, /^Telefone repetido \(\d+\)$/)).toHaveAttribute('aria-pressed', 'true');
  const acha = async (n: string) => {
    const linha = painel.locator('.pending-row', { hasText: n });
    for (let i = 0; i < 30 && (await linha.count()) === 0; i++) {
      const prox = painel.getByRole('button', { name: 'Próxima' });
      if (!(await prox.count()) || (await prox.isDisabled())) break;
      await prox.click();
      await expect(painel.locator('[aria-busy="true"]')).toHaveCount(0);
      await page.waitForTimeout(80);
    }
    return linha;
  };
  await expect(painel.locator('.pending-row').first()).toBeVisible();
  await expect(await acha(`${a} `).then(() => painel.locator('.pending-row', { hasText: `também está em ${b}` }))).toBeVisible();
  const abertas = Number((await botao(page, /^Abertas \(\d+\)$/).textContent())!.match(/\d+/)![0]);
  await botao(page, `Ignorar pendência de ${a}`).click();
  await expect(page.getByText('Pendência ignorada.')).toBeVisible();
  await expect(botao(page, `Abertas (${abertas - 1})`)).toBeVisible();
  await expect(botao(page, `Ignorar pendência de ${a}`)).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement !== document.body), 'foco não se perde').toBe(true);
  await botao(page, 'Desfazer').click();
  await expect(botao(page, `Abertas (${abertas})`)).toBeVisible();
  await botao(page, `Ignorar pendência de ${a}`).click();
  await botao(page, /^Ignoradas \(\d+\)$/).click();
  await botao(page, `Voltar a mostrar pendência de ${a}`).click();
  await expect(page.getByText('Pendência voltou para a lista.').first()).toBeVisible();
  await expect(page.getByText('Nenhuma pendência ignorada.')).toBeVisible();

  await botao(page, /^Abertas \(\d+\)$/).click();
  await expect(painel.locator('.pending-row').first()).toBeVisible();
  await acha(b);
  await botao(page, `Abrir ficha de ${b}`).click();
  await expect(page.getByLabel('Nome *', { exact: true })).toHaveValue(b);
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('tab', { name: 'Pendências' })).toHaveAttribute('aria-selected', 'true');
});

test('65. pendência resolvida some ao voltar para a aba; ficha aberta não é trocada', async ({ page, request }) => {
  const n = `Aaaa Agp${RUN} SemMail`; // começa a lista mesmo numa base cheia
  await pessoa(request, n, fone());
  await abrir(page, 'Pendências');
  await botao(page, /^Sem e-mail \(\d+\)$/).click();
  await botao(page, `Abrir ficha de ${n}`).click();
  await page.getByRole('button', { name: 'Adicionar contato' }).click();
  await page.getByLabel('Tipo do contato 2 *').selectOption({ label: 'E-mail' });
  await page.getByLabel('Valor do contato 2 *').fill(`c${RUN}@x.com`);
  await page.getByRole('tab', { name: 'Pendências' }).click();
  await page.locator('#panel-pendencias').getByRole('button', { name: /^Abrir ficha de/ }).first().click();
  await expect(page.getByText('Já existe uma ficha aberta. Salve ou cancele antes de abrir outra.')).toBeVisible();
  await expect(page.getByLabel('Valor do contato 2 *')).toHaveValue(`c${RUN}@x.com`);
  await page.getByRole('button', { name: /Salvar pessoa/ }).click();
  await expect(page.getByRole('tab', { name: 'Pendências' })).toHaveAttribute('aria-selected', 'true');
  await expect(botao(page, `Abrir ficha de ${n}`)).toHaveCount(0);
});

test('66. as abas e as duas telas cabem em 320 px, com teclado', async ({ page, request }) => {
  await request.post('/api/groups', { data: { name: nome('Grupo de nome bem comprido para caber em tela estreita') } });
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Pessoas' }).focus();
  for (const aba of ['Grupos', 'Acompanhamento', 'Pendências', 'Auditoria', 'Pessoas']) {
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: aba })).toBeFocused();
    await expect(page.getByRole('tab', { name: aba })).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(150);
    expect(await lateral(page), aba).toBeLessThanOrEqual(0);
    const caixa = (await page.getByRole('tab', { name: aba }).boundingBox())!;
    expect(caixa.x + caixa.width, `${aba} visível`).toBeLessThanOrEqual(321);
  }
  await page.getByRole('tab', { name: 'Pendências' }).click();
  for (const b of await page.locator('#panel-pendencias button:visible').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
});
