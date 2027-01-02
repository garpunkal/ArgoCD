# Multi-stage build for TextReveal (static Vite demo) served via httpd:alpine.
# Uses --base=/ so assets resolve from root (zero changes to garpunkal/TextReveal).
FROM node:22-slim AS builder
WORKDIR /app

COPY sites/textreveal/src/package.json sites/textreveal/src/package-lock.json ./
RUN npm install

COPY sites/textreveal/src/ ./
RUN npx vite build --base=/

FROM httpd:alpine
RUN apk upgrade --no-cache
COPY --from=builder /app/dist/ /usr/local/apache2/htdocs/
COPY docker/textreveal/message.txt /message.txt
COPY docker/textreveal/entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh /message.txt && chmod +x /entrypoint.sh
EXPOSE 80
ENTRYPOINT ["/entrypoint.sh"]
