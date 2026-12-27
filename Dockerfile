FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY assemble.cjs ./
COPY server.cjs chess-engine.cjs ./
COPY source ./source
RUN node assemble.cjs
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server.cjs"]
