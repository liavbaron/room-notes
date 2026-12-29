# Room Notes

A web application for sharing notes in rooms: one public room for everyone, and private rooms for selected members.

> **Status:** in development. The web pages and the API work, with the data in memory or in PostgreSQL. The final documentation comes next.

## Features

- Web pages for everything: logging in, rooms, members and messages, on a computer or a phone
- Register with a username and a password, log in and log out
- Usernames use English letters, digits and underscores, and are unique regardless of letter case
- Passwords are stored only as a salted scrypt hash
- A login lasts 7 days, in a cookie that scripts on the page cannot read
- One public room that every user may enter
- Private rooms: the creator adds members by username. A room with no one else in it serves as personal notes
- Room names in any language, Hebrew included, kept exactly as written
- Write and read messages, and delete your own. Hebrew, mixed and multi-line text is kept exactly as written
- Each message and room name is shown in its own direction: Hebrew from right to left, English from left to right
- A spam limit in the public room: 10 messages in a row within a minute, and the 11th is refused. Private rooms have no limit
- The data is kept in memory, with nothing to install, or in PostgreSQL, where it stays when the server restarts. One setting chooses

## Technologies

- TypeScript on Node.js, with Express
- PostgreSQL, through the `pg` driver
- HTML, CSS and plain JavaScript for the pages, with no framework and no build step
- Vitest and Supertest for the tests, PGlite, which runs PostgreSQL inside the tests with nothing to install, and Playwright, which drives a real browser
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

Open <http://localhost:3000> in a browser to use the site. The API answers under `/api`, for example at <http://localhost:3000/api/health>.

To change a setting, copy `.env.example` to `.env` and edit it.

| Variable       | Default | Meaning                                                                   |
| -------------- | ------- | ------------------------------------------------------------------------- |
| `PORT`         | `3000`  | The port the server listens on                                            |
| `DATABASE_URL` | none    | A PostgreSQL address. Without one, the data is kept in memory (see below) |

To run the compiled version instead, use `npm run build` and then `npm start`.

### Keeping the data in PostgreSQL

Without `DATABASE_URL`, the data is kept in memory and is gone when the server stops, which is enough to try the application. To keep it, create an empty database in PostgreSQL 14 or newer:

```bash
createdb room_notes
```

Then set its address in `.env`, as in `DATABASE_URL=postgres://localhost:5432/room_notes`, and start the server as before.

The server creates its tables on the first start, so its database user must be allowed to create them, as the database's owner is. Its log says where it keeps the data. If the database cannot be reached, the server stops at once and says why.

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
npm test           # the unit, contract and API tests
npm run check      # formatting, lint, types and those tests
npm run test:e2e   # the browser tests
```

The browser tests need Chromium once: `npx playwright install chromium`. CI runs every one of these.

- `tests/unit` checks one part at a time, without a server.
- `tests/contract` holds one suite for each repository interface. The in-memory storage and the PostgreSQL storage run the same suites, so replacing the database cannot change how the application behaves.
- `tests/api` sends real HTTP requests to the whole application.
- `tests/e2e` uses the site in Chromium, as a person would: two users sharing a room, text that looks like HTML, Hebrew and English directions, the spam limit, and failed log-ins.

The unit, contract and API tests never wait for real time to pass: a fake clock moves forward instantly, for example to expire a session. The browser tests run the real server with its real clock.

The PostgreSQL tests run on PGlite, a real PostgreSQL inside the test process, so `npm test` needs nothing installed.

## Architecture

The code is divided into layers. Each layer has one responsibility, and may only depend on the layers listed next to it.

| Layer                | Responsibility                                    | May depend on           |
| -------------------- | ------------------------------------------------- | ----------------------- |
| `src/domain`         | Business rules and the kinds of errors            | Nothing                 |
| `src/application`    | What the system does, and the interfaces it needs | `domain`                |
| `src/infrastructure` | Implementations of those interfaces               | `application`, `domain` |
| `src/presentation`   | HTTP: routes, and turning errors into responses   | `application`, `domain` |

`src/createApplication.ts` and `src/openStorage.ts` are the composition root: they choose the concrete implementations and connect them, and `openStorage` reads the one setting that chooses the database. The server (`src/main.ts`) and the tests both build the application through it, and only the clock, the logger and the storage differ, so the tests run what the server runs. ESLint enforces the table: an import in a forbidden direction, or an import of the composition root from inside a layer, fails the check.

| Folder                        | Contents                                                                                                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/domain/users`            | `User`, `Username` and the password rules                                                                                                                  |
| `src/domain/sessions`         | `Session`, which knows when it expires                                                                                                                     |
| `src/domain/rooms`            | `Room`, with `PublicRoom` and `PrivateRoom`, and `RoomName`                                                                                                |
| `src/domain/messages`         | `Message`, `MessageText` and the posting policies, such as the spam limit                                                                                  |
| `src/domain/shared`           | Text rules used by several entities: length, visible text, control characters                                                                              |
| `src/application/ports`       | The interfaces: repositories, password hasher, clock, id and token generators, lock, logger, and `Storage`, which gathers the repositories of one database |
| `src/application/services`    | `UserService` (registering), `AuthService` (logging in and out), `RoomService` and `MessageService`                                                        |
| `src/infrastructure/memory`   | Repositories that keep the data in memory, for one server                                                                                                  |
| `src/infrastructure/postgres` | Repositories and tables for PostgreSQL                                                                                                                     |
| `src/infrastructure/security` | scrypt password hashing and secure random tokens                                                                                                           |
| `src/presentation/http`       | Express routes, the session cookie and the error handler                                                                                                   |
| `public`                      | The web pages: `index.html`, `styles.css`, and in `js` the API calls, the page helpers and the views                                                       |

### Replacing a component

The services know only the interfaces in `src/application/ports`. PostgreSQL was added this way: one class for each repository interface, gathered in a `Storage` and checked by the same suites in `tests/contract`. No service, rule or route changed. Another database needs the same: its own repository classes, the shared suites, and a line in `openStorage`. The same holds for the password hasher, the clock and the token generator.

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
- **Messages sent at the same moment cannot slip past the limit.** Checking the latest messages and saving the new one must not overlap, or 30 messages sent at once would all see fewer than 10 and all pass. `MessageService` runs the posts of one room one at a time through the `Lock` interface. `InProcessLock` queues them inside the server's process, whichever database it uses.
- **Text is kept exactly as written**, spaces and line breaks included, so Hebrew and mixed text come back unchanged. Text is refused when it is empty, longer than 2000 characters, or shows nothing (only spaces, invisible characters, lone accent marks or letters drawn blank). It is also refused when it holds control characters other than line breaks and tabs, broken characters, or the direction overrides that can make text show reversed. The plain direction marks stay allowed.
- **Rules shared by entities live once.** Room names and messages use the same text checks in `src/domain/shared/text.ts`, and room access ("may this user enter this room, or answer 404") is one function in `src/application/services/roomAccess.ts`, used by both services.

### Storage and PostgreSQL

- **The database holds no rules.** It stores the data and keeps it consistent, while every rule stays in the domain. For example, usernames are unique regardless of letter case because the table keeps a unique `username_key` that `Username` computes, and rooms decide who may enter as they did in memory.
- **The order things happened in is stored.** Every table that lists things keeps a `position` that only grows, because two messages can be sent in the same millisecond. The latest messages are read with an index, without scanning the room.
- **Each kind of room is rebuilt as its kind.** A row keeps the room's type and its creator, which every `Room` reports, and `PostgresRoomRepository` turns the row back into a `PublicRoom` or a `PrivateRoom`. This is the one place that knows the kinds of room, because it must create them.
- **Changes to one room take turns.** `RoomService` adds a member under the room's lock, as `MessageService` posts, so two members added at the same moment both stay, and the same member added twice at once gets `409`, on every database.
- **One server.** The application runs as a single server, so the lock lives in its process. Running several servers on one database would need a database lock instead, behind the same `Lock` interface; this project does not need that.
- **Failures are expected.** If the database is down when the server starts, the server stops with a clear message. If it goes down later, requests get a `500` while the server stays up, and work again once the database is back. Waiting for a connection takes at most 5 seconds.
- **The tables are created on start** if they do not exist yet, so a new database needs no setup. Changing a table later would need a migration tool, which this project does not need yet.

### Web pages

- **One page, plain JavaScript.** `public/index.html` holds the layout, and the modules in `public/js` fill it in by calling the API with `fetch`. The browser runs the files as they are, so there is no framework and nothing to build. The pages are a client of the API like any other: the server only serves the folder.
- **What a user writes is shown as text, never as HTML.** Every element is created by `element()` in `public/js/dom.js`, which sets text with `textContent`, so a message such as `<script>` appears as written and cannot run. As a second guard, the `Content-Security-Policy` header lets the page run scripts only from this server, and never inline.
- **Each text has its own direction.** The page is in English, from left to right, while every message, room name and the message box have `dir="auto"`: the browser shows each one by its first letters, so Hebrew reads from right to left and English from left to right, even in the same room. The styles use logical properties, such as `margin-inline-start`, so the layout fits both.
- **Failures are shown where they happen.** Each form shows the server's message under it, and a session that has ended leads back to the log-in page. Logging out, or a session ending, loads the page afresh, so nothing the last user saw stays in it, and an answer still on its way cannot appear for the next user. An answer that arrives after the user has opened another room is ignored, so the page never shows one room while sending to another. There are no live updates: the Refresh button loads the latest messages.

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
