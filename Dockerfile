# Zero Strike — Dockerfile (node:20-alpine)
FROM node:20-alpine

WORKDIR /app

# Dépendances
COPY package*.json ./
RUN npm ci

# Code source + build des clients (display → dist, mobile → dist)
COPY . .
RUN npm run build

EXPOSE 3000

CMD ["node", "server/index.js"]
