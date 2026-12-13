FROM node:24-alpine AS deps

WORKDIR /app
COPY package.json package-lock.json ./

RUN npm ci --omit=dev

FROM node:24-alpine 

ENV NODE_ENV=production UPLOAD_DIR=/app/uploads

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package.json server.js ./

RUN mkdir uploads && chown node:node uploads

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=30s CMD wget -q0- http://127.0.0.1:3000/health || exit 1
CMD [ "node", "server.js" ]

