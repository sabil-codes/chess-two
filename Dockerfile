FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DB_PATH=/app/data/chess-two.db
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY engine ./engine
COPY server ./server
COPY site ./site
COPY chess-two ./chess-two
COPY jellybrawl ./jellybrawl
COPY zoo ./zoo
VOLUME /app/data
EXPOSE 3000
HEALTHCHECK CMD node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/index.js"]
