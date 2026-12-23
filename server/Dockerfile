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

WORKDIR /app/server

# Create data directory with proper permissions
RUN mkdir -p /app/server/data && \
    chown -R 1000:1000 /app/server/data

# Expose port
EXPOSE 3000

# Set environment variables
ENV PORT=3000
ENV DATABASE_PATH=/app/server/data/database.sqlite

# Create non-root user
RUN adduser -D -u 1000 vaultmark

# Copy the built binary from the builder stage
COPY --from=builder /app/target/release/vaultmark-server .

# Change ownership of binary
RUN chown vaultmark:vaultmark vaultmark-server && \
    chmod +x vaultmark-server

# Switch to non-root user
USER vaultmark

# Add healthcheck
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3000/healthz || exit 1

# Run the binary
CMD ["./vaultmark-server"]