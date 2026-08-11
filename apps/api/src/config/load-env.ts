import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

/**
 * Carrega as variáveis de ambiente ANTES de qualquer leitura de `process.env`.
 *
 * Este módulo NÃO deve importar nada que leia env no topo (ex.: config/env.ts).
 * Ele precisa ser o PRIMEIRO import do processo (ver server.ts) para que o
 * `.env` esteja disponível quando os demais módulos forem avaliados.
 *
 * Observações:
 * - Em ESM não existe `__dirname`; resolvemos o diretório a partir de
 *   `import.meta.url`.
 * - O `.env` real fica na RAIZ do monorepo. Este arquivo vive em
 *   `apps/api/src/config/` (dev, via tsx) ou `apps/api/dist/config/` (prod,
 *   via node). Em ambos os casos a raiz está 4 níveis acima.
 * - dotenv, por padrão, NÃO sobrescreve variáveis já presentes no ambiente
 *   real. Mantemos esse comportamento (sem `override`), para que o ambiente
 *   de produção/CI sempre tenha prioridade sobre os arquivos `.env`.
 * - NUNCA logamos valores de segredos aqui.
 */

const here = dirname(fileURLToPath(import.meta.url));

// Lista de caminhos candidatos para o `.env`, em ordem de tentativa.
// O primeiro encontrado define os valores; arquivos posteriores só preenchem
// chaves ainda não definidas (dotenv não sobrescreve por padrão).
const candidates = [
  // Raiz do monorepo a partir da localização deste módulo (robusto p/ dev e prod).
  // config -> (src|dist) -> api -> apps -> raiz
  resolve(here, '..', '..', '..', '..', '.env'),
  // Reforço: raiz relativa ao cwd (apps/api) quando rodado via scripts dev/start.
  resolve(process.cwd(), '..', '..', '.env'),
  // Override local opcional específico da API.
  resolve(here, '..', '..', '.env'),
  resolve(process.cwd(), '.env'),
];

const loaded = new Set<string>();

for (const path of candidates) {
  if (loaded.has(path)) continue;
  if (!existsSync(path)) continue;
  loaded.add(path);
  // Sem `override`: preserva variáveis já definidas no ambiente real.
  dotenv.config({ path });
}
