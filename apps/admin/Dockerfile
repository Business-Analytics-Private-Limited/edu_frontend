
FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3003
ENV HOSTNAME=0.0.0.0

COPY apps/admin/.next/standalone/ ./

COPY apps/admin/.next/static/ ./apps/admin/.next/static/



EXPOSE 3003

CMD ["node", "apps/admin/server.js"]
