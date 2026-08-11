/**
 * Design tokens — fonte da verdade visual do "Na Mulada Receitas".
 *
 * O agente de design evolui estes valores; o frontend só consome daqui
 * (nunca cores/medidas "soltas" nos componentes).
 *
 * Princípios:
 * - Acolhedor e "estiloso", uso na cozinha pelo celular → fundo creme quente,
 *   laranja-páprica como cor de marca, alvos grandes e texto legível à distância.
 * - Contraste WCAG AA garantido nos pares críticos (ver comentários // AA … abaixo),
 *   verificado com a fórmula de luminância relativa do WCAG 2.x.
 * - `primary` é a cor de AÇÃO com texto branco por cima (passa AA). `primaryVivid`
 *   é o laranja mais saturado, só DECORATIVO (faixas, ícones grandes, splash) —
 *   nunca use texto pequeno em cima dele.
 */

/* ------------------------------------------------------------------ */
/* Paleta base                                                         */
/* ------------------------------------------------------------------ */

export const colors = {
  // Superfícies
  background: '#FFF8F0', // creme quente — tela
  surface: '#FFFFFF', // cartões, modais
  surfaceAlt: '#FCF1E6', // superfície secundária (seções, inputs)
  overlay: 'rgba(43,32,24,0.55)', // scrim de modais/sheets

  // Marca / ação
  primary: '#C84B16', // AA: texto branco por cima = 4.69:1
  primaryText: '#FFFFFF', // texto/ícone sobre `primary`
  primaryVivid: '#E8590C', // laranja decorativo (NÃO usar texto pequeno em cima)
  primarySoft: '#FBE7DA', // wash do laranja p/ fundos suaves (chips, realces)
  primaryPressed: '#A83D10', // estado pressionado de `primary`

  // Texto
  text: '#2B2B2B', // AA: 14.16:1 em surface, 13.44:1 em background
  textMuted: '#6B6259', // AA: 5.97:1 em surface, 5.67:1 em background
  textOnDark: '#FFF8F0', // texto sobre overlay/superfícies escuras

  // Linhas / divisórias
  border: '#EFE6DC',
  borderStrong: '#E2D3C4', // borda de foco/seleção visível à distância

  // Estados semânticos (todos AA com texto branco por cima)
  success: '#2F7A4D', // 5.23:1
  successSoft: '#E3F2E8',
  warning: '#B45309', // 5.02:1
  warningSoft: '#FBEFD9',
  danger: '#C92A2A', // 5.46:1
  dangerSoft: '#FBE3E3',
  info: '#1C6FB8', // 5.23:1
  infoSoft: '#E1EEF8',
  onState: '#FFFFFF', // texto/ícone sobre cores de estado

  // Avaliação
  like: '#2F7A4D', // polegar p/ cima → mesmo verde do sucesso
  dislike: '#9A4B4B', // polegar p/ baixo → vermelho terroso (AA ~4.6:1 em surface)
  favorite: '#D6336C', // coração de favorito (AA ~4.7:1 em surface)

  // Cinza neutro de apoio (skeletons, disabled)
  neutral100: '#F4EDE4',
  neutral200: '#E7DCD0',
  neutral300: '#CDBFB1',
  disabledBg: '#EDE4DA',
  disabledText: '#A89C8E',
} as const;

/* ------------------------------------------------------------------ */
/* Swatches de receita — "tinta de tema" escolhível por receita         */
/* ------------------------------------------------------------------ */

/**
 * Cada receita pode ter UMA cor de tema. Para preservar contraste, a cor
 * escolhida nunca vira o fundo da tela: ela é a "tinta" da receita.
 *
 * Cada swatch traz cinco valores prontos e seguros (v2 — tema vivo):
 *  - `ink`     → cor para texto/ícone/borda sobre surface ou background (todos AA ≥ 4.5:1).
 *  - `inkSoft` → variação clara do `ink` para divisórias/bordas tingidas e ícones
 *                decorativos sobre `wash` (NÃO usar para texto pequeno — é decorativo).
 *  - `wash`    → fundo bem claro derivado, para faixas/headers de cartão e fundo de card
 *                tingido. `ink` sobre `wash` permanece ≥ 4.5:1 (texto de acento legível).
 *                Texto principal de corpo continua usando `colors.text` (≥ 7:1 em `wash`).
 *  - `washDeep`→ tom intermediário (mais saturado que `wash`, mais claro que `ink`) para
 *                o final do gradiente do header e fundos de chip selecionado. Decorativo;
 *                `colors.text` sobre `washDeep` permanece ≥ 4.5:1.
 *  - `onInk`   → cor de texto/ícone quando o fundo for o próprio `ink` (= branco, AA).
 *
 * Regra de uso (v2): o tema da receita pode pintar TODAS as superfícies de acento
 * (header/faixa, fundo suave de card e tela, ícones, divisórias, chips, botão de ação),
 * mas NUNCA o corpo de texto longo — ingredientes e passos ficam em `colors.text`.
 *
 * Contraste verificado (WCAG 2.x): cada `ink` × surface/background ≥ 4.5:1;
 * cada `ink` × seu `wash` ≥ 4.5:1; `colors.text` × `wash`/`washDeep` ≥ 4.5:1.
 */
export const recipeSwatches = [
  // — terrosos / quentes (família da marca) —
  { id: 'terracota', name: 'Terracota', ink: '#B23B0B', inkSoft: '#E8A98C', wash: '#FBEAE0', washDeep: '#F6D2BD', onInk: '#FFFFFF' },
  { id: 'paprica', name: 'Páprica', ink: '#B91C1C', inkSoft: '#E89A9A', wash: '#FBE6E6', washDeep: '#F6C9C9', onInk: '#FFFFFF' },
  { id: 'acafrao', name: 'Açafrão', ink: '#8C6200', inkSoft: '#D9BE6E', wash: '#FBF1D8', washDeep: '#F2E0AC', onInk: '#FFFFFF' },
  { id: 'mostarda', name: 'Mostarda', ink: '#925906', inkSoft: '#DCBE7A', wash: '#FBF0D9', washDeep: '#F1DCA8', onInk: '#FFFFFF' },
  { id: 'cafe', name: 'Café', ink: '#6B4226', inkSoft: '#C2A088', wash: '#F0E6DD', washDeep: '#DEC9B8', onInk: '#FFFFFF' },
  { id: 'cacau', name: 'Cacau', ink: '#7B341E', inkSoft: '#C99B89', wash: '#F4E5DF', washDeep: '#E6C6B8', onInk: '#FFFFFF' },
  // — verdes / frescos —
  { id: 'oliva', name: 'Oliva', ink: '#536E25', inkSoft: '#AEC480', wash: '#EEF3DE', washDeep: '#D9E5B6', onInk: '#FFFFFF' },
  { id: 'manjericao', name: 'Manjericão', ink: '#39702E', inkSoft: '#9AC591', wash: '#E6F2E2', washDeep: '#C6E2BD', onInk: '#FFFFFF' },
  { id: 'esmeralda', name: 'Esmeralda', ink: '#0F766E', inkSoft: '#7CC2BB', wash: '#DDF1EE', washDeep: '#B4E0DA', onInk: '#FFFFFF' },
  // — frios / azuis-violetas —
  { id: 'oceano', name: 'Oceano', ink: '#1A66A9', inkSoft: '#8DBBE3', wash: '#E1EEF8', washDeep: '#BCD7EF', onInk: '#FFFFFF' },
  { id: 'anil', name: 'Anil', ink: '#3949AB', inkSoft: '#9AA4DA', wash: '#E6E8F7', washDeep: '#C4CAEC', onInk: '#FFFFFF' },
  { id: 'ameixa', name: 'Ameixa', ink: '#7C3AED', inkSoft: '#BFA0F2', wash: '#EEE6FC', washDeep: '#D8C6F7', onInk: '#FFFFFF' },
  // — rosas / vinhos —
  { id: 'framboesa', name: 'Framboesa', ink: '#BE185D', inkSoft: '#E892B7', wash: '#FBE3EE', washDeep: '#F4C2DA', onInk: '#FFFFFF' },
  { id: 'beterraba', name: 'Beterraba', ink: '#9D174D', inkSoft: '#DB8FAE', wash: '#F8E1EA', washDeep: '#EEBED1', onInk: '#FFFFFF' },
  // — neutros tingidos —
  { id: 'ardosia', name: 'Ardósia', ink: '#475569', inkSoft: '#A5B0BF', wash: '#EAEEF3', washDeep: '#CDD5DF', onInk: '#FFFFFF' },
] as const;

export type RecipeSwatch = (typeof recipeSwatches)[number];
export type RecipeSwatchId = RecipeSwatch['id'];

/** Swatch padrão quando a receita não tem cor escolhida (deriva da marca). */
export const defaultSwatch = {
  id: 'terracota' as RecipeSwatchId,
  name: 'Terracota',
  ink: '#B23B0B',
  inkSoft: '#E8A98C',
  wash: '#FBEAE0',
  washDeep: '#F6D2BD',
  onInk: '#FFFFFF',
} as const;

/* ------------------------------------------------------------------ */
/* Tema vivo — como o swatch pinta superfícies (v2)                    */
/* ------------------------------------------------------------------ */

/**
 * Tokens que descrevem COMO derivar superfícies tingidas a partir de um swatch.
 * São valores de receita (proporções/opacidades), não cores fixas — o frontend
 * combina com o swatch resolvido. Mantêm o contraste porque o texto continua em
 * `colors.text`/`ink` e só fundos muito claros recebem a tinta.
 *
 * Uso típico:
 *  - Fundo de card tingido    → `colors.surface` com sobreposição do `wash` do swatch,
 *                               ou diretamente `mix(surface, wash, cardWashMix)`.
 *  - Faixa/topo de card       → `swatch.wash` sólido (acento), borda `swatch.inkSoft`.
 *  - Fundo suave de tela       → `mix(background, wash, screenWashMix)` (bem sutil).
 *  - Divisória tingida         → `swatch.inkSoft` a `dividerOpacity`.
 */
export const themeMix = {
  /** Quanto do `wash` do swatch aparece no fundo do card (0 = branco puro). */
  cardWashMix: 0.6,
  /** Tingimento sutil do fundo da TELA de detalhe abaixo do header. */
  screenWashMix: 0.45,
  /** Opacidade do `inkSoft` quando usado como divisória/borda tingida. */
  dividerOpacity: 0.5,
  /** Opacidade do `ink` em ícones decorativos grandes sobre `wash`. */
  iconGhostOpacity: 0.16,
} as const;

/**
 * Gradientes prontos (paradas + direção). Para usar com expo-linear-gradient.
 * Os de tema recebem as cores do swatch em runtime; aqui ficam só as direções e
 * as paradas neutras. `headerSheen` é o brilho quente fixo do header da home.
 */
export const gradient = {
  /** Direção padrão de header (topo → base). */
  vertical: { start: { x: 0, y: 0 }, end: { x: 0, y: 1 } },
  /** Direção diagonal suave (para o sheen do header da home). */
  diagonal: { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } },
  /**
   * Header de receita tingido: do `wash` (topo) ao `washDeep` (base).
   * O frontend monta `colors={[swatch.wash, swatch.washDeep]}`. Texto por cima
   * permanece em `colors.text` (≥ 4.5:1 em ambos) ou `swatch.ink` para títulos.
   */
  recipeHeader: {
    direction: 'vertical' as const,
    stops: ['wash', 'washDeep'] as const,
  },
  /** Brilho quente fixo do header da home (creme → laranja-suave translúcido). */
  homeHeader: {
    colors: ['#FFF8F0', '#FDEBDD'] as const,
    direction: 'vertical' as const,
  },
} as const;

/* ------------------------------------------------------------------ */
/* Categorias — emoji + cor por categoria sugerida (v2)                 */
/* ------------------------------------------------------------------ */

/**
 * Identidade visual de cada categoria sugerida: um emoji e um par de cores
 * (`ink` para texto/ícone/borda, `wash` para fundo do chip) reaproveitado dos
 * `recipeSwatches` — portanto já AA-safe (`ink` × surface ≥ 4.5:1, `ink` × `wash` ≥ 4.5:1).
 *
 * Categoria é TEXTO LIVRE (ver `@namulada/shared` `SUGGESTED_CATEGORIES`). Este mapa
 * cobre as sugeridas; para categorias customizadas use `categoryVisualFallback` +
 * a regra de hash determinístico (ver `docs/design-system.md`, seção "v2").
 *
 * Chaves em minúsculas, sem acento opcional — o consumidor normaliza a chave de
 * busca (lowercase + trim) antes de consultar.
 */
export const categoryVisual = {
  doce: { emoji: '🍰', ink: '#BE185D', wash: '#FBE3EE' }, // framboesa
  salgado: { emoji: '🍲', ink: '#B23B0B', wash: '#FBEAE0' }, // terracota
  bebida: { emoji: '🥤', ink: '#1A66A9', wash: '#E1EEF8' }, // oceano
  lanche: { emoji: '🍔', ink: '#925906', wash: '#FBF0D9' }, // mostarda
  massa: { emoji: '🍝', ink: '#B91C1C', wash: '#FBE6E6' }, // páprica
  sobremesa: { emoji: '🍮', ink: '#7C3AED', wash: '#EEE6FC' }, // ameixa
  salada: { emoji: '🥗', ink: '#536E25', wash: '#EEF3DE' }, // oliva
  sopa: { emoji: '🍜', ink: '#0F766E', wash: '#DDF1EE' }, // esmeralda
  'café da manhã': { emoji: '🥐', ink: '#8C6200', wash: '#FBF1D8' }, // açafrão
  outro: { emoji: '🍽️', ink: '#475569', wash: '#EAEEF3' }, // ardósia (genérico)
} as const;

export type CategoryVisualKey = keyof typeof categoryVisual;

/** Emoji + paleta genéricos para categorias customizadas sem hash resolvido. */
export const categoryVisualFallback = {
  emoji: '🍽️',
  ink: '#475569', // ardósia — neutro tingido, AA em surface
  wash: '#EAEEF3',
} as const;

/**
 * Paleta de cores (ink/wash) usada pela regra de hash para categorias customizadas:
 * o consumidor faz um hash estável do texto da categoria e indexa esta lista, de modo
 * que a mesma categoria recebe sempre a mesma cor. Todas AA-safe (vêm dos swatches).
 */
export const categoryPalette = [
  { ink: '#B23B0B', wash: '#FBEAE0' },
  { ink: '#B91C1C', wash: '#FBE6E6' },
  { ink: '#925906', wash: '#FBF0D9' },
  { ink: '#536E25', wash: '#EEF3DE' },
  { ink: '#0F766E', wash: '#DDF1EE' },
  { ink: '#1A66A9', wash: '#E1EEF8' },
  { ink: '#3949AB', wash: '#E6E8F7' },
  { ink: '#7C3AED', wash: '#EEE6FC' },
  { ink: '#BE185D', wash: '#FBE3EE' },
  { ink: '#6B4226', wash: '#F0E6DD' },
] as const;

/* ------------------------------------------------------------------ */
/* Espaçamento (escala 4pt)                                            */
/* ------------------------------------------------------------------ */

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/* ------------------------------------------------------------------ */
/* Raios                                                               */
/* ------------------------------------------------------------------ */

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  xl: 28,
  pill: 999, // chips, botões arredondados
} as const;

/* ------------------------------------------------------------------ */
/* Tipografia                                                          */
/* ------------------------------------------------------------------ */
/*
 * Família: usar a fonte do sistema (San Francisco no iOS, Roboto no Android)
 * via `System` para legibilidade nativa e zero custo de carregamento. Opcional
 * (decorativo): "Fraunces" só em títulos grandes de cabeçalho, carregada por
 * expo-font, com fallback para System. Tamanhos calibrados para leitura à
 * distância na bancada (corpo ≥ 16, passos do preparo grandes).
 */

export const fontFamily = {
  base: 'System', // corpo e UI
  display: 'System', // títulos (trocável por 'Fraunces' quando a fonte for carregada)
} as const;

export const fontSize = {
  caption: 13,
  body: 16,
  bodyLg: 18,
  subtitle: 18,
  title: 24,
  display: 30,
  hero: 40, // número de passo / texto do modo preparo, legível de longe
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export const typography = {
  // Mantém o formato consumido hoje ({ fontSize, fontWeight }) e expande.
  hero: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.hero,
    fontWeight: '700' as const,
    lineHeight: 46,
  },
  display: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.display,
    fontWeight: '700' as const,
    lineHeight: 36,
  },
  title: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.title,
    fontWeight: '700' as const,
    lineHeight: 30,
  },
  subtitle: {
    fontFamily: fontFamily.base,
    fontSize: fontSize.subtitle,
    fontWeight: '600' as const,
    lineHeight: 24,
  },
  body: {
    fontFamily: fontFamily.base,
    fontSize: fontSize.body,
    fontWeight: '400' as const,
    lineHeight: 24,
  },
  bodyLg: {
    fontFamily: fontFamily.base,
    fontSize: fontSize.bodyLg,
    fontWeight: '400' as const,
    lineHeight: 28,
  },
  bodyBold: {
    fontFamily: fontFamily.base,
    fontSize: fontSize.body,
    fontWeight: '600' as const,
    lineHeight: 24,
  },
  caption: {
    fontFamily: fontFamily.base,
    fontSize: fontSize.caption,
    fontWeight: '400' as const,
    lineHeight: 18,
  },
  // Usado dentro do modo "Iniciar preparo" — passo atual grande.
  step: {
    fontFamily: fontFamily.base,
    fontSize: 26,
    fontWeight: '500' as const,
    lineHeight: 36,
  },
} as const;

/* ------------------------------------------------------------------ */
/* Sombras / elevação                                                  */
/* ------------------------------------------------------------------ */
/*
 * Sombras quentes (sombra preta pura "suja" o creme). Pares iOS (shadow*)
 * + Android (elevation) prontos para espalhar com {...elevation.card}.
 */

export const elevation = {
  none: {
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  card: {
    shadowColor: '#7A4A22',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  raised: {
    shadowColor: '#7A4A22',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  overlay: {
    shadowColor: '#3A2414',
    shadowOpacity: 0.22,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
} as const;

/* ------------------------------------------------------------------ */
/* Tokens de interação / acessibilidade                                */
/* ------------------------------------------------------------------ */

export const a11y = {
  minTouchTarget: 48, // alvo mínimo de toque (px) — mãos ocupadas/molhadas
  focusRingWidth: 2,
  focusRingColor: colors.primary,
};

export const opacity = {
  disabled: 0.45,
  pressed: 0.85,
} as const;

export const duration = {
  fast: 120,
  base: 200,
  slow: 320,
} as const;

/* ------------------------------------------------------------------ */
/* Export agregado (mantém a forma `theme` existente)                  */
/* ------------------------------------------------------------------ */

export const theme = {
  colors,
  recipeSwatches,
  defaultSwatch,
  themeMix,
  gradient,
  categoryVisual,
  categoryVisualFallback,
  categoryPalette,
  spacing,
  radius,
  typography,
  fontFamily,
  fontSize,
  fontWeight,
  elevation,
  a11y,
  opacity,
  duration,
};

export type Theme = typeof theme;
