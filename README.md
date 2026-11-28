# Campus Buddy

Multi-college student productivity, smart timetable, campus events, lost & found hub, notifications, and Gemini AI study assistant platform.

## Architecture Overview

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide icons (`src/`).
- **Backend**: Express server (`server.ts`) serving Vite in development and static `dist/` assets in production, with Firebase ID token verification and server-side Gemini API integration (`/api/ai/study`).
- **Database & Auth**: Firebase Authentication (Google Sign-In) and Cloud Firestore with hardened collection security rules (`firestore.rules` & `firebase-blueprint.json`).
- **AI Engine**: `@google/genai` (`gemini-4-hydrogen`) invoked exclusively on the server via `GEMINI_API_KEY`.

## Setup Instructions

### 1. Local Development

```bash
npm install
npm run dev
```

The Express + Vite server listens on `http://localhost:3000`.

### 2. Environment Variables

Copy `.env.example` to `.env` and configure:

- `GEMINI_API_KEY`: Your Google Gemini API key (server-only; never expose in browser code).
- `APP_URL`: Public URL of the deployed service.
- `PORT`: Defaults to `3000`.

### 3. Firebase Configuration & Security Rules

1. Ensure `firebase-applet-config.json` is populated with your Firebase project configuration (`projectId`, `apiKey`, `authDomain`, `appId`, `firestoreDatabaseId`).
2. Enable **Google** authentication in Firebase Authentication.
3. Deploy `firestore.rules` to your Firestore database and verify with ESLint:

```bash
npx eslint firestore.rules
```

### 4. Production Build & Deployment

```bash
npm run build
npm run start
```

For GitHub + Vercel/Cloud Run deployments:
- Set `GEMINI_API_KEY` and `APP_URL` in your hosting provider's Secrets / Environment Variables panel.
- Run `npm run build` as the build command and `npm run start` (`node server.ts`) as the start command.
