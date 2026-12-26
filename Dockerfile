# Stage 1: Build React + Vite frontend
FROM node:22-alpine AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
ARG VITE_HIDE_DEMO_LOGIN=true
ENV VITE_HIDE_DEMO_LOGIN=$VITE_HIDE_DEMO_LOGIN
RUN npm run build

# Stage 2: Production Node + Express + Prisma server
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV ALLOW_DEMO_RESET=false
ENV TRUST_PROXY=true

COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

COPY server/prisma ./server/prisma
COPY server/src ./server/src
COPY --from=client-builder /app/client/dist ./client/dist

# Generate Prisma Client for linux-musl
RUN cd server && npx prisma generate

RUN chown -R node:node /app
USER node

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3001) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["sh", "-c", "cd server && npx prisma db push --skip-generate && node src/index.js"]
