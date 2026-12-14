# ---------- Etapa 1: dependencias ----------
# Instala solo las dependencias de producción. Esta etapa se descarta al final:
# la imagen final se lleva únicamente la carpeta node_modules ya armada
FROM node:24-alpine AS deps

WORKDIR /app

# Primero solo package.json y package-lock.json: si no cambian,
# Docker reutiliza esta capa y no vuelve a instalar en cada build
COPY package*.json ./

RUN npm ci --omit=dev && npm cache clean --force

# ---------- Etapa 2: imagen final ----------
# Parte de una imagen limpia: no arrastra la caché de npm ni archivos temporales del build
FROM node:24-alpine AS runtime

WORKDIR /app

# Valores por defecto. Se pueden cambiar al ejecutar el contenedor
ENV NODE_ENV=production \
    PORT=8080

# Dependencias ya instaladas en la etapa anterior
COPY --from=deps --chown=node:node /app/node_modules ./node_modules

# Código de la API
COPY --chown=node:node package*.json ./
COPY --chown=node:node src ./src

# Carpetas donde la app escribe, con permisos para el usuario node
RUN mkdir -p logs uploads && chown node:node logs uploads

# No correr como root dentro del contenedor
USER node

EXPOSE 8080

# Docker consulta /api/health para saber si el contenedor está sano.
# Usa Node, que ya está en la imagen, para no instalar herramientas extra
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:' + process.env.PORT + '/api/health').then((res) => process.exit(res.ok ? 0 : 1)).catch(() => process.exit(1))"

# Mismo comando que el script start, pero sin npm:
# así Node recibe la señal de apagado de Docker y el servidor se cierra en orden
CMD ["node", "src/server.js"]
