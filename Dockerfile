# Creamy Bites AR menu + admin panel
#   docker build -t creamy-bites .
#   docker run -p 3000:3000 -e ADMIN_PASSWORD=change-me -v creamy-data:/data creamy-bites
FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/public/menu.json ./public/menu.json
COPY server ./server
VOLUME /data
EXPOSE 3000
CMD ["node", "server/index.js"]
