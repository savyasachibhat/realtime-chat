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

## Known issue: backend test suite currently hangs

While finishing this project, we ran into a second, deeper problem: the backend's Jest tests hang for about 30 seconds per test file and then fail, even though **the app itself works correctly** (verified manually with a live Socket.io client script and a full two-browser Playwright run — rooms, join/leave, typing, and message delivery all work as expected).

Tracing it down: `mongoose.connect()` (and the raw MongoDB driver underneath it) connects to the test database (`mongodb-memory-server`) in under 20ms when run as a plain Node script, but hangs every single time when run inside Jest, on this machine. Turning on `directConnection: true` while debugging converts the silent hang into a fast, specific error from MongoDB itself:

```
MongoServerError: Missing required sub-document 'driver' in the client metadata document
```

In other words: something about running inside Jest causes the MongoDB driver's own connection handshake to go out incomplete, and the (very new) MongoDB server version used by `mongodb-memory-server` strictly rejects it. This looks like a compatibility edge case between Jest, the `mongodb` driver version, and the specific MongoDB server version downloaded for testing — not a bug in this project's own code. It's left unresolved for now; the next thing to try would be pinning `mongodb-memory-server` to an older, more common MongoDB version, or running tests against a real local MongoDB instead of the in-memory one.

## What this project demonstrates

- WebSocket-based real-time features with Socket.io (rooms, broadcast vs. targeted events, presence tracking)
- MongoDB/Mongoose for simple, document-shaped data
- Zero-setup local development using an in-memory MongoDB fallback
- Debugging a real async teardown bug (and documenting one we couldn't fully resolve, honestly)
