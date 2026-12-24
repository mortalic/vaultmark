FROM debian:bullseye-slim

# Install ca-certificates and basic tools
RUN apt-get update && apt-get install -y ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app/server

# Copy your working binary (from the one that works)
COPY ./target/release/vaultmark-server .

EXPOSE 3000
CMD ["./vaultmark-server"]
