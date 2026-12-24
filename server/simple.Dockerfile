FROM alpine:latest
RUN apk add --no-cache ca-certificates

WORKDIR /app/server

# Copy the binary (this is your working one)
COPY ./target/release/vaultmark-server .

EXPOSE 3000
CMD ["./vaultmark-server"]
