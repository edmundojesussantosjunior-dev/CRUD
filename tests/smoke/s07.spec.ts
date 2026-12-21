import { expect, test, type APIRequestContext } from '@playwright/test';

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
