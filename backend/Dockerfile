FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev && chown -R node:node /app
COPY --chown=node:node server.js schema.sql ./
USER node
EXPOSE 4000
CMD ["node", "server.js"]
