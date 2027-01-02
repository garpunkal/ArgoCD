FROM httpd:alpine
RUN apk upgrade --no-cache
COPY dist/ /usr/local/apache2/htdocs/
COPY message.txt /message.txt
COPY entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh /message.txt && chmod +x /entrypoint.sh
EXPOSE 80
ENTRYPOINT ["/entrypoint.sh"]
