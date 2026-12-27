import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../apps/server/src/infrastructure/config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const endpoint = process.env.CONTROL_BASE_URL;
const config = endpoint ? undefined : loadConfig(root);
const token = endpoint ? process.env.CONTROL_AUTH_TOKEN : config.server.authToken;
const base = new URL(endpoint || "http://127.0.0.1:" + config.server.port);
const local = ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname);

if (!token || token.length < 32 || base.username || base.password || base.pathname !== "/" || base.search || base.hash
  || !(base.protocol === "https:" || (local && base.protocol === "http:"))) {
  console.error("Supply the local control token and a loopback or HTTPS origin.");
  process.exitCode = 1;
} else {
  const checks = [
    ["health", "/healthz"],
    ["runtimes", "/api/runtimes?refresh=1"],
    ["agents", "/api/agents"],
    ["tasks", "/api/tasks"],
    ["sessions", "/api/conversations"],
    ["approvals", "/api/approvals"],
    ["events", "/api/events?limit=10&minutes=15"]
  ];
  let health;
  for (const [name, route] of checks) {
    try {
      const response = await fetch(new URL(route, base), {
        headers: { Authorization: "Bearer " + token },
        redirect: "error", signal: AbortSignal.timeout(15000)
      });
      const body = await response.json();
      let ok = response.ok && body.ok !== false && !body.errors?.length;
      if (name === "health") {
        health = body;
        ok = ok && body.ok === true && body.name === "Hermes Control";
      } else {
        ok = ok && Array.isArray(body.items);
      }
      if (name === "runtimes" && ok) {
        const enabled = ["codex", "hermes"].filter(key => health?.[key]?.enabled);
        ok = enabled.length > 0 && enabled.every(key => body.items.some(i => i.source === key && i.ok === true));
        const codex = body.items.find(i => i.source === "codex");
        if (health?.codex?.surface === "desktop" && health.codex.enabled) {
          const info = codex?.details?.surfaces?.desktop;
          ok = ok && Boolean(info?.connected && info?.micro?.ready);
          console.log("Desktop CDP " + (info?.connected ? "connected" : "offline")
            + " / Micro " + (info?.micro?.ready ? "ready" : "unverified"));
        }
      }
      console.log((ok ? "PASS " : "FAIL ") + name + " " + response.status);
      if (!ok) process.exitCode = 1;
    } catch {
      console.error("FAIL " + name + " — check the server, origin and response format.");
      process.exitCode = 1;
    }
  }
}
