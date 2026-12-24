FROM rust:1.70 as builder

WORKDIR /app

COPY ./Cargo.toml .
COPY ./Cargo.lock .
COPY ./src/main.rs ./src/

RUN cargo build --release

FROM debian:bullseye-slim

RUN apt-get update && apt-get install -y ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app/server

COPY --from=builder /app/target/release/vaultmark-server .

EXPOSE 3000
CMD ["./vaultmark-server"]
