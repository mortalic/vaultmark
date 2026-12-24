FROM rust:1.70 as builder

WORKDIR /app

# Copy source files
COPY ./Cargo.toml .
COPY ./Cargo.lock .
COPY ./src/main.rs ./src/

# Build the application
RUN cargo build --release

# Final stage - use Debian base for better library compatibility
FROM debian:bullseye-slim

# Install ca-certificates and other necessary packages
RUN apt-get update && apt-get install -y ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app/server

# Copy the built binary from the builder stage
COPY --from=builder /app/target/release/vaultmark-server .

EXPOSE 3000
CMD ["./vaultmark-server"]
