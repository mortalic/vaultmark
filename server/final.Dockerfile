# Create this in your server directory as final.Dockerfile
FROM alpine:latest
RUN apk add --no-cache ca-certificates

WORKDIR /app/server

# Copy the binary (this is the key part)
COPY ./target/release/vaultmark-server .

EXPOSE 3000
CMD ["./vaultmark-server"]
