# Hermes Control

> A mobile-first PWA control deck for Hermes WebUI and local Codex CLI runtimes.

The Clean release uses a white Codex Micro-inspired hardware interface while
preserving the existing CLI-first runtime controls and adapter contracts.

**New user? Follow [Hermes Control Clean — installation from zero to
ready](docs/CLEAN_INSTALLATION.md).** It covers Windows, Linux, WSL, macOS,
Hermes-only, Codex-only, combined setup, phone installation, updates, rollback,
and common errors.

<p align="center">
  <img src="docs/media/hermes-control-banner.png" alt="Hermes Control mobile control deck banner" width="100%">
</p>

<p align="center">
  <img src="docs/media/hermes-control-deck-mockup.png" alt="Hermes Control deck mockup" width="380">
</p>

Hermes Control is an event-driven control surface for monitoring and operating
AI runtimes from a browser, including a phone. It provides one normalized UI
for Hermes WebUI and Codex CLI while keeping runtime-specific integrations
behind separate adapters.

This repository is the **CLI-first open-source edition**. It is designed to be
useful as a local, single-user alpha and as a foundation for future community
development.

## Project Scope

The public edition supports:

- Hermes WebUI/backend as an external HTTP dependency;
- Codex CLI as a local child process;
- prompt submission and streamed runtime output;
- unified runtime, task, session, and event status;
- stop/cancel controls;
- Hermes sessions, profiles, approvals, models, and Kanban/task reads where
  the configured Hermes WebUI exposes compatible routes;
- Codex CLI task control, JSONL streaming, stop, continue/new actions, and
  in-memory conversation display;
- an installable mobile PWA shell with authenticated API and SSE connections;
- optional background Web Push notifications for completed and failed tasks.

Two optional Hermes integrations are also included, disabled by default:

- a WebSocket/TUI transport that resumes an existing Hermes Gateway session;
- an approval-event plugin transport with queued decisions and explicit ACKs.

These integrations require a compatible Hermes Agent/Gateway build. The core
Hermes WebUI + Codex CLI product does not depend on them.

The CLI-first core deliberately does **not** depend on:

- Codex Desktop integration;
- CDP or renderer automation;
- private Codex Micro events or protocols;
- application launching or workspace control through a desktop GUI;
- any private machine, IP address, password, token, or production deployment.

An optional Codex Desktop experiment is shipped in a quarantined directory and
is disabled by default. It is Windows-only, unofficial, unsupported, and may
break after any Codex Desktop update. The server dynamically imports it only
after explicit opt-in; CLI-first behavior remains the default. See
[docs/EXPERIMENTAL_CODEX_DESKTOP.md](docs/EXPERIMENTAL_CODEX_DESKTOP.md).

> Hermes Control is an independent community project. It is not sponsored by,
> endorsed by, or officially affiliated with OpenAI, Codex, Nous Research, or
> Hermes WebUI. Product names and marks belong to their respective owners.

## Status

**v0.2.0-alpha.1** is a pre-release. Codex CLI remains the default. The optional Windows Desktop integration is experimental.

[PUBLIC_RELEASE_AUDIT.md](PUBLIC_RELEASE_AUDIT.md) records an earlier staging
run. For this checkout, follow the verification steps below and check each
enabled runtime before relying on it.

Two compatibility limits remain intentional:

1. Hermes WebUI is an external dependency, so its exact version and gateway
   configuration must be verified by each deployment.
2. The approval UI is wired to the normalized approval event, but not every
   `codex exec --json` version or sandbox/policy combination emits a live
   approval event. Verify the installed CLI before relying on unattended
   approval control.

## Architecture

```text
                          trusted browser or phone
                                     |
                                     v
                         +-------------------------+
                         | Hermes Control Server   |
                         | auth, API, SSE, EventBus|
                         +------------+------------+
                                      |
                    +-----------------+-----------------+
                    |                                   |
                    v                                   v
       +---------------------------+       +---------------------------+
       | Hermes Adapter            |       | Codex CLI Adapter          |
       | HTTP/SSE + optional WS    |       | local child process, JSONL |
       +-------------+-------------+       +-------------+-------------+
                     |                                   |
                     v                                   v
          Hermes WebUI/backend                         Codex CLI
          installed separately                     installed locally
```

Both adapters publish normalized domain events. The PWA consumes the control
server contract and does not need to know whether an event came from Hermes or
Codex.

## Requirements

Install [Node.js](https://nodejs.org/en/download) with npm. The server requires
Node.js 20 or newer. Node.js 24 LTS is a tested choice. You need Git only if
you clone the repository.

Have at least one runtime ready before you start. For Codex, install and sign
in to Codex CLI and choose an existing writable workspace. For Hermes, start
Hermes WebUI and confirm that you can sign in. The panel does not install
either runtime. The optional [Windows Desktop integration](docs/EXPERIMENTAL_CODEX_DESKTOP.md)
has a separate setup.

## Quick Start

### 1. Get the project

**ZIP.** Download the ZIP from [Releases](https://github.com/filipj9/Hermes-Control-Deck/releases),
extract it into a new folder and open a terminal in the folder containing
`package.json` and `.env.example`. Skip the Git commands.

**Git.** Alternatively, run these commands in PowerShell, Bash or a macOS shell.

```sh
git clone https://github.com/filipj9/Hermes-Control-Deck.git
cd Hermes-Control-Deck
```

### 2. Install and check the clean copy

Run these commands in the project folder. On Windows, use `npm.cmd` in
place of `npm` if PowerShell blocks `npm.ps1`.

```sh
node --version
npm --version
npm install
npm run check
npm test
```

Run the tests **before** creating `.env`. A privacy test deliberately fails
when a live configuration file is present. If you already have one, keep it
and run the tests in a separate clean copy.

### 3. Create a local configuration

For a new installation, copy the template once. Never overwrite an existing
`.env`. Use the block for your shell.

**PowerShell**

```powershell
if (Test-Path -LiteralPath .env) {
    Write-Host "Keep your existing .env and token."
} else {
    Copy-Item -LiteralPath .env.example -Destination .env -ErrorAction Stop
    node scripts/generate-token.mjs
}
```

**Linux, WSL or macOS**

```bash
if [ -e .env ]; then
  echo "Keep your existing .env and token."
else
  cp .env.example .env && node scripts/generate-token.mjs
fi
```

For a new `.env`, open the file in a text editor and replace the value of
`CONTROL_AUTH_TOKEN` with the 64-character string printed above. Keep it
private. Edit the existing settings for your setup. The template enables
both runtimes.

| Setup | `CODEX_ENABLED` | `HERMES_ENABLED` | Additional settings |
| --- | --- | --- | --- |
| Codex CLI only | `true` | `false` | Set `CODEX_WORKDIR` to an existing absolute workspace path. |
| Hermes only | `false` | `true` | Set `HERMES_BASE_URL` to your WebUI base URL without `/api`. For password login, set `HERMES_PASSWORD`. |
| Both | `true` | `true` | Configure both rows above. |

Leave optional connections disabled for the first run. If Codex is enabled,
check `codex --version` in the same terminal. Set `CODEX_EXECUTABLE` to the
absolute path of the executable if needed. On Windows, use the actual
`codex.exe` if your shell command is a wrapper.

### 4. Start and verify the panel

```sh
npm start
```

Keep the terminal open. Open the printed address on this computer and sign
in with your control token. The default is `http://127.0.0.1:4240`. If that
port is busy, choose a free `CONTROL_SERVER_PORT` in `.env` before starting.

In a **second terminal** in the same folder, run the following check.

```sh
npm run audit
```

Look for seven PASS lines. The audit checks the configured services without
sending a prompt. Both runtime buttons can appear even if one is disabled.
Select an enabled runtime, open **PROMPT**,
enter a harmless message and press **RUN**. A live prompt can use your
provider account and incur charges. See the [complete installation guide](docs/CLEAN_INSTALLATION.md)
for first-run checks, phone access and troubleshooting.

### Updating an existing installation

Stop your panel with Ctrl+C. Keep your local configuration private. For a
Git checkout, review `git status --short` and update with `git pull --ff-only`.
For a ZIP installation, extract the new version into a fresh folder. Compare
the template with your saved settings and follow the
[update instructions](docs/CLEAN_INSTALLATION.md#10-update-safely).

Run `npm install` and `npm run check` in the updated folder. Start the server
with `npm start` and repeat `npm run audit` in the second terminal.

## Hermes WebUI Setup

Hermes WebUI is installed separately and is not vendored into this repository.
Set `HERMES_BASE_URL` to the base URL only; keep the API prefix in
`HERMES_API_PREFIX` (default: `/api`). Set `HERMES_PASSWORD` to the
password used by the configured Hermes WebUI instance.

The Hermes adapter uses the configured WebUI contract for operations including:

- health and runtime status;
- profiles and model selection;
- session creation, listing, and loading;
- prompt submission and SSE streaming;
- stream cancellation;
- pending approval lookup and approval response;
- Kanban boards, statistics, and task reads where available.

For a compatible Hermes Gateway, the optional TUI relay can resume a selected
session and share its event stream with a terminal TUI. The optional approval
plugin can relay Gateway approval requests and return Allow/Deny decisions.
Both features require explicit opt-in configuration and separate secrets. See
[docs/HERMES_GATEWAY_TUI.md](docs/HERMES_GATEWAY_TUI.md).

Hermes Control does not modify Hermes WebUI. If a route, auth behavior, or
stream shape differs in the installed upstream version, the compatibility
matrix must be updated and the adapter contract re-tested.

## Codex CLI Setup

Codex runs locally on the machine running Hermes Control. The adapter launches
the configured CLI executable as a child process in `CODEX_WORKDIR` and reads
its JSONL output. It does not use a desktop GUI, CDP, renderer automation, or
private application events.

The CLI must be installed and authenticated separately using its official
instructions. Hermes Control does not store Codex login credentials.

Codex support includes prompt execution, streamed output, task status, stop,
new/continue actions, and normalized runtime events. Process cleanup and
concurrency limits are handled by the server adapter.

Approval behavior is runtime-dependent. The adapter and fixtures understand the
normalized approval event, but the installed CLI must actually emit that event
for a pending approval to appear. A successful fixture test is not proof that
every CLI version will produce a live approval request. A decision also
requires a writable input stream. Some non-interactive CLI builds close it.
A continuation must identify an exact CLI session. Use NEW for a fresh task
if the original session is unavailable.

## Phone and PWA Access

The default bind is localhost-only. That is intentional.

For phone access, keep the application behind one of these boundaries:

- a trusted VPN such as a private tailnet;
- a TLS reverse proxy with an allowlist;
- a trusted LAN with explicit firewall controls.

For a custom hostname, put the hostname in `CONTROL_TRUSTED_HOSTS` and
the exact browser origin in `CONTROL_ALLOWED_ORIGINS`. Keep access private
and encrypted. See [phone setup](docs/CLEAN_INSTALLATION.md#8-use-the-clean-deck-on-a-phone)
for the difference between the two settings. Never expose the server
directly to the public Internet or use a wildcard origin.

Hermes Control does not configure Tailscale, port forwarding, firewall rules,
TLS certificates, or router settings automatically.

## Configuration Reference

Configuration is read from `.env` and process environment. The full template
is in [.env.example](.env.example). The most important values are:

| Variable | Purpose |
|---|---|
| `CONTROL_SERVER_HOST` | Server bind, default `127.0.0.1` |
| `CONTROL_SERVER_PORT` | Control server port, default `4240` |
| `CONTROL_AUTH_TOKEN` | Required local control token, minimum 32 characters |
| `CONTROL_ALLOWED_ORIGINS` | Explicit comma-separated browser origins |
| `CONTROL_TRUSTED_HOSTS` | Explicit custom hostnames accepted behind a user-managed proxy |
| `HERMES_BASE_URL` | External Hermes WebUI base URL |
| `HERMES_HEALTH_TIMEOUT_MS` | Bounded Hermes health probe timeout, default 1500 ms |
| `HERMES_PASSWORD` | Password for the configured WebUI. Keep your local configuration private. |
| `HERMES_API_PREFIX` | Hermes API prefix, default `/api` |
| `HERMES_CHAT_START_TIMEOUT_MS` | Identity window for a slow Hermes chat start, default 30000 ms |
| `HERMES_WS_ENABLED` | Enables the optional Hermes Gateway WebSocket transport |
| `HERMES_TUI_RELAY_ENABLED` | Enables the optional shared TUI relay |
| `HERMES_BRIDGE_ENABLED` | Enables the optional approval-event receiver |
| `HERMES_EXTERNAL_APPROVAL_MONITOR_ENABLED` | Enables bounded WebUI approval background polling |
| `CODEX_EXECUTABLE` | Codex CLI path, or empty for `PATH` discovery |
| `CODEX_WORKDIR` | Workspace used by local Codex CLI runs |
| `CODEX_MODEL` | Optional Codex model selection |
| `CODEX_SANDBOX` | Codex sandbox argument |
| `CODEX_EXPERIMENTAL_DESKTOP_ENABLED` | Explicitly enables the unsupported Windows Desktop experiment |
| `CODEX_APPROVAL_POLICY` | Codex approval policy |
| `CODEX_RUN_TIMEOUT_MS` | Maximum run duration |
| `CODEX_ALLOW_CONCURRENT_RUNS` | Whether multiple CLI runs may coexist |

See [CONFIGURATION.md](CONFIGURATION.md) for the complete list.

## Development and Verification

Syntax checks:

```text
npm run check
```

Run `npm test` in a clean checkout before creating `.env`. The public release
boundary test deliberately rejects a live configuration file. Keep your
working configuration in place when updating and run the test suite in
a separate clean copy.

With your local server running, check each enabled runtime. The following
command reads the server port and token from the local configuration. It
reports partial reads, offline runtimes and missing Desktop Micro readiness
as failures. It does not submit a task or prove end-to-end operation.
For a custom origin, set both `CONTROL_BASE_URL` (loopback or HTTPS) and
`CONTROL_AUTH_TOKEN` in the audit process environment.

```text
npm run audit
```

The test suite covers the normalized EventBus, Hermes adapter contracts,
Codex CLI JSONL handling, stdout/stderr, stop/completion races, configuration,
auth token generation, and public-tree isolation.

Before publishing a change, also verify:

```text
git diff --check
git status --short
git ls-files
```

Confirm that `.env`, generated outputs, local backups, passwords, tokens, and
machine-specific paths are absent from the staged file list.

## Troubleshooting

### The control token is rejected

Check that the browser value exactly matches `CONTROL_AUTH_TOKEN` in the local
`.env`, then restart the server. Never paste that token into an issue or pull
request.

### Hermes returns 401 or stays offline

Verify `HERMES_BASE_URL`, `HERMES_API_PREFIX`, `HERMES_PASSWORD`, the
upstream health endpoint, and the auth mode of the installed Hermes WebUI.
Hermes is a separate service and must be running first.

### Codex CLI cannot be found

Run Codex directly from the configured workspace. Set `CODEX_EXECUTABLE` to an
absolute path if `PATH` discovery fails. Hermes Control does not install or
authenticate Codex.

### A prompt appears stuck

Check the runtime status and event stream, use STOP once, and inspect the
configured timeout. Restarting Hermes Control clears in-memory task and
conversation state; it does not recover a persistent CLI transcript.

### Phone cannot connect

The default server is localhost-only. Use a trusted VPN or TLS reverse proxy,
make sure the exact origin is allowed, and verify that the network path can
reach the selected port. The application does not change firewall or VPN
configuration for you.

### Approval controls stay idle

The controls require a pending normalized approval event. Some Codex CLI
versions and sandbox/policy combinations do not emit one through
`codex exec --json`. Check the installed CLI protocol before treating approval
control as available for unattended runs.

## Security and Privacy

Hermes Control is a privileged control plane. It can send prompts, stop local
processes, and forward approval decisions to configured runtimes.

Before any non-local access:

- use a strong control token;
- keep the server behind a trusted VPN or TLS proxy;
- configure explicit allowed origins;
- do not expose the default bind directly to the Internet;
- protect the Codex workspace and executable permissions;
- never commit `.env`, Hermes passwords, or runtime tokens.

The alpha release is a single-user control surface. It does not provide a
multi-user authorization model or a hardened public service boundary.

See [SECURITY.md](SECURITY.md) and [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## Documentation

- [INSTALL.md](INSTALL.md) - installation and first run;
- [CONFIGURATION.md](CONFIGURATION.md) - complete environment reference;
- [COMPATIBILITY.md](COMPATIBILITY.md) - supported and unverified runtimes;
- [SECURITY.md](SECURITY.md) - security requirements and limitations;
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md) - common runtime problems;
- [CONTRIBUTING.md](CONTRIBUTING.md) - contribution workflow;
- [ASSETS.md](ASSETS.md) - asset and branding notes;
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) - external notices;
- [PUBLIC_RELEASE_AUDIT.md](PUBLIC_RELEASE_AUDIT.md) - release verification;
- [docs/CLEAN_MACHINE_TEST.md](docs/CLEAN_MACHINE_TEST.md) - clean-machine test plan;
- [docs/PATCH_04_WEB_PUSH.md](docs/PATCH_04_WEB_PUSH.md) - secure opt-in Web Push setup and verification;
- [docs/PATCH_06_CODEX_26_928_FOLLOWUP.md](docs/PATCH_06_CODEX_26_928_FOLLOWUP.md) - bounded Hermes health and the isolated Codex 26.928 Desktop follow-up;
- [docs/PATCH_07_CODEX_26_1103_WEBPACK.md](docs/PATCH_07_CODEX_26_1103_WEBPACK.md) - fail-closed numeric webpack/Micro compatibility through the guarded 26.1103 snapshot;
- [docs/STABILITY_OUTPUT_PUSH_PATCH_SERIES.md](docs/STABILITY_OUTPUT_PUSH_PATCH_SERIES.md) - ordered installation, verification and rollback guide for the stability update;
- [docs/CODEX_UPDATE_HARDENING.md](docs/CODEX_UPDATE_HARDENING.md) - current Codex update, security and experimental Desktop hardening;
- [docs/HERMES_GATEWAY_TUI.md](docs/HERMES_GATEWAY_TUI.md) - optional Gateway/TUI and approval bridge;
- [docs/UPSTREAM_LICENSE_AUDIT.md](docs/UPSTREAM_LICENSE_AUDIT.md) - upstream audit.

## License

Project source is released under the MIT License. See [LICENSE](LICENSE).

Generated interface assets and third-party names or marks remain subject to
the policies and rights of their respective owners. See [ASSETS.md](ASSETS.md)
and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
