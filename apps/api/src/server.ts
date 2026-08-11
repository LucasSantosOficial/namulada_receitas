// IMPORTANTE: deve ser o PRIMEIRO import. Carrega o .env (raiz do monorepo)
// antes de qualquer módulo que leia process.env (ex.: config/env.js).
import './config/load-env.js';
import { buildApp } from './app.js';
import { env } from './config/env.js';

/**
 * Ponto de entrada: sobe o servidor HTTP.
 */
async function main() {
  const app = await buildApp();

  try {
    await app.listen({ port: env.port, host: env.API_HOST });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

main();
