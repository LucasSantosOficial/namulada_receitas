/**
 * Repositório de receitas para WEB (PWA) — persistência via localStorage.
 *
 * O `expo-sqlite` não é confiável no navegador (especialmente no Safari do
 * iPhone). Como os dados são pessoais e pequenos, usamos `localStorage`
 * (síncrono, casando com as assinaturas do repo nativo) guardando todas as
 * receitas como UM array JSON sob a chave `namulada.recipes`.
 *
 * Este arquivo é carregado AUTOMATICAMENTE pelo Metro no alvo web (split de
 * plataforma `.web.ts`), substituindo `recipesRepo.ts` (SQLite, iOS/Android).
 * Ele exporta EXATAMENTE as mesmas funções/assinaturas/retornos (todas async)
 * para manter paridade total de comportamento com o nativo.
 */
import type {
  Recipe,
  CreateRecipeInput,
  UpdateRecipeInput,
  RecipeFilter,
  RecipeRating,
} from '@namulada/shared';
import { generateId } from '@/lib/id';
import { normalizeCategory } from '@/lib/category';
import { recipeSwatches } from '@/theme/tokens';

/** Atalho para a cor (ink) de um swatch, sem duplicar hex no seed. */
const swatchInk = (id: (typeof recipeSwatches)[number]['id']): string =>
  recipeSwatches.find((s) => s.id === id)?.ink ?? recipeSwatches[0].ink;

/** Chave única do acervo no localStorage. */
const STORAGE_KEY = 'namulada.recipes';

/* ------------------------------------------------------------------ */
/* Acesso ao localStorage (defensivo p/ Safari/modo privado)           */
/* ------------------------------------------------------------------ */

/**
 * `localStorage` pode lançar (modo privado do Safari, storage desabilitado).
 * Mantemos um cache em memória como fallback para nunca quebrar a UI — os
 * dados podem não persistir entre sessões nesse caso, mas o app funciona.
 */
let memoryFallback: Recipe[] | null = null;

function safeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      // Teste de escrita real (Safari privado lança aqui).
      const probe = '__namulada_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    // cai no fallback em memória
  }
  return null;
}

/** Lê o acervo completo (array). Tolerante a JSON inválido/ausente. */
function readAll(): Recipe[] {
  const store = safeStorage();
  if (!store) return memoryFallback ?? [];
  const raw = store.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Recipe[]) : [];
  } catch {
    return [];
  }
}

/**
 * Detecta o erro de cota do localStorage. O nome/código varia entre navegadores
 * (`QuotaExceededError`, ou `NS_ERROR_DOM_QUOTA_REACHED` no Firefox, código 22/1014).
 */
function isQuotaError(e: unknown): boolean {
  if (!(e instanceof DOMException)) return false;
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

/**
 * Persiste o acervo completo (array). O localStorage tem ~5MB: imagens geradas
 * por IA em base64 podem estourar a cota. Nesse caso lançamos um Error com
 * mensagem amigável para os chamadores exibirem (toast/Alert).
 */
function writeAll(recipes: Recipe[]): void {
  const store = safeStorage();
  if (!store) {
    memoryFallback = recipes;
    return;
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(recipes));
  } catch (e) {
    if (isQuotaError(e)) {
      throw new Error(
        'Sem espaço no navegador para salvar. Remova imagens geradas ou receitas antigas.',
      );
    }
    throw e;
  }
}

/* ------------------------------------------------------------------ */
/* Normalização (paridade com o repo nativo)                           */
/* ------------------------------------------------------------------ */

/**
 * Categoria como texto livre, minúsculas; cai em 'outro' quando vazia.
 * Usa a MESMA normalização do nativo (`lib/category`), fonte única da verdade.
 */
function normCategory(raw: string | undefined | null): string {
  return normalizeCategory(raw) || 'outro';
}

/** Texto desnormalizado p/ busca: só os nomes dos ingredientes, minúsculas. */
function ingredientsToSearchText(recipe: Recipe): string {
  return recipe.ingredients
    .map((i) => i.name.trim())
    .filter((n) => n.length > 0)
    .join(' ')
    .toLowerCase();
}

/* ------------------------------------------------------------------ */
/* Leitura / listagem                                                  */
/* ------------------------------------------------------------------ */

/**
 * Lista receitas aplicando filtros e ordenação de `RecipeFilter`,
 * espelhando o comportamento do repo SQLite nativo.
 */
export async function list(filter: RecipeFilter = {}): Promise<Recipe[]> {
  let result = readAll();

  if (filter.search && filter.search.trim()) {
    const term = filter.search.trim().toLowerCase();
    result = result.filter((r) => {
      const title = r.title.toLowerCase();
      return title.includes(term) || ingredientsToSearchText(r).includes(term);
    });
  }
  if (filter.category) {
    const cat = filter.category.toLowerCase();
    result = result.filter((r) => normCategory(r.category) === cat);
  }
  if (filter.onlyFavorites) {
    result = result.filter((r) => r.isFavorite);
  }
  if (filter.rating !== undefined && filter.rating !== null) {
    result = result.filter((r) => r.rating === filter.rating);
  }

  return sortRecipes(result, filter.sortBy);
}

function sortRecipes(recipes: Recipe[], sortBy: RecipeFilter['sortBy']): Recipe[] {
  const copy = [...recipes];
  switch (sortBy) {
    case 'name':
      copy.sort((a, b) => a.title.toLowerCase().localeCompare(b.title.toLowerCase(), 'pt-BR'));
      break;
    case 'mostUsed':
      copy.sort((a, b) => b.usageCount - a.usageCount || b.updatedAt.localeCompare(a.updatedAt));
      break;
    case 'oldest':
      copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      break;
    case 'recent':
    default:
      copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      break;
  }
  return copy;
}

/**
 * Lista as categorias distintas presentes no acervo (texto livre, normalizado
 * em minúsculas), ordenadas alfabeticamente. Espelha o repo nativo.
 */
export async function listCategories(): Promise<string[]> {
  const set = new Set<string>();
  for (const r of readAll()) {
    const norm = (r.category ?? '').trim().toLowerCase();
    if (norm.length > 0) set.add(norm);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Busca uma receita por id, ou `null` se não existir. */
export async function getById(id: string): Promise<Recipe | null> {
  return readAll().find((r) => r.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Escrita                                                             */
/* ------------------------------------------------------------------ */

/** Cria uma receita a partir do input, gerando id/datas/defaults. */
export async function create(input: CreateRecipeInput): Promise<Recipe> {
  const now = new Date().toISOString();
  const createdAt = input.createdAt ?? now;
  const recipe: Recipe = {
    id: generateId(),
    title: input.title,
    description: input.description,
    ingredients: input.ingredients ?? [],
    steps: input.steps ?? [],
    category: normCategory(input.category),
    prepTimeMinutes: input.prepTimeMinutes,
    servings: input.servings,
    photoUri: input.photoUri,
    generatedImageUri: input.generatedImageUri,
    color: input.color,
    isFavorite: input.isFavorite ?? false,
    rating: input.rating ?? null,
    usageCount: 0,
    lastPreparedAt: null,
    source: input.source,
    author: input.author,
    createdAt,
    updatedAt: now,
  };

  const all = readAll();
  all.push(recipe);
  writeAll(all);
  return recipe;
}

/**
 * Atualiza campos de uma receita. Só toca as chaves presentes no patch
 * (atualização parcial). Sempre atualiza `updatedAt`. Lança se não existir.
 */
export async function update(id: string, patch: UpdateRecipeInput): Promise<Recipe> {
  const all = readAll();
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error('Receita não encontrada após atualização.');

  const current = all[idx];
  const updated: Recipe = { ...current };

  if (patch.title !== undefined) updated.title = patch.title;
  if (patch.description !== undefined) updated.description = patch.description ?? undefined;
  if (patch.ingredients !== undefined) updated.ingredients = patch.ingredients;
  if (patch.steps !== undefined) updated.steps = patch.steps;
  if (patch.category !== undefined) updated.category = normCategory(patch.category);
  if (patch.prepTimeMinutes !== undefined)
    updated.prepTimeMinutes = patch.prepTimeMinutes ?? undefined;
  if (patch.servings !== undefined) updated.servings = patch.servings ?? undefined;
  if (patch.photoUri !== undefined) updated.photoUri = patch.photoUri ?? undefined;
  if (patch.generatedImageUri !== undefined)
    updated.generatedImageUri = patch.generatedImageUri ?? undefined;
  if (patch.color !== undefined) updated.color = patch.color ?? undefined;
  if (patch.isFavorite !== undefined) updated.isFavorite = patch.isFavorite;
  if (patch.rating !== undefined) updated.rating = patch.rating ?? null;
  if (patch.source !== undefined) updated.source = patch.source ?? undefined;
  if (patch.author !== undefined) updated.author = patch.author ?? undefined;
  if (patch.createdAt !== undefined) updated.createdAt = patch.createdAt;

  updated.updatedAt = new Date().toISOString();

  all[idx] = updated;
  writeAll(all);
  return updated;
}

/** Remove uma receita pelo id. */
export async function remove(id: string): Promise<void> {
  const all = readAll().filter((r) => r.id !== id);
  writeAll(all);
}

/** Alterna o estado de favorita e devolve a receita atualizada. */
export async function toggleFavorite(id: string): Promise<Recipe> {
  const current = await getById(id);
  if (!current) throw new Error('Receita não encontrada.');
  return update(id, { isFavorite: !current.isFavorite });
}

/** Define a avaliação (like/dislike/null). */
export async function setRating(id: string, rating: RecipeRating): Promise<Recipe> {
  return update(id, { rating });
}

/**
 * Define manualmente a quantidade de vezes que a receita foi preparada.
 * Valida que `count` é inteiro >= 0 (caso contrário lança). Toca `updatedAt`.
 */
export async function setUsageCount(id: string, count: number): Promise<Recipe> {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error('A quantidade de uso deve ser um inteiro maior ou igual a zero.');
  }
  const all = readAll();
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error('Receita não encontrada.');
  all[idx] = { ...all[idx], usageCount: count, updatedAt: new Date().toISOString() };
  writeAll(all);
  return all[idx];
}

/**
 * Incrementa o contador de uso e marca `lastPreparedAt = agora`.
 * Usado ao iniciar o modo preparo.
 */
export async function incrementUsage(id: string): Promise<Recipe> {
  const all = readAll();
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error('Receita não encontrada.');
  const now = new Date().toISOString();
  all[idx] = {
    ...all[idx],
    usageCount: all[idx].usageCount + 1,
    lastPreparedAt: now,
    updatedAt: now,
  };
  writeAll(all);
  return all[idx];
}

/* ------------------------------------------------------------------ */
/* Seed inicial                                                        */
/* ------------------------------------------------------------------ */

/**
 * Popula as MESMAS 3 receitas de exemplo do repo nativo na primeira execução
 * (quando o acervo está vazio). Idempotente.
 */
export async function seedIfEmpty(): Promise<void> {
  if (readAll().length > 0) return;

  const samples: CreateRecipeInput[] = [
    {
      title: 'Bolo de cenoura com cobertura',
      description: 'Clássico de domingo, fofinho e com calda de chocolate.',
      category: 'doce',
      prepTimeMinutes: 50,
      servings: 8,
      color: swatchInk('terracota'),
      source: 'manual',
      ingredients: [
        { name: 'Cenoura', quantity: '3 médias' },
        { name: 'Açúcar', quantity: '2 xícaras' },
        { name: 'Óleo', quantity: '1 xícara' },
        { name: 'Ovos', quantity: '4 unidades' },
        { name: 'Farinha de trigo', quantity: '2 e 1/2 xícaras' },
        { name: 'Fermento em pó', quantity: '1 colher de sopa' },
      ],
      steps: [
        'Bata no liquidificador a cenoura, o óleo, os ovos e o açúcar.',
        'Despeje numa tigela e misture a farinha e o fermento delicadamente.',
        'Asse em forma untada por cerca de 40 minutos a 180°C.',
        'Prepare a cobertura e cubra o bolo ainda morno.',
      ],
    },
    {
      title: 'Arroz de forno cremoso',
      description: 'Ótimo para aproveitar sobras de arroz.',
      category: 'salgado',
      prepTimeMinutes: 35,
      servings: 4,
      color: swatchInk('oliva'),
      source: 'manual',
      ingredients: [
        { name: 'Arroz cozido', quantity: '3 xícaras' },
        { name: 'Presunto picado', quantity: '150g' },
        { name: 'Milho', quantity: '1 lata' },
        { name: 'Requeijão', quantity: '1 copo' },
        { name: 'Queijo ralado', quantity: 'a gosto' },
      ],
      steps: [
        'Misture o arroz, o presunto, o milho e o requeijão.',
        'Transfira para um refratário e cubra com queijo ralado.',
        'Leve ao forno até gratinar.',
      ],
    },
    {
      title: 'Suco verde detox',
      description: 'Refrescante para começar o dia.',
      category: 'bebida',
      prepTimeMinutes: 5,
      servings: 2,
      color: swatchInk('esmeralda'),
      source: 'manual',
      ingredients: [
        { name: 'Couve', quantity: '2 folhas' },
        { name: 'Maçã', quantity: '1 unidade' },
        { name: 'Gengibre', quantity: '1 fatia' },
        { name: 'Água de coco', quantity: '300ml' },
      ],
      steps: ['Bata tudo no liquidificador.', 'Coe se preferir e sirva gelado.'],
    },
  ];

  // Escreve todas de uma vez (equivalente à transação do nativo).
  const now = new Date().toISOString();
  const seeded: Recipe[] = samples.map((input) => ({
    id: generateId(),
    title: input.title,
    description: input.description,
    ingredients: input.ingredients ?? [],
    steps: input.steps ?? [],
    category: normCategory(input.category),
    prepTimeMinutes: input.prepTimeMinutes,
    servings: input.servings,
    photoUri: input.photoUri,
    generatedImageUri: input.generatedImageUri,
    color: input.color,
    isFavorite: input.isFavorite ?? false,
    rating: input.rating ?? null,
    usageCount: 0,
    lastPreparedAt: null,
    source: input.source,
    author: input.author,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  }));

  writeAll(seeded);
}
