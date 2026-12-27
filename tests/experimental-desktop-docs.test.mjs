import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const guide = fs.readFileSync(
  new URL("../docs/EXPERIMENTAL_CODEX_DESKTOP.md", import.meta.url),
  "utf8"
);
const compatibility = fs.readFileSync(
  new URL("../COMPATIBILITY.md", import.meta.url),
  "utf8"
);

test("experimental Desktop guide uses package activation without terminating Codex", () => {
  assert.match(guide, /Get-AppxPackage -Name "OpenAI\.Codex"/);
  assert.match(guide, /IApplicationActivationManager/);
  assert.match(guide, /\[PreserveSig\][\s\S]*ActivateApplication/);
  assert.match(guide, /--remote-debugging-address=127\.0\.0\.1/);
  assert.match(guide, /--remote-debugging-port=4248/);
  assert.doesNotMatch(guide, /Stop-Process|taskkill(?:\.exe)?/i);
  assert.doesNotMatch(guide, /discovers its executable|pauses and asks you to exit/i);
});

test("experimental Desktop documentation records current fixtures without claiming stable support", () => {
  assert.match(guide, /26\.1103\.4239\.0/);
  assert.match(guide, /26\.1023/);
  assert.match(guide, /numeric\s+webpack runtime/i);
  assert.match(guide, /replacement STOP\s+control/);
  assert.match(guide, /tested snapshot,\s+not a compatibility guarantee/i);
  assert.match(compatibility, /26\.1103\.4239\.0/);
  assert.match(compatibility, /Retest after every update/i);
});

test("packaged startup leaves PowerShell PID alone and checks the listener before discovery", () => {
  assert.doesNotMatch(guide, /\$pid\s*=/i);
  assert.match(guide, /\$codexProcessId = \[CodexPackageActivation\]/);
  assert.match(guide, /GetFileNameWithoutExtension\(\$app\.Executable\)/);
  assert.ok(guide.indexOf("Port 4248 is in use") > 0);
  assert.ok(guide.indexOf("Port 4248 is in use") < guide.indexOf("[CodexPackageActivation]::Start"));
  assert.match(guide, /LocalAddress -ne "127\.0\.0\.1"[\s\S]*owner\.Path[\s\S]*Invoke-RestMethod/);
  assert.doesNotMatch(guide, /Select-Object title, url, webSocketDebuggerUrl/);
});
