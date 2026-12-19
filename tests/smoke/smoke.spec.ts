import { expect, test, type Page } from '@playwright/test';

/*
 * Smoke E2E (caminho feliz) contra o sandbox em 127.0.0.1:3935.
 * workers=1 + um único arquivo: os testes rodam em ordem e compartilham o DB
 * do sandbox; cada teste usa nome/CPF únicos (sufixo RUN) quando a ordem importa.
 * Nada aqui fala com 5173/3001 nem com o database.sqlite real (ver prepare.mjs).
 */

const RUN = String(Date.now()).slice(-6);
const NAME_A = `Aasmoke ${RUN} Alpha`;
const NAME_A2 = `Aasmoke ${RUN} AlphaEditado`;
const NAME_DUP = `Aasmoke ${RUN} Duplicado`;
const NAME_C = `Aasmoke ${RUN} CtrlEnter`;
const NAME_D = `Aasmoke ${RUN} Delta`;
const NAME_D2 = `Aasmoke ${RUN} DeltaEditado`;
const BIRTH = '1990-05-20';
const CELL = '11987654321';

/** Gera os 2 dígitos verificadores de um CPF a partir dos 9 dígitos-base. */
function cpfDigitsFromBase9(base9: string): string {
  const d = base9.split('').map(Number);
  const check = (upTo: number): number => {
    let total = 0;
    for (let i = 0; i < upTo; i++) total += d[i] * (upTo + 1 - i);
    const r = total % 11;
    return r < 2 ? 0 : 11 - r;
  };
  d.push(check(9)); // 1º DV entra no array antes do cálculo do 2º
  d.push(check(10));
  return d.join('');
}
function formatCpf(digits: string): string {
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}
const CPF_A = '52998224725'; // 529.982.247-25 (válido, pedido do dono)
const CPF_C = cpfDigitsFromBase9('390533447');
const CPF_D = cpfDigitsFromBase9('123456789');

const nomeInput = (page: Page) => page.getByLabel('Nome *', { exact: true });
const cpfInput = (page: Page) => page.getByLabel('CPF *', { exact: true });
const birthInput = (page: Page) => page.getByLabel('Data de nascimento *', { exact: true });
const searchInput = (page: Page) => page.getByLabel('Busca (nome ou CPF)');
const saveButton = (page: Page) => page.getByRole('button', { name: /Salvar pessoa/ });
// Linha da pessoa: exige a célula Nome com o texto exato — `hasText` sozinho
// casaria também com a linha vazia "Nenhuma pessoa encontrada para “<busca>”".
const rowByName = (page: Page, name: string) =>
  page.locator('tbody tr').filter({ has: page.getByRole('cell', { name, exact: true }) }).first();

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

async function fillPersonal(page: Page, name: string, cpfDigits: string): Promise<void> {
  await nomeInput(page).fill(name);
  await cpfInput(page).fill(formatCpf(cpfDigits));
  await birthInput(page).fill(BIRTH);
}

async function confirmFirstContact(page: Page): Promise<void> {
  await expandIfClosed(page, /Contatos \(/);
  await page.getByLabel('Tipo do contato 1 *').selectOption({ label: 'Celular' });
  await page.getByLabel('Valor do contato 1 *').fill(CELL);
  const row = page.locator('.contact-row').first();
  await row.getByRole('button', { name: 'Confirmar' }).click();
  await expect(row.getByText('Confirmado nesta tela')).toBeVisible();
}

/** Endereço manual e determinístico (sem rede): CEP Paulista preenchido à mão. */
async function confirmFirstAddressManually(page: Page): Promise<void> {
  await expandIfClosed(page, /Endereços \(/);
  await page.getByLabel('CEP do endereço 1 *').fill('01310100');
  await page.getByLabel('Número do endereço 1 *').fill('1000');
  await page.getByLabel('Logradouro do endereço 1 *').fill('Avenida Paulista');
  await page.getByLabel('Bairro do endereço 1 *').fill('Bela Vista');
  await page.getByLabel('Cidade do endereço 1 *').fill('São Paulo');
  await page.getByLabel('UF do endereço 1 *').selectOption('SP');
  const row = page.locator('.address-row').first();
  await row.getByRole('button', { name: 'Confirmar' }).click();
  await expect(row.getByText('Confirmado nesta tela')).toBeVisible();
}

async function searchFor(page: Page, term: string): Promise<void> {
  await searchInput(page).fill(term);
}

async function expectPersonInList(page: Page, name: string): Promise<void> {
  await searchFor(page, name.toLowerCase());
  await expect(rowByName(page, name)).toBeVisible();
}

async function createPersonManually(page: Page, name: string, cpfDigits: string): Promise<void> {
  await openNewPerson(page);
  await fillPersonal(page, name, cpfDigits);
  await confirmFirstContact(page);
  await confirmFirstAddressManually(page);
  await saveButton(page).click();
  await expect(page.getByText('Pessoa cadastrada com sucesso.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nova pessoa', exact: true })).toBeVisible();
}

async function restoreTotalFromAudit(page: Page, name: string): Promise<void> {
  await page.getByRole('tab', { name: 'Auditoria' }).click();
  await expandIfClosed(page, /Restaurar total/);
  const row = page.locator('.restore-row').filter({ hasText: name }).first();
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Restaurar', exact: true }).click();
  await expect(page.getByText(`Pessoa “${name}” restaurada com sucesso.`)).toBeVisible();
}

test('1. criar pessoa completa (CEP 01310100/Buscar com fallback manual determinístico)', async ({ page }) => {
  await openNewPerson(page);
  await fillPersonal(page, NAME_A, CPF_A);
  await confirmFirstContact(page);

  await expandIfClosed(page, /Endereços \(/);
  await page.getByLabel('CEP do endereço 1 *').fill('01310100');
  await page.getByLabel('Número do endereço 1 *').fill('1000');
  const street = page.getByLabel('Logradouro do endereço 1 *');
  await page.locator('.address-row').first().getByRole('button', { name: 'Buscar' }).click();
  // Decisão determinística, sem assert de rede externa: se o ViaCEP responder a
  // tempo, o logradouro vem preenchido (conferimos "Paulista"); se não responder,
  // preenchida manualmente. Editar o campo invalida busca tardia no produto,
  // então o preenchimento manual nunca briga com a resposta.
  let viaCepFilled = true;
  try {
    await expect
      .poll(async () => (await street.inputValue()).trim(), { timeout: 6_000 })
      .not.toBe('');
  } catch {
    viaCepFilled = false;
  }
  if (viaCepFilled) {
    await expect(street).toHaveValue(/Paulista/);
  } else {
    await street.fill('Avenida Paulista');
    await page.getByLabel('Bairro do endereço 1 *').fill('Bela Vista');
    await page.getByLabel('Cidade do endereço 1 *').fill('São Paulo');
    await page.getByLabel('UF do endereço 1 *').selectOption('SP');
  }
  const addrRow = page.locator('.address-row').first();
  await addrRow.getByRole('button', { name: 'Confirmar' }).click();
  await expect(addrRow.getByText('Confirmado nesta tela')).toBeVisible();

  await expandIfClosed(page, /^Informações adicionais/);
  await page.getByLabel('Informações adicionais', { exact: true }).fill('Pessoa criada pelo smoke test.');
  await saveButton(page).click();
  await expect(page.getByText('Pessoa cadastrada com sucesso.')).toBeVisible();
  await expectPersonInList(page, NAME_A);
  await expect(rowByName(page, NAME_A)).toContainText('529.982.247-25');
});

test('2. busca por nome minúsculo, por dígitos do CPF e termo inexistente', async ({ page }) => {
  await page.goto('/');
  await searchFor(page, NAME_A.toLowerCase());
  await expect(rowByName(page, NAME_A)).toBeVisible();

  await searchFor(page, '529982');
  await expect(rowByName(page, NAME_A)).toBeVisible();

  await searchFor(page, 'termoinexistente98765');
  await expect(page.getByText(/Nenhuma pessoa encontrada para/)).toBeVisible();
});

test('3. editar o nome e ver o novo nome na lista', async ({ page }) => {
  await page.goto('/');
  await expectPersonInList(page, NAME_A);
  await rowByName(page, NAME_A).getByRole('button', { name: 'Editar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Editar pessoa' })).toBeVisible();
  await expect(nomeInput(page)).toHaveValue(NAME_A);
  await nomeInput(page).fill(NAME_A2);
  await saveButton(page).click();
  await expect(page.getByText('Alterações salvas com sucesso.')).toBeVisible();
  await expectPersonInList(page, NAME_A2);
});

test('4. excluir (modal com nome/CPF) e restaurar total pela Auditoria', async ({ page }) => {
  await page.goto('/');
  await expectPersonInList(page, NAME_A2);
  await rowByName(page, NAME_A2).getByRole('button', { name: 'Excluir', exact: true }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(NAME_A2);
  await expect(dialog).toContainText('529.982.247-25');
  await dialog.getByRole('button', { name: 'Excluir pessoa', exact: true }).click();
  await expect(page.getByText(`Pessoa “${NAME_A2}” excluída com sucesso.`)).toBeVisible();

  await searchFor(page, NAME_A2.toLowerCase());
  await expect(page.getByText(/Nenhuma pessoa encontrada para/)).toBeVisible();

  await restoreTotalFromAudit(page, NAME_A2);
  await page.getByRole('tab', { name: 'Pessoas' }).click();
  // Esperado: a pessoa restaurada volta à lista sem recarregar a página nem
  // mexer na busca. ACHADO (ver relatório): hoje a lista fica stale — a
  // restauração não invalida a lista de App, e este assert falha com o
  // estado vazio antigo apesar de a API ter restaurado a pessoa.
  await expect(page.getByRole('cell', { name: NAME_A2, exact: true })).toBeVisible();
});

test('5. IMP-026: Adicionar contato/endereço desabilitados até confirmar a 1ª linha', async ({ page }) => {
  await openNewPerson(page);

  await expandIfClosed(page, /Contatos \(/);
  await expect(page.getByRole('button', { name: 'Adicionar contato' })).toBeDisabled();
  await confirmFirstContact(page);
  await expect(page.getByRole('button', { name: 'Adicionar contato' })).toBeEnabled();

  await expandIfClosed(page, /Endereços \(/);
  await expect(page.getByRole('button', { name: 'Adicionar endereço' })).toBeDisabled();
  await confirmFirstAddressManually(page);
  await expect(page.getByRole('button', { name: 'Adicionar endereço' })).toBeEnabled();
});

test('6. validação: form vazio mostra erros inline; CPF duplicado é inline, sem toast de erro', async ({ page }) => {
  await openNewPerson(page);
  await saveButton(page).click();
  await expect(page.getByText('Informe o nome.')).toBeVisible();
  await expect(page.getByText('Informe o CPF.')).toBeVisible();
  await expect(page.getByText('Informe a data de nascimento.')).toBeVisible();
  await expect(saveButton(page)).toBeVisible(); // form continua aberto

  // O foco no 1º erro é agendado: quem já foi para outro campo não pode ser tirado dele.
  await page.evaluate(() => {
    [...document.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Salvar pessoa'))!.click();
    document.getElementById('person-cpf')!.focus();
  });
  await page.waitForTimeout(150);
  await expect(cpfInput(page)).toBeFocused();

  // 2ª pessoa com o MESMO CPF da NAME_A2 (ativa após a restauração do teste 4).
  await fillPersonal(page, NAME_DUP, CPF_A);
  await confirmFirstContact(page);
  await confirmFirstAddressManually(page);
  await saveButton(page).click();
  await expect(
    page.getByText(/^CPF já cadastrado para .+\.$/),
  ).toBeVisible();
  await expect(page.locator('.toast--error')).toHaveCount(0);
  await expect(saveButton(page)).toBeVisible(); // form continua aberto, sem salvar
});

test('7. Ctrl+Enter salva pessoa válida mínima a partir do foco no Nome', async ({ page }) => {
  await openNewPerson(page);
  await fillPersonal(page, NAME_C, CPF_C);
  await confirmFirstContact(page);
  await confirmFirstAddressManually(page);
  await nomeInput(page).focus();
  await nomeInput(page).press('Control+Enter');
  await expect(page.getByText('Pessoa cadastrada com sucesso.')).toBeVisible();
  await expectPersonInList(page, NAME_C);
});

test('8. auditoria: Cadastro → Exclusão → Restauração → Atualização na História', async ({ page }) => {
  // Fluxo próprio (criar → excluir → restaurar → editar) para a ordem ser exata.
  await createPersonManually(page, NAME_D, CPF_D);

  await page.goto('/');
  await expectPersonInList(page, NAME_D);
  await rowByName(page, NAME_D).getByRole('button', { name: 'Excluir', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(NAME_D);
  await dialog.getByRole('button', { name: 'Excluir pessoa', exact: true }).click();
  await expect(page.getByText(`Pessoa “${NAME_D}” excluída com sucesso.`)).toBeVisible();

  await restoreTotalFromAudit(page, NAME_D);

  // goto('/') = refresh real do usuário: contorna o stale pós-restore pinado
  // no teste 4 para este teste conseguir seguir até a asserção de auditoria.
  await page.goto('/');
  await expectPersonInList(page, NAME_D);
  await rowByName(page, NAME_D).getByRole('button', { name: 'Editar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Editar pessoa' })).toBeVisible();
  await nomeInput(page).fill(NAME_D2);
  await saveButton(page).click();
  await expect(page.getByText('Alterações salvas com sucesso.')).toBeVisible();

  await page.getByRole('tab', { name: 'Auditoria' }).click();
  // A identidade do cartão vem do Insert (nome original NAME_D).
  const personButton = page.getByRole('button', { name: new RegExp(NAME_D.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) });
  await expect(personButton).toBeVisible();
  if ((await personButton.getAttribute('aria-expanded')) !== 'true') await personButton.click();
  const section = personButton.locator('xpath=ancestor::section[1]');
  await expect(section).toContainText(NAME_D);
  // A exclusão renderiza 2 capítulos pela origem (IMP-022): a Pessoa
  // (individual) e os itens em cascata — ambos entre Cadastro e Restauração.
  await expect(section.locator('.timeline__chapter-head strong')).toHaveText([
    'Cadastro',
    'Exclusão individual',
    'Exclusão de itens em cascata',
    'Restauração em cascata',
    'Atualização',
  ]);
});

test('abas-pasta: classe ativa + troca por clique e teclado', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Cadastro de Pessoas' })).toBeVisible();
  const pessoas = page.locator('#tab-pessoas');
  const auditoria = page.locator('#tab-auditoria');
  await expect(page.locator('[data-efeito~="abas-pasta"]')).toHaveAttribute('data-cantos', 'retos');
  await expect(pessoas).toHaveClass(/ef-pasta-aba/);
  await expect(pessoas).toHaveClass(/ef-ativa/);
  await expect(auditoria).toHaveClass(/ef-pasta-aba/);
  await expect(auditoria).not.toHaveClass(/ef-ativa/);
  await expect(page.locator('#panel-auditoria')).toBeHidden();
  await expect(page.locator('#panel-pessoas')).toBeVisible();

  // Clique: .ef-ativa migra, aria-selected inverte e os paineis trocam o hidden.
  await auditoria.click();
  await expect(auditoria).toHaveClass(/ef-ativa/);
  await expect(pessoas).not.toHaveClass(/ef-ativa/);
  await expect(auditoria).toHaveAttribute('aria-selected', 'true');
  await expect(pessoas).toHaveAttribute('aria-selected', 'false');
  await expect(page.locator('#panel-pessoas')).toBeHidden();
  await expect(page.locator('#panel-auditoria')).toBeVisible();

  // Teclado (invariante roving: o foco esta na aba ATIVA, como no uso real — Tab so
  // pousa nela, tabIndex 0): ArrowRight a partir de Auditoria faz wrap para Pessoas com foco.
  await auditoria.focus();
  await page.keyboard.press('ArrowRight');
  await expect(pessoas).toHaveClass(/ef-ativa/);
  await expect(pessoas).toBeFocused();
  await expect(auditoria).not.toHaveClass(/ef-ativa/);
  await expect(page.locator('#panel-pessoas')).toBeVisible();
  await expect(page.locator('#panel-auditoria')).toBeHidden();
  // A partir de Pessoas, ArrowRight vai para Auditoria com foco...
  await page.keyboard.press('ArrowRight');
  await expect(auditoria).toHaveClass(/ef-ativa/);
  await expect(auditoria).toBeFocused();
  await expect(page.locator('#panel-auditoria')).toBeVisible();
  await expect(page.locator('#panel-pessoas')).toBeHidden();
  // ...e outro ArrowRight (wrap-around) volta para Pessoas, com foco nela.
  await page.keyboard.press('ArrowRight');
  await expect(pessoas).toHaveClass(/ef-ativa/);
  await expect(pessoas).toBeFocused();
  await expect(page.locator('#panel-pessoas')).toBeVisible();
  await expect(page.locator('#panel-auditoria')).toBeHidden();

  // Evidencia visual do tab strip trapezoidal (conferida na re-revisao).
  await page.waitForTimeout(500);
  await test.info().attach('abas-pasta-tabs', {
    body: await page.locator('.tabs').screenshot(),
    contentType: 'image/png',
  });

  // 320px: sem overflow horizontal da pagina com as abas de pasta montadas.
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Cadastro de Pessoas' })).toBeVisible();
  await expect(pessoas).toHaveClass(/ef-ativa/);
  const overflow = await page.evaluate(() =>
    Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth ?? 0),
  );
  expect(overflow).toBeLessThanOrEqual(320);
});
