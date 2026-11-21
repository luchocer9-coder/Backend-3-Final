# Imagen base: Node 24 (LTS) sobre Alpine, una versión de Linux muy liviana
FROM node:24-alpine

# Carpeta de trabajo dentro del contenedor
WORKDIR /app

# Modo producción: logs desde info y endpoints internos bloqueados
ENV NODE_ENV=production

# Primero solo package.json y package-lock.json: si no cambian las dependencias,
# Docker reutiliza esta capa y no las vuelve a instalar en cada build
COPY package*.json ./

# Instala solo las dependencias de producción, tal cual figuran en package-lock.json
RUN npm ci --omit=dev && npm cache clean --force

# Después, el código de la API
COPY src ./src

# Carpetas donde la app escribe, con permisos para el usuario node
RUN mkdir -p logs uploads && chown -R node:node logs uploads

# No correr como root dentro del contenedor
USER node

# Puerto en el que escucha la API (el de la variable PORT)
EXPOSE 8080

# Docker consulta el health check para saber si el contenedor está sano.
# Usa Node (que ya está en la imagen) para pedir /api/health
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 8080) + '/api/health').then((res) => process.exit(res.ok ? 0 : 1)).catch(() => process.exit(1))"

# Arranca la API con el mismo comando del script start de package.json (node src/server.js).
# Se ejecuta node directamente, sin npm, para que reciba la señal de apagado de Docker
# y el servidor se cierre de forma ordenada
CMD ["node", "src/server.js"]
