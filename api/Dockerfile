FROM node:18-alpine

WORKDIR /app

# Copier package.json et package-lock.json
COPY package*.json ./

# ✅ Installer avec --legacy-peer-deps
RUN npm install --production --legacy-peer-deps

# Copier le code source
COPY . .

# Exposer le port
EXPOSE 3001

# Démarrer le serveur
CMD ["node", "server.js"]