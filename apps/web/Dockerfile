
FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001
ENV HOSTNAME=0.0.0.0

COPY apps/web/.next/standalone/ ./

COPY apps/web/.next/static/ ./apps/web/.next/static/



EXPOSE 3001

CMD ["node", "apps/web/server.js"]
