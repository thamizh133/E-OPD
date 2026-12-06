# Stage 1: Build Frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Install Backend Production Dependencies
FROM node:20-alpine AS backend-deps
WORKDIR /app/backend
COPY backend/package.json ./
RUN npm install --omit=dev

# Stage 3: Combined Frontend (Nginx :80) + Backend (Node :4000) Image
FROM nginx:1.27-alpine

RUN apk add --no-cache nodejs

WORKDIR /app/backend
COPY --from=backend-deps /app/backend/node_modules ./node_modules
COPY backend/package.json backend/server.js backend/schema.sql ./
COPY backend/src ./src
COPY backend/public ./public
RUN mkdir -p /app/backend/uploads/certificates

COPY --from=frontend-builder /app/frontend/dist /usr/share/nginx/html
COPY nginx.allinone.conf /etc/nginx/conf.d/default.conf
COPY docker-entrypoint.sh /docker-entrypoint.sh
RUN sed -i 's/\r$//' /docker-entrypoint.sh && chmod +x /docker-entrypoint.sh

ENV NODE_ENV=production
ENV BACKEND_PORT=4000

EXPOSE 80 4000

CMD ["/docker-entrypoint.sh"]
