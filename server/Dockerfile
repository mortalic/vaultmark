# Use a multi-stage approach to ensure all dependencies are present
FROM rust:1.70-alpine AS builder

# Install musl-dev for better compatibility
RUN apk add --no-cache musl-dev

WORKDIR /app

# Copy source files
COPY ./Cargo.toml .
COPY ./Cargo.lock .
COPY ./src/main.rs ./src/

# Build the application
RUN cargo build --release

# Final stage - use a more complete base image
FROM alpine:latest

# Install ca-certificates for HTTPS support
RUN apk --no-cache add ca-certificates

# Create the server directory structure
WORKDIR /app/server

# Copy the built binary from the builder stage
COPY --from=builder /app/target/release/vaultmark-server .

# Make it executable
RUN chmod +x vaultmark-server

EXPOSE 3000

# Run with proper error handling
CMD ["./vaultmark-server"]
