import Fastify, { type FastifyInstance } from 'fastify';
import cors, { type FastifyCorsOptions } from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import { env } from './config/env.js';
import { healthRoutes } from './routes/health.js';
import { recipeRoutes } from './routes/recipes.js';
import { aiRoutes } from './routes/ai.js';

const isProduction = env.NODE_ENV === 'production';

/** Resolve a configuração de CORS conforme o ambiente e a env CORS_ORIGIN. */
function resolveCorsOptions(): FastifyCorsOptions {
  if (env.CORS_ORIGIN) {
    const allowlist = env.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
    return { origin: allowlist };
  }
  if (isProduction) {
    // Em produção, sem allowlist explícita, não liberamos origens.
    throw new Error('CORS_ORIGIN é obrigatória em produção (defina a allowlist de origens).');
  }
  // Em desenvolvimento, liberar todas as origens facilita o uso local.
  return { origin: true };
}

/**
 * Monta a instância da aplicação (sem subir o servidor).
 * Separar `app` de `server` facilita testes de integração.
 */
export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    // pino-pretty só em dev; em produção, logs JSON padrão (mais baratos/parseáveis).
    logger: isProduction ? true : { transport: { target: 'pino-pretty' } },
  });

  // Segurança e CORS.
  await app.register(helmet);
  await app.register(cors, resolveCorsOptions());

  // Upload de arquivos (áudio/imagem) para os endpoints de IA. Limite ~10MB,
  // 1 arquivo e 1 campo por requisição (limita DoS e custo da OpenAI).
  await app.register(multipart, {
    limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 1 },
  });

  // Rotas, agrupadas por recurso.
  await app.register(healthRoutes);
  await app.register(recipeRoutes, { prefix: '/recipes' });
  await app.register(aiRoutes, { prefix: '/ai' });

  return app;
}
