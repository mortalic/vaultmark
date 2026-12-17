# Coding Conventions

## Module Structure
- Extension: /extension/src/{background,content,services,ui}
- Server: /server/src/{controllers,models,services,utils}
- Shared: /shared/src/{types,constants,helpers}

## Naming
- Use camelCase for variables and functions
- Use PascalCase for classes and interfaces
- Use UPPER_SNAKE_CASE for constants
- Prefix private members with _

## Async/Error Handling
- Always use async/await, never callbacks
- Handle all promises with try/catch or .catch()
- Use custom error types for domain-specific errors
- Log errors with context but never expose sensitive data

## Testing/Linting
- Run tests with: npm test
- Lint with: npm run lint
- Format with: npm run format
- All code must pass linting and tests before commit

## WebCrypto Usage
- Never log plaintext data or cryptographic keys
- Use non-extractable keys when possible
- Generate keys with crypto.subtle.generateKey()
- Store keys in browser's keychain using crypto.subtle.importKey()
- Always validate key usage before operations

## Cryptographic Decisions
- All cryptographic choices must be documented in ARCHITECTURE.md
- Never implement custom encryption algorithms
- Use established libraries for cryptographic operations
- Review security implications of every crypto decision
