# Create this in your server directory as simple.Dockerfile
FROM alpine:latest
RUN apk add --no-cache ca-certificates
WORKDIR /app/server
COPY ./target/release/vaultmark-server .
EXPOSE 3000
CMD ["./vaultmark-server"]
