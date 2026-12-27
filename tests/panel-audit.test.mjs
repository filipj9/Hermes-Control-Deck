import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../scripts/audit-panel.mjs", import.meta.url));

test("audit checks the enabled surface and partial errors even on HTTP 200", async t => {
  const token = randomBytes(32).toString("hex");
  let surface = "cli";
  let ready = false;
  let partial = false;
  const server = http.createServer((request, response) => {
    const body = { items: [], errors: [] };
    if (request.headers.authorization !== "Bearer " + token) response.statusCode = 401;
    if (request.url === "/healthz") {
      Object.assign(body, { name: "Hermes Control", ok: true, codex: { enabled: true, surface } });
    }
    if (request.url === "/api/runtimes?refresh=1") {
      const desktop = { connected: true, micro: { ready } };
      body.items.push({ source: "codex", ok: true, details: { surfaces: { desktop } } });
    }
    if (partial && request.url === "/api/conversations") body.errors.push({ source: "codex" });
    response.end(JSON.stringify(body));
  });
  server.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const env = {
    ...process.env,
    CONTROL_BASE_URL: "http://127.0.0.1:" + server.address().port,
    CONTROL_AUTH_TOKEN: token
  };
  const run = () => promisify(execFile)(process.execPath, [audit], { env, windowsHide: true });
  assert.match((await run()).stdout, /PASS runtimes/);
  surface = "desktop";
  await assert.rejects(run, e => e.code === 1 && e.stdout.includes("Micro unverified"));
  ready = true;
  const { stdout } = await run();
  assert.match(stdout, /Micro ready/);
  assert.equal(stdout.includes(token), false);
  partial = true;
  await assert.rejects(run, e => e.code === 1 && e.stdout.includes("FAIL sessions"));
});
