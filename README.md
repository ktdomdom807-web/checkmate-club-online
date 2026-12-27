# CHECKMATE CLUB ONLINE V14

Online chess with Quick Match, private rooms, server-side legal move validation, a 10+0 clock, account profiles, PostgreSQL-backed progress, completed game records, and active-room recovery.

## Run locally

- Node.js 18+
- Set `DATABASE_URL` to a PostgreSQL connection string to enable accounts and persistent online data.
- Run `npm install`
- Run `npm start`
- Open `http://localhost:3000`

Without `DATABASE_URL`, the original guest, bot, and local play modes remain available; account APIs return a service-unavailable response.

## Deploy

The Render Blueprint defines one web service instance and a PostgreSQL database in Singapore. Quick-match queues and active games are still handled by one application instance; active room snapshots are persisted in PostgreSQL so a restart can restore an in-progress room.
