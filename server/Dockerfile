# Multi-stage Docker build for vaultmark server

# Stage 1: Build stage
FROM rust:1.70-alpine AS builder

# Install musl-dev for better compatibility
RUN apk add --no-cache musl-dev

WORKDIR /app

# Copy Cargo files first for better caching
COPY server/Cargo.toml .
COPY server/Cargo.lock .

# Create src directory and copy source files
RUN mkdir -p server/src
COPY server/src/main.rs server/src/

# Build the application
RUN cargo build --release

# Stage 2: Runtime stage
FROM alpine:latest

# Install ca-certificates for HTTPS support
RUN apk --no-cache add ca-certificates

WORKDIR /root/

# Copy the built binary from the builder stage
COPY --from=builder /app/target/release/vaultmark-server .

# Create data directory
RUN mkdir -p /data

# Expose port
EXPOSE 3000

# Set environment variables
ENV PORT=3000
ENV DATABASE_PATH=/data/database.sqlite

# Run the binary
CMD ["./vaultmark-server"]