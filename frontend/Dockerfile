# Image de développement du frontend (contexte de build = racine du monorepo)
FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace frontend --workspace shared --include-workspace-root=false

COPY tsconfig.base.json ./
COPY shared/ shared/
COPY frontend/ frontend/

WORKDIR /app/frontend
EXPOSE 5173

CMD ["npm", "run", "dev"]
