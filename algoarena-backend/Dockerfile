# Build from the repository root:
# docker build -f algoarena-backend/Dockerfile -t algoarena .
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
COPY algoarena-backend/package.json algoarena-backend/package.json
COPY algoarena-frontend/package.json algoarena-frontend/package.json
RUN npm ci
COPY algoarena-frontend algoarena-frontend
COPY algoarena-backend/server algoarena-backend/server
RUN npm run build
ENV NODE_ENV=production HOST=0.0.0.0 ENABLE_LOCAL_EXECUTION=false
EXPOSE 8080
USER node
CMD ["node", "algoarena-backend/server/index.js"]
