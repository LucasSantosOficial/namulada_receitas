/**
 * Contratos de domínio compartilhados entre API e mobile.
 * Estes tipos são a "fonte da verdade" das entidades do app de receitas.
 * Evoluir aqui mantém backend e frontend em sincronia.
 *
 * Observação de arquitetura: o app mobile persiste tudo em SQLite local.
 * A API NÃO tem banco — ela só executa tarefas de IA (transcrição, OCR,
 * estruturação de receita e geração de imagem). Por isso, os tipos de IA
 * devolvem "rascunhos" (drafts) que o app revisa e salva localmente.
 */

/**
 * Categoria culinária da receita.
 *
 * Agora é **texto livre**: o usuário pode digitar a própria categoria
 * (ex.: "fitness", "low carb", "vegano") além das padrão sugeridas.
 * Use {@link SUGGESTED_CATEGORIES} para popular autocomplete/sugestões na UI.
 *
 * Convenção: minúsculas; acento é opcional. NÃO force normalização aqui —
 * isso fica a cargo do app (frontend), que decide como tratar o input.
 */
export type RecipeCategory = string;

/**
 * Categorias padrão sugeridas pelo app.
 * Servem apenas como sugestões/autocomplete — o usuário pode digitar
 * qualquer outra categoria (texto livre). Não é uma lista fechada.
 */
export const SUGGESTED_CATEGORIES = [
  'doce',
  'salgado',
  'bebida',
  'lanche',
  'massa',
  'sobremesa',
  'salada',
  'sopa',
  'café da manhã',
  'outro',
] as const;

/**
 * Avaliação do usuário sobre a receita.
 * `null` representa "ainda não avaliada".
 */
export type RecipeRating = 'like' | 'dislike' | null;

/**
 * Origem de como a receita foi criada:
 * - 'manual': digitada à mão pelo usuário
 * - 'audio': ditada por voz e transcrita pela IA
 * - 'photo': extraída de uma foto (OCR) pela IA
 */
export type RecipeSource = 'manual' | 'audio' | 'photo';

/** Um ingrediente da receita. A quantidade é texto livre (ex.: "2 xícaras"). */
export interface Ingredient {
  /** Nome do ingrediente (ex.: "Farinha de trigo"). */
  name: string;
  /** Quantidade em texto livre (ex.: "200g", "2 xícaras"). Opcional. */
  quantity?: string;
}

/** Entidade principal: uma receita completa. */
export interface Recipe {
  /** Identificador único (gerado pelo app no SQLite local). */
  id: string;
  /** Título da receita. */
  title: string;
  /** Descrição livre / observações. Opcional. */
  description?: string;
  /** Lista de ingredientes. */
  ingredients: Ingredient[];
  /** Modo de preparo, passo a passo. */
  steps: string[];
  /** Categoria culinária. */
  category: RecipeCategory;
  /** Tempo de preparo estimado em minutos. Opcional. */
  prepTimeMinutes?: number;
  /** Rendimento (número de porções). Opcional. */
  servings?: number;
  /** URI local de uma foto tirada/escolhida pelo usuário. Opcional. */
  photoUri?: string;
  /** URI local de uma imagem gerada por IA para a receita. Opcional. */
  generatedImageUri?: string;
  /** Cor de destaque do card, em hexadecimal (ex.: "#FFAA00"). Opcional. */
  color?: string;
  /** Marcada como favorita pelo usuário. */
  isFavorite: boolean;
  /** Avaliação do usuário (like/dislike/não avaliada). */
  rating: RecipeRating;
  /** Quantas vezes a receita foi preparada/aberta. */
  usageCount: number;
  /** Data ISO do último preparo, ou `null` se nunca preparada. */
  lastPreparedAt?: string | null;
  /** Como a receita foi criada (manual/áudio/foto). Opcional. */
  source?: RecipeSource;
  /** Quem criou/origem da receita (autor, site, livro etc.). Opcional. */
  author?: string;
  /** Data de criação em formato ISO 8601. */
  createdAt: string;
  /** Data da última atualização em formato ISO 8601. */
  updatedAt: string;
}

/**
 * Payload para criar uma receita.
 * Omite campos gerados/controlados pelo servidor ou pelo ciclo de vida:
 * `id`, `createdAt`, `updatedAt` e `usageCount` (sempre começa em 0).
 * `isFavorite` e `rating` são opcionais na criação (têm defaults sensatos).
 *
 * `createdAt` volta como **opcional** (override): se ausente, o app usa a data
 * atual; se presente (ISO), permite registrar a data de criação original (útil
 * ao importar receitas externas). `updatedAt` continua fora do input.
 * `author` entra automaticamente (não é um dos campos omitidos).
 */
export type CreateRecipeInput = Omit<
  Recipe,
  'id' | 'createdAt' | 'updatedAt' | 'usageCount' | 'isFavorite' | 'rating'
> & {
  /** Favorita já na criação? Default: false. */
  isFavorite?: boolean;
  /** Avaliação inicial. Default: null. */
  rating?: RecipeRating;
  /** Data de criação (ISO 8601) opcional. Se ausente, o app usa a data atual. */
  createdAt?: string;
};

/** Payload para atualizar uma receita (todos os campos opcionais). */
export type UpdateRecipeInput = Partial<CreateRecipeInput>;

/** Critérios de busca/listagem aplicados pelo app sobre o SQLite local. */
export interface RecipeFilter {
  /** Texto de busca livre (título, ingredientes, etc.). Opcional. */
  search?: string;
  /** Filtrar por categoria. Opcional. */
  category?: RecipeCategory;
  /** Mostrar apenas favoritas. Opcional. */
  onlyFavorites?: boolean;
  /** Filtrar por avaliação. Opcional. */
  rating?: RecipeRating;
  /**
   * Ordenação dos resultados:
   * - 'recent': mais recentes primeiro (por createdAt/updatedAt)
   * - 'name': ordem alfabética por título
   * - 'mostUsed': mais usadas primeiro (por usageCount)
   * - 'oldest': mais antigas primeiro
   */
  sortBy?: 'recent' | 'name' | 'mostUsed' | 'oldest';
}

/* ------------------------------------------------------------------ */
/* Tipos de IA                                                         */
/* ------------------------------------------------------------------ */

/**
 * Rascunho de receita produzido pela IA a partir de áudio, foto ou texto.
 * Contém os campos de `CreateRecipeInput` de forma parcial — a IA preenche
 * o que conseguir inferir, e o app completa/revisa antes de salvar.
 */
export type AiRecipeDraft = Partial<CreateRecipeInput>;

/**
 * Resultado de uma transcrição (áudio) ou OCR (foto) seguida de
 * estruturação em receita pela IA.
 */
export interface TranscribeResult {
  /** Texto bruto reconhecido (transcrição do áudio ou OCR da imagem). */
  rawText: string;
  /** Rascunho estruturado de receita derivado do texto bruto. */
  draft: AiRecipeDraft;
}

/** Resultado da geração de imagem por IA. */
export interface GenerateImageResult {
  /** Imagem gerada, codificada em base64 (sem prefixo data URI). */
  imageBase64: string;
}

/**
 * Resultado da importação de uma receita a partir de um link (URL).
 * A API busca o HTML da página, extrai o texto legível e pede à IA para
 * estruturar a receita. O app revisa o `draft` e salva localmente.
 */
export interface ImportUrlResult {
  /** Início/resumo do texto legível extraído da página (para conferência). */
  rawText: string;
  /** Rascunho estruturado de receita derivado do conteúdo da página. */
  draft: AiRecipeDraft;
  /** URL de origem que foi importada. */
  sourceUrl: string;
}
