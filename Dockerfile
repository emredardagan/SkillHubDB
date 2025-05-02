FROM node:18-alpine

# Çalışma dizini oluştur
WORKDIR /app

# package.json ve package-lock.json'u kopyala
COPY package*.json ./

# Bağımlılıkları yükle
RUN npm install --production

# Projeyi kopyala
COPY . .

# Uygulama portunu aç
EXPOSE 4005

# Uygulamayı başlat
CMD ["node", "server.js"] 