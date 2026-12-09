# Image de développement du backend (contexte de build = racine du monorepo)
FROM node:22-bookworm-slim

# openssl est requis par le moteur Prisma
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 1. Dépendances (couche mise en cache tant que les package.json ne changent pas)
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace backend --workspace shared --include-workspace-root=false

# 2. Code source
COPY tsconfig.base.json ./
COPY shared/ shared/
COPY backend/ backend/

WORKDIR /app/backend
RUN npx prisma generate

EXPOSE 4000

# Au démarrage : régénère le client (si le schéma a changé), applique les migrations, lance l'API en watch.
CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npm run dev"]
