FROM node:22-alpine

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0

WORKDIR /app

COPY package.json server.js ./
COPY data ./data
COPY public ./public

RUN addgroup -S nginxlearn && adduser -S -G nginxlearn nginxlearn \
    && chown -R nginxlearn:nginxlearn /app

USER nginxlearn

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]
