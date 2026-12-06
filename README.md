# YCS PRESENTS – AUCTION DRAMA
> **"Where Every Bid Creates History."**

Full-stack real-time multiplayer IPL Player Auction simulation web application built with **React + TypeScript + Tailwind CSS + Framer Motion**, **Node.js + Express + Socket.IO**, and **Prisma ORM**.

---

## Asset Mapping (Provided Assets Preserved)
- `Website LOGO.png` → Copied verbatim to `client/public/assets/branding/Website LOGO.png` (original untouched in project root). Used across the Cinematic Intro Scene 1, Login Screen, Navbar header, and Lobby hero.
- `Team LOGO.png` → Copied verbatim to `client/public/assets/branding/Team LOGO.png` (original untouched in project root). Used in Cinematic Intro Scene 2.
- **10 Individual Franchise Logos** (`client/public/assets/teams/*.png`): Extracted directly from the user-supplied `Team LOGO.png` composite banner (`CSK.png`, `DC.png`, `GT.png`, `KKR.png`, `LSG.png`, `MI.png`, `PBKS.png`, `RR.png`, `RCB.png`, `SRH.png`).
  - *Note:* Because `Team LOGO.png` is a composite collage without standalone individual files, `CSK` has a minor right-edge crop and `RCB`/`RR` had minor adjacent-logo overlaps in the source collage; all 10 logos remain 100% sourced from the provided `Team LOGO.png`.

---

## Environment Variables
Copy `.env.example` to `.env` in `E:\Projects\ipl\.env`:

| Variable | Purpose |
| :--- | :--- |
| `PORT` | Backend HTTP + Socket.IO port (`4000` default) |
| `CLIENT_URL` | Frontend origin (`http://localhost:5173` in dev) |
| `SERVER_URL` | Backend origin (`http://localhost:4000`) |
| `JWT_SECRET` | Secret key for signing HTTP-only & bearer session JWTs |
| `DATABASE_URL` | SQLite (`file:./dev.db`) locally, or PostgreSQL connection string in production |
| `GOOGLE_CLIENT_ID` | Google Cloud OAuth 2.0 Web Client ID (enables "Continue with Google") |
| `GOOGLE_CLIENT_SECRET` | Google Cloud OAuth 2.0 Web Client Secret |
| `GOOGLE_CALLBACK_URL` | `http://localhost:4000/api/auth/google/callback` |
| `ADMIN_EMAILS` | Comma-separated emails granted player DB import/edit permissions |

---

## Database Setup
1. **Local Development (SQLite — zero external server required):**
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
2. **Production PostgreSQL:**
   - Replace `server/prisma/schema.prisma` with `server/prisma/schema.postgres.prisma` (sets `provider = "postgresql"`).
   - Set `DATABASE_URL="postgresql://user:pass@host:5432/auction_drama?schema=public"` in `.env`.
   - Run `npm run db:generate && npm run db:push && npm run db:seed`.

---

## Google OAuth Setup
1. Open [Google Cloud Console Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** (Web application).
3. Add Authorized Redirect URI: `http://localhost:4000/api/auth/google/callback` (and your production domain callback URL).
4. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env` and restart the server.
5. Guest login (`Continue as Guest`) works out of the box without OAuth credentials.

---

## Running Locally
```bash
npm run setup   # installs root, server, client dependencies + generates, pushes & seeds DB
npm run dev     # runs Express+Socket.IO (:4000) and Vite React client (:5173) concurrently
```
Open `http://localhost:5173` in your browser.

---

## Production Deployment

### Option 1: Deploy to Render (1-Click Blueprint)
This repository includes a ready-to-use `render.yaml` Blueprint configuring:
- **Render PostgreSQL** (`auction-drama-db`)
- **Node Web Service** (`ycs-auction-drama`) running `npm run render:build` and `npm run render:start`

Steps:
1. Push your repo to GitHub (`https://github.com/yashas-cmd-spec/auction-drama`).
2. In the [Render Dashboard](https://dashboard.render.com/), click **New + → Blueprint**.
3. Connect `yashas-cmd-spec/auction-drama` and click **Apply**.
4. Render automatically provisions PostgreSQL, switches Prisma to PostgreSQL (`schema.postgres.prisma`), generates & pushes the schema, seeds the 10 teams & all seasons (including the 282-player Official Mini Auction register), builds the React frontend + Express/Socket.IO server, and serves everything on HTTPS.
5. *(Optional for Google Sign-In)* Add your Render callback URL (`https://<your-render-service>.onrender.com/api/auth/google/callback`) to Google Cloud Console, and set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in Render's **Environment** tab.

### Option 2: Self-Hosted Build
```bash
npm run build   # compiles server TypeScript to server/dist and bundles client to client/dist
npm run start   # serves API, Socket.IO, and static client/dist from port 4000
```
