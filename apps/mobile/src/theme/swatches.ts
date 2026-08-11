/**
 * Helpers para a "cor de tema" da receita (v2 — tema vivo).
 *
 * O domínio (`Recipe.color`) guarda um hexadecimal (= `swatch.ink`). Para
 * preservar contraste (WCAG AA), só permitimos cores vindas de `recipeSwatches`.
 * Estes helpers convertem entre o `color` salvo e o swatch completo
 * (`ink`/`inkSoft`/`wash`/`washDeep`/`onInk`), caindo no `defaultSwatch` quando a
 * receita não tem cor; além de utilitários de mistura/opacidade para derivar
 * superfícies tingidas (fundo de card/tela, divisórias) sem hex solto.
 */
import {
  recipeSwatches,
  defaultSwatch,
  themeMix,
  colors,
  type RecipeSwatchId,
} from './tokens';

/**
 * Forma estrutural de um swatch resolvido. Usamos esta interface (em vez da
 * união discriminada de `RecipeSwatch`) para poder cair no `defaultSwatch`
 * sem conflito de literais de `id`.
 */
export interface ResolvedSwatch {
  id: RecipeSwatchId;
  name: string;
  ink: string;
  inkSoft: string;
  wash: string;
  washDeep: string;
  onInk: string;
}

/** Resolve o swatch completo a partir do `color` (hex) salvo na receita. */
export function swatchForColor(color?: string | null): ResolvedSwatch {
  if (!color) return defaultSwatch;
  const found = recipeSwatches.find((s) => s.ink.toLowerCase() === color.toLowerCase());
  return found ?? defaultSwatch;
}

/* ------------------------------------------------------------------ */
/* Utilitários de cor (mistura / opacidade) para superfícies tingidas  */
/* ------------------------------------------------------------------ */

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let h = hex.replace('#', '');
  if (h.length === 3) {
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const num = parseInt(h, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function toHex(n: number): string {
  return Math.round(clamp01(n / 255) * 255)
    .toString(16)
    .padStart(2, '0');
}

/**
 * Mistura linear de duas cores hex. `amount` = quanto de `to` aparece sobre `from`
 * (0 → `from`, 1 → `to`). Usado para derivar fundos tingidos a partir do swatch.
 */
export function mix(from: string, to: string, amount: number): string {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  const t = clamp01(amount);
  const r = a.r + (b.r - a.r) * t;
  const g = a.g + (b.g - a.g) * t;
  const bl = a.b + (b.b - a.b) * t;
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
}

/** Aplica opacidade a uma cor hex, devolvendo `rgba(...)`. */
export function withOpacity(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha)})`;
}

/* ------------------------------------------------------------------ */
/* Superfícies derivadas (consomem `themeMix`)                          */
/* ------------------------------------------------------------------ */

/** Fundo de card tingido (sutil): `mix(surface, wash, cardWashMix)`. */
export function cardTint(swatch: ResolvedSwatch): string {
  return mix(colors.surface, swatch.wash, themeMix.cardWashMix);
}

/** Fundo da tela de detalhe abaixo do header: `mix(background, wash, screenWashMix)`. */
export function screenTint(swatch: ResolvedSwatch): string {
  return mix(colors.background, swatch.wash, themeMix.screenWashMix);
}

/** Cor de divisória tingida: `inkSoft` a `dividerOpacity`. */
export function dividerTint(swatch: ResolvedSwatch): string {
  return withOpacity(swatch.inkSoft, themeMix.dividerOpacity);
}

/** Cor de ícone-fantasma decorativo grande: `ink` a `iconGhostOpacity`. */
export function ghostTint(swatch: ResolvedSwatch): string {
  return withOpacity(swatch.ink, themeMix.iconGhostOpacity);
}

export { recipeSwatches, defaultSwatch };
export type { RecipeSwatch } from './tokens';
