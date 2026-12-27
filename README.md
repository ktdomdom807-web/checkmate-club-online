# CHECKMATE CLUB ONLINE V17

Online chess with Quick Match, private rooms, server-side legal move validation, responsive premium UI, mandatory player accounts for online play, PostgreSQL-backed profiles and progress, completed game records, and active-room recovery.

## Accounts

- Players must register or sign in before starting or joining online games.
- Username/password accounts are supported with HttpOnly server sessions.
- Player profiles include a stable Player ID, rating, match totals, and recent online match history.
- Google, Apple, and Facebook buttons are displayed in the account UI, but each provider still requires its OAuth application credentials and callback configuration before it can authenticate players. Do not treat a visible provider button as a live integration.

## Run locally

- Node.js 18+
- Set `DATABASE_URL` to a PostgreSQL connection string to enable accounts and persistent online data.
- Run `npm install`
- Run `npm start`
- Open `http://localhost:3000`

Online play requires a configured PostgreSQL database and an authenticated account. Local offline play is still available after sign-in.

## Deploy

The Render service uses one web instance and PostgreSQL in Singapore. Quick-match queues and active games are handled by the single application instance; active room snapshots are persisted in PostgreSQL so a restart can restore an in-progress room.
