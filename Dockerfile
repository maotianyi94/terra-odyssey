FROM node:20-alpine

WORKDIR /app

COPY package.json ./
COPY backend/package*.json ./backend/
RUN cd backend && npm install --omit=dev

COPY frontend/package*.json ./frontend/
RUN cd frontend && npm install --include=dev

COPY frontend ./frontend
RUN cd frontend && npm run build && rm -rf node_modules

COPY backend ./backend

ENV NODE_ENV=production
ENV PORT=3095
EXPOSE 3095

CMD ["node", "backend/src/server.js"]
