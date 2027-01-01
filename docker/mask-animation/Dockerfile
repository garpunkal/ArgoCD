# Static single-file HTML demo (mask-animation) served via nginx:alpine.
# Zero changes to garpunkal/mask-animation.
FROM nginx:alpine
RUN apk upgrade --no-cache
COPY sites/mask-animation/mask-animation.html /usr/share/nginx/html/index.html
COPY docker/mask-animation/message.txt /message.txt
COPY docker/mask-animation/entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh /message.txt && chmod +x /entrypoint.sh
EXPOSE 80
ENTRYPOINT ["/entrypoint.sh"]
