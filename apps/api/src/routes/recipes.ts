import type { FastifyInstance } from 'fastify';
import type { Recipe } from '@namulada/shared';

/**
 * Rotas de receitas — ESQUELETO.
 * Hoje retorna dados em memória só para o app ter o que renderizar.
 * O agente de backend substitui isso por controller + service + banco real
 * quando você der a ordem.
 */
const placeholder: Recipe[] = [
  {
    id: '1',
    title: 'Bolo de fubá da vovó',
    description: 'Receita de exemplo (placeholder).',
    ingredients: [
      { name: 'Fubá', quantity: '2 xícaras' },
      { name: 'Açúcar', quantity: '1 xícara' },
    ],
    steps: ['Misture os secos', 'Adicione os líquidos', 'Asse por 40 min'],
    category: 'doce',
    prepTimeMinutes: 50,
    servings: 8,
    isFavorite: false,
    rating: null,
    usageCount: 0,
    source: 'manual',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

export async function recipeRoutes(app: FastifyInstance) {
  app.get('/', async () => placeholder);

  app.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const recipe = placeholder.find((r) => r.id === id);
    if (!recipe) return reply.code(404).send({ message: 'Receita não encontrada' });
    return recipe;
  });
}
