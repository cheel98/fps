FROM node:24-alpine AS base
WORKDIR /game
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
FROM base AS game
ENV HOST=0.0.0.0
USER node
CMD ["node","--import","tsx","server/index.ts"]
FROM base AS build
RUN npm run build
FROM nginx:1.27-alpine AS web
COPY --from=build /game/dist /usr/share/nginx/html
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
