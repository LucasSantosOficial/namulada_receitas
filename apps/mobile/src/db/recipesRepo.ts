/**
 * Repositório de receitas sobre o SQLite local.
 *
 * Toda a persistência do app passa por aqui. Funções síncronas (expo-sqlite
 * oferece API *Sync), o que mantém as telas simples (sem await), mas são
 * expostas como `async` para deixar a porta aberta a um backend futuro e para
 * a UI poder tratar erros com try/catch uniformemente.
 */
import type {
  Recipe,
  CreateRecipeInput,
  UpdateRecipeInput,
  RecipeFilter,
  RecipeCategory,
  RecipeRating,
  RecipeSource,
  Ingredient,
} from '@namulada/shared';
import { getDb } from './index';
import { generateId } from '@/lib/id';
import { normalizeCategory } from '@/lib/category';
import { recipeSwatches } from '@/theme/tokens';

/** Categoria normalizada para gravação: minúsculas/sem bordas; vazia → 'outro'. */
function normCategory(raw: string | undefined | null): string {
  return normalizeCategory(raw) || 'outro';
}

/** Atalho para a cor (ink) de um swatch, sem duplicar hex no seed. */
const swatchInk = (id: (typeof recipeSwatches)[number]['id']): string =>
  recipeSwatches.find((s) => s.id === id)?.ink ?? recipeSwatches[0].ink;

/** Linha crua como vem do SQLite (colunas TEXT/INTEGER). */
interface RecipeRow {
  id: string;
  title: string;
  description: string | null;
  ingredients: string;
  steps: string;
  category: string;
  prepTimeMinutes: number | null;
  servings: number | null;
  photoUri: string | null;
  generatedImageUri: string | null;
  color: string | null;
  isFavorite: number;
  rating: string | null;
  usageCount: number;
  lastPreparedAt: string | null;
  source: string | null;
  author: string | null;
  ingredientsText: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ------------------------------------------------------------------ */
/* Validação defensiva de enums lidos do banco                         */
/* ------------------------------------------------------------------ */

const VALID_RATINGS: ReadonlySet<Exclude<RecipeRating, null>> = new Set(['like', 'dislike']);
const VALID_SOURCES: ReadonlySet<RecipeSource> = new Set(['manual', 'audio', 'photo']);

/**
 * Categoria como texto livre (v2): preserva qualquer string não-vazia (incluindo
 * categorias customizadas), normalizando para minúsculas. Cai em 'outro' apenas
 * quando o valor do banco é nulo/vazio.
 */
function toCategory(raw: string | null): RecipeCategory {
  const trimmed = raw?.trim();
  return trimmed && trimmed.length > 0 ? trimmed.toLowerCase() : 'outro';
}

/** Avaliação válida, caindo em `null` quando inválida/ausente. */
function toRating(raw: string | null): RecipeRating {
  return raw && VALID_RATINGS.has(raw as Exclude<RecipeRating, null>)
    ? (raw as RecipeRating)
    : null;
}

/** Origem válida, ou `undefined` quando inválida/ausente. */
function toSource(raw: string | null): RecipeSource | undefined {
  return raw && VALID_SOURCES.has(raw as RecipeSource) ? (raw as RecipeSource) : undefined;
}

/** Converte uma linha do banco para a entidade de domínio. */
function rowToRecipe(row: RecipeRow): Recipe {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? undefined,
    ingredients: parseJsonArray<Ingredient>(row.ingredients),
    steps: parseJsonArray<string>(row.steps),
    category: toCategory(row.category),
    prepTimeMinutes: row.prepTimeMinutes ?? undefined,
    servings: row.servings ?? undefined,
    photoUri: row.photoUri ?? undefined,
    generatedImageUri: row.generatedImageUri ?? undefined,
    color: row.color ?? undefined,
    isFavorite: row.isFavorite === 1,
    rating: toRating(row.rating),
    usageCount: row.usageCount ?? 0,
    lastPreparedAt: row.lastPreparedAt ?? null,
    source: toSource(row.source),
    author: row.author ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Texto desnormalizado p/ busca: só os nomes dos ingredientes, em minúsculas. */
function ingredientsToSearchText(ingredients: Ingredient[]): string {
  return ingredients
    .map((i) => i.name.trim())
    .filter((n) => n.length > 0)
    .join(' ')
    .toLowerCase();
}

function parseJsonArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------ */
/* Leitura / listagem                                                  */
/* ------------------------------------------------------------------ */

/**
 * Lista receitas aplicando filtros e ordenação de `RecipeFilter`.
 *
 * - `search`: casa em título OU em nome de ingrediente, via a coluna
 *   desnormalizada `ingredientsText` (evita casar nas chaves do JSON).
 * - `category`, `onlyFavorites`, `rating`: filtros exatos.
 * - `sortBy`: recent (updatedAt desc) | name (título A–Z) | mostUsed (usageCount desc)
 *   | oldest (createdAt asc). Default: recent.
 */
export async function list(filter: RecipeFilter = {}): Promise<Recipe[]> {
  const db = getDb();
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (filter.search && filter.search.trim()) {
    // Busca em título e na coluna desnormalizada de nomes de ingredientes,
    // evitando casar nas chaves do JSON serializado (ex.: "name"/"quantity").
    const term = `%${filter.search.trim().toLowerCase()}%`;
    where.push('(LOWER(title) LIKE ? OR ingredientsText LIKE ?)');
    params.push(term, term);
  }
  if (filter.category) {
    // Case-insensitive: a coluna é gravada normalizada (minúsculas), mas o filtro
    // pode chegar com casing variado — comparamos sempre em minúsculas (paridade web).
    where.push('LOWER(category) = ?');
    params.push(filter.category.toLowerCase());
  }
  if (filter.onlyFavorites) {
    where.push('isFavorite = 1');
  }
  if (filter.rating !== undefined && filter.rating !== null) {
    where.push('rating = ?');
    params.push(filter.rating);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql = orderByClause(filter.sortBy);

  const rows = db.getAllSync<RecipeRow>(
    `SELECT * FROM recipes ${whereSql} ${orderSql}`,
    params,
  );
  return rows.map(rowToRecipe);
}

function orderByClause(sortBy: RecipeFilter['sortBy']): string {
  switch (sortBy) {
    case 'name':
      return 'ORDER BY LOWER(title) ASC';
    case 'mostUsed':
      return 'ORDER BY usageCount DESC, updatedAt DESC';
    case 'oldest':
      return 'ORDER BY createdAt ASC';
    case 'recent':
    default:
      return 'ORDER BY updatedAt DESC';
  }
}

/**
 * Lista as categorias distintas presentes no acervo (texto livre, normalizado em
 * minúsculas), ordenadas alfabeticamente. Usado para os chips de filtro refletirem
 * categorias existentes, incluindo as customizadas.
 */
export async function listCategories(): Promise<string[]> {
  const db = getDb();
  const rows = db.getAllSync<{ category: string | null }>(
    "SELECT DISTINCT category FROM recipes WHERE category IS NOT NULL AND TRIM(category) <> ''",
  );
  const set = new Set<string>();
  for (const row of rows) {
    const norm = (row.category ?? '').trim().toLowerCase();
    if (norm.length > 0) set.add(norm);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Busca uma receita por id, ou `null` se não existir. */
export async function getById(id: string): Promise<Recipe | null> {
  const db = getDb();
  const row = db.getFirstSync<RecipeRow>('SELECT * FROM recipes WHERE id = ?', [id]);
  return row ? rowToRecipe(row) : null;
}

/* ------------------------------------------------------------------ */
/* Escrita                                                             */
/* ------------------------------------------------------------------ */

/** Cria uma receita a partir do input, gerando id/datas/defaults. */
export async function create(input: CreateRecipeInput): Promise<Recipe> {
  const db = getDb();
  const now = new Date().toISOString();
  // `createdAt` é override opcional: respeita o valor do input (ex.: importação
  // de receita externa); na ausência, usa a data atual. `updatedAt` é sempre agora.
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

  db.runSync(
    `INSERT INTO recipes (
      id, title, description, ingredients, steps, category, prepTimeMinutes,
      servings, photoUri, generatedImageUri, color, isFavorite, rating,
      usageCount, lastPreparedAt, source, author, ingredientsText, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      recipe.id,
      recipe.title,
      recipe.description ?? null,
      JSON.stringify(recipe.ingredients),
      JSON.stringify(recipe.steps),
      recipe.category,
      recipe.prepTimeMinutes ?? null,
      recipe.servings ?? null,
      recipe.photoUri ?? null,
      recipe.generatedImageUri ?? null,
      recipe.color ?? null,
      recipe.isFavorite ? 1 : 0,
      recipe.rating ?? null,
      recipe.usageCount,
      recipe.lastPreparedAt ?? null,
      recipe.source ?? null,
      recipe.author ?? null,
      ingredientsToSearchText(recipe.ingredients),
      recipe.createdAt,
      recipe.updatedAt,
    ],
  );

  return recipe;
}

/**
 * Atualiza campos de uma receita. Só persiste as chaves presentes no patch
 * (atualização parcial). Sempre toca `updatedAt`. Lança se a receita não existir.
 */
export async function update(id: string, patch: UpdateRecipeInput): Promise<Recipe> {
  const db = getDb();
  const sets: string[] = [];
  const params: (string | number | null)[] = [];

  const push = (col: string, value: string | number | null) => {
    sets.push(`${col} = ?`);
    params.push(value);
  };

  if (patch.title !== undefined) push('title', patch.title);
  if (patch.description !== undefined) push('description', patch.description ?? null);
  if (patch.ingredients !== undefined) {
    push('ingredients', JSON.stringify(patch.ingredients));
    // Mantém a coluna de busca em sincronia com os ingredientes.
    push('ingredientsText', ingredientsToSearchText(patch.ingredients));
  }
  if (patch.steps !== undefined) push('steps', JSON.stringify(patch.steps));
  if (patch.category !== undefined) push('category', normCategory(patch.category));
  if (patch.prepTimeMinutes !== undefined) push('prepTimeMinutes', patch.prepTimeMinutes ?? null);
  if (patch.servings !== undefined) push('servings', patch.servings ?? null);
  if (patch.photoUri !== undefined) push('photoUri', patch.photoUri ?? null);
  if (patch.generatedImageUri !== undefined)
    push('generatedImageUri', patch.generatedImageUri ?? null);
  if (patch.color !== undefined) push('color', patch.color ?? null);
  if (patch.isFavorite !== undefined) push('isFavorite', patch.isFavorite ? 1 : 0);
  if (patch.rating !== undefined) push('rating', patch.rating ?? null);
  if (patch.source !== undefined) push('source', patch.source ?? null);
  if (patch.author !== undefined) push('author', patch.author ?? null);
  if (patch.createdAt !== undefined) push('createdAt', patch.createdAt);

  const now = new Date().toISOString();
  push('updatedAt', now);

  db.runSync(`UPDATE recipes SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);

  const updated = await getById(id);
  if (!updated) throw new Error('Receita não encontrada após atualização.');
  return updated;
}

/** Remove uma receita pelo id. */
export async function remove(id: string): Promise<void> {
  const db = getDb();
  db.runSync('DELETE FROM recipes WHERE id = ?', [id]);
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
 * Valida que `count` é um inteiro >= 0 (caso contrário lança). Toca `updatedAt`.
 * Usado na tela de edição para corrigir o contador de uso.
 */
export async function setUsageCount(id: string, count: number): Promise<Recipe> {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error('A quantidade de uso deve ser um inteiro maior ou igual a zero.');
  }
  const db = getDb();
  const now = new Date().toISOString();
  db.runSync('UPDATE recipes SET usageCount = ?, updatedAt = ? WHERE id = ?', [count, now, id]);
  const updated = await getById(id);
  if (!updated) throw new Error('Receita não encontrada.');
  return updated;
}

/**
 * Incrementa o contador de uso e marca `lastPreparedAt = agora`.
 * Usado ao iniciar o modo preparo.
 */
export async function incrementUsage(id: string): Promise<Recipe> {
  const db = getDb();
  const now = new Date().toISOString();
  db.runSync(
    'UPDATE recipes SET usageCount = usageCount + 1, lastPreparedAt = ?, updatedAt = ? WHERE id = ?',
    [now, now, id],
  );
  const updated = await getById(id);
  if (!updated) throw new Error('Receita não encontrada.');
  return updated;
}

/* ------------------------------------------------------------------ */
/* Seed inicial                                                        */
/* ------------------------------------------------------------------ */

/**
 * Popula 3 receitas de exemplo na primeira execução (quando a tabela está vazia).
 * Idempotente: não faz nada se já houver receitas.
 */
export async function seedIfEmpty(): Promise<void> {
  const db = getDb();
  const row = db.getFirstSync<{ count: number }>('SELECT COUNT(*) as count FROM recipes');
  if ((row?.count ?? 0) > 0) return;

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

  // Seed transacional: ou todas as receitas entram, ou nenhuma — evitando
  // estado parcial em caso de falha ou de corrida na 1ª execução.
  db.withTransactionSync(() => {
    for (const sample of samples) {
      insertSync(db, sample);
    }
  });
}

/**
 * Insere uma receita de forma síncrona (sem Promise), para uso dentro de
 * transações como o seed. Espelha `create`, mas não retorna a entidade.
 */
function insertSync(db: ReturnType<typeof getDb>, input: CreateRecipeInput): void {
  const now = new Date().toISOString();
  const ingredients = input.ingredients ?? [];
  db.runSync(
    `INSERT INTO recipes (
      id, title, description, ingredients, steps, category, prepTimeMinutes,
      servings, photoUri, generatedImageUri, color, isFavorite, rating,
      usageCount, lastPreparedAt, source, author, ingredientsText, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      generateId(),
      input.title,
      input.description ?? null,
      JSON.stringify(ingredients),
      JSON.stringify(input.steps ?? []),
      normCategory(input.category),
      input.prepTimeMinutes ?? null,
      input.servings ?? null,
      input.photoUri ?? null,
      input.generatedImageUri ?? null,
      input.color ?? null,
      input.isFavorite ? 1 : 0,
      input.rating ?? null,
      0,
      null,
      input.source ?? null,
      input.author ?? null,
      ingredientsToSearchText(ingredients),
      input.createdAt ?? now,
      now,
    ],
  );
}
