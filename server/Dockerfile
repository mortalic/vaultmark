FROM alpine:latest
RUN apk add --no-cache ca-certificates

WORKDIR /app/server

# Create the data directory explicitly
RUN mkdir -p /app/server/data && \
    chown -R 1000:1000 /app/server/data

COPY ./target/release/vaultmark-server .
EXPOSE 3000
CMD ["./vaultmark-server"]
