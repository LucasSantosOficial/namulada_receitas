/**
 * Utilitários de data para a UI (sem libs externas).
 *
 * O app persiste datas em ISO 8601, mas a edição manual usa o formato
 * brasileiro `DD/MM/AAAA`. Estas funções convertem entre os dois e validam
 * de forma amigável (datas reais, sem "32/13/2026").
 */

/** Formata uma data ISO (ou Date) para `DD/MM/AAAA`. Vazio se inválida. */
export function isoToBrDate(iso: string | undefined | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = String(d.getFullYear());
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Aplica máscara progressiva `DD/MM/AAAA` enquanto o usuário digita.
 * Mantém só dígitos e insere as barras nas posições corretas (máx. 8 dígitos).
 */
export function maskBrDate(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 8);
  const parts: string[] = [];
  parts.push(digits.slice(0, 2));
  if (digits.length >= 3) parts.push(digits.slice(2, 4));
  if (digits.length >= 5) parts.push(digits.slice(4, 8));
  return parts.filter((p) => p.length > 0).join('/');
}

/**
 * Converte `DD/MM/AAAA` para ISO 8601 (início do dia, hora local).
 * Retorna `null` se vazio ou inválido (dia/mês/ano fora de faixa ou data
 * inexistente como 31/02). Use o retorno `null` para cair no fallback.
 */
export function brDateToIso(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 9999) {
    return null;
  }
  const d = new Date(year, month - 1, day);
  // Rejeita datas que "transbordam" (ex.: 31/02 vira 03/03).
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }
  return d.toISOString();
}

/** Verdadeiro se a string `DD/MM/AAAA` representa uma data válida. */
export function isValidBrDate(value: string): boolean {
  return brDateToIso(value) !== null;
}
