# One image per app: docker build --build-arg APP=web .   (or APP=admin)
# Used by the backend repository's deploy/docker-compose.prod.yml (ADR-0041 there). The image
# holds Next.js's "standalone" server: only the files the app needs, no dev tools.
FROM node:24-slim AS build
WORKDIR /app
ARG APP=web
ENV NEXT_TELEMETRY_DISABLED=1
# Dependencies first, so a code change doesn't download them again.
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/admin/package.json apps/admin/
COPY packages/ui/package.json packages/ui/
RUN npm ci
COPY . .
# NEXT_OUTPUT=standalone switches next.config.ts to the standalone server (not used locally).
RUN NEXT_OUTPUT=standalone npm run build -w apps/${APP}

FROM node:24-slim
WORKDIR /app
ARG APP=web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 APP=${APP}
COPY --from=build --chown=node:node /app/apps/${APP}/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/${APP}/.next/static ./apps/${APP}/.next/static
USER node
# PORT comes from docker-compose (web 3001, admin 3003).
CMD ["sh", "-c", "node apps/${APP}/server.js"]
