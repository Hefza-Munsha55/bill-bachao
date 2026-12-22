# Multi-stage production Dockerfile for Bill Bachao (API + built React SPA)
FROM node:24-alpine AS builder
WORKDIR /app

COPY server/package*.json ./server/
COPY client/package*.json ./client/
RUN npm ci --prefix server && npm ci --prefix client

COPY server ./server
COPY client ./client

RUN npm run build --prefix server && npm run build --prefix client

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV DB_PATH=/app/data/bill-bachao.db
ENV UPLOAD_DIR=/app/uploads

COPY server/package*.json ./server/
RUN npm ci --omit=dev --prefix server

COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/client/dist ./client/dist

RUN mkdir -p /app/data /app/uploads

EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:4000/api/health || exit 1

WORKDIR /app/server
CMD ["node", "dist/index.js"]
