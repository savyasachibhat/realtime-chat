# Project 7 — Real-time Chat (MERN)

A simple chat app with rooms, live messages, an online-users list, and typing indicators — built to show real-time communication using WebSockets (Socket.io), as a change of pace from the .NET/Angular/SQL Server stack used in the other projects.

## Why MERN instead of Angular/.NET/SQL Server here

Every other project in this portfolio uses .NET Core + Angular + SQL Server, matching the day-to-day stack at work. This one is deliberately different, for two reasons:

1. **To show range.** A resume full of only one stack reads as "only knows one stack." One MERN project alongside the .NET/Angular projects shows the ability to pick up and work in a second, very common stack (a lot of startups and smaller companies run Node/React), without diluting the main .NET/Angular story everywhere else.
2. **Node is a genuinely good fit for this specific problem.** Real-time, many-small-messages, two-way communication is exactly what Node's event loop and Socket.io were built for, and it's a very common real-world pairing (chat apps, live notifications, collaborative tools). SignalR would have been the equivalent choice to stay inside .NET — but picking Node here, instead of just defaulting to it everywhere, is what makes this one project actually demonstrate something extra rather than just being "the same stack, a sixth time."

With that decision made, the rest of the stack followed naturally:

- **Node + Express + Socket.io** — Socket.io is the most common way to add real-time, two-way communication (chat, notifications, live dashboards) to a Node app. It handles reconnects, rooms, and fallback transports so we don't have to.
- **MongoDB (via Mongoose)** — chat messages are simple, flat documents (room, sender, text, time) with no need for joins or strict relations, which is exactly what MongoDB is good at. This is also a more natural fit than SQL Server for a Node app, where MongoDB's drivers and ecosystem are the default choice.
- **React (Vite)** — a small, focused chat UI, to go with the Node/Express backend and complete the "MERN" (MongoDB, Express, React, Node) picture, rather than mixing in Angular here.

## How the chat works

- A user picks a room and a display name, then **joins** it over a WebSocket connection (no page reload, no polling).
- The server keeps track of who is in which room **in memory** (a `Map` of room → online users). This resets if the server restarts, which is fine for a demo chat app.
- Messages are **saved to MongoDB** as they're sent, and also broadcast instantly to everyone in the room (including the sender, so their own message appears the same way for everyone).
- Typing indicators are broadcast to **other** members only (you never see "you are typing").
- When someone disconnects, they're removed from the room's online list and everyone else is told.

## Project layout

```
07-realtime-chat/
  backend/   Express API + Socket.io server
    src/
      models/        Mongoose schemas (Room, Message)
      routes/         REST endpoints (list rooms, room history)
      sockets/        Socket.io event handlers (join, send, typing, disconnect)
      db.js           Connects to MongoDB (falls back to an in-memory Mongo for local dev)
      seed.js         Creates a few starter rooms if none exist
      server.js       Entry point
    tests/            Jest tests (REST + Socket.io)
  frontend/  React (Vite) chat UI
    src/
      components/     RoomSelector, ChatRoom, MessageList, OnlineUsers
      hooks/           useChatSocket - owns the socket connection and chat state
```

## Running it locally

**Backend**
```
cd backend
npm install
npm run dev
```
No setup needed for the database — if `MONGO_URI` isn't set, the server automatically starts an in-memory MongoDB for you (good for trying it out quickly). To point it at a real MongoDB instead, copy `.env.example` to `.env` and set `MONGO_URI`.

**Frontend**
```
cd frontend
npm install
npm run dev
```
Copy `.env.example` to `.env` if the backend isn't running on the default port.

Open the frontend URL in two different browser windows, join the same room with two different names, and chat between them.

## A real bug we found and fixed

Early on, the backend's own Jest tests hung instead of failing cleanly. The cause: in the test teardown, we were closing the plain `http.Server` directly. Socket.io keeps its own WebSocket connections open on top of that server, and closing the raw HTTP server first left those connections dangling, so Node never fully shut down and the next test file's setup would hang waiting for free ports. The fix was to call `io.close()` (Socket.io's own shutdown, which also closes the underlying HTTP server) instead of closing the HTTP server separately.

## Fixed: backend Jest tests hanging with MongoDB driver 7.6+

Earlier, the backend's Jest tests hung for ~30 seconds per test file and failed with:

```
MongoServerError: Missing required sub-document 'driver' in the client metadata document
```

The cause wasn't the app code or `mongodb-memory-server` — it was a known compatibility issue between **Jest** (CommonJS mode) and **MongoDB Node.js driver 7.6.0+** (pulled in by Mongoose 9). Starting in 7.6.0, the driver dynamically imports Node's `os` module (`await import('os')`) while building client handshake metadata. Without VM module support enabled, Jest rejects that dynamic import, leaving the `driver` metadata missing so MongoDB rejects the handshake.

**Fix:** `npm test` now runs Jest with Node's `--experimental-vm-modules` flag (`node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand`), keeping all packages on their standard latest versions with no downgrades needed. All 9 tests across both suites now pass in ~10 seconds.

## Tools, packages & software

**Software & runtime**

| Item | Version | Why it's used |
|---|---|---|
| Node.js / npm | Local dev | Runs the Express/Socket.io server and React Vite dev server |
| MongoDB (real or embedded) | Optional (`MONGO_URI`) | Stores rooms and chat messages as simple documents; falls back to an embedded `mongod` if unset |

**Backend packages (`backend/`)**

| Package | Version | Why it's used |
|---|---|---|
| `express` | `^5.3.0` | Serves the REST endpoints for listing rooms and loading message history |
| `socket.io` | `^4.8.4` | Handles real-time WebSocket connections, rooms, typing indicators, and disconnects |
| `mongoose` | `^9.13.6` | Defines `Room` and `Message` schemas and reads/writes MongoDB |
| `cors` | `^2.8.6` | Allows the React frontend origin to call the Express API from the browser |
| `dotenv` | `^18.0.10` | Loads `MONGO_URI` and port settings from `.env` without hardcoding them |

**Backend dev & testing packages (`backend/`)**

| Package | Version | Why it's used |
|---|---|---|
| `jest` | `^30.5.2` | Runs REST and Socket.io test suites (with `--experimental-vm-modules` for MongoDB driver 7.6+ compatibility) |
| `mongodb-memory-server` | `^12.0.0` | Downloads and runs a real ephemeral `mongod` binary so local dev and tests need no MongoDB install |
| `supertest` | `^7.3.2` | Sends HTTP requests to the Express app inside Jest tests |
| `socket.io-client` | `^4.8.4` | Connects real test clients to verify join, send, typing, and disconnect events |
| `nodemon` | `^3.1.14` | Automatically restarts the backend server when files change during development |

**Frontend packages (`frontend/`)**

| Package | Version | Why it's used |
|---|---|---|
| `react`, `react-dom` | `^19.3.1` | Builds the chat room UI, message list, and online-users sidebar |
| `socket.io-client` | `^4.8.4` | Keeps the browser connected to the Socket.io server in real time |
| `vite`, `@vitejs/plugin-react` | `^8.4.3` / `^6.3.1` | Fast dev server and production bundler for React |
| `oxlint` | `^1.97.0` | Fast linter to catch common JavaScript/React mistakes |
| `@types/react`, `@types/react-dom` | `^19.3.x` | TypeScript type hints for better editor autocomplete |

## What this project demonstrates

- WebSocket-based real-time features with Socket.io (rooms, broadcast vs. targeted events, presence tracking)
- MongoDB/Mongoose for simple, document-shaped data
- Zero-setup local development using an in-memory MongoDB fallback
- Debugging a real async teardown bug and a Jest / MongoDB Node driver 7.6+ dynamic-import issue
