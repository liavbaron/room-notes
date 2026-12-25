# Room Notes

A web application for sharing notes in rooms: one public room for everyone, and private rooms for selected members.

> **Status:** in development. The infrastructure is in place: the server, central error handling and automated checks. Users, rooms and messages come next.

## Technologies

- TypeScript on Node.js, with Express
- Vitest and Supertest for the tests
- ESLint and Prettier for code quality
- GitHub Actions, which runs every check on each pull request

## Getting started

You need Node.js 22.9 or newer.

```bash
git clone https://github.com/liavbaron/room-notes.git
cd room-notes
npm install
npm run dev
```

The server runs at <http://localhost:3000>. To see that it works, open <http://localhost:3000/api/health>.

To change a setting, copy `.env.example` to `.env` and edit it.

| Variable | Default | Meaning                        |
| -------- | ------- | ------------------------------ |
| `PORT`   | `3000`  | The port the server listens on |

To run the compiled version instead, use `npm run build` and then `npm start`.

## Tests

```bash
npm test        # all the tests
npm run check   # formatting, lint, types and tests, as in CI
```

- `tests/unit` checks one part at a time, without a server.
- `tests/api` sends real HTTP requests to the application.

## Architecture

The code is divided into layers. Each layer has one responsibility, and may only depend on the layers listed next to it.

| Layer                | Responsibility                                    | May depend on           |
| -------------------- | ------------------------------------------------- | ----------------------- |
| `src/domain`         | Business rules and the kinds of errors            | Nothing                 |
| `src/application`    | What the system does, and the interfaces it needs | `domain`                |
| `src/infrastructure` | Implementations of those interfaces               | `application`, `domain` |
| `src/presentation`   | HTTP: routes, and turning errors into responses   | `application`, `domain` |

`src/main.ts` is the only file that chooses concrete implementations and connects them. ESLint enforces the table: an import in a forbidden direction fails the check.

### Error handling

Every expected failure is a subclass of `AppError`, such as `NotFoundError`. The code that finds a problem throws the matching error and does not deal with HTTP. One error handler turns every failure into the same response format:

```json
{ "error": { "code": "not_found", "message": "Cannot find GET /api/unknown" } }
```

| Error               | Status |
| ------------------- | ------ |
| `ValidationError`   | 400    |
| `UnauthorizedError` | 401    |
| `ForbiddenError`    | 403    |
| `NotFoundError`     | 404    |
| `ConflictError`     | 409    |
| `RateLimitError`    | 429    |
| Anything unexpected | 500    |

An unexpected error is logged in full on the server, while the client gets only a general message.
