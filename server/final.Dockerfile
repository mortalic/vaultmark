# Save this as final.Dockerfile
FROM alpine:latest
RUN apk add --no-cache ca-certificates

WORKDIR /app/server

# Copy your existing binary (that we know works)
COPY ./target/release/vaultmark-server .

EXPOSE 3000
CMD ["./vaultmark-server"]
