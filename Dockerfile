FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build

FROM base AS deps
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev

# One image for the app and the worker. It holds no secrets: every setting is read when it starts.
FROM base
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY package.json tsconfig.json next.config.ts ./
COPY public ./public
COPY src ./src
COPY scripts ./scripts
USER node
EXPOSE 3200
CMD ["node_modules/.bin/next", "start", "-p", "3200"]
