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

## AI proxy setup

Use Node 24 for the server and regression tests. From the server directory on Windows, run

```powershell
npm ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

In `server/.env` set `GROQ_API_KEY` or `GEMINI_API_KEY` to a fresh provider key. Set `AI_ACCESS_TOKENS` to a comma-separated list of independently issued device tokens, each at least 32 characters long. The command above generates one token. Start the proxy with `npm start`. Removing a token from the list and restarting revokes that device's access.

The proxy listens on loopback by default. Terminate HTTPS on a reverse proxy in front of it. For browser clients, list the allowed app origins in `ALLOWED_ORIGINS`. In the project root, copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_AI_PROXY_URL` to the HTTPS proxy origin. Restart Expo or rebuild after changing the URL. A development client on the same host can use an HTTP loopback URL.

Enter the issued device token in goal setup or Settings and tap **Connect**. Native builds store it in the OS credential store. Web sessions keep it in memory until reload. Rebuild native development clients to include SQLite and SecureStore. Serve web exports over HTTPS with the SQLite worker and its WebAssembly asset. Configure the hosting headers `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` for cross-origin isolation.

### Credential audit

Earlier revisions included a public Expo provider key in `.env` and a credential-like value in `api.txt`. Revoke or rotate both at their issuers before deployment. Previous commits and distributed builds may contain copies. Keep replacement provider credentials in the server environment.

### Verification

Install the app and server dependencies, then run

```powershell
npx tsc --noEmit
node --experimental-test-module-mocks --test tests/*.test.mjs
```
