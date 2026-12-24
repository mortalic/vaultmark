FROM alpine:latest
RUN apk add --no-cache ca-certificates

# Create working directory structure exactly as in your original
WORKDIR /app/server

# Copy the binary directly - this is the key part
COPY ./target/release/vaultmark-server .

# Make it executable 
RUN chmod +x vaultmark-server

EXPOSE 3000

# Debug what's happening when we run it
CMD echo "Starting vaultmark-server..." && ls -la . && ./vaultmark-server
