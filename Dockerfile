FROM node:24-bookworm-slim

# Instala Chromium do Debian + dependências mínimas para Playwright
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    ca-certificates \
    fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

COPY src ./src
COPY public ./public

ENV NODE_ENV=production
ENV CHROMIUM_PATH=/usr/bin/chromium
ENV DATA_DIR=/app/data
ENV PORT=3456

RUN mkdir -p /app/data

EXPOSE 3456

CMD ["node", "src/server.js"]
