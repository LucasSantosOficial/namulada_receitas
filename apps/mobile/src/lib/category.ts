/**
 * Resolução visual de categorias (texto livre) — emoji + cor (ink/wash).
 *
 * Categoria é TEXTO LIVRE (`@namulada/shared` `RecipeCategory = string`). O visual
 * vem de `categoryVisual` (tokens) para as sugeridas; para categorias customizadas
 * usa-se um fallback determinístico por hash sobre `categoryPalette`.
 *
 * Regras (ver `docs/design-system.md`, seção 7.2):
 *  1. Normalizar a chave: `key = categoria.trim().toLowerCase()`.
 *  2. Se `categoryVisual[key]` existe → usar aquela entrada.
 *  3. Senão → fallback: emoji genérico (🍽️) + cor por hash estável.
 *  4. Vazio / "outro" → entrada neutra `outro` (sinaliza "sem categoria definida").
 *
 * Cor nunca é o único indicador: o consumidor sempre mostra emoji + texto + cor.
 */
import { SUGGESTED_CATEGORIES, type RecipeCategory } from '@namulada/shared';
import {
  categoryVisual,
  categoryVisualFallback,
  categoryPalette,
  type CategoryVisualKey,
} from '@/theme/tokens';

/** Sugestões para autocomplete (texto livre permanece possível). */
export const CATEGORIES: readonly RecipeCategory[] = SUGGESTED_CATEGORIES;

/** Visual resolvido de uma categoria: emoji + par de cores AA-safe. */
export interface CategoryVisual {
  emoji: string;
  ink: string;
  wash: string;
}

/** Normaliza a chave de categoria (minúsculas + sem espaços nas bordas). */
export function normalizeCategory(category: string | null | undefined): string {
  return (category ?? '').trim().toLowerCase();
}

/**
 * Hash estável (djb2) de uma string → inteiro não-negativo. Determinístico
 * entre sessões para que a mesma categoria custom receba sempre a mesma cor.
 */
function hashString(value: string): number {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 33) ^ value.charCodeAt(i);
  }
  // >>> 0 para garantir inteiro de 32 bits não-negativo.
  return hash >>> 0;
}

/**
 * Resolve emoji + cores de uma categoria (sugerida ou customizada).
 * Sempre devolve algo AA-safe.
 */
export function resolveCategoryVisual(category: string | null | undefined): CategoryVisual {
  const key = normalizeCategory(category);

  // Vazia → neutro "outro" (sem categoria definida).
  if (key.length === 0) {
    return categoryVisual.outro;
  }

  // Sugerida conhecida.
  if (key in categoryVisual) {
    return categoryVisual[key as CategoryVisualKey];
  }

  // Customizada: fallback determinístico por hash sobre a paleta.
  const idx = hashString(key) % categoryPalette.length;
  const palette = categoryPalette[idx];
  return {
    emoji: categoryVisualFallback.emoji,
    ink: palette.ink,
    wash: palette.wash,
  };
}

/** Emoji de uma categoria (atalho). */
export function categoryEmoji(category: string | null | undefined): string {
  return resolveCategoryVisual(category).emoji;
}

/**
 * Rótulo amigável de uma categoria: capitaliza a primeira letra do texto livre.
 * Mantém o restante como digitado (preserva nomes compostos).
 */
export function categoryLabel(category: string | null | undefined): string {
  const raw = (category ?? '').trim();
  if (raw.length === 0) return 'Outro';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}
