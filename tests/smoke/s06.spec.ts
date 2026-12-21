import { expect, test, type APIRequestContext } from '@playwright/test';

/* S06: busca na Auditoria (M1) e "Selecionar todas desta página" em Grupos (M2). */
const RUN = String(Date.now()).slice(-6);
const LET = RUN.replace(/\d/g, (d) => 'abcdefghij'[Number(d)]); // nome sem dígitos: a busca com 3+ dígitos procura no CPF
let seq = 0;
function cpf(): string {
  seq += 1;
  const d = `6${RUN}${String(seq).padStart(2, '0')}`.split('').map(Number);
  for (const n of [9, 10]) { const r = d.slice(0, n).reduce((t, x, i) => t + x * (n + 1 - i), 0) % 11; d.push(r < 2 ? 0 : 11 - r); }
  return d.join('');
}
async function pessoa(request: APIRequestContext, name: string, doc = cpf()): Promise<number> {
  const res = await request.post('/api/persons', { data: { name, cpf: doc, birthDate: '1990-05-20', additionalInfo: '',
    contacts: [{ type: 'Email', value: `s${RUN}${seq}@x.com`, digitsValue: null }],
    addresses: [{ zipCode: '01310100', street: 'Avenida Paulista', number: '1', complement: '', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP' }] } });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).id;
}

test('74. auditoria: buscar na história por nome sem acento e por CPF', async ({ page, request }) => {
  const a = `Kss${LET} Zélia Antunes`, b = `Kss${LET} Bruno Lima`;
  const docA = cpf();
  await pessoa(request, a, docA); await pessoa(request, b);
  await page.goto('/');
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  const hist = page.locator('#audit-history-panel');
  const busca = page.getByLabel('Buscar na história');
  await expect(busca).toBeVisible();
  await busca.fill(`kss${LET} zelia`);
  await expect(hist.getByText(a).first()).toBeVisible();
  await expect(hist.getByText(b)).toHaveCount(0);
  await busca.fill(`${docA.slice(0, 3)}.${docA.slice(3, 6)}.${docA.slice(6, 9)}`);
  await expect(hist.getByText(a).first()).toBeVisible();
  await expect(hist.getByText(b)).toHaveCount(0);
  await busca.fill(`naoexiste${LET}`);
  await expect(hist.getByText('Nenhuma pessoa encontrada.')).toBeVisible();
  await busca.fill('');
  await expect(hist.getByText(b).first()).toBeVisible();
});

test('75. grupos: selecionar todas desta página e desmarcar', async ({ page, request }) => {
  const ids = [await pessoa(request, `Ksg${RUN} Ana`), await pessoa(request, `Ksg${RUN} Bia`), await pessoa(request, `Ksg${RUN} Caio`)];
  const g = await (await request.post('/api/groups', { data: { name: `Ksg${RUN} Turma`, description: '' } })).json();
  expect((await request.post(`/api/groups/${g.id}/members`, { data: { personIds: ids } })).ok()).toBeTruthy();
  await page.goto('/');
  await page.getByRole('tab', { name: 'Grupos' }).click();
  await page.getByRole('button', { name: `Abrir grupo Ksg${RUN} Turma`, exact: true }).click();
  const todas = page.getByLabel('Selecionar todas desta página').first();
  await expect(todas).not.toBeChecked();
  await page.getByLabel(`Selecionar Ksg${RUN} Ana`).check();
  expect(await todas.evaluate((el: HTMLInputElement) => el.indeterminate)).toBe(true);
  await todas.check();
  await expect(page.getByRole('button', { name: 'Remover selecionadas (3)' })).toBeVisible();
  await todas.uncheck();
  await expect(page.getByRole('button', { name: 'Remover selecionadas (0)' })).toBeVisible();
});
