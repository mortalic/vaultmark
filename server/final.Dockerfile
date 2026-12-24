cat > final.Dockerfile << 'EOF'
FROM alpine:latest
RUN apk add --no-cache ca-certificates

WORKDIR /app/server

# Create data directory and set correct permissions
RUN mkdir -p /app/server/data && \
    chmod 755 /app/server/data

COPY ./target/release/vaultmark-server .

EXPOSE 3000
CMD ["./vaultmark-server"]
EOF
