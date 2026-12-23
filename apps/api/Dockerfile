FROM node:22-alpine AS base
RUN npm install -g turbo@2
WORKDIR /app
COPY . .
RUN turbo prune @moto-commerce/api --docker

FROM node:22-alpine AS installer
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app
COPY --from=base /app/out/json/ .
COPY --from=base /app/out/package-lock.json ./package-lock.json
RUN npm ci

COPY --from=base /app/out/full/ .
COPY --from=base /app/packages/tsconfig packages/tsconfig
COPY --from=base /app/packages/database/prisma packages/database/prisma

RUN npx prisma generate --schema=packages/database/prisma/schema.prisma
RUN npm run build --workspace=@moto-commerce/shared
RUN npm run build --workspace=@moto-commerce/api
RUN cp -r /app/node_modules/.prisma /tmp/prisma-client
RUN npm prune --omit=dev
RUN rm -rf /app/node_modules/.prisma && mv /tmp/prisma-client /app/node_modules/.prisma

FROM node:22-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app

ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nestjs
USER nestjs

COPY --from=installer --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=installer --chown=nestjs:nodejs /app/packages ./packages
COPY --from=installer --chown=nestjs:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=installer --chown=nestjs:nodejs /app/apps/api/package.json ./apps/api/package.json
COPY --from=installer --chown=nestjs:nodejs /app/package.json ./package.json

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/api/dist/main.js"]
