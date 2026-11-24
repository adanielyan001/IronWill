import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { once } from "node:events";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { createApp } from "./index.mjs";

async function run() {
  if (!process.env.GROQ_API_KEY?.trim() && !process.env.GEMINI_API_KEY?.trim()) {
    throw new Error("Developer setup: set GROQ_API_KEY or GEMINI_API_KEY in server/.env, then run npm run ai:phone.");
  }
  const server = createApp({ ...process.env, AI_GUEST_ACCESS: "true" }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const local = "http://127.0.0.1:" + server.address().port;
  const { GROQ_API_KEY, GEMINI_API_KEY, AI_ACCESS_TOKENS, ...env } = process.env;
  const installed = resolve(process.env["ProgramFiles(x86)"] ?? "", "cloudflared", "cloudflared.exe");
  const binary = process.platform === "win32" && existsSync(installed) ? installed : "cloudflared";
  const tunnel = spawn(binary, ["tunnel", "--url", local], { stdio: ["ignore", "pipe", "pipe"], windowsHide: true, env });
  let expo;
  let stopping = false;
  const stop = () => {
    stopping = true;
    if (expo && expo.exitCode === null) expo.kill();
    if (tunnel.exitCode === null) tunnel.kill();
    server.close();
    server.closeAllConnections();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  function onLine(line) {
    console.log(line);
    const address = line.match(/\|\s*(https:\/\/[a-z0-9-]+\.trycloudflare\.com)\s*\|/i)?.[1];
    if (!address || expo || stopping) return;
    expo = spawn(process.execPath, ["node_modules/expo/bin/cli", "start", "--go"], {
      stdio: "inherit", env: { ...env, EXPO_PUBLIC_AI_PROXY_URL: address },
    });
    expo.once("error", error => { console.error(error.message); process.exitCode = 1; stop(); });
    expo.once("exit", code => { if (!stopping && code) process.exitCode = code; stop(); });
  }
  for (const stream of [tunnel.stdout, tunnel.stderr]) createInterface({ input: stream }).on("line", onLine);
  try {
    const [status] = await once(tunnel, "close");
    if (!stopping) throw new Error("The AI tunnel closed (exit " + status + "). Restart npm run ai:phone.");
  } catch (error) {
    if (error.code === "ENOENT") throw new Error("Install cloudflared first. On Windows use winget install --id Cloudflare.cloudflared --exact.");
    throw error;
  } finally {
    stop();
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
