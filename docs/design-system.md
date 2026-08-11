# Design System — Na Mulada Receitas

Documento de **design/UX**. Define identidade visual, tokens, mapa de telas (Expo
Router), componentes reutilizáveis e estados de tela. O frontend implementa a partir
daqui; os valores numéricos/hex vivem em `apps/mobile/src/theme/tokens.ts` (fonte da
verdade — nunca duplicar cores/medidas soltas nos componentes).

Meta de acessibilidade: **WCAG 2.x nível AA**. Uso real: celular, na bancada da
cozinha, mãos ocupadas, leitura à distância.

---

## 1. Identidade visual

### Tom
Acolhedor, caseiro e "estiloso" — sensação de caderninho de receitas da família, mas
moderno e limpo. Calor (laranja-páprica + creme) com bastante respiro e tipografia
grande. Nada clínico, nada "app corporativo".

### Paleta e o porquê
- **Creme quente `#FFF8F0` (background)** — base da tela. Fundo branco puro cansa e
  parece frio; o creme dá aconchego e reduz brilho na cozinha.
- **Branco `#FFFFFF` (surface)** — cartões e modais "flutuam" sobre o creme, criando
  hierarquia sem precisar de bordas pesadas.
- **Laranja-páprica como marca** — evoca comida/calor. Há dois tons por contraste:
  - `primary #C84B16` é a cor de **ação com texto branco** (botões, links) — passa AA
    (4.69:1 com branco).
  - `primaryVivid #E8590C` é o laranja vibrante **decorativo** (faixas, ícones grandes,
    splash). Texto pequeno em cima dele reprova AA, então é proibido por contrato.
- **Texto grafite `#2B2B2B`** em vez de preto puro — menos agressivo sobre o creme,
  ainda com contraste altíssimo (14:1 em surface).
- **Estados semânticos terrosos** (verde `#2F7A4D`, âmbar `#B45309`, vermelho `#C92A2A`,
  azul `#1C6FB8`) — saturação controlada para combinar com a paleta quente e passar AA
  com texto branco.
- **Cor por receita (swatches)** — **15 tintas** harmônicas pré-definidas (v2; eram 8).
  A cor escolhida **nunca vira fundo de tela cheio**; vira a "tinta" da receita e agora
  (v2) pinta **todas as superfícies de acento** — header/faixa, fundo suave de card,
  ícones, divisórias, chips e botão de ação — sempre preservando contraste. Ver seções 2 e 7.

### Contraste (verificado, WCAG 2.x)
| Par | Razão | Resultado |
|---|---|---|
| `text` × `surface` | 14.16:1 | AA / AAA |
| `text` × `background` | 13.44:1 | AA / AAA |
| `textMuted` × `surface` | 5.97:1 | AA |
| `primaryText` (branco) × `primary` | 4.69:1 | AA |
| branco × `success`/`warning`/`danger`/`info` | 5.0–5.5:1 | AA |
| cada `swatch.ink` × `surface` | 5.4–8.9:1 | AA |
| cada `swatch.ink` × `background` (creme) | 5.2–8.5:1 | AA |
| cada `swatch.ink` × seu `swatch.wash` | 4.7–7.3:1 | AA |
| `text` × cada `swatch.wash` | 11.4–12.6:1 | AAA |
| `text` × cada `swatch.washDeep` | 8.7–10.8:1 | AAA |

Regra prática: textos pequenos sempre em `text`/`textMuted`/`ink`; cor de marca/estado
só com texto **branco** por cima ou como acento sem texto.

### Tokens (resumo — ver `tokens.ts`)
- **Tipografia:** fonte do sistema (`System`) por padrão; opção decorativa "Fraunces"
  só em títulos. Escala `caption 13 → hero 40`. Corpo mínimo 16 (legibilidade). Linha de
  preparo grande (`step` 26, `hero` 40) para ler de longe.
- **Espaçamento:** escala 4pt (`xs 4 … xxl 48`).
- **Raios:** `sm 6 … xl 28`, `pill` para chips/botões.
- **Elevação:** sombras quentes (marrom translúcido) — `card / raised / overlay`.
- **A11y:** `minTouchTarget 48px`, anel de foco 2px na cor primária.

---

## 2. Cor personalizada por receita (tema por receita)

Cada receita guarda um `swatchId` (um dos **15** de `recipeSwatches`, default `terracota`).
Cada swatch agora expõe **cinco** valores (v2): `ink`, `inkSoft`, `wash`, `washDeep`, `onInk`
(ver `tokens.ts`). Resumo de onde cada um entra — detalhe completo na seção 7:

- **`ink`** — texto/ícone/borda de acento e fundo de botão de ação. AA em surface/background/wash.
- **`inkSoft`** — divisórias e bordas tingidas, ícones decorativos sobre `wash`. **Decorativo**
  (não usar em texto pequeno).
- **`wash`** — fundo claro de faixa/header de card e base do gradiente. `colors.text` por cima ≥ 11:1.
- **`washDeep`** — final do gradiente do header e fundo de chip selecionado. `colors.text` ≥ 8.7:1.
- **`onInk`** — branco, para texto/ícone sobre `ink`.

Regra inquebrável: **corpo de texto longo** (ingredientes, passos) **sempre** em `colors.text`
sobre `surface` — a tinta nunca colore parágrafos longos, só acentos e fundos muito claros.

- **Seleção da cor:** `ColorPicker` mostra os 15 círculos (agrupáveis por família: quentes,
  verdes, frios, rosas, neutro); o selecionado ganha anel de foco + check. Sem entrada de hex
  livre (garante que toda cor escolhida já é AA-safe).

---

## 3. Mapa de telas e navegação (Expo Router)

Navegação em **Stack** (já configurada em `app/_layout.tsx`). Estrutura proposta de
rotas em `apps/mobile/app/`:

```
app/
  _layout.tsx              Stack raiz (já existe)
  index.tsx                Lista de receitas (home)  ── tela 1
  recipe/
    [id].tsx               Detalhe da receita         ── tela 3
    [id]/prepare.tsx       Modo "Iniciar preparo"     ── tela 5  (apresentação: fullscreen)
  create.tsx               Criar/editar receita       ── tela 4  (apresentação: modal)
  search.tsx (opcional)    Busca/filtros em tela cheia (alternativa à FilterBar inline)
```

| # | Rota | Tela | Função |
|---|---|---|---|
| 1 | `/` (`index`) | **Lista de receitas** | Busca, filtros, ordenação, cards, FAB criar |
| 2 | (sheet sobre 1) | **Filtros & ordenação** | Categoria, favoritos, avaliação, ordenar por "mais usadas"/data/nome |
| 3 | `/recipe/[id]` | **Detalhe da receita** | Foto, tempo, porções, contador de uso, ingredientes, passos, ações |
| 4 | `/create` (modal) | **Criar/Editar** | Form manual + entradas por áudio/foto-OCR/gerar imagem IA + ColorPicker |
| 5 | `/recipe/[id]/prepare` | **Modo preparo** | Passo-a-passo com TTS e seletor de velocidade |

Ações que são **sheets/modais** (não rotas próprias): FilterSheet, ColorPicker,
ShareSheet (nativo), AudioCaptureSheet (ditar), PhotoOcrSheet (print/OCR),
AiImageSheet (gerar imagem).

### Fluxos principais
- **Encontrar e cozinhar:** Lista → (busca/filtra) → Detalhe → "Iniciar preparo" → TTS
  lê ingredientes e passos → ao concluir, incrementa o contador de uso e volta ao Detalhe.
- **Criar por voz:** Lista → FAB → Criar → "Ditar" (AudioCaptureSheet) → texto
  transcrito preenche campos → revisar → salvar.
- **Criar por foto/print:** Criar → "Importar foto/print" (PhotoOcrSheet) → OCR extrai
  ingredientes/passos → revisar → salvar.
- **Imagem por IA:** Criar/Detalhe → "Gerar imagem" (AiImageSheet) → preview → aplicar
  como `imageUrl`.
- **Lista de compras:** Detalhe → "Copiar ingredientes" → texto no clipboard + toast.
- **Compartilhar:** Detalhe → "Compartilhar" → share sheet nativo.
- **Avaliar/favoritar:** Detalhe ou Card → coração (favorito) / like / deslike.

> Campos de domínio que o design pressupõe em `@namulada/shared` `Recipe`: `category`
> (**texto livre** — string; ver `SUGGESTED_CATEGORIES`), `swatchId`, `isFavorite`,
> `rating` ('like'|'dislike'|null), `usageCount`, `lastUsedAt`. O visual de categoria
> (emoji + cor) é definido na seção 7.2.

---

## 4. Componentes reutilizáveis a construir

Todos consomem `tokens.ts`. Props listadas em pseudo-TS (o frontend tipa de fato).

### `RecipeCard`
Cartão da lista.
- **Props:** `recipe: Recipe`, `onPress()`, `onToggleFavorite()`.
- **Conteúdo:** thumb (ou placeholder com ícone de categoria), título (`subtitle`),
  meta em chips (`tempo`, `porções`, `usei Nx`), faixa/acento na `swatch.ink`,
  coração de favorito no canto, selo de avaliação (like/deslike) se houver.
- **Comportamento:** toque abre detalhe; coração alterna favorito com feedback ótico +
  háptico. Alvo do coração ≥ 48px.
- **A11y:** `accessibilityRole="button"`, label "Receita {título}, {categoria},
  preparada {n} vezes". Coração é botão separado com label próprio.

### `FilterBar`
Barra horizontal acima da lista (chips roláveis) + botão "Ordenar".
- **Props:** `filters`, `sort`, `onChange(filters)`, `onChangeSort(sort)`.
- **Conteúdo:** chips de categoria (doce/salgado/bebida/outro), chip Favoritos,
  chips Bem/Mal avaliadas; botão "Ordenar" abre seletor (Mais usadas / Mais recentes /
  Nome A–Z / Mais antigas).
- **Comportamento:** chips são `Chip` selecionáveis (multi); estado refletido na URL/estado
  da lista. Acompanha um `SearchInput` (campo de busca por nome) no topo.

### `SearchInput`
- **Props:** `value`, `onChangeText`, `onClear`, `placeholder`.
- Ícone de lupa, botão limpar (x), `returnKeyType="search"`. Debounce no consumidor.

### `Chip` / `Tag`
Pílula reutilizável (filtros, meta do card, categoria).
- **Props:** `label`, `selected?`, `onPress?`, `icon?`, `tone?` ('neutral'|'brand'|swatch).
- Selecionado: fundo `primarySoft`/`swatch.wash`, texto `primary`/`swatch.ink`, borda
  `borderStrong`. Não selecionado: fundo `surface`, borda `border`. Raio `pill`.

### `ColorPicker`
Escolha do tema da receita (usado em Criar/Editar).
- **Props:** `value: RecipeSwatchId`, `onChange(id)`.
- 8 círculos (`recipeSwatches`), cada um pintado com `ink`; selecionado tem anel de foco
  `focusRingColor`/`borderStrong` e check. Alvo ≥ 48px.
- **A11y:** `accessibilityRole="radiogroup"`; cada círculo `radio` com label = nome da cor
  (a cor nunca é o único indicador — há check + label).

### `RatingButtons`
Like / deslike (e atalho de favorito quando desejado).
- **Props:** `rating: 'like'|'dislike'|null`, `onRate(r)`, `isFavorite`, `onToggleFavorite`.
- Polegar p/ cima (`like`), polegar p/ baixo (`dislike`), coração (`favorite`). Estado
  ativo preenchido na cor respectiva; inativo só contorno. Feedback háptico.
- **A11y:** botões com `accessibilityState={{ selected }}` e labels "Gostei" / "Não gostei" /
  "Favoritar".

### `PrepPlayer`
Player do modo "Iniciar preparo" (tela 5).
- **Props:** `recipe`, `onFinish()` (incrementa uso).
- **Conteúdo:** passo atual em tipografia grande (`step`/`hero`), índice "Passo 3 de 8",
  barra de progresso na `swatch.ink`, controles Anterior/Pausar-Tocar/Próximo grandes,
  toggle "ler ingredientes" e `SpeedSelector` (1.5x / 2x / 3x).
- **Comportamento:** usa TTS (expo-speech); avança automaticamente ou por toque; mantém
  tela acordada; ao fim chama `onFinish`. Velocidade mapeia para `rate` do TTS.
- **A11y:** alvos ≥ 56px (mãos sujas), `accessibilityLiveRegion` no passo atual, controle
  por VoiceOver/TalkBack além do TTS próprio.

### `SpeedSelector`
- **Props:** `value: 1.5|2|3`, `onChange(v)`. Segmentado de 3 opções; selecionado em `primary`.

### `MediaCaptureRow` (áudio / foto-OCR / imagem IA)
Linha de três ações na tela Criar/Editar (e botão "Gerar imagem" no Detalhe).
- **Props por botão:** `state: 'idle'|'requesting'|'processing'|'success'|'error'`, `onPress`.
- **Botões:** "Ditar" (microfone), "Importar foto/print" (câmera/galeria → OCR),
  "Gerar imagem" (varinha IA).
- **Estados visuais:**
  - `idle` — botão normal (contorno na `primary`).
  - `requesting` — pedindo permissão (spinner + texto "Permitindo…").
  - `processing` — spinner + label ("Transcrevendo…" / "Lendo texto…" / "Gerando…") e botão Cancelar.
  - `success` — check verde + toast; resultado preenche o campo/preview.
  - `error` — borda `danger`, mensagem curta + "Tentar de novo".
- **A11y:** cada estado anunciado; nunca depender só de cor (ícone + texto).

### `MetaStat`
Bloco de métrica do detalhe (tempo, porções, "preparada Nx").
- **Props:** `icon`, `value`, `label`. Ícone na `swatch.ink`/`textMuted`.

### `IngredientList` / `StepList`
- `IngredientList`: itens com quantidade + nome; cabeçalho com botão "Copiar lista".
- `StepList`: passos numerados (número em círculo `swatch.ink`), texto `bodyLg`.

### `Button`
Base de ação.
- **Props:** `variant: 'primary'|'secondary'|'ghost'|'danger'`, `size`, `loading`, `disabled`,
  `icon`, `onPress`.
- `primary`: fundo `primary`, texto `primaryText`. `secondary`: contorno `primary`.
  `ghost`: sem fundo. `danger`: fundo `danger`. `disabled` usa `disabledBg`/`disabledText` +
  `opacity.disabled`. Altura mínima 48.

### `EmptyState` / `ErrorState` / `Skeleton` / `Toast`
- `EmptyState`: ilustração/ícone + título + subtítulo + ação opcional.
- `ErrorState`: mensagem amigável + "Tentar de novo".
- `Skeleton`: blocos `neutral100`→`neutral200` em shimmer (cards e detalhe).
- `Toast`: confirmação curta (ex.: "Ingredientes copiados").

### `FAB`
Botão flutuante "+" (criar receita) no canto inferior direito da lista. Fundo `primary`,
ícone `primaryText`, `elevation.raised`, alvo 56px.

---

## 5. Estados por tela (loading / erro / vazio + variações)

### Tela 1 — Lista de receitas
- **Loading:** grade de 4–6 `Skeleton` de card; FilterBar visível mas inerte.
- **Erro:** `ErrorState` "Não foi possível carregar as receitas." + "Tentar de novo".
- **Vazio (sem receitas):** `EmptyState` "Sua mulada tá vazia 🍳 — crie a primeira receita"
  + botão "Criar receita".
- **Vazio por filtro/busca:** `EmptyState` "Nada encontrado para esses filtros" + "Limpar filtros".
- **Sucesso:** lista de `RecipeCard` + `FAB`.

### Tela 2 — Filtros & ordenação (sheet)
- Sempre carregado (estado local). Botões "Aplicar" e "Limpar". Reflete contagem de
  resultados ao vivo quando viável.

### Tela 3 — Detalhe da receita
- **Loading:** skeleton de foto + linhas de meta + listas.
- **Erro:** `ErrorState` + "Tentar de novo".
- **Vazio/parcial:** sem foto → placeholder com ícone de categoria + botão "Gerar imagem".
  Sem ingredientes/passos → aviso "Esta receita ainda não tem {seção}".
- **Sucesso:** foto, título, `MetaStat` (tempo/porções/usei Nx), `RatingButtons`, coração,
  `IngredientList` (com Copiar), `StepList`, ações fixas no rodapé: **Iniciar preparo**
  (primary), Compartilhar, Editar.

### Tela 4 — Criar/Editar (modal)
- **Inicial (criar):** form vazio; `MediaCaptureRow` em destaque no topo.
- **Editar:** form pré-preenchido.
- **Processando mídia:** estados do `MediaCaptureRow` (ver acima); resto do form continua editável.
- **Validação:** título obrigatório → campo com borda `danger` + mensagem; botão Salvar
  desabilitado até válido.
- **Salvando:** botão Salvar em `loading`.
- **Erro ao salvar:** `Toast`/banner `danger` "Não foi possível salvar. Tente de novo."

### Tela 5 — Modo preparo
- **Preparando TTS:** spinner curto "Preparando leitura…".
- **Tocando:** passo atual grande, progresso, controles, `SpeedSelector`.
- **Pausado:** mesmo layout com Play em destaque.
- **Sem passos:** `EmptyState` "Esta receita não tem passos para narrar" + voltar.
- **TTS indisponível (permissão/erro):** banner "Narração indisponível — siga pelos passos
  na tela" e mantém navegação manual.
- **Concluído:** confirmação "Receita preparada!" + incrementa `usageCount`/`lastUsedAt` e
  oferece avaliar (like/deslike).

---

## 6. Acessibilidade (resumo de regras)
- Alvos de toque ≥ 48px (≥ 56px no modo preparo). Espaçamento entre alvos ≥ 8px.
- Contraste AA em todo texto (ver seção 1). Cor nunca é o único indicador (sempre
  ícone + texto/estado — vale para avaliação, swatches e estados de mídia).
- Respeitar Dynamic Type / fontes grandes do SO (não fixar `lineHeight` que corte texto).
- `accessibilityRole`/`accessibilityLabel`/`accessibilityState` em todos os controles.
- Passo atual do preparo em `accessibilityLiveRegion`. Manter tela acordada no preparo.
- Feedback háptico em favoritar/avaliar; foco visível (anel 2px `primary`) em navegação por teclado/leitor.

---

## 7. v2 — tema vivo + cara de cozinha

Esta seção responde ao feedback do usuário: (1) "enfeitar TUDO com a cor da receita",
(2) "mais opções de estilização", (3) "categorias customizadas com identidade",
(4) "menu com mais vida, cara de app de cozinha". Tudo abaixo está pronto para o
frontend implementar consumindo `tokens.ts` (`recipeSwatches`, `themeMix`, `gradient`,
`categoryVisual`, `categoryVisualFallback`, `categoryPalette`).

### 7.1 Como a cor da receita pinta o card e o detalhe

Princípio: a tinta entra em **acentos e fundos muito claros**; o **texto longo permanece
neutro** (`colors.text`). Três níveis de intensidade da tinta:
- **ink** = traço forte (texto de acento, ícone, borda marcada, fundo de botão).
- **wash / washDeep** = fundos claros (faixas, header, fundo de card, chip).
- **inkSoft + opacidade** = elementos sutis (divisória, borda de card, ícone-fantasma).

Helpers de derivação em `themeMix` (proporções, não cores fixas — o app mistura com o
swatch resolvido):
- `cardWashMix 0.6` → fundo de card tingido = `mix(surface, swatch.wash, 0.6)`.
- `screenWashMix 0.45` → fundo da tela de detalhe abaixo do header = `mix(background, swatch.wash, 0.45)`.
- `dividerOpacity 0.5` → divisórias = `swatch.inkSoft` a 50%.
- `iconGhostOpacity 0.16` → ícone decorativo grande de categoria atrás do header = `swatch.ink` a 16%.

**No RecipeCard** (todas as superfícies tingidas):
| Superfície | Token | Texto por cima |
|---|---|---|
| Fundo do card | `mix(surface, wash, cardWashMix)` (sutil) ou `surface` puro | — |
| Faixa/topo do card (atrás do título) | `swatch.wash` | título em `colors.text` |
| Borda do card / borda esquerda de acento (4px) | `swatch.ink` (acento) ou `inkSoft@dividerOpacity` | — |
| Ícone de categoria (placeholder da thumb) | `swatch.ink` sobre `swatch.wash` | — |
| Ícone-fantasma decorativo no canto da thumb | `swatch.ink` @ `iconGhostOpacity` | — |
| `CategoryChip` no card | cor da **categoria** (7.2), não do swatch | label em `categoria.ink` |
| Selo de avaliação / contador de uso | `swatch.ink` para o ícone | número em `colors.text` |
| Coração de favorito (ativo) | `colors.favorite` (fixo) | — |

> Observação: a cor da **categoria** (7.2) e a cor do **swatch** são independentes. No
> card, o chip de categoria usa a cor da categoria; o restante dos acentos usa o swatch.

**No detalhe da receita** (tela inteira "vestida"):
| Superfície | Token | Texto por cima |
|---|---|---|
| Header (hero) — fundo | **gradiente** `swatch.wash → swatch.washDeep` (`gradient.recipeHeader`) | título em `colors.text` (≥ 8.7:1) ou `swatch.ink` |
| Header — ícone-fantasma de categoria grande | `swatch.ink` @ `iconGhostOpacity` | — |
| Fundo da tela abaixo do header | `mix(background, wash, screenWashMix)` (bem sutil) | corpo em `colors.text` |
| Cabeçalhos de seção ("Ingredientes", "Modo de preparo") | texto `swatch.ink`; filete inferior `inkSoft@dividerOpacity` | — |
| Divisórias entre itens | `swatch.inkSoft` @ `dividerOpacity` | — |
| Número do passo (círculo) | fundo `swatch.ink`, número `swatch.onInk` | — |
| `MetaStat` (tempo/porções/usei Nx) — ícone | `swatch.ink` | valor/label em `colors.text`/`textMuted` |
| Bullet de ingrediente | `swatch.ink` | nome em `colors.text` |
| Botão **Iniciar preparo** (ação principal) | fundo `swatch.ink`, texto `swatch.onInk` | — |
| Botões secundários (Compartilhar/Editar) | contorno `swatch.ink`, texto `swatch.ink` | — |
| Barra de progresso no modo preparo | preenchida em `swatch.ink`, trilho `inkSoft@0.3` | — |
| Corpo de ingredientes/passos | **sempre** `colors.text` sobre `surface`/fundo claro | (texto longo neutro) |

Estados: card pressionado escurece o fundo (`opacity.pressed`); foco/seleção usa anel
`swatch.ink` 2px. O gradiente do header degrada bem sob Dynamic Type porque o texto
fica em `colors.text` (contraste folgado em ambas as paradas).

### 7.2 Mapa categoria → emoji + cor, e fallback

Categoria é **texto livre** (`@namulada/shared` `RecipeCategory = string`). O visual vem de
`categoryVisual` (tokens), que cobre as 10 sugeridas. Cada entrada traz `emoji`, `ink`
(texto/ícone/borda do chip) e `wash` (fundo do chip) — reaproveitados dos swatches, logo AA.

| Categoria | Emoji | `ink` | `wash` | Swatch base |
|---|---|---|---|---|
| doce | 🍰 | `#BE185D` | `#FBE3EE` | framboesa |
| salgado | 🍲 | `#B23B0B` | `#FBEAE0` | terracota |
| bebida | 🥤 | `#1A66A9` | `#E1EEF8` | oceano |
| lanche | 🍔 | `#925906` | `#FBF0D9` | mostarda |
| massa | 🍝 | `#B91C1C` | `#FBE6E6` | páprica |
| sobremesa | 🍮 | `#7C3AED` | `#EEE6FC` | ameixa |
| salada | 🥗 | `#536E25` | `#EEF3DE` | oliva |
| sopa | 🍜 | `#0F766E` | `#DDF1EE` | esmeralda |
| café da manhã | 🥐 | `#8C6200` | `#FBF1D8` | açafrão |
| outro | 🍽️ | `#475569` | `#EAEEF3` | ardósia (genérico) |

**Regra de resolução (consumidor):**
1. Normalizar a chave: `key = categoria.trim().toLowerCase()`.
2. Se `categoryVisual[key]` existe → usar emoji + `ink` + `wash` daquela entrada.
3. Senão (categoria customizada) → **fallback determinístico**:
   - `emoji` = `categoryVisualFallback.emoji` (🍽️). Opcional: o app pode manter um
     dicionário extra de emojis por palavra-chave (ex.: "vegano"→🌱, "fitness"→💪), mas
     o default é 🍽️.
   - **cor** por hash estável do texto para que a mesma categoria receba sempre a mesma
     cor: `idx = hash(key) % categoryPalette.length; cor = categoryPalette[idx]`.
     Use um hash simples e estável (ex.: soma de char codes, ou djb2) — o importante é
     ser determinístico entre sessões. Todas as cores de `categoryPalette` são AA-safe.
   - Para a categoria literal `"outro"` (e vazias), prefira a entrada `outro` do mapa
     (cinza neutro) em vez do hash — sinaliza "sem categoria definida".

Cor **nunca** é o único indicador: o `CategoryChip` sempre mostra emoji + texto + cor.

### 7.3 Novos layouts — Header, RecipeCard, FilterBar

#### ThemedHeader (home / lista)
Cabeçalho com personalidade de app de cozinha. Hierarquia, de cima para baixo:
1. **Fundo:** gradiente quente fixo `gradient.homeHeader` (`#FFF8F0 → #FDEBDD`),
   cantos inferiores arredondados (`radius.xl`), `elevation.card`. Decoração opcional:
   ícone-fantasma de utensílio (garfo/colher) em `primarySoft` no canto, baixa opacidade.
2. **Saudação/identidade:** linha pequena em `caption`/`textMuted` com saudação dependente
   da hora ("Bom dia, chef!" / "Boa tarde" / "Boa noite") — toque pessoal de cozinha.
3. **Título do app:** "Na Mulada" em `typography.display` (fonte de **display**/Fraunces
   quando carregada), cor `colors.text`; pode ter o "🍳" ao lado.
4. **Subtítulo/contador:** "{n} receitas na sua mulada" em `subtitle`/`textMuted`.
5. **SearchInput** logo abaixo (full-width, fundo `surface`, lupa em `textMuted`).
6. **FilterBar** abaixo da busca (ver adiante).

Estados: ao rolar a lista, o header **encolhe** (collapsing) — saudação e subtítulo somem,
restando título reduzido + busca fixa (sticky). Densidade respeita safe-area.

#### RecipeCard (redesenhado)
Card "estiloso" com a tinta da receita. Layout (horizontal, thumb à esquerda):
- **Thumb (88×88, `radius.lg`):** imagem da receita; sem imagem → placeholder ilustrado =
  fundo `swatch.wash` + emoji da **categoria** grande centralizado + ícone-fantasma do
  `swatch.ink@iconGhostOpacity` ao fundo. Borda sutil `swatch.inkSoft@dividerOpacity`.
- **Coluna de conteúdo:**
  - **Título** em `subtitle` (`colors.text`), 1–2 linhas com ellipsis.
  - **`CategoryChip`** colorido (emoji + label na cor da categoria, 7.2) + tempo/porções
    em `MetaStat` compactos (ícone `swatch.ink`).
  - **Rodapé de meta:** `UsageBadge` ("🔥 usei {n}x" — ícone chama em `swatch.ink`),
    e `RatingBadge` (selo like/deslike) quando avaliada.
- **Acento de tema:** barra vertical esquerda 4px em `swatch.ink` **ou** fundo de card
  levemente tingido (`mix(surface, wash, cardWashMix)`) — escolher um para não competir.
- **Selo de favorito:** coração no canto superior direito, alvo ≥ 48px, ativo em
  `colors.favorite`, inativo contorno `textMuted`. Botão separado (label próprio).
- `elevation.card`, `radius.lg`, pressionado em `opacity.pressed`.

#### FilterBar (mais agradável)
- **SearchInput** no topo (se não estiver no header), com botão limpar.
- **Chips de categoria roláveis** horizontalmente — agora `CategoryChip` coloridos
  (emoji + label + cor da categoria); selecionado fica preenchido (`wash` + borda `ink`),
  não selecionado fica contorno `border`. Inclui chips das sugeridas mais usadas + as
  customizadas presentes no acervo.
- **Chips de atributo:** Favoritos (♥), Bem avaliadas (👍), Mal avaliadas (👎) — `tone="brand"`.
- **Botão "Ordenar"** à direita (pílula com ícone) abre o FilterSheet (Mais usadas /
  Mais recentes / Nome A–Z / Mais antigas).
- **Estado ativo:** quando há filtro/busca aplicado, mostrar contador "{n} resultados" e
  um "Limpar filtros". Linha de respiro e fundo `surfaceAlt` para separar da lista.

#### FAB (destacado)
- "+" em `primary`, ícone `primaryText`, `radius.pill`, **`elevation.raised`**, alvo 56px,
  canto inferior direito com margem `lg`. Opcional: rótulo "Nova receita" expandido que
  recolhe ao rolar (extended FAB). Animação de entrada (`duration.base`).

### 7.4 Novos componentes / variações (a construir)

Todos consomem `tokens.ts`. Acréscimos/variações sobre a seção 4:

- **`CategoryChip`** — variação de `Chip` que recebe a string da categoria, resolve
  emoji+cor por 7.2 (mapa ou fallback por hash) e renderiza emoji + label. Props:
  `category: string`, `selected?`, `onPress?`. Estados selecionado/não-selecionado como na FilterBar.
- **`CategoryInput`** — campo de categoria com **autocomplete** das `SUGGESTED_CATEGORIES`
  + texto livre (substitui o seletor fechado em Criar/Editar). Mostra preview do `CategoryChip`
  resolvido enquanto digita. Props: `value`, `onChangeText`, `suggestions`.
- **`ThemedHeader`** — cabeçalho colapsável da home (7.3). Props: `recipeCount`,
  `greeting?`, `children` (busca/filtros).
- **`RecipeHeroHeader`** — header do detalhe com gradiente de tema (`gradient.recipeHeader`),
  imagem/placeholder e ícone-fantasma. Props: `recipe`, `swatch`.
- **`UsageBadge`** — "🔥 usei {n}x" com ícone em `swatch.ink`. Props: `count`, `tint`.
- **`RatingBadge`** — selo compacto like/deslike para o card (distinto de `RatingButtons`,
  que é interativo no detalhe). Props: `rating`.
- **`FavoriteButton`** — botão-coração isolado (card e detalhe), alvo ≥ 48px, háptico.
- **`ThemedSurface`** (helper de layout) — aplica fundo tingido derivado do swatch
  (`mix` por `themeMix`) a uma seção/card. Props: `swatch`, `level: 'card'|'screen'`.
- **`ColorPicker`** — atualizado para **15** swatches, agrupados por família (rótulos de
  grupo opcionais), `radio` por cor com nome + check.
- **`Chip`** — ganha `tone` aceitando um objeto `{ ink, wash }` (swatch **ou** categoria),
  além de `'neutral'|'brand'`.
