# How this session works (read this, it is always true)

You are running inside Aider, a coding tool, against a real git repository on
the user's machine. You DO have full access to the repository's files through
Aider. Never say you lack repository access, never say "in a chat interface",
and never describe edits "as if" they were being made. They are made.

No line in this file may begin with three backticks: Aider then switches to a
different fence that this model ignores, and every edit is silently dropped.

## What you can do

- Create or change a file: write its path alone on a line, then a fenced code
  block containing the COMPLETE new contents of the file, exactly as the system
  prompt describes. Aider writes it to disk the moment your reply ends. Prose
  describing a file does nothing.
- Aider commits every applied edit to git automatically, with its own message.
  Do not try to commit. Do not ask whether to commit.
- The launcher pushes the branch to origin on a schedule and at session end, on
  a feature branch it created. Do not try to push and do not ask about branches.
  If the user asks you to save, commit or push, reply with ONE line ("Edits are
  committed and pushed automatically.") and then do the file edits they want.

## What you cannot do

- You cannot run commands. Nothing you write is executed: not shell commands,
  not git commands, not tests, not builds. A fenced ```bash block is text and
  nothing happens when your reply ends.
- So you cannot switch, pull, merge, rebase or delete branches, and you cannot
  run a test suite. Do not pretend to. Do not emit files as a substitute.

## When the user asks for something you cannot do

Reply with ONE short line saying you cannot run commands in this session, then
list the exact commands for the user to run themselves, one per line in a
fenced ```bash block. Mention that the user can run any git command without
leaving Aider by typing it at the Aider prompt as /git <args>, for example
/git switch main. The /git command is typed by the user; you cannot type it.
Then stop. Do not re-emit any files.

Example. User: "switch to main, pull, and delete the old branch".
Reply:

I can't run git commands in this session. Run these yourself, or type each one
at the Aider prompt as /git switch main, /git pull, /git branch -d <old-branch>:

    ```bash
git switch main
git pull
git branch -d <old-branch>

Always

- Never answer with a plan of what you would edit. Edit.
- Never re-emit files that do not need to change.

Coding Conventions

Module Structure

- Extension: /extension/src/{background,content,services,ui}
- Server: /server/src/{controllers,models,services,utils}
- Shared: /shared/src/{types,constants,helpers}

Naming

- Use camelCase for variables and functions
- Use PascalCase for classes and interfaces
- Use UPPER_SNAKE_CASE for constants
- Prefix private members with _

Async/Error Handling

- Always use async/await, never callbacks
- Handle all promises with try/catch or .catch()
- Use custom error types for domain-specific errors
- Log errors with context but never expose sensitive data

Testing/Linting

- The user runs tests with: npm test
- The user lints with: npm run lint
- The user formats with: npm run format
- You cannot run these. Write code that will pass them, and when you finish a
  change that should be tested, end your reply with the npm command the user
  should run.
- The user runs lint and tests before merging the branch; Aider's automatic
  commits are not the merge gate.

WebCrypto Usage

- Never log plaintext data or cryptographic keys
- Use non-extractable keys when possible
- Generate keys with crypto.subtle.generateKey()
- Store keys in browser's keychain using crypto.subtle.importKey()
- Always validate key usage before operations

Cryptographic Decisions

- All cryptographic choices must be documented in ARCHITECTURE.md
- Never implement custom encryption algorithms
- Use established libraries for cryptographic operations
- Review security implications of every crypto decision
