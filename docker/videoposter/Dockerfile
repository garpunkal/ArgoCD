# Multi-stage build for VideoPoster (static Vite demo) served via httpd:alpine.
# Uses --base=/ so assets resolve from root (zero changes to garpunkal/VideoPoster).
FROM node:22-slim AS builder
WORKDIR /app

COPY sites/videoposter/src/package.json sites/videoposter/src/package-lock.json ./
RUN npm ci

COPY sites/videoposter/src/ ./
RUN npx vite build --base=/

FROM httpd:alpine
RUN apk upgrade --no-cache
COPY --from=builder /app/dist/ /usr/local/apache2/htdocs/
COPY docker/videoposter/message.txt /message.txt
COPY docker/videoposter/entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh /message.txt && chmod +x /entrypoint.sh
EXPOSE 80
ENTRYPOINT ["/entrypoint.sh"]
