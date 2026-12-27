import assert from "node:assert/strict";
import test from "node:test";
import { CodexDesktopBridge } from "../apps/server/src/experimental/codex-desktop/CodexDesktopBridge.mjs";

test("Desktop discovery stays on the loopback endpoint, including IPv6", async (t) => {
  const requests = [];
  class Socket {
    constructor() { assert.fail("unexpected connection"); }
  }
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    requests.push([url, opts.redirect]);
    return { ok:true, json:async () => [{
      type:"page", url:"app://-/index.html", webSocketDebuggerUrl:"ws://127.0.0.1:12345/devtools/page/other"
    }] };
  });
  const original = globalThis.WebSocket;
  globalThis.WebSocket = Socket;
  t.after(() => { if (original) globalThis.WebSocket = original; else delete globalThis.WebSocket; });
  const b = new CodexDesktopBridge({ desktopCdpHost:"::1", desktopCdpPort:4248 });
  await assert.rejects(b.connect(), /loopback renderer/);
  assert.deepEqual(requests, [["http://[::1]:4248/json/list", "error"]]);
  const remote = new CodexDesktopBridge({ desktopCdpHost:"example.invalid", desktopCdpPort:4248 });
  await assert.rejects(remote.connect(), /loopback host/);
  assert.equal(requests.length, 1);
});
