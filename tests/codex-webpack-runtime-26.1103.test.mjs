import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";

import {
  buildRuntimeOverrideExpression,
  CodexDesktopBridge
} from "../apps/server/src/experimental/codex-desktop/CodexDesktopBridge.mjs";

const runtimeUrl = "app://-/assets/webpack-runtime-synthetic.js";

class WebpackHarness extends CodexDesktopBridge {
  constructor(context) {
    super({ desktopCdpPort: 4248 });
    this.context = context;
  }

  async ensureConnected() {}

  async evaluate(expression) {
    return vm.runInNewContext(expression.replaceAll("import(", "globalThis.__mockImport("), this.context);
  }
}

function createRuntime({ handlers, moduleExports = new Map(), moduleFactories = {} }) {
  const cache = {
    nativeBus: { exports: { nativeBus: {
      handlers,
      dispatchHostMessage(message) {
        if (message.type === "codex-micro-window-ownership-changed") return;
        if (message.type === "codex-micro-device-state-changed") {
          handlers.set("codex-micro-hid-event", new Set([() => {}]));
          handlers.set("codex-micro-joystick-event", new Set([() => {}]));
          return;
        }
        for (const handler of handlers.get(message.type) ?? []) handler(message);
      }
    } } }
  };
  const runtime = (id) => {
    if (!moduleExports.has(id)) throw new Error(`Unknown synthetic webpack module: ${id}`);
    return moduleExports.get(id);
  };
  runtime.m = moduleFactories;
  runtime.c = cache;
  runtime.e = async () => {};
  return runtime;
}

function createContext(runtime, client) {
  const context = {
    globalThis: undefined,
    __STATSIG__: { firstInstance: client, instances: {} },
    document: { querySelectorAll() { return [{ href: runtimeUrl }]; } },
    performance: { getEntriesByType() { return []; } },
    __mockImport: async (url) => url === runtimeUrl ? { __webpack_require__: runtime } : {},
    Map,
    Set,
    Proxy,
    Reflect,
    Object,
    Boolean,
    Date,
    Promise,
    setTimeout
  };
  context.globalThis = context;
  return context;
}

test("26.1103 webpack runtime enables Micro through the native device event", async () => {
  const handlers = new Map([
    ["codex-micro-device-state-changed", new Set([() => {}])],
    ["codex-micro-window-ownership-changed", new Set([() => {}])]
  ]);
  const events = [];
  const runtime = createRuntime({
    handlers,
    moduleFactories: {
      detectionFactory() { return "codex-micro-has-ever-been-detected"; },
      microFactory() { return "codex-micro-hid-event codex-micro-device-state-changed codex_micro_hid"; }
    }
  });
  runtime.c.nativeBus.exports.nativeBus.dispatchHostMessage = function dispatchHostMessage(message) {
    events.push(message.type);
    if (message.type === "codex-micro-device-state-changed") {
      handlers.set("codex-micro-hid-event", new Set([() => {}]));
      handlers.set("codex-micro-joystick-event", new Set([() => {}]));
    }
  };
  const client = {
    overrideAdapter: {},
    _memoCache: {},
    updates: 0,
    $emt() { this.updates += 1; },
    checkGate(name) {
      return this.overrideAdapter.getGateOverride?.(name)?.value ?? false;
    }
  };
  const context = createContext(runtime, client);
  const result = await vm.runInNewContext(
    buildRuntimeOverrideExpression().replaceAll("import(", "globalThis.__mockImport("),
    context
  );

  assert.equal(result.ready, true);
  assert.equal(result.mechanism, "webpack-runtime");
  assert.equal(result.detected, true);
  assert.equal(result.hidHandlers, 1);
  assert.equal(result.joystickHandlers, 1);
  assert.equal(client.updates, 1);
  assert.deepEqual(events, [
    "codex-micro-window-ownership-changed",
    "codex-micro-device-state-changed"
  ]);
});

test("26.1103 webpack cache dispatches one exact native host message", async () => {
  const received = [];
  const handlers = new Map([
    ["codex-micro-insert-composer-text", new Set([(message) => received.push(message)])]
  ]);
  const runtime = createRuntime({ handlers });
  const context = createContext(runtime, { overrideAdapter: {} });
  const bridge = new WebpackHarness(context);
  const message = { type: "codex-micro-insert-composer-text", text: "synthetic" };

  const result = await bridge.dispatchHostMessage(message);

  assert.equal(result.ok, true);
  assert.equal(result.mechanism, "webpack-runtime");
  assert.equal(JSON.stringify(received), JSON.stringify([message]));
});

test("26.1103 webpack command runner follows the Micro wrapper dependency", async () => {
  const calls = [];
  const handlers = new Map([
    ["codex-micro-hid-event", new Set([() => {}])]
  ]);
  const moduleExports = new Map([
    ["layout", { O: [
      { id: "FAST", action: { type: "command", command: "composer.toggleFastMode" } },
      { id: "NEW", action: { type: "command", command: "newTask" } },
      { id: "CODEX", action: { type: "command", command: "composer.submit" } }
    ] }],
    ["commandModule", { d1(command, source) { calls.push([command, source]); return true; } }]
  ]);
  const moduleFactories = {
    layout(e,t,n){return[{id:"FAST"},{id:"NEW"},{id:"CODEX",action:{type:"command",command:"composer.submit"}}]},
    micro(e,t,n){var p=n("commandModule");function ef(e,t,n){return(0,p.d1)(t,n)};let s={type:"command",command:"composer.submit"};ef(store,s.command,"codex_micro_hid");return"codex-micro-hid-event codex-micro-device-state-changed"}
  };
  const runtime = createRuntime({ handlers, moduleExports, moduleFactories });
  runtime.c.layout = { exports: moduleExports.get("layout") };
  const context = createContext(runtime, { overrideAdapter: {} });
  const bridge = new WebpackHarness(context);
  bridge.enableMicroRuntime = async () => ({ ready: true });

  const result = await bridge.runKeycap("CODEX");

  assert.equal(
    JSON.stringify(result),
    JSON.stringify({ ok: true, action: "command", mechanism: "webpack-command-runner" })
  );
  assert.deepEqual(calls, [["composer.submit", "codex_micro_hid"]]);
});
