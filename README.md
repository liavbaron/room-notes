# Room Notes

A web application for sharing notes in rooms: one public room for everyone, and private rooms for selected members.

> **Status:** in development. Accounts, login, rooms and messages work through the API. The database and the web pages come next.

## Features

- Register with a username and a password, log in and log out
- Usernames use English letters, digits and underscores, and are unique regardless of letter case
- Passwords are stored only as a salted scrypt hash
- A login lasts 7 days, in a cookie that scripts on the page cannot read
- One public room that every user may enter
- Private rooms: the creator adds members by username. A room with no one else in it serves as personal notes
- Room names in any language, Hebrew included, kept exactly as written
- Write and read messages, and delete your own. Hebrew, mixed and multi-line text is kept exactly as written
- A spam limit in the public room: 10 messages in a row within a minute, and the 11th is refused. Private rooms have no limit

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

| Method and path                                 | Body                     | Success                                          | Main errors                                                                                       |
| ----------------------------------------------- | ------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `POST /api/auth/register`                       | `{ username, password }` | `201 { user }`                                   | `400` invalid input, `409` username taken                                                         |
| `POST /api/auth/login`                          | `{ username, password }` | `200 { user }`, and sets the session cookie      | `400` missing field, `401` wrong username or password                                             |
| `POST /api/auth/logout`                         | none                     | `204`, and clears the cookie                     | none                                                                                              |
| `GET /api/auth/me`                              | none                     | `200 { user }`                                   | `401` not logged in                                                                               |
| `GET /api/rooms`                                | none                     | `200 { rooms }`, the rooms the user may enter    | `401` not logged in                                                                               |
| `POST /api/rooms`                               | `{ name }`               | `201 { room }`, a new private room               | `400` invalid name                                                                                |
| `GET /api/rooms/:roomId`                        | none                     | `200 { room }`, with its members                 | `404` no such room, or not a member                                                               |
| `POST /api/rooms/:roomId/members`               | `{ username }`           | `201 { member }`                                 | `400` invalid username, `403` not the creator, `404` no such room or user, `409` already a member |
| `GET /api/rooms/:roomId/messages`               | none                     | `200 { messages }`, the latest 100, oldest first | `404` no such room, or not a member                                                               |
| `POST /api/rooms/:roomId/messages`              | `{ text }`               | `201 { message }`                                | `400` invalid text, `404` no such room, or not a member, `429` spam limit                         |
| `DELETE /api/rooms/:roomId/messages/:messageId` | none                     | `204`                                            | `403` not the author, `404` no such room or message, or not a member                              |
| `GET /api/health`                               | none                     | `200 { status: "ok" }`                           | none                                                                                              |

A `user` is `{ id, username }`. Registering does not log the user in.

A room in a list is `{ id, name, type }`, where `type` is `public` or `private`. An opened room adds `canAddMembers`, which is true only for its creator, and `members`, the users let in by name. The public room lists no members, because it is open to everyone. Every room route needs a logged-in user, so without one it answers `401`.

A `message` is `{ id, text, sentAt, author, canDelete }`, where `sentAt` is an ISO 8601 time in UTC, `author` is a `user`, and `canDelete` is true only for its author.

To try it from a terminal, with `cookies.txt` acting as the browser's cookie store:

```bash
curl -X POST localhost:3000/api/auth/register -H 'Content-Type: application/json' \
  -d '{"username":"liav","password":"secret-password"}'
curl -X POST localhost:3000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"liav","password":"secret-password"}' -c cookies.txt
curl localhost:3000/api/auth/me -b cookies.txt
curl -X POST localhost:3000/api/rooms -H 'Content-Type: application/json' \
  -d '{"name":"My notes"}' -b cookies.txt
curl localhost:3000/api/rooms -b cookies.txt
curl -X POST localhost:3000/api/rooms/public/messages -H 'Content-Type: application/json' \
  -d '{"text":"שלום לכולם"}' -b cookies.txt
curl localhost:3000/api/rooms/public/messages -b cookies.txt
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

`src/createApplication.ts` is the composition root: it chooses the concrete implementations and connects them. The server (`src/main.ts`) and the tests both build the application through it, and only the clock and the logger differ, so the tests run what the server runs. ESLint enforces the table: an import in a forbidden direction, or an import of the composition root from inside a layer, fails the check.

| Folder                        | Contents                                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------------------- |
| `src/domain/users`            | `User`, `Username` and the password rules                                                           |
| `src/domain/sessions`         | `Session`, which knows when it expires                                                              |
| `src/domain/rooms`            | `Room`, with `PublicRoom` and `PrivateRoom`, and `RoomName`                                         |
| `src/domain/messages`         | `Message`, `MessageText` and the posting policies, such as the spam limit                           |
| `src/domain/shared`           | Text rules used by several entities: length, visible text, control characters                       |
| `src/application/ports`       | The interfaces: repositories, password hasher, clock, id and token generators, lock, logger         |
| `src/application/services`    | `UserService` (registering), `AuthService` (logging in and out), `RoomService` and `MessageService` |
| `src/infrastructure/memory`   | Repositories that keep the data in memory                                                           |
| `src/infrastructure/security` | scrypt password hashing and secure random tokens                                                    |
| `src/presentation/http`       | Express routes, the session cookie and the error handler                                            |

### Replacing a component

The services know only the interfaces in `src/application/ports`. To store users in a real database, write a class that implements `UserRepository`, run the shared suite in `tests/contract` against it, and choose it in `src/createApplication.ts`. No service, rule or route changes. The same holds for the password hasher, the clock and the token generator.

### Login and security decisions

- **Passwords** are hashed with scrypt, which is built into Node.js, so no extra package is needed. Each hash has its own random salt and records its settings, so the settings can be raised later without breaking old hashes.
- **Sessions** are random 256-bit tokens kept on the server, and the client holds only the token, in a cookie. Logging out deletes the session on the server, so a copied cookie stops working too. The cookie is `HttpOnly` (scripts cannot read it), `SameSite=Lax` (other sites cannot send it with their requests), and `Secure` when the request arrives over HTTPS.
- **A failed login reveals nothing:** a wrong password, an unknown username and an invalid username all get the same answer. An unknown username still goes through a password check, so it takes as long as a wrong password.
- **Usernames are unique regardless of letter case**, so "Liav" cannot pose as "liav". The user's own spelling is kept for display.

### Rooms and permissions

- **Each kind of room makes its own decisions.** `Room` is an abstract class, and `PublicRoom` and `PrivateRoom` each answer who may enter, who may add members, and who is listed as a member. No other code asks which kind of room it has, so a new kind of room needs only a new class.
- **A room changes only through its own methods.** Its members are private: the only way in is `room.addMember()`, which checks that the requester is the creator.
- **A stranger gets 404, not 403,** for a private room. Answering "forbidden" would admit that the room exists. A member who may enter but is not the creator gets 403 when adding a member, because the room is no secret to them. The permission is checked before the username, so the answer is the same for every username.
- **The repository holds no rules.** It returns every room, and the rooms decide who sees what, so replacing the database cannot change who may enter a room.

### Messages and the spam limit

- **The room decides the limit.** Each room has a posting policy: `PublicRoom` has a `SpamLimit`, and `PrivateRoom` has `NoPostingLimit`. `MessageService` asks the room's policy how many recent messages it needs, hands them over and lets it decide, so it never checks the room type. A new rule, such as a slower limit for some room, is a new policy class.
- **The rule, exactly:** a message is refused when the room's last 10 messages are all by the user who is posting, and all sent within the last minute. A message by anyone else ends the run, and once the oldest of the 10 is a minute old, the user may write again.
- **Deleting marks a message as deleted**, and does not erase it. It disappears from the room, but still counts towards the spam limit, so deleting is no way around it. A deleted message is answered with 404, like one that never existed.
- **Messages sent at the same moment cannot slip past the limit.** Checking the latest messages and saving the new one must not overlap, or 30 messages sent at once would all see fewer than 10 and all pass. `MessageService` runs the posts of one room one at a time through the `Lock` interface. The in-memory `InProcessLock` queues them inside the server's one process; a database can do the same with a lock of its own, without changing the service.
- **Text is kept exactly as written**, spaces and line breaks included, so Hebrew and mixed text come back unchanged. Text is refused when it is empty, longer than 2000 characters, or shows nothing (only spaces, invisible characters, lone accent marks or letters drawn blank). It is also refused when it holds control characters other than line breaks and tabs, broken characters, or the direction overrides that can make text show reversed. The plain direction marks stay allowed.
- **Rules shared by entities live once.** Room names and messages use the same text checks in `src/domain/shared/text.ts`, and room access ("may this user enter this room, or answer 404") is one function in `src/application/services/roomAccess.ts`, used by both services.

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
