# CUTE CHESS PIXEL V19

Cute pixel-art chess with Quick Match, private rooms, authenticated player accounts, public in-match player cards with avatars and names, animated seasonal pixel backdrops, friend requests and invitations, Elo-ranked matchmaking, global leaderboards, PostgreSQL-backed profiles, and active-room recovery.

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


V19 adds a public player-profile ribbon for both sides of an online match and animated Christmas/Halloween pixel atmospheres. Live match profile payloads expose only display name, public username, avatar selection, and rating; authentication/session data is never sent to the opponent.
