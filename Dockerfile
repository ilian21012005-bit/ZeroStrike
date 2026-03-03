# Zero Strike - Dockerfile (node:18-alpine)
FROM node:20-alpine

WORKDIR /app

# Copier les fichiers de dépendances
COPY package*.json ./

# Installer toutes les dépendances (incl. dev pour le build)
RUN npm ci

# Copier le code source
COPY . .

# Build des clients (display -> client-display/dist, mobile -> client-mobile/dist)
RUN npm run build

EXPOSE 3000

CMD ["node", "server/index.js"]
