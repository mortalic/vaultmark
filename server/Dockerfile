# Build and runtime stages use the same Debian release (trixie), so the binary's
# glibc always matches the image it runs in. Do not swap the runtime stage for
# Alpine: Alpine uses musl, and a glibc binary fails there with
# "exec ./vaultmark-server: no such file or directory".
FROM docker.io/library/rust:1-trixie AS builder

WORKDIR /app

# Build dependencies first so they stay cached when only src/ changes
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo 'fn main() {}' > src/main.rs && cargo build --release --locked

COPY src ./src
RUN touch src/main.rs && cargo build --release --locked

FROM docker.io/library/debian:trixie-slim

WORKDIR /app/server

COPY --from=builder /app/target/release/vaultmark-server .

# SQLite database lives here; mount a host directory over it to persist data
RUN mkdir -p /app/server/data
VOLUME /app/server/data

ENV PORT=3000
EXPOSE 3000

CMD ["./vaultmark-server"]
