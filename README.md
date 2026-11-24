# IronWill Mobile 1.1

IronWill is an AI assistant for achieving almost any goal. This version adds a first-launch language picker, complete RU/EN/HY UI localization, a real settings area, light/dark/system appearance, a custom accent-color slider, notification controls, and an optional Home Assistant based on GPS geofencing.

## Important GPS note
Background geofencing requires a development build/native build; Expo Go has limitations for background location. On Android, background location permissions and foreground-service configuration are required. The app schedules a local reminder when you leave the configured home region and cancels the reminder when you return.

The "AI call" option is intentionally labeled as coming soon: a true automatic phone call needs a separate voice/telephony backend and user consent. The current MVP uses native notifications.

## Run

```bash
npm ci
npx expo-doctor
npx expo start --clear
```

For the GPS feature, use a development build:

```bash
npx expo install expo-dev-client
npx expo run:android
```

## Daily planning and local storage

Today generates a plan on the first open of a new local day. **Create today's plan** also lets you regenerate it. Tasks completed today and the task in an active quick session keep their slots. Profile shows replaced and past unfinished tasks with their original dates.

The scheduler places tasks in proposal order. It avoids school, work, training, sleep, and retained tasks. A single-time commitment reserves that minute. Overnight ranges span midnight and equal endpoints reserve the whole day. Tasks that cannot fit before midnight stay visible with an unscheduled label.

Coach lets you save or forget individual exchanges and choose a coaching style. Subsequent replies use that preference and the eight most recent saved exchanges. Saved study decks retain their questions and answers. Open a card in a saved deck and choose **Remembered** or **Practice again** to track learning. Task quizzes resume at the last saved question.

SQLite stores task records, app progress, focus deadlines and indexed activity events. The first successful startup imports the previous app state in a transaction. Existing decks and settings continue to use their original storage keys. The focus timer checks its deadline on launch and foregrounding and credits an expired session once.

## AI service setup for the developer

IronWill obtains a short-lived guest session automatically when someone uses an AI feature. The backend calls Groq or Gemini using the app operator’s provider key. Goal setup and Settings require no AI credentials, and onboarding saves the goal even when AI is unavailable.

### Expo Go on a phone

1. Install Node 24, run `npm ci` and `npm ci --prefix server` in the project root, and install `cloudflared`. On Windows, use `winget install --id Cloudflare.cloudflared --exact`.
2. Copy `server/.env.example` to `server/.env` if the latter is missing. Set `GROQ_API_KEY` or `GEMINI_API_KEY` there to a fresh provider key.
3. Run `npm run ai:phone` from the project root. It starts the proxy on loopback, tunnels that service over HTTPS, and starts Expo with the tunnel origin. Scan the Expo QR code from the same network and leave the terminal running. Each new run configures the new address automatically. [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)

### Released app

Run `npm ci` and `npm start` in `server/` behind an HTTPS reverse proxy. Set the provider key and `AI_GUEST_ACCESS=true` in the server environment. Set `EXPO_PUBLIC_AI_PROXY_URL` to that HTTPS origin when building the app. For a web client on another origin, set `ALLOWED_ORIGINS` on the proxy.

Guest access is opt-in on the standalone server. Sessions expire after an hour. The proxy limits new sessions by connection address and limits guest AI calls to 20 per session per minute, 30 per minute across sessions, and 500 per UTC day per running server process. Restarting the server resets in-memory limits and sessions. Configure the provider account’s spending limits for a production deployment. Existing explicitly configured device tokens remain valid for older clients.

Serve web exports over HTTPS with the SQLite worker and its WebAssembly asset. Configure the hosting headers `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` for cross-origin isolation.


### Credential audit

Earlier revisions included a public Expo provider key in `.env` and a credential-like value in `api.txt`. Revoke or rotate both at their issuers before deployment. Previous commits and distributed builds may contain copies. Keep replacement provider credentials in the server environment.

### Verification

Install the app and server dependencies, then run

```powershell
npx tsc --noEmit
node --experimental-test-module-mocks --test tests/*.test.mjs
```
