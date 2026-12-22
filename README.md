<<<<<<< HEAD
# IronWill Mobile 1.1

IronWill is an AI assistant for achieving almost any goal. This version adds a first-launch language picker, complete RU/EN/HY UI localization, a real settings area, light/dark/system appearance, a custom accent-color slider, notification controls, and an optional Home Assistant based on GPS geofencing.

## Important GPS note
Background geofencing requires a development build/native build; Expo Go has limitations for background location. On Android, background location permissions and foreground-service configuration are required. The app schedules a local reminder when you leave the configured home region and cancels the reminder when you return.

The "AI call" option is intentionally labeled as coming soon: a true automatic phone call needs a separate voice/telephony backend and user consent. The current MVP uses native notifications.

The optional daily AI goal reminder is a repeating local notification, not a phone call. Enable it in Settings, choose a return-home time, and allow notifications. IronWill asks the AI server to generate a short message from the current goal and daily plan, then schedules it locally to repeat at that time.

## Run

```bash
npm install
npx expo-doctor
npx expo start --clear
```

For the GPS feature, use a development build:

```bash
npx expo install expo-dev-client
npx expo run:android
```

Set `extra.apiUrl` in `app.json` (or `EXPO_PUBLIC_API_URL` at build time) to the reachable AI server URL. Use HTTPS for deployed iOS builds.

## AI server

```bash
cd server
npm install
copy .env.example .env
node index.mjs
```

Set `GEMINI_API_KEY` in `server/.env`; keep the provider key only on the server. The daily AI reminder requires the updated server's `/ai` endpoint to be deployed and reachable from the app. A true automatic phone call still requires a separate voice/telephony provider.
=======
# IronWill Mobile 1.1

IronWill is an AI assistant for achieving almost any goal. This version adds a first-launch language picker, complete RU/EN/HY UI localization, a real settings area, light/dark/system appearance, a custom accent-color slider, notification controls, and an optional Home Assistant based on GPS geofencing.

## Important GPS note
Background geofencing requires a development build/native build; Expo Go has limitations for background location. On Android, background location permissions and foreground-service configuration are required. The app schedules a local reminder when you leave the configured home region and cancels the reminder when you return.

The "AI call" option is intentionally labeled as coming soon: a true automatic phone call needs a separate voice/telephony backend and user consent. The current MVP uses native notifications.

The optional daily AI goal reminder is a repeating local notification, not a phone call. Enable it in Settings, choose a return-home time, and allow notifications. IronWill asks the AI server to generate a short message from the current goal and daily plan, then schedules it locally to repeat at that time.

## Run

```bash
npm install
npx expo-doctor
npx expo start --clear
```

For the GPS feature, use a development build:

```bash
npx expo install expo-dev-client
npx expo run:android
```

Set `extra.apiUrl` in `app.json` (or `EXPO_PUBLIC_API_URL` at build time) to the reachable AI server URL. Use HTTPS for deployed iOS builds.

## AI server

```bash
cd server
npm install
copy .env.example .env
node index.mjs
```

Set `GEMINI_API_KEY` in `server/.env`; keep the provider key only on the server. The daily AI reminder requires the updated server's `/ai` endpoint to be deployed and reachable from the app. A true automatic phone call still requires a separate voice/telephony provider.
>>>>>>> 7cddf7178326d35c069e38ac9dbf175c7f414126
