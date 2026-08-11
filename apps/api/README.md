# @namulada/api

API Fastify do **Na Mulada Receitas**. **Não tem banco de dados** — existe só para
executar as tarefas de IA (transcrição de áudio, OCR de foto e geração de imagem)
com a OpenAI. A persistência das receitas é local, no SQLite do app mobile.

## Rodar

A partir da raiz do monorepo (após `npm install`):

```bash
npm run dev:api          # tsx watch — sobe em http://localhost:3333
```

Health check:

```bash
curl http://localhost:3333/health
# { "status": "ok", "service": "namulada-api" }
```

## Configuração

| Variável          | Default               | Descrição                                                                                 |
|-------------------|-----------------------|-------------------------------------------------------------------------------------------|
| `OPENAI_API_KEY`  | (vazio)               | Chave da OpenAI/OpenRouter. **Sem ela, os endpoints `/ai` → 503.**                        |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | URL base do provedor compatível. Para OpenRouter: `https://openrouter.ai/api/v1`.    |
| `AI_VISION_MODEL` | `openai/gpt-4o`       | Modelo de visão+texto (OCR de foto + estruturação).                                       |
| `AI_AUDIO_MODEL`  | `google/gemini-2.5-flash` | Modelo multimodal de áudio (ditado → transcrição).                                    |
| `AI_IMAGE_MODEL`  | `google/gemini-2.5-flash-image` | Modelo de geração de imagem.                                                    |
| `CORS_ORIGIN`     | (vazio)               | Allowlist de origens (vírgula). **Obrigatória em produção** — use a URL do PWA.           |
| `API_TOKEN`       | (vazio)               | Opcional. Se definido, exige `Authorization: Bearer <token>` nas rotas `/ai`.             |
| `PORT`            | (vazio)               | Porta injetada pelo host de nuvem. Tem **prioridade** sobre `API_PORT` quando presente.   |
| `API_PORT`        | `3333`                | Porta HTTP no local (usada quando `PORT` não está definida).                              |
| `API_HOST`        | `0.0.0.0`             | Host de bind.                                                                             |
| `NODE_ENV`        | `development`         | `development` \| `test` \| `production`.                                                  |

A chave é lida apenas do ambiente e **nunca é exposta** em respostas ou logs.
Segredos **nunca** são versionados — defina-os no painel do host.

## Endpoints `/ai`

Todos sob o prefixo `/ai`. Limite de upload: ~15 MB.

### 1. `POST /ai/transcribe-audio`

Multipart com um arquivo de áudio no campo **`audio`**. Transcreve (Whisper) e
estrutura o texto numa receita.

**Resposta** `200` — `TranscribeResult`:

```json
{
  "rawText": "bolo de cenoura com tres cenouras...",
  "draft": {
    "title": "Bolo de cenoura",
    "ingredients": [{ "name": "Cenoura", "quantity": "3 médias" }],
    "steps": ["Bata no liquidificador..."],
    "category": "doce"
  }
}
```

```bash
curl -X POST http://localhost:3333/ai/transcribe-audio \
  -F "audio=@receita.m4a"
```

### 2. `POST /ai/transcribe-image`

Multipart com um arquivo de imagem no campo **`image`** (precisa ser `image/*`).
Faz OCR + estruturação.

**Resposta** `200` — `TranscribeResult` (mesmo formato acima; `rawText` traz um
resumo, o conteúdo estruturado vai em `draft`).

```bash
curl -X POST http://localhost:3333/ai/transcribe-image \
  -F "image=@foto-receita.jpg"
```

### 3. `POST /ai/generate-image`

JSON. Gera uma imagem do prato.

**Body:**

```json
{ "title": "Bolo de cenoura", "description": "fofinho", "ingredientsHint": "cenoura, ovos" }
```

(`title` é obrigatório; `description` e `ingredientsHint` são opcionais.)

**Resposta** `200` — `GenerateImageResult` (imagem em base64, sem prefixo data URI):

```json
{ "imageBase64": "iVBORw0KGgoAAAANSUhEUgAA..." }
```

```bash
curl -X POST http://localhost:3333/ai/generate-image \
  -H "Content-Type: application/json" \
  -d '{"title":"Bolo de cenoura","ingredientsHint":"cenoura, ovos, farinha"}'
```

## Erros

| Status | Quando                                                              |
|--------|---------------------------------------------------------------------|
| `400`  | Arquivo ausente/vazio, tipo errado, ou corpo JSON inválido.         |
| `502`  | A IA respondeu, mas em formato inválido, ou outra falha ao chamá-la.|
| `503`  | `OPENAI_API_KEY` não configurada — `{ "message": "OPENAI_API_KEY não configurada" }`. |

> **Comportamento 503:** a API **sobe normalmente sem a chave**. O cliente OpenAI
> é criado de forma lazy; a primeira chamada a um endpoint `/ai` sem chave lança
> `OpenAiNotConfiguredError`, convertido em HTTP **503**. Assim, todo o resto do
> app continua funcionando offline mesmo sem IA.

## Estrutura

```
src/
├── app.ts                  → monta o Fastify (helmet, cors, multipart, rotas)
├── server.ts               → entrada (lê env, sobe o listen)
├── config/env.ts           → validação das variáveis de ambiente (Zod)
├── routes/
│   ├── ai.ts               → os 3 endpoints /ai + tratamento de erro
│   ├── health.ts           → GET /health
│   └── recipes.ts          → legado/placeholder (em memória; o app usa SQLite local)
└── services/openai.ts      → todo o acesso à OpenAI (modelos, validação Zod das respostas)
```

## Deploy (nuvem grátis)

A API roda em produção **via `tsx`** (`npm start` → `tsx src/server.ts`), porque
importa `@namulada/shared`, que é distribuído como TypeScript. Por isso `tsx` e
`typescript` estão em `dependencies` (não devDependencies) e sobrevivem ao
`npm ci --omit=dev`. Não há etapa de build/compilação obrigatória para subir.

A porta é dinâmica: o host injeta `PORT` e o servidor a usa automaticamente
(cai em `API_PORT` no local). O bind é sempre `0.0.0.0`.

### Variáveis de ambiente no host

Defina no painel do provedor (nunca versione segredos):

- `OPENAI_API_KEY` — chave da OpenAI/OpenRouter.
- `OPENAI_BASE_URL` — ex.: `https://openrouter.ai/api/v1`.
- `AI_VISION_MODEL`, `AI_AUDIO_MODEL`, `AI_IMAGE_MODEL` — modelos.
- `CORS_ORIGIN` — **a URL do PWA** (ex.: `https://meu-pwa.vercel.app`). Obrigatória em produção.
- `NODE_ENV=production`.
- `API_TOKEN` — opcional, protege as rotas `/ai`.

> O host injeta `PORT` sozinho — não precisa defini-la manualmente.

### Render (via Docker, com Blueprint)

1. Suba o repositório no GitHub.
2. No Render: **New > Blueprint** e aponte para o repo. Ele lê o `render.yaml`
   da raiz (serviço web Docker, `healthCheckPath: /health`).
3. Preencha as env vars marcadas como `sync: false` (acima) no painel — em
   especial `CORS_ORIGIN` com a URL do PWA.
4. Deploy. Verifique `https://<seu-app>.onrender.com/health`.

### Railway / Fly (via Docker)

1. Aponte o serviço para o `Dockerfile` da raiz do monorepo.
2. Configure as mesmas env vars (incluindo `CORS_ORIGIN` = URL do PWA e
   `NODE_ENV=production`). A porta é injetada via `PORT`.
3. Deploy e cheque `/health`.

### Build local da imagem (opcional)

```bash
docker build -t namulada-api .
docker run --rm -p 3333:3333 \
  -e NODE_ENV=production \
  -e PORT=3333 \
  -e CORS_ORIGIN=https://meu-pwa.exemplo.com \
  -e OPENAI_API_KEY=sk-... \
  -e OPENAI_BASE_URL=https://openrouter.ai/api/v1 \
  namulada-api
curl http://localhost:3333/health
```
