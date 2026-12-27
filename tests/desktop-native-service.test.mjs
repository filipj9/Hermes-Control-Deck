import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";

import {
  buildRuntimeOverrideExpression,
  CodexDesktopBridge
} from "../apps/server/src/experimental/codex-desktop/CodexDesktopBridge.mjs";

const gateName = "3207467860";

class DispatchHarness extends CodexDesktopBridge {
  constructor(context) {
    super({ desktopCdpPort: 4248 });
    this.context = context;
  }

  async ensureConnected() {}

  async evaluate(expression) {
    return vm.runInNewContext(expression.replaceAll("import(", "globalThis.__mockImport("), this.context);
  }
}

function nativeServiceHarness({
  home,
  wrapped = false,
  ambiguous = false,
  wrongSource = false,
  duplicateInsert = false,
  duplicateBridge = false,
  runnerAvailable = true,
  composerAvailable = true
} = {}) {
  const assetUrl = "app://-/assets/async/native-service-synthetic.js";
  const commandCalls = [];
  const inserted = [];
  const client = {
    overrideAdapter: {},
    _memoCache: {},
    $emt() {},
    checkGate(name) {
      return this.overrideAdapter.getGateOverride?.({ name, value: false })?.value ?? false;
    }
  };
  const service = {
    subscribeDevice() {},
    subscribeInput() {},
    async getState() {
      return { status: "not-detected", transport: null, model: null };
    },
    async ownsPrimaryWindow() {
      return true;
    }
  };
  const commandRunner = (command, source) => {
    commandCalls.push([command, source]);
    return true;
  };
  const composerInserter = (text) => inserted.push(text);
  function nativeBridgeFactory(_module, _exports, require) {
    const commands = require("nativeCommands");
    const services = require("nativeServices");
    const composer = require("nativeComposer");
    function CodexMicroBridge() {
      return services.appServices.codexMicro;
    }
    services.appServices.codexMicro.subscribeDevice;
    services.appServices.codexMicro.subscribeInput;
    (0, commands.d1)("composer.submit", "codex_micro_hid");
    (0, commands.d1)("composer.submit", "codex_micro_joystick");
    const action = { type: "composer-text", text: "" };
    if (action.type === "composer-text") return void (0, composer.o)(action.text);
    return CodexMicroBridge;
  }
  if (wrapped) {
    nativeBridgeFactory.toString = () => [
      'const commands = require("nativeCommands"), composer = require("nativeComposer"), services = require("nativeServices"), alt = require("other");',
      'function CodexMicroBridge(){return services.appServices.codexMicro} subscribeDevice subscribeInput codex_micro_joystick',
      'alt.voice("composer.startVoiceMode","codex_micro_hid");',
      'function execute(store,cmd,src){return store.get({enabled:true})&&commands.d1(cmd,' + (wrongSource ? 'store' : 'src') + ')}',
      'switch(a.type){case"command":execute(state,a.command,"codex_micro_hid");break;case"composer-text":return void composer.o(a.text)}',
      duplicateInsert ? 'case"composer-text":return void alt.run(a.text)' : '',
      ambiguous ? 'function other(s,k,v){return s&&alt.run(k,v)}other(store,a.command,"codex_micro_hid");' : ''
    ].join(" ");
  }
  const factories = { nativeBridge: nativeBridgeFactory };
  if (duplicateBridge) factories.nativeBridgeDuplicate = nativeBridgeFactory;
  function runtime(moduleId) {
    return runtime.c[moduleId]?.exports;
  }
  runtime.m = factories;
  runtime.c = {
    other: { exports: { voice: () => assert.fail("voice"), run: () => assert.fail("ambiguous") } },
    nativeBridge: { exports: {} },
    nativeCommands: { exports: { d1: runnerAvailable ? commandRunner : undefined } },
    nativeServices: { exports: { appServices: { codexMicro: service } } },
    nativeComposer: { exports: { o: composerAvailable ? composerInserter : undefined } }
  };
  runtime.e = async () => {};
  let activeElement = null;
  const composer = {
    disabled: false,
    getAttribute() { return null; },
    getBoundingClientRect() { return { width: 400, height: 80 }; },
    focus() { activeElement = this; },
    closest(selector) { return selector.includes("home") && !home?.wrongForm ? {} : null; },
    cloneNode() { return {textContent:home?.text || "",querySelectorAll:()=>[]}; }
  };
  const composerRoot = {
    disabled: false,
    getAttribute() { return null; },
    getBoundingClientRect() { return { width: 400, height: 100 }; },
    querySelectorAll() { return [composer]; }
  };
  const marker = {
    parentElement: composerRoot,
    closest() { return composerRoot; },
    getBoundingClientRect() { return { width: 400, height: 20 }; }
  };
  const context = {
    globalThis: undefined,
    __STATSIG__: { firstInstance: client, instances: {} },
    document: {
      get activeElement() { return activeElement; },
      querySelector() { return home?.sidebar ? {} : null; },
      querySelectorAll(selector) {
        if (selector.includes("link[href]") || selector.includes("script[src]")) return [{ src: assetUrl }];
        if (selector.includes("data-above-composer-conversation-id")) return !home || home.thread ? [marker] : [];
        if (home && selector.includes("data-codex-composer")) return home.multiple ? [composer, composer] : [composer];
        return [];
      }
    },
    performance: { getEntriesByType() { return []; } },
    __mockImport: async (url) => url === assetUrl ? { __webpack_require__: runtime } : {},
    Map,
    Set,
    Proxy,
    Reflect,
    Object,
    Boolean,
    URL,
    getComputedStyle() { return { display: "block", visibility: "visible" }; }
  };
  context.globalThis = context;
  const bridge = new DispatchHarness(context);
  return {
    bridge,
    client,
    commandCalls,
    inserted,
    runRuntime: () => bridge.evaluate(buildRuntimeOverrideExpression())
  };
}

test("26.1209 native Codex Micro service is ready without the removed event bus", async () => {
  const lab = nativeServiceHarness();
  const result = await lab.runRuntime();

  assert.equal(result.ready, true);
  assert.equal(result.mechanism, "webpack-native-service");
  assert.equal(result.nativeService, true);
  assert.equal(result.nativeEventBus, false);
  assert.equal(result.commandRunner, true);
  assert.equal(result.deviceStatus, "not-detected");
  assert.equal(result.ownsPrimaryWindow, true);
  assert.equal(lab.client.overrideAdapter.__hermesControlGate, gateName);
});

test("26.1209 native Codex Micro service fails closed when bridge discovery is ambiguous", async () => {
  const lab = nativeServiceHarness({ duplicateBridge: true });
  const result = await lab.runRuntime();

  assert.equal(result.ready, false);
  assert.equal(result.reason, "micro-webpack-native-service-ambiguous");
  assert.deepEqual(lab.commandCalls, []);
});

test("26.1209 native Codex Micro service fails closed without one command runner", async () => {
  const lab = nativeServiceHarness({ runnerAvailable: false });
  const result = await lab.runRuntime();

  assert.equal(result.ready, false);
  assert.equal(result.reason, "micro-webpack-command-runner-unavailable");
});

test("26.1209 composer insertion uses the native Micro module contract", async () => {
  const lab = nativeServiceHarness();
  const result = await lab.bridge.dispatchHostMessage({
    type: "codex-micro-insert-composer-text",
    text: "native service prompt"
  });

  assert.equal(result.ok, true);
  assert.equal(result.mechanism, "webpack-native-service-composer");
  assert.deepEqual(lab.inserted, ["native service prompt"]);
});

test("26.1209 composer insertion fails closed without one native inserter", async () => {
  const lab = nativeServiceHarness({ composerAvailable: false });

  await assert.rejects(
    lab.bridge.dispatchHostMessage({
      type: "codex-micro-insert-composer-text",
      text: "must not be inserted"
    }),
    /native event bus is unavailable/i
  );
  assert.deepEqual(lab.inserted, []);
});

test("26.1209 CODEX and NEW use the native Micro command runner", async () => {
  const lab = nativeServiceHarness();
  lab.bridge.enableMicroRuntime = async () => ({ ready: true });

  const submit = await lab.bridge.runKeycap("CODEX");
  const create = await lab.bridge.runKeycap("NEW");

  assert.equal(submit.mechanism, "webpack-native-service-command-runner");
  assert.equal(create.mechanism, "webpack-native-service-command-runner");
  assert.deepEqual(lab.commandCalls, [
    ["composer.submit", "codex_micro_hid"],
    ["newTask", "codex_micro_hid"]
  ]);
});

test("26.1209 unknown legacy keycaps fail closed on the native service path", async () => {
  const lab = nativeServiceHarness();
  lab.bridge.enableMicroRuntime = async () => ({ ready: true });

  await assert.rejects(
    lab.bridge.runKeycap("APPR"),
    /keycap is unavailable/i
  );
  assert.deepEqual(lab.commandCalls, []);
});


test("26.1218 resolves wrapped HID and direct member insertion, never the voice shortcut", async () => {
  const lab = nativeServiceHarness({ wrapped: true });
  assert.equal((await lab.runRuntime()).ready, true);
  await lab.bridge.dispatchHostMessage({ type: "codex-micro-insert-composer-text", text: "test input" });
  assert.deepEqual(lab.inserted, ["test input"]);
  await lab.bridge.runKeycap("CODEX");
  await lab.bridge.runKeycap("NEW");
  assert.deepEqual(lab.commandCalls, [["composer.submit", "codex_micro_hid"], ["newTask", "codex_micro_hid"]]);
});

for (const [option, reason] of [["ambiguous", "ambiguous"], ["wrongSource", "unavailable"], ["missing", "unavailable"]]) {
  test("26.1218 refuses " + option + " wrapped command runner", async () => {
    const lab = nativeServiceHarness({ wrapped: true, [option]: true, runnerAvailable: option !== "missing" });
    const check = await lab.runRuntime();
    assert.equal(check.ready, false);
    assert.equal(check.reason, "micro-webpack-command-runner-" + reason);
    await assert.rejects(() => lab.bridge.runKeycap("NEW"), /micro-webpack-command-runner-(ambiguous|unavailable)/);
    assert.deepEqual(lab.commandCalls, []);
  });
}

for (const options of [{ duplicateInsert: true }, { composerAvailable: false }]) {
  test("26.1218 refuses unsafe native insert " + JSON.stringify(options), async () => {
    const lab = nativeServiceHarness({ wrapped: true, ...options });
    await assert.rejects(() => lab.bridge.dispatchHostMessage({
      type: "codex-micro-insert-composer-text", text: "should not appear"
    }), /native event bus is unavailable/i);
    assert.deepEqual(lab.inserted, []);
  });
}

test("26.1218 sends a first message only from an explicitly requested empty home editor", async () => {
  const home = {};
  const lab = nativeServiceHarness({wrapped:true,home});
  await assert.rejects(() => lab.bridge.insertComposerText("unsolicited"));
  await lab.bridge.insertComposerText("first", {newComposer:true});
  assert.deepEqual(lab.inserted,["first"]);
  home.text = "first";
  await lab.bridge.runKeycap("CODEX", "first");
  assert.deepEqual(lab.commandCalls,[["composer.submit","codex_micro_hid"]]);
});

for (const state of ["thread","sidebar","wrongForm","multiple","text"]) {
  test("26.1218 refuses home insertion and submission for " + state, async () => {
    const home = {[state]:state === "text" ? "unrelated draft" : true};
    const lab = nativeServiceHarness({wrapped:true,home});
    await assert.rejects(() => lab.bridge.insertComposerText("first", {newComposer:true}));
    if (state !== "text") home.text = "first";
    await assert.rejects(() => lab.bridge.runKeycap("CODEX","first"), /changed before SEND/);
    assert.deepEqual(lab.inserted,[]);
    assert.deepEqual(lab.commandCalls,[]);
  });
}

test("an existing conversation cannot receive the first prompt of a blank draft", async () => {
  const lab = nativeServiceHarness({wrapped:true,home:{}});
  lab.bridge.snapshot = async () => ({ activeThreadKey: "foreign-thread", working:false });
  await assert.rejects(() => lab.bridge.sendPrompt("secret", {newComposer:true}), /no longer active/);
  assert.deepEqual(lab.inserted, []);
  assert.deepEqual(lab.commandCalls, []);
});

test("first SEND waits for the real conversation ID even when Desktop displays a temporary task first", async () => {
  const lab = nativeServiceHarness({wrapped:true,home:{}});
  const snapshots = [
    {conversations:[]},
    {activeThreadKey:"client-new-thread:temporary",working:true},
    {activeThreadKey:"permanent",working:true}
  ];
  lab.bridge.snapshot = async () => snapshots.shift();
  lab.bridge.waitForComposerText = async () => true;
  lab.bridge.submitComposer = async () => {};
  const result = await lab.bridge.sendPrompt("initial", {newComposer:true});
  assert.equal(result.activeThreadKey, "permanent");
  assert.deepEqual(lab.inserted,["initial"]);
});


function fakeControl(attributes = {}) {
  return {
    attributes,
    disabled: false,
    textContent: attributes.text || "",
    clicks: 0,
    getAttribute(name) {
      return this.attributes[name] ?? null;
    },
    getBoundingClientRect() {
      return { left: 10, top: 10, width: 100, height: 40 };
    },
    click() {
      this.clicks += 1;
    }
  };
}

class ApprovalControlHarness extends CodexDesktopBridge {
  constructor(controls) {
    super({ desktopCdpPort: 4248 });
    this.controls = controls;
    this.points = [];
    this.keycaps = [];
  }

  async ensureConnected() {}

  async evaluate(expression) {
    return vm.runInNewContext(expression, {
      document: { querySelectorAll: () => this.controls },
      getComputedStyle: () => ({ display: "block", visibility: "visible" })
    });
  }

  async clickPoint(x, y) {
    this.points.push({ x, y });
  }

  async runKeycap(keycap) {
    this.keycaps.push(keycap);
  }
}

test("26.1218 scopes both decisions to the approval card, ignoring surrounding dismiss buttons", async () => {
  const box = {};
  const pair = ["OdmówEsc", "Zezwól raz⏎"].map((text) => ({
    ...fakeControl({ text }), closest: (selector) => selector === "[data-codex-approval-surface]" ? box : null
  }));
  const bridge = new ApprovalControlHarness([fakeControl({ "aria-label": "Odrzuć" }), ...pair, fakeControl({ text: "Allow" })]);
  assert.equal((await bridge.resolveApprovalDecision("reject")).control, "OdmówEsc");
  assert.equal((await bridge.resolveApprovalDecision("approve")).control, "Zezwól raz⏎");
  assert.equal(bridge.points.length, 2);
  assert.deepEqual(bridge.keycaps, []);
});

for (const state of ["two cards", "two matching buttons", "missing action"]) {
  test("26.1218 fails closed when the approval card has " + state, async () => {
    const box = {}, other = {};
    const controls = [
      { ...fakeControl({ text: "Allow" }), closest: () => box },
      { ...fakeControl({ text: state === "missing action" ? "Options" : "Deny" }), closest: () => box },
      fakeControl({ text: "Deny" })
    ];
    if (state !== "missing action") controls.push({ ...fakeControl({ text: "Deny" }), closest: () => state === "two cards" ? other : box });
    const bridge = new ApprovalControlHarness(controls);
    await assert.rejects(() => bridge.resolveApprovalDecision("reject"), /unique action/);
    assert.deepEqual(bridge.points, []);
    assert.deepEqual(bridge.keycaps, []);
  });
}
