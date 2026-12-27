import assert from "node:assert/strict";
import process from "node:process";
import test from "node:test";
import { CodexCliClient } from "../apps/server/src/adapters/codex/CodexCliClient.mjs";

function createConfig() {
  return {
    executable: process.execPath,
    workdir: process.cwd(),
    sandbox: "workspace-write",
    approvalPolicy: "on-request",
    profile: "default",
    model: "",
    runTimeoutMs: 1000
  };
}

test("Codex CLI arguments use stdin JSON execution and never launch an app surface", () => {
  const client = new CodexCliClient(createConfig());
  const threadId = "20000000-0000-4000-8000-000000000001";
  assert.throws(() => client.buildArgs({resumeLast:true}), /thread ID/);
  const args = client.buildArgs({ resumeLast:true, threadId });

  assert.deepEqual(args.slice(-6), ["exec", "resume", threadId, "--json", "--skip-git-repo-check", "-"]);
  assert.ok(args.includes("--sandbox"));
  assert.ok(!args.includes("app"));
  assert.ok(!args.some((arg) => String(arg).toLowerCase().includes("cdp")));
});

test("Codex CLI runtime discovery reports an absolute executable and existing workdir", async () => {
  const client = new CodexCliClient(createConfig());
  const runtime = await client.describeRuntime();

  assert.equal(runtime.available, true);
  assert.equal(runtime.workdirExists, true);
  assert.match(runtime.executable, /^(?:node|nodejs)(?:\.exe)?$/i);
  assert.match(runtime.version, /\d+\.\d+/);
});
