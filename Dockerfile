FROM node:24-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM dependencies AS build
COPY . .
RUN npm run build

FROM dependencies AS web
COPY --from=build /app /app
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "run", "start"]

FROM dependencies AS worker
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN npx playwright install --with-deps chromium
COPY worker ./worker
COPY lib ./lib
COPY tsconfig.json ./
ENV NODE_ENV=production WORKER_HOST=0.0.0.0 WORKER_PORT=4100
EXPOSE 4100
CMD ["npm", "run", "worker"]
