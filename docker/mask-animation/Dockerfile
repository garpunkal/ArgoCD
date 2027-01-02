# Static single-file HTML demo (mask-animation) served via httpd:alpine.
# Zero changes to garpunkal/mask-animation.
FROM httpd:alpine
RUN apk upgrade --no-cache
COPY sites/mask-animation/mask-animation.html /usr/local/apache2/htdocs/index.html
COPY docker/mask-animation/message.txt /message.txt
COPY docker/mask-animation/entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh /message.txt && chmod +x /entrypoint.sh
EXPOSE 80
ENTRYPOINT ["/entrypoint.sh"]
