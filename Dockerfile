# ==============================================================================
# Unified Single-Service Production Dockerfile (Render.com / Railway / Fly.io)
# Serves React + WASM Web Studio, Fastify REST API, OAuth2 & Socket.io on 1 port
# ==============================================================================

# Stage 1: Install workspace deps, generate Prisma client, build shared + web + api
FROM node:22-slim AS builder
WORKDIR /app

RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY apps/api/prisma ./apps/api/prisma

RUN npm ci

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web
COPY apps/api ./apps/api

RUN npm run prisma:generate --workspace=@tupleloom/api && \
    npm run build --workspace=@tupleloom/shared && \
    npm run build --workspace=@tupleloom/web && \
    npm run build --workspace=@tupleloom/api

# Stage 2: Lightweight Node.js production runtime serving API + Socket.io + Static Web UI
FROM node:22-slim AS runtime
WORKDIR /app

RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4000
ENV STATIC_WEB_DIR=/app/apps/web/dist

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/web/dist ./apps/web/dist

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Sync Prisma tables to PostgreSQL when DATABASE_URL is configured, then boot Fastify + Socket.io + Web UI
CMD ["sh", "-c", "if [ -n \"$DATABASE_URL\" ]; then npx prisma db push --schema=apps/api/prisma/schema.prisma --skip-generate || echo '[warn] prisma db push skipped (ensure direct/session pooler URL if schema is not initialized)'; fi && exec node apps/api/dist/index.js"]
