# NOVA Social — CodeAlpha Task 2

A full-stack social media platform built with Node.js, Express and Node 24's built-in SQLite API.

## Features

- User profiles
- Registration / login / logout
- Session authentication
- Create posts
- Optional post images
- Like / unlike
- Follow / unfollow
- Comments
- Comment counts
- Feed
- Discover / people to follow
- Search users by username
- Profile pages
- SQLite database
- Responsive modern UI
- Light/dark theme

## Stack

Frontend: HTML, CSS, Vanilla JavaScript  
Backend: Node.js + Express  
Database: SQLite via `node:sqlite` / `DatabaseSync`  
Auth: bcryptjs + express-session

## Run

Node.js 24.15+ recommended.

```bash
npm install
npm start
```

Open:

```text
http://localhost:3001
```

## Demo account

Email:

```text
ayush@example.com
```

Password:

```text
demo1234
```

Other seeded users use the same password.

## Database

`social.db` is created automatically on first launch.

Tables:

- users
- posts
- comments
- likes
- follows

## GitHub

Recommended repository:

`CodeAlpha_SocialMediaPlatform`

## CodeAlpha Task 2 mapping

This implementation covers profiles, posts/comments, like/follow interactions and database-backed storage.


## Express 5 compatibility

The SPA fallback uses `app.use(...)` instead of `app.get("*", ...)` because Express 5's router no longer accepts the old bare `*` route pattern.
