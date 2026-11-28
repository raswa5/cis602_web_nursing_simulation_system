FROM node:22-alpine
LABEL org.opencontainers.image.base.name="node:22-alpine"
ENV NODE_ENV=production

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

COPY . .

USER node
EXPOSE 4000
CMD ["node", "server.js"]
