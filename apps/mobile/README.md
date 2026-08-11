# @namulada/mobile

App Expo (React Native) do **Na Mulada Receitas**. **Offline-first**: todas as
receitas ficam num banco SQLite local (`expo-sqlite`). A API só é usada para as
funções de IA (ditar, OCR e gerar imagem).

## Rodar

A partir da raiz do monorepo (após `npm install`):

```bash
npm run dev:mobile       # = expo start; abre o Expo e mostra o QR code
```

Abra o app **Expo Go** no celular e escaneie o QR code. Scripts diretos do
workspace: `npm run android`, `npm run ios`, `npm run web` (dentro de `apps/mobile`).

Na primeira execução, o app cria o banco `namulada.db` e popula 3 receitas de
exemplo (seed idempotente em `_layout.tsx`).

## Configuração

- **`EXPO_PUBLIC_API_URL`** (no `.env` da raiz) — URL da API de IA. Default:
  `http://localhost:3333`. **Em celular físico, use o IP da sua máquina na rede
  local** (ex.: `http://192.168.0.10:3333`); `localhost` não funciona a partir
  do aparelho.

## Estrutura de pastas

```
app/                          → rotas (Expo Router)
├── _layout.tsx               → stack raiz + ToastProvider + seed inicial
├── index.tsx                 → lista: busca, filtros, ordenação, FAB criar
├── create.tsx                → criar/editar (?id=); ditar áudio + OCR de foto
└── recipe/[id]/
    ├── index.tsx             → detalhe: favoritar, like/deslike, cor, copiar,
    │                            compartilhar, gerar imagem por IA
    └── prepare.tsx           → modo preparo: TTS + velocidade + contador de uso
src/
├── components/               → UI reutilizável (Button, RecipeCard, SpeedSelector, ...)
├── db/
│   ├── index.ts              → abre o SQLite e garante o schema (tabela recipes)
│   └── recipesRepo.ts        → CRUD, favoritar, rating, incrementUsage, busca/filtros, seed
├── hooks/useRecipes.ts       → useRecipes / useRecipe (loading/erro/reload ao focar)
├── services/
│   ├── api.ts                → cliente HTTP dos endpoints /ai
│   └── media.ts              → gravação de áudio, câmera/galeria, salvar base64
├── lib/                      → category.ts, id.ts
└── theme/                    → tokens.ts (design tokens), swatches.ts (cores por receita)
```

## Caveats

- **Funções de IA precisam da API rodando** (`npm run dev:api`) **e** da
  `OPENAI_API_KEY` configurada. Sem isso, ditar/OCR/gerar imagem falham (a API
  responde 503 e o app mostra "Configure a OPENAI_API_KEY para usar IA."). Todo o
  resto (criar à mão, listar, favoritar, modo preparo, compartilhar) funciona
  **offline**, sem a API.
- **Velocidade do TTS limitada a ~2x.** O seletor mostra 1.5x / 2x / 3x, mas o
  `expo-speech` só aceita `rate` de forma confiável até ~2.0; o modo preparo
  faz `Math.min(speed, 2)`, então escolher 3x na prática toca em 2x.
- **Banco local:** o arquivo `namulada.db` pode ser inspecionado/editado em
  ferramentas como o **Beekeeper Studio** (tabela `recipes`).
- **Permissões:** ditar pede microfone; OCR/foto pedem câmera/galeria. Se negadas,
  o app mostra um alerta pedindo para habilitar nas configurações.
