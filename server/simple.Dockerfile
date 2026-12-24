FROM alpine:latest
RUN apk add --no-cache ca-certificates
WORKDIR /app/server
COPY ./target/release/vaultmark-server .
RUN chmod +x vaultmark-server
EXPOSE 3000
CMD ["./vaultmark-server"]
