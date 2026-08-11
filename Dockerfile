# Dockerfile da API "Na Mulada Receitas" (apps/api).
# A API roda em produção via tsx (executa TypeScript direto), pois ela importa
# @namulada/shared, que é distribuído como TypeScript (packages/shared/src).
# Por isso tsx + typescript estão em "dependencies" do @namulada/api e ficam
# disponíveis mesmo com `npm ci --omit=dev`.

FROM node:22-alpine

# Diretório de trabalho do monorepo dentro do container.
WORKDIR /app

# 1) Copiamos só os manifestos primeiro para aproveitar o cache de camadas:
#    se o código muda mas os manifestos não, o npm ci não roda de novo.
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json

# 2) Instala as dependências de PRODUÇÃO de todos os workspaces.
#    --omit=dev mantém tsx + typescript (estão em "dependencies" da API).
RUN npm ci --omit=dev

# 3) Copia o código necessário (a API e o pacote compartilhado).
#    apps/mobile NÃO é copiado (ver .dockerignore).
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api

# A porta efetiva é definida pelo host via env PORT (Render/Railway/Fly).
# Mantemos um default razoável para uso local.
ENV NODE_ENV=production
EXPOSE 3333

# Sobe a API a partir do workspace correto, em produção (tsx executa o TS).
CMD ["npm", "start", "--workspace=@namulada/api"]
