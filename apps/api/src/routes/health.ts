import type { FastifyInstance } from 'fastify';

/** Rota de saúde, útil para checar se a API está no ar. */
export async function healthRoutes(app: FastifyInstance) {
  app.get('/health', async () => ({ status: 'ok', service: 'namulada-api' }));
}
