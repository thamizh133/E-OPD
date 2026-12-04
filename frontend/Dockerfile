FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_OPENEMR_TARGET=/openemr-proxy
ARG VITE_OPENEMR_CLIENT_ID=
ENV VITE_OPENEMR_TARGET=$VITE_OPENEMR_TARGET
ENV VITE_OPENEMR_CLIENT_ID=$VITE_OPENEMR_CLIENT_ID
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
