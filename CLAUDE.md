# CLAUDE.md — guia do projeto namulada_receitas

App de receitas para celular. Monorepo TypeScript: **Expo (mobile)** + **Fastify (API)** + **pacote compartilhado**.

## Regra de trabalho: sempre passar pelos agentes

Toda ordem deve ser **delegada ao agente especialista** do papel correspondente
(via Agent tool), não executada diretamente. Use o comando slash ou identifique o papel:

- **backend-engineer** (`/backend`) — APIs, rotas, banco, regras de servidor, auth.
- **frontend-engineer** (`/frontend`) — telas (`app/`), componentes, estado, estilização, a11y.
- **designer** (`/design`) — identidade visual, design tokens, fluxos de UX. Define; o frontend implementa.
- **security-auditor** (`/security`) — auditoria defensiva. Reporta achados; não corrige.
- **docs-writer** (`/docs`) — README, doc de API, guias.
- **reviewer** (`/review`) — revisão de diffs antes de finalizar. Recomenda; não implementa.
- **debugger** (`/debugger`) — causa raiz de bugs e correção mínima.

Tarefas multi-área: divida entre os agentes e, ao final, passe pelo **reviewer**.

## Onde fica cada coisa

### API (`apps/api/`) — só IA, sem banco — dono: backend-engineer

| Área                     | Caminho                          |
|--------------------------|----------------------------------|
| Montagem do app/plugins  | `apps/api/src/app.ts`            |
| Entrada do servidor      | `apps/api/src/server.ts`         |
| Validação de env (Zod)   | `apps/api/src/config/env.ts`     |
| Rotas de IA              | `apps/api/src/routes/ai.ts`      |
| Rota de health           | `apps/api/src/routes/health.ts`  |
| Service OpenAI (cliente) | `apps/api/src/services/openai.ts`|

Endpoints (ver `apps/api/README.md`):

- `GET  /health` — status do serviço.
- `POST /ai/transcribe-audio` — multipart (campo `audio`) → `TranscribeResult`.
- `POST /ai/transcribe-image` — multipart (campo `image`), OCR → `TranscribeResult`.
- `POST /ai/generate-image` — JSON `{ title, description?, ingredientsHint? }` → `GenerateImageResult`.

Sem `OPENAI_API_KEY`, os endpoints `/ai` respondem **503**; resposta inválida da IA → **502**.

### Mobile (`apps/mobile/`) — offline-first SQLite — dono: frontend-engineer

| Área                          | Caminho                              |
|-------------------------------|--------------------------------------|
| Telas (rotas Expo Router)     | `apps/mobile/app/`                   |
| Layout raiz + seed inicial    | `apps/mobile/app/_layout.tsx`        |
| Banco SQLite (abertura/schema)| `apps/mobile/src/db/index.ts`        |
| Repositório de receitas (CRUD)| `apps/mobile/src/db/recipesRepo.ts`  |
| Componentes reutilizáveis     | `apps/mobile/src/components/`        |
| Hooks (loading/erro/reload)   | `apps/mobile/src/hooks/useRecipes.ts`|
| Cliente HTTP da API de IA     | `apps/mobile/src/services/api.ts`    |
| Mídia (áudio/foto/base64)     | `apps/mobile/src/services/media.ts`  |
| Design tokens                 | `apps/mobile/src/theme/tokens.ts`    |
| Swatches (cores por receita)  | `apps/mobile/src/theme/swatches.ts`  |

Telas (`apps/mobile/app/`):

- `index.tsx` — lista com busca/filtros/ordenação e FAB de criar.
- `create.tsx` — criar/editar (reusada via `?id=`); captura por IA (ditar áudio, OCR de foto).
- `recipe/[id]/index.tsx` — detalhe: favoritar, like/deslike, cor do tema, copiar
  ingredientes (lista de compras), compartilhar, gerar imagem por IA.
- `recipe/[id]/prepare.tsx` — modo preparo com narração TTS (`expo-speech`) e
  seletor de velocidade; conta uso (`incrementUsage`) ao abrir.

### Compartilhado — contrato: backend + frontend

| Área                  | Caminho                               |
|-----------------------|---------------------------------------|
| Tipos de domínio + IA | `packages/shared/src/types/recipe.ts` |

### Design

| Área              | Caminho                |
|-------------------|------------------------|
| Design system/UX  | `docs/design-system.md`|

## Convenções

- TypeScript em modo `strict` em todo o monorepo.
- Tipos de domínio (Recipe, etc.) vivem em `@namulada/shared` — **fonte da verdade**;
  API e mobile importam de lá para não divergirem.
- Mobile: nunca usar cores/medidas soltas — sempre consumir de `src/theme/tokens.ts`.
- Telas que consomem API devem tratar estados de **loading / erro / vazio**.
- Nunca colocar segredos no bundle do mobile nem versionar `.env`.

## Comandos

```bash
npm install              # na raiz (instala todos os workspaces)
npm run dev:api          # sobe a API (porta 3333)
npm run dev:mobile       # sobe o Expo
npm run typecheck        # checa tipos em todos os workspaces
npm run format           # Prettier
```

## Estado atual

App funcional, **offline-first**:

- **Persistência no mobile via SQLite** (`expo-sqlite`), arquivo `namulada.db`,
  tabela `recipes`. Todo o CRUD passa por `src/db/recipesRepo.ts`. Na primeira
  execução, `seedIfEmpty` popula 3 receitas de exemplo.
- **API só de IA, sem banco.** Recebe áudio/foto/texto, processa via OpenAI e
  devolve rascunhos (`AiRecipeDraft`) que o app revisa e salva localmente.
- Funcionalidades prontas: criar à mão, ditar por áudio, OCR de foto, gerar
  imagem por IA, busca/filtros/ordenação, favoritar, like/deslike, cor por
  receita, modo preparo com TTS + velocidade, copiar ingredientes (lista de
  compras), compartilhar e contador de uso.
- A rota `apps/api/src/routes/recipes.ts` é **legado/placeholder** (o app não a
  usa para persistir — a fonte da verdade é o SQLite local).
