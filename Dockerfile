# ===== 第一阶段：前端构建 =====
FROM node:20-alpine AS frontend-build

WORKDIR /app/frontend
COPY package*.json ./
RUN npm ci --prefer-offline --no-audit
COPY . .
RUN npm run build

# ===== 第二阶段：后端依赖 =====
FROM node:20-alpine AS backend-build

WORKDIR /app/backend
COPY server/package*.json ./
RUN npm ci --prefer-offline --no-audit --only=production

# ===== 第三阶段：运行时 =====
FROM node:20-alpine

WORKDIR /app
RUN apk add --no-cache curl

# 复制后端依赖
COPY --from=backend-build /app/backend/node_modules ./server/node_modules

# 复制后端代码
COPY server/index.js ./server/
COPY server/config ./server/config
COPY server/img ./server/img

# 复制前端构建产物
COPY --from=frontend-build /app/frontend/dist ./dist

EXPOSE 3002

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3002/api/config || exit 1

CMD ["node", "server/index.js"]
