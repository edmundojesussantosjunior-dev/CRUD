// Planilhas do Windows salvam CSV em Latin-1 ou UTF-16, e o resto da importação lê UTF-8.
import { readFile, rename, writeFile } from "node:fs/promises";

export async function normalizeCsvEncoding(
  file: string,
): Promise<"utf8" | "utf16le" | "utf16be" | "latin1"> {
  const data = await readFile(file);
  if (data.length === 0) return "utf8";

  const hasBom = data.length >= 2;

  if (hasBom && data[0] === 0xff && data[1] === 0xfe) {
    const text = decodeUtf16("utf-16le", data.subarray(2));
    await rewriteUtf8(file, text);
    return "utf16le";
  }

  if (hasBom && data[0] === 0xfe && data[1] === 0xff) {
    const text = decodeUtf16("utf-16be", data.subarray(2));
    await rewriteUtf8(file, text);
    return "utf16be";
  }

  try {
    new TextDecoder("utf-8", { fatal: true }).decode(data);
    return "utf8";
  } catch {
    const text = new TextDecoder("windows-1252").decode(data);
    await rewriteUtf8(file, text);
    return "latin1";
  }
}

// UTF-16 malformado (truncado, ímpar) vira erro, não texto com "�" gravado em silêncio.
// Latin-1 não tem como ser validado: qualquer byte é um caractere válido.
export class CsvEncodingError extends Error {}
function decodeUtf16(label: "utf-16le" | "utf-16be", bytes: Uint8Array): string {
  try {
    return new TextDecoder(label, { fatal: true }).decode(bytes);
  } catch {
    throw new CsvEncodingError("O arquivo parece UTF-16, mas está corrompido. Salve de novo como CSV UTF-8 e envie outra vez.");
  }
}

async function rewriteUtf8(file: string, text: string): Promise<void> {
  const tmp = `${file}.tmp`;
  await writeFile(tmp, Buffer.from(text, "utf8"));
  await rename(tmp, file);
}
