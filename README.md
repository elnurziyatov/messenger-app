# Messenger

[![CI](https://github.com/elnurziyatov/messenger-app/actions/workflows/ci.yml/badge.svg)](https://github.com/elnurziyatov/messenger-app/actions/workflows/ci.yml)

A real-time messaging web app with private chats, groups, media and voice notes. I built it to learn WebSockets, token-based sign-in and access control.

**Stack:** Node.js · Express · Socket.IO · MongoDB (Mongoose) · Redis · React 18 · Zustand · Tailwind CSS · Cloudinary

## What it does

- Private chats, group chats and saved messages
- Text, photos, videos, files and recorded voice notes
- Reply, forward, react, edit, and delete for yourself or for everyone
- Typing, recording, online and seen indicators
- Sign-in by email or username, password reset with a code sent by email
- Browser notifications while the app is open

## How it works

```mermaid
flowchart LR
    UI[React client] -- REST: sign-in, history, uploads --> API[Express API]
    UI <-- Socket.IO: messages, presence --> WS[Socket handler]
    API --> DB[(MongoDB)]
    WS --> DB
    API --> R[(Redis, refresh tokens)]
    API --> C[Cloudinary, media]
```

- **Rooms.** Each chat is a Socket.IO room, and each user also has a personal room for unread counts. A socket enters a chat's room only after the server checks that the user belongs to the chat.
- **Input from sockets.** `express-mongo-sanitize` protects only HTTP requests. Socket handlers therefore accept only real ObjectIds, so a payload such as `{ "$ne": null }` never reaches a query.
- **Sessions.** Access tokens live for 15 minutes in memory. The refresh token is in an `httpOnly` cookie, is replaced on every use and is compared with the stored copy. Logging out or resetting the password removes that copy, so the old token stops working.
- **Password reset.** The 6-digit code comes from a cryptographic random generator, is stored as a hash, expires in 10 minutes and works only for the account it was sent to. The endpoint is rate limited and does not reveal whether an email is registered.
- **Redis is optional.** Without it the server keeps refresh tokens in memory, so a restart signs everyone out.

## Run it

You need Node.js 22, MongoDB and a Cloudinary account for uploads.

```bash
git clone https://github.com/elnurziyatov/messenger-app.git
cd messenger-app
npm install
npm run install:all
```

Create `backend/.env` with the variables below, then start both parts:

```bash
npm run dev
```

The client opens at http://localhost:3000 and the API at http://localhost:5000/api.

## Configuration

`.env` files are git-ignored. Never commit them.

**`backend/.env`**

| Variable | Required | Default | Meaning |
|---|---|---|---|
| `MONGODB_URI` | yes | | For example `mongodb://localhost:27017/messenger` |
| `JWT_ACCESS_SECRET` | yes | | Long random value, for example from `openssl rand -hex 32` |
| `JWT_REFRESH_SECRET` | yes | | A different long random value |
| `JWT_ACCESS_EXPIRES`, `JWT_REFRESH_EXPIRES` | no | `15m`, `7d` | Token lifetimes |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | for uploads | | Cloudinary account |
| `EMAIL_USER`, `EMAIL_PASS` | for password reset | | SMTP account |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_FROM` | no | `smtp.gmail.com`, `587` | SMTP server and sender |
| `REDIS_URL` | no | `redis://localhost:6379` | Falls back to memory |
| `CLIENT_URL` | in production | `http://localhost:3000` | Allowed origin for CORS and sockets |
| `PORT`, `NODE_ENV` | no | `5000` | With `production`, cookies need HTTPS |

**`frontend/.env`** (optional): `REACT_APP_API_URL` and `REACT_APP_SOCKET_URL`, when the API is on another address.

## Socket events

| Client sends | Server sends |
|---|---|
| `chat:join` | |
| `message:send` | `message:new`, `chat:unread` |
| `message:edit`, `message:delete`, `message:react` | `message:edited`, `message:deleted`, `message:reacted` |
| `messages:seen` | `messages:seen` |
| `typing:start`, `typing:stop`, `recording:start`, `recording:stop` | the same event to the others in the chat |
| | `user:online`, `user:offline` |

## Tests

```bash
npm test --prefix backend
```

The tests cover chat access over sockets, session invalidation and password reset. CI runs them and builds the client.

## Known limits

- Messages are deleted 10 days after they are sent (a TTL index in `models/Message.js`).
- One session per user: signing in on a second device ends the first one at its next refresh.
- Online presence is kept in the server's memory, so only one server instance can run.
- Email addresses are not verified at sign-up.
- Messages are not end-to-end encrypted.
- The client has no tests and still has lint warnings.
