FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev && chown -R node:node /app
COPY --chown=node:node server.js schema.sql ./
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public
RUN mkdir -p /app/uploads/certificates && chown -R node:node /app/uploads
USER node
EXPOSE 4000
CMD ["node", "server.js"]
