# Na Mulada Receitas 🍳

App pessoal de receitas para celular (iOS/Android), construído como **monorepo
TypeScript**. As receitas ficam no aparelho (SQLite local, offline-first); a API
existe **só para as funções de IA**.

## O que o app faz

- **Criar receita à mão** — formulário com título, descrição, categoria, tempo,
  porções, ingredientes e passos dinâmicos.
- **Ditar por áudio** — grava sua voz e a IA transcreve + estrutura num rascunho
  de receita para você revisar.
- **OCR de foto/print** — fotografe ou escolha da galeria uma receita escrita; a
  IA lê o texto e monta o rascunho.
- **Gerar imagem por IA** — cria uma foto do prato a partir do título/ingredientes.
- **Filtros e busca** — busca por título e ingredientes; filtros por categoria,
  favoritas e avaliação; ordenação (recentes, nome, mais usadas, antigas).
- **Favoritar** — marca/desmarca receitas como favoritas.
- **Like / deslike** — avalia a receita (gosta / não gosta / sem avaliação).
- **Cor por receita** — escolhe uma cor de tema que pinta o card e a tela de detalhe.
- **Modo preparo com narração (TTS)** — passo a passo em tela grande, lido em voz
  alta (`expo-speech`) com play/pausa/anterior/próximo e **seletor de velocidade**.
- **Lista de compras** — copia os ingredientes formatados para a área de transferência.
- **Compartilhar** — envia a receita completa (ingredientes + preparo) via share nativo.
- **Contador de uso** — cada vez que você inicia o modo preparo conta como um preparo
  (`usageCount`) e registra a data do último preparo.

## Stack

- **Mobile:** Expo (React Native) + Expo Router + TypeScript + SQLite (`expo-sqlite`)
- **API:** Node + Fastify + TypeScript + Zod + OpenAI (somente endpoints `/ai`)
- **Compartilhado:** pacote `@namulada/shared` com os tipos de domínio (fonte da verdade)
- **Gerenciador:** npm workspaces (requer Node >= 22)

## Arquitetura: offline-first com IA opcional

```
┌─────────────────────────────┐        ┌──────────────────────────┐
│  Mobile (Expo)              │        │  API (Fastify)           │
│                             │        │                          │
│  SQLite local ← fonte da    │        │  SEM banco de dados.     │
│  verdade das receitas       │        │  Só executa tarefas de   │
│  (CRUD, favoritos, rating,  │  HTTP  │  IA via OpenAI:          │
│   uso, busca, filtros)      │ ─────► │  - transcrição (áudio)   │
│                             │  só p/ │  - OCR (foto)            │
│  Chama a API apenas para    │   IA   │  - geração de imagem     │
│  IA (ditar, OCR, gerar img) │        │                          │
└─────────────────────────────┘        └──────────────────────────┘
```

- **Todas as receitas vivem no SQLite do aparelho.** O app funciona 100% offline
  para criar/ler/editar/listar — só precisa de rede para as funções de IA.
- **A API não persiste nada.** Recebe áudio/foto/texto, processa com a OpenAI e
  devolve um *rascunho* (`AiRecipeDraft`) que o app revisa e salva localmente.
- Se a `OPENAI_API_KEY` não estiver configurada, a API sobe normalmente, mas os
  endpoints `/ai` respondem **503** — o resto do app continua funcionando.

> O arquivo do banco chama-se `namulada.db` (criado pelo `expo-sqlite` no diretório
> do app). Você pode abri-lo em ferramentas como o **Beekeeper Studio** para
> inspecionar/editar as receitas direto na tabela `recipes`.

## Estrutura

```
namulada_receitas/
├── apps/
│   ├── api/        → backend Fastify — só rotas de IA (ver apps/api/README.md)
│   └── mobile/     → app Expo — telas, componentes, SQLite (ver apps/mobile/README.md)
├── packages/
│   └── shared/     → tipos/contratos usados por API e mobile
├── docs/
│   └── design-system.md → identidade visual e design tokens
├── package.json    → workspaces + scripts raiz
└── tsconfig.base.json
```

## Instalação

Na raiz do monorepo (instala todos os workspaces de uma vez):

```bash
npm install
```

## Configuração

Copie o `.env.example` para `.env` e ajuste:

```bash
cp .env.example .env
```

As duas variáveis que importam:

| Variável              | Onde é usada | Para quê                                                |
|-----------------------|--------------|---------------------------------------------------------|
| `OPENAI_API_KEY`      | API          | Habilita os endpoints `/ai`. Sem ela, `/ai` → 503.      |
| `EXPO_PUBLIC_API_URL` | Mobile       | URL da API que o app consome (default `localhost:3333`).|

> **Celular físico:** `localhost` não funciona a partir do aparelho. Ajuste
> `EXPO_PUBLIC_API_URL` para o **IP da sua máquina na rede local**, ex.:
> `http://192.168.0.10:3333`. (Descubra o IP com `ipconfig` no Windows ou
> `ifconfig`/`ip addr` no Linux/macOS.)

A `OPENAI_API_KEY` é lida só no servidor — **nunca vai para o bundle do mobile**.

## Como rodar

```bash
# 1. Suba a API (em um terminal)
npm run dev:api          # http://localhost:3333/health responde { status: "ok" }

# 2. Suba o app (em outro terminal)
npm run dev:mobile       # abre o Expo; leia o QR code no app "Expo Go"
```

Abra o app **Expo Go** no celular e escaneie o QR code. Na primeira execução o
app cria o banco e popula 3 receitas de exemplo (seed idempotente).

> As funções **sem IA** (criar à mão, listar, favoritar, preparar, etc.) funcionam
> mesmo sem a API. Ditar/OCR/gerar imagem precisam da API rodando **e** da
> `OPENAI_API_KEY` configurada.

## Outros scripts

```bash
npm run typecheck        # checa tipos em todos os workspaces
npm run build            # build de todos os workspaces (com build script)
npm run format           # Prettier
```

## Fluxo de trabalho com agentes

Cada área tem um agente dono. Use os comandos slash ou peça em linguagem natural:

| Comando      | Agente              | Responsável por                         |
|--------------|---------------------|-----------------------------------------|
| `/backend`   | backend-engineer    | API, banco, regras de servidor          |
| `/frontend`  | frontend-engineer   | telas, componentes, estado, estilização |
| `/design`    | designer            | identidade visual, design system, UX    |
| `/security`  | security-auditor    | auditoria de segurança                  |
| `/docs`      | docs-writer         | documentação                            |
| `/review`    | reviewer            | revisão de código                       |
| `/debugger`  | debugger            | investigação de bugs                    |

Veja [CLAUDE.md](CLAUDE.md) para os detalhes.
