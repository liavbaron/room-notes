# Room Notes

A web application for sharing notes in rooms: one public room for everyone, and private rooms for selected members.

> **Status:** in development. Accounts and login work through the API. Rooms, messages and the web pages come next.

## Features

- Register with a username and a password, log in and log out
- Usernames use English letters, digits and underscores, and are unique regardless of letter case
- Passwords are stored only as a salted scrypt hash
- A login lasts 7 days, in a cookie that scripts on the page cannot read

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

All data is kept in memory for now, so it is gone when the server stops.

## API

Every request and response body is JSON. Every error has the same format, described under [Error handling](#error-handling).

| Method and path           | Body                     | Success                                     | Main errors                                           |
| ------------------------- | ------------------------ | ------------------------------------------- | ----------------------------------------------------- |
| `POST /api/auth/register` | `{ username, password }` | `201 { user }`                              | `400` invalid input, `409` username taken             |
| `POST /api/auth/login`    | `{ username, password }` | `200 { user }`, and sets the session cookie | `400` missing field, `401` wrong username or password |
| `POST /api/auth/logout`   | none                     | `204`, and clears the cookie                | none                                                  |
| `GET /api/auth/me`        | none                     | `200 { user }`                              | `401` not logged in                                   |
| `GET /api/health`         | none                     | `200 { status: "ok" }`                      | none                                                  |

A `user` is `{ id, username }`. Registering does not log the user in.

To try it from a terminal, with `cookies.txt` acting as the browser's cookie store:

```bash
curl -X POST localhost:3000/api/auth/register -H 'Content-Type: application/json' \
  -d '{"username":"liav","password":"secret-password"}'
curl -X POST localhost:3000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"liav","password":"secret-password"}' -c cookies.txt
curl localhost:3000/api/auth/me -b cookies.txt
curl -X POST localhost:3000/api/auth/logout -b cookies.txt
```

## Tests

```bash
npm test        # all the tests
npm run check   # formatting, lint, types and tests, as in CI
```

- `tests/unit` checks one part at a time, without a server.
- `tests/contract` holds one suite for each repository interface. Every implementation runs the same suite, so a new database must behave exactly like the existing one.
- `tests/api` sends real HTTP requests to the whole application.

The tests never wait for real time to pass: a fake clock moves forward instantly, for example to expire a session.

## Architecture

The code is divided into layers. Each layer has one responsibility, and may only depend on the layers listed next to it.

| Layer                | Responsibility                                    | May depend on           |
| -------------------- | ------------------------------------------------- | ----------------------- |
| `src/domain`         | Business rules and the kinds of errors            | Nothing                 |
| `src/application`    | What the system does, and the interfaces it needs | `domain`                |
| `src/infrastructure` | Implementations of those interfaces               | `application`, `domain` |
| `src/presentation`   | HTTP: routes, and turning errors into responses   | `application`, `domain` |

`src/main.ts` is the only file that chooses concrete implementations and connects them. ESLint enforces the table: an import in a forbidden direction fails the check.

| Folder                        | Contents                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------- |
| `src/domain/users`            | `User`, `Username` and the password rules                                             |
| `src/domain/sessions`         | `Session`, which knows when it expires                                                |
| `src/application/ports`       | The interfaces: repositories, password hasher, clock, id and token generators, logger |
| `src/application/services`    | `UserService` (registering) and `AuthService` (logging in and out)                    |
| `src/infrastructure/memory`   | Repositories that keep the data in memory                                             |
| `src/infrastructure/security` | scrypt password hashing and secure random tokens                                      |
| `src/presentation/http`       | Express routes, the session cookie and the error handler                              |

### Replacing a component

The services know only the interfaces in `src/application/ports`. To store users in a real database, write a class that implements `UserRepository`, run the shared suite in `tests/contract` against it, and choose it in `src/main.ts`. No service, rule or route changes. The same holds for the password hasher, the clock and the token generator.

### Login and security decisions

- **Passwords** are hashed with scrypt, which is built into Node.js, so no extra package is needed. Each hash has its own random salt and records its settings, so the settings can be raised later without breaking old hashes.
- **Sessions** are random 256-bit tokens kept on the server, and the client holds only the token, in a cookie. Logging out deletes the session on the server, so a copied cookie stops working too. The cookie is `HttpOnly` (scripts cannot read it), `SameSite=Lax` (other sites cannot send it with their requests), and `Secure` when the request arrives over HTTPS.
- **A failed login reveals nothing:** a wrong password, an unknown username and an invalid username all get the same answer. An unknown username still goes through a password check, so it takes as long as a wrong password.
- **Usernames are unique regardless of letter case**, so "Liav" cannot pose as "liav". The user's own spelling is kept for display.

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
