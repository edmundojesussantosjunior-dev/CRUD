import { test, expect } from '@playwright/test';

// Importação por CPF (PLAN D5/D6) com a base de stress (~102 mil pessoas, 25 MB):
// o navegador envia os arquivos crus e mostra um CPF por vez; pular avança a posição.
test('importação com CSVs stress', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();

  await page.setInputFiles('input#import-pessoas-file', 'dados-exemplo/stress/pessoas_stress.csv');
  await page.setInputFiles('input#import-contatos-file', 'dados-exemplo/stress/contatos_stress.csv');
  await page.setInputFiles('input#import-enderecos-file', 'dados-exemplo/stress/enderecos_stress.csv');

  await page.getByRole('button', { name: 'Iniciar importação' }).click();
  await expect(page.getByText(/Registro 1 de \d{6}/)).toBeVisible({ timeout: 30_000 });

  // O 1º registro da base tem nome vazio: confirmar mostra o erro e mantém o registro.
  await page.getByRole('button', { name: 'Confirmar e próximo' }).click();
  await expect(page.locator('.import-wizard [role="alert"]')).toContainText('Nome é obrigatório.');
  await expect(page.getByText(/Registro 1 de/)).toBeVisible();

  // Pular avança a posição.
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect(page.getByText(/Registro 2 de \d{6}/)).toBeVisible({ timeout: 30_000 });
});
