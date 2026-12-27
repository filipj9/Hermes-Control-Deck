# Experimental Codex Desktop Add-on

Recent hardening keeps terminal JSONL state authoritative, binds RUN and
reasoning to the explicitly selected session, validates the current reasoning
slider and model, and rejects ambiguous Micro keycaps or command runners. These
protections do not make the renderer contract stable; repeat physical E2E
checks after every Codex Desktop update. See
`CODEX_UPDATE_HARDENING.md` and `PATCH_05_EXPERIMENTAL_DESKTOP.md`.

The current compatibility follow-up reflects full guarded checks through Codex
Desktop MSIX `26.1103.4239.0` (app version `26.1103.32239`). It uses the
registered `CODEX` / `composer.submit` command path, supports split
`app-initial` / `app-shared`, inline Micro persistence, and the later numeric
webpack runtime, and keeps synthetic fixture coverage for the 26.930, 26.1007,
26.1016, 26.1023, and 26.1103 renderer shapes. Treat this as a tested snapshot,
not a compatibility guarantee.

Later Store packages may place renderer files in a separate `webview.asar`.
Read-only marker discovery in such a package is useful diagnosis, but does not
replace a guarded physical session, prompt, STOP, approval, and reasoning test.

Background lifecycle correlation also reads the requested thread instead of
assuming that the newest session is the controlled one. This preserves RUN,
STOP, approval deny/allow, and terminal state while another conversation is
selected.

STOP uses a native CDP mouse click on one unambiguous visible control. It waits
for asynchronous prompt submission to settle, handles a replacement STOP
control during the provisional-to-active turn transition, and requires stable
control absence before reporting success.

## Status and disclaimer

This integration is **Windows-only, experimental, unofficial, and
unsupported**. It is not an OpenAI API and is not affiliated with or endorsed
by OpenAI. It relies on an explicitly enabled, loopback-only Chrome DevTools
Protocol endpoint and on private renderer behavior that can change without
notice. Any Codex Desktop update may partially or completely break it.

Do not rely on this add-on for unattended, safety-critical, or production
automation. Codex CLI is the supported default surface in Hermes Control.

## Isolation guarantees

- `CODEX_EXPERIMENTAL_DESKTOP_ENABLED` defaults to `false`.
- When disabled, the Desktop modules are not dynamically imported.
- The CDP host must resolve to a loopback literal (`127.0.0.1`, `localhost`, or
  `::1`); configuration validation rejects remote hosts.
- The add-on never starts, restarts, or terminates Codex Desktop.
- No PowerShell launcher is included.
- Enabling the add-on selects Desktop as the Codex surface for this server
  process. Disable it and restart Hermes Control to return to CLI-first mode.

## Native Micro on newer builds

For the optional Windows add-on, use Node.js 22 or newer with a global WebSocket implementation. Check it with `node -p "typeof WebSocket"`. The expected result is `function`.

The public bridge now recognizes native Micro service calls introduced after the older event-bus builds. Tests cover two dispatcher shapes observed on 26.1209 and 26.1218, including a wrapped keyboard command and direct text insertion. A connected debugging socket alone does not establish that keyboard input works.

The 26.1218.6710.0 review used the installed web assets and a controlled renderer. It did not certify an authenticated Desktop installation. Before relying on any build, use a disposable, non-sensitive chat and check all of the following.

1. Start the app using the instructions below. Keep the debugging interface on loopback. Never share the discovery result or forward this port to the phone.
2. In the authenticated deck, wait for the connection indicator. The Desktop surface in the runtimes response should show a ready Micro service. A physical keyboard need not be detected.
3. Select the disposable chat. Send a unique word and check the actual reply in that chat. Check RUN with a prepared draft and STOP with a harmless long response.
4. Use NEW, then TASK, and verify that each first message creates a separate chat. A different active thread, multiple editors or a pre-existing draft must block the new submission.
5. Check decisions only on a harmless test request. If more than one approval card is visible, resolve the ambiguity in the app first.

If any check fails, disable the experimental flag and restart only Hermes Control. Do not retry an uncertain send before checking the conversation, since it may already exist.


## Requirements

- Windows;
- Codex Desktop installed and authenticated by the user;
- a user-managed Codex Desktop instance exposing CDP on loopback;
- Node.js 22 or newer with global WebSocket support;
- a strong `CONTROL_AUTH_TOKEN` and the same trusted-network protections as the
  CLI-first server.

Hermes Control does not open the debug port. The exact command or supported
method for exposing CDP is intentionally not automated here because application
packaging and launch behavior can change between Codex Desktop releases.

## How it works

When the feature flag is enabled, Hermes Control dynamically imports the
experimental Desktop adapter instead of the default Codex CLI adapter. The
bridge reads the loopback CDP target list, connects to the visible Codex
renderer, observes its current task and approval state, and invokes the same
renderer actions a user can see in the Desktop interface. It does not use an
OpenAI API and it does not receive a stable compatibility guarantee.

Codex Desktop must remain open and its loopback CDP endpoint must remain
available while Hermes Control is using this surface. The bridge does not store
Codex account credentials. Enabling Desktop mode disables Codex CLI control for
that Hermes Control server process until the flag is turned off and the server
is restarted.

## Start Codex Desktop with loopback CDP

Open Codex Desktop normally and sign in once, then exit it completely,
including its tray icon. CDP launch flags are only reliable when no existing
Codex Desktop process is re-used.

Run this in a fresh Windows PowerShell window. Use the same window for both steps. It resolves the Microsoft Store/MSIX
application identity and uses packaged activation so the process keeps its
identity. It never terminates the application automatically:

```powershell
$package = Get-AppxPackage -Name "OpenAI.Codex" -ErrorAction Stop |
  Sort-Object Version -Descending |
  Select-Object -First 1
if (-not $package) { throw "Install the Codex Desktop MSIX package first." }
[xml]$manifest = Get-Content -LiteralPath (Join-Path $package.InstallLocation "AppxManifest.xml") -Raw
$ns = [Xml.XmlNamespaceManager]::new($manifest.NameTable)
$ns.AddNamespace("m", $manifest.DocumentElement.NamespaceURI)
$app = $manifest.SelectSingleNode('/m:Package/m:Applications/m:Application[@Id="App"]', $ns)
if (-not $app) { throw "Codex Desktop AppUserModelId was not found." }
$exeName = [IO.Path]::GetFileNameWithoutExtension($app.Executable)
if (-not $exeName) { throw "Missing application executable." }
$active = Get-Process -Name $exeName -ErrorAction SilentlyContinue | Where-Object {
  -not $_.Path -or $_.Path.StartsWith(($package.InstallLocation + "\"), [StringComparison]::OrdinalIgnoreCase)
}
if ($active) { throw "Exit Codex Desktop completely, including its tray icon, then retry." }
$listeners = Get-NetTCPConnection -State Listen -ErrorAction Stop
if ($listeners | Where-Object LocalPort -eq 4248) { throw "Port 4248 is in use. Leave the existing service alone." }
$appUserModelId = "$($package.PackageFamilyName)!$($app.Id)"

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[ComImport, Guid("2e941141-7f97-4756-ba1d-9decde894a3d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IApplicationActivationManager {
  [PreserveSig]
  int ActivateApplication(string appUserModelId, string arguments, uint options, out uint processId);
  [PreserveSig]
  int ActivateForFile(IntPtr appUserModelId, IntPtr itemArray, IntPtr verb, out uint processId);
  [PreserveSig]
  int ActivateForProtocol(IntPtr appUserModelId, IntPtr itemArray, out uint processId);
}
[ComImport, Guid("45BA127D-10A8-46EA-8AB7-56EA9078943C")]
class ApplicationActivationManager {}
public static class CodexPackageActivation {
  public static uint Start(string id, string arguments) {
    var manager = (IApplicationActivationManager)new ApplicationActivationManager();
    uint pid;
    int hr = manager.ActivateApplication(id, arguments, 2, out pid);
    if (hr != 0) Marshal.ThrowExceptionForHR(hr);
    return pid;
  }
}
'@

$codexProcessId = [CodexPackageActivation]::Start(
  $appUserModelId,
  "--remote-debugging-address=127.0.0.1 --remote-debugging-port=4248"
)
Write-Host "Codex Desktop package activation PID: $codexProcessId"
```

The command only starts the new CDP-enabled process after confirming that the
old process is gone.

Verify that CDP is available only on loopback:

```powershell
$listeners = @(Get-NetTCPConnection -State Listen -LocalPort 4248 -ErrorAction Stop)
if (-not $listeners.Count) { throw "Wait for Codex Desktop to finish starting." }
foreach ($listener in $listeners) {
  $owner = Get-Process -Id $listener.OwningProcess -ErrorAction Stop
  if ($listener.LocalAddress -ne "127.0.0.1" -or -not $owner.Path -or
      -not $owner.Path.StartsWith(($package.InstallLocation + "\"), [StringComparison]::OrdinalIgnoreCase)) {
    throw "Unexpected listener. Do not connect."
  }
}
$targets = Invoke-RestMethod -Uri "http://127.0.0.1:4248/json/list" -TimeoutSec 3
$pages = @($targets | Where-Object {
  $_.type -eq "page" -and $_.url -like "app://*" -and $_.webSocketDebuggerUrl
})
if (-not $pages.Count) { throw "No Codex renderer found." }
Write-Host "Codex loopback renderer found. Check Micro in the panel next."
```

At least one `app://` page with a `webSocketDebuggerUrl` must be returned. Do
not continue if the endpoint is bound to a non-loopback address.

## Configuration

Set the following only after starting a loopback CDP endpoint yourself:

```dotenv
CODEX_EXPERIMENTAL_DESKTOP_ENABLED=true
CODEX_EXPERIMENTAL_DESKTOP_CDP_HOST=127.0.0.1
CODEX_EXPERIMENTAL_DESKTOP_CDP_PORT=4248
CODEX_EXPERIMENTAL_DESKTOP_REQUEST_TIMEOUT_MS=6000
CODEX_EXPERIMENTAL_DESKTOP_CODEX_HOME=
CODEX_EXPERIMENTAL_DESKTOP_STATE_FILE=
```

Restart Hermes Control after changing the flag. Check `/healthz` and
`/api/runtimes`; the Codex runtime should report `surface: desktop`,
`experimental: true`, and a connected Desktop surface with Micro ready. Run `npm run audit` from the repository root to verify the configured runtimes. If the check fails, disable
the flag and return to CLI mode.

The complete startup order is:

1. Fully exit any existing Codex Desktop process.
2. Start Codex Desktop with the loopback CDP PowerShell command above.
3. Use the second block above to confirm the listener address, owner and renderer.
4. Set the experimental environment values in the local `.env`.
5. Start Hermes Control with `npm start`.
6. Sign in to the PWA and confirm the Codex runtime reports the Desktop surface.

After a Codex Desktop update, repeat the verification before relying on the
bridge. If the renderer contract no longer matches, disable the add-on and use
Codex CLI.

## Supported experimental controls

When the current Codex Desktop build still matches the bridge contracts, the
add-on can observe the visible task state, list visible sessions, submit a
prompt, stop the visible run, resolve the visible approval, and adjust reasoning
effort. All operations are best-effort and verify observable state before
reporting success.

Newer renderer builds can expose numeric webpack/Rspack chunks instead of the
older named ESM assets. The bridge discovers one runtime, one Micro detection
module, one command bridge, and one native event bus by stable functional
markers. Missing or ambiguous contracts fail closed; numeric and minified
module IDs are never hard-coded.

The agent lane displays the observed model and reasoning as read-only text. It
does not provide a model-selection action. RUN and targeted PROMPT wait for the
selected conversation and one unambiguous visible composer before emitting a
Micro HID action. The reasoning control likewise waits for two stable reads of
the selected conversation before changing its slider or menu value.

## Failure and recovery

If a Codex Desktop update breaks the bridge:

1. Set `CODEX_EXPERIMENTAL_DESKTOP_ENABLED=false`.
2. Restart Hermes Control.
3. Confirm `/healthz` reports `surface: cli`.
4. Continue using Codex CLI.

Never expose the CDP port to a LAN, tailnet, or the public Internet. CDP grants
powerful control over the application renderer and must remain loopback-only.
Only the authenticated Hermes Control server may be placed behind a trusted VPN
or TLS reverse proxy; port `4248` must never be proxied.
