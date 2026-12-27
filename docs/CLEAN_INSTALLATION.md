# Install Hermes Control Deck from a clean copy

This guide covers a new ZIP download and a Git clone. Start on the computer
that will run the panel. Connect a phone only after local sign-in and the
runtime checks succeed.

## Before you start

- Install [Node.js](https://nodejs.org/en/download) with npm. The project
  requires Node.js 20 or newer. Node.js 24 LTS is a tested choice.
- Choose at least one runtime. For Hermes, have Hermes WebUI running and
  verify that you can sign in. For Codex, install and authenticate Codex CLI
  and choose an existing, writable workspace for a first task.
- Git is optional for a ZIP download. The panel does not install or sign in
  to a runtime on your behalf.
- Use one environment throughout. In WSL, run the shell commands inside WSL
  and use paths and executables visible there. The optional Desktop setup
  uses Windows and has its own guide.

Open a terminal and check that both commands print version numbers.

```sh
node --version
npm --version
```

If PowerShell reports that `npm.ps1` is blocked, use `npm.cmd` for every
`npm` command below. For example, run `npm.cmd --version` and
`npm.cmd install`. You can keep your current execution policy.

If you plan to use Codex, also run `codex --version` in this terminal.
Check its login separately. Skip this check for Hermes-only installations.

## 1. Download Hermes Control

Choose **one** of these paths. Keep the application folder separate from
your runtime profiles and from the workspace where Codex will edit files.

### Option A — ZIP

1. Open [Releases](https://github.com/filipj9/Hermes-Control-Deck/releases)
   and select the version you want. Download the attached ZIP or the source ZIP.
2. Extract the archive into a new folder. Do not run commands inside a ZIP viewer.
3. Open a terminal in the extracted folder containing `package.json`,
   `.env.example` and the `apps` directory. Some tools create an outer folder.
   Go down one level if needed. Skip the Git commands and go to step 2.

### Option B — Git

Check that `git --version` works. In a parent directory where you want the
project, run these commands in PowerShell, Bash or a macOS shell.

```sh
git clone https://github.com/filipj9/Hermes-Control-Deck.git
cd Hermes-Control-Deck
```

## 2. Install the application dependencies

Run each command from the project folder. Use a clean copy without a live
`.env`. These checks do not submit a task to your runtimes.

```sh
npm install
npm run check
npm test
```

The first command needs access to the npm registry. There is no build step.
Wait for the syntax check to succeed and the test summary to show zero
failures. Stop here if a check fails. The project includes a pnpm lockfile.
When using npm, a new local `package-lock.json` can appear in Git status.

The test suite includes a privacy check that rejects a live `.env` in the
source tree. Once configured, use a separate clean copy for this test.
Keep your working configuration intact.

## 3. Create the private local configuration

Run the block for your shell in the project folder. It copies the template
and generates a new token only if `.env` does not already exist. If the file
exists, keep its current token and review the settings in step 4.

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

For a new installation, copy only the 64-character string on the last line
of the output. This is the password for the deck. Keep it separate from
your Hermes password and out of screenshots, logs and support requests.

Open `.env` in a text editor. In PowerShell, `notepad .env` works. Replace
the placeholder after `CONTROL_AUTH_TOKEN=` with the generated token. Save
as plain UTF-8 text with the exact name `.env`, without a `.txt` suffix.

## 4. Configure the runtimes

Edit the existing lines in `.env`. Do not paste a second copy of the
configuration. A process environment variable with the same name overrides
a file setting. Keep optional bridges, the relay, WebSocket, push and Desktop
features disabled for the first check.

Keep the default loopback host. The default local URL is
`http://127.0.0.1:4240`. If that port is in use, set `CONTROL_SERVER_PORT`
to a free port and use the address printed at startup.

**Choose one row.** The template enables both runtimes.

| Setup | `CODEX_ENABLED` | `HERMES_ENABLED` | Configure |
| --- | --- | --- | --- |
| Codex CLI only | `true` | `false` | Codex settings below |
| Hermes only | `false` | `true` | Hermes settings below |
| Both | `true` | `true` | Both sections below |

### Codex settings

- Keep `CODEX_MODE=cli`, `CODEX_SURFACE=cli` and
  `CODEX_EXPERIMENTAL_DESKTOP_ENABLED=false`.
- Set `CODEX_WORKDIR` to an absolute path to the existing workspace you
  chose. Do this explicitly. A blank path defaults to the panel directory,
  which holds your private configuration.
- If the service can launch Codex directly, leave `CODEX_EXECUTABLE` empty.
  Otherwise provide the absolute executable path without arguments. On
  Windows, `where.exe codex` can help locate it. Use the actual `codex.exe`
  when the shell resolves a `.cmd` or `.ps1` wrapper.
- Keep the default sandbox and approval policy. Use a disposable workspace
  for the first prompt.

### Hermes settings

- Set `HERMES_BASE_URL` to your running WebUI base address, without the
  trailing `/api`. Leave `HERMES_API_PREFIX=/api` for the standard routes.
- For password login, keep `HERMES_AUTH_MODE=password` and enter the WebUI
  password in `HERMES_PASSWORD`. This is a separate credential from the deck
  token. See the [configuration reference](../CONFIGURATION.md) for options.
- Use an address reachable from the environment running the panel. If the
  WebUI runs on a different computer, localhost would refer to the panel's
  own machine.

## 5. Verify the configuration before starting

Save the file. Check the names and flags in step 4. Ensure that the control
token has replaced the placeholder. The syntax check in step 2 does not
validate credentials or reachability.

**Git clones only.** Check that your local configuration is ignored.

```sh
git check-ignore .env
git status --short
```

The first command should print `.env`. The second must not list that file.
A local npm lockfile can appear. Keep it local unless you intend to change
the project's dependency policy. For ZIP installations, skip both commands.

## 6. Start Hermes Control Clean

From the same project folder, run the server and keep the terminal open.

```sh
npm start
```

Wait for `Hermes Control ready on` and open the printed URL in a browser on
this computer. Enter your **control token** to establish a browser session.

In a **second terminal**, open the same project folder and run the local audit.

```sh
npm run audit
```

Expect seven PASS lines for health, runtimes, agents, tasks, sessions,
approvals and events. A FAIL line can indicate a partial read even when the
HTTP status is 200. Review the affected runtime or disable it if unused.
Restart only the panel after editing `.env`, then repeat the audit.

## 7. First-run checklist

1. Both runtime buttons can appear even when only one runtime is enabled.
   Select an enabled runtime. Check that the selected target is correct.
2. Check STATUS and SESS. A new installation may have no sessions to list.
3. In a fresh session or disposable workspace, open **PROMPT**, ask for a
   short reply without tools and press **RUN** in the prompt sheet. A real
   request can use provider credits. Confirm the reply came back to the
   intended conversation.
4. Repeat for the other runtime if enabled. Verify approval and STOP controls
   on disposable work before relying on them. Review a request before
   approving it. Availability depends on the runtime and policy.

The audit checks service responses without sending a task. It cannot
establish that a provider will accept a prompt, or that a given CLI version
can return interactive approvals. See [Compatibility](../COMPATIBILITY.md).

## 8. Use the Clean deck on a phone

Complete the local checklist first. A phone's localhost refers to the phone.
For private remote access, use a trusted VPN or a restricted HTTPS reverse
proxy. Keep the debugging interface for the optional Desktop adapter local
to its own computer. Never expose the server directly to the public Internet.

For a reverse proxy running on the panel computer, keep the panel on
loopback. Serve the whole application under one HTTPS origin. Forward the
original Host header and allow streaming for `/events`. Configure both
settings below with your own hostname. These values illustrate the format
only and are not an address you can open.

```dotenv
CONTROL_TRUSTED_HOSTS=deck.example.test
CONTROL_ALLOWED_ORIGINS=https://deck.example.test
```

The trusted host is a hostname without a scheme, port or path. The allowed
origin includes the scheme and any non-default port, with no trailing slash
or path. Do not use a wildcard. An allowed origin alone does not grant
access to a custom hostname.

For a direct connection over a private VPN, the panel must listen on an
address reachable through that VPN. Use a specific private interface in
`CONTROL_SERVER_HOST` and restrict access with your network and firewall.
Keep traffic encrypted. Use a trusted HTTPS origin for mobile PWA features.
The built-in local audit assumes the panel still listens on loopback.
See [audit settings](../README.md#development-and-verification) for another origin.

Restart the panel after editing `.env`. Open the configured origin on the
phone and sign in with the control token. If streaming does not work, check
the proxy configuration before sending another prompt.

### Install on iPhone or iPad

1. Open the deck in Safari.
2. Use Share.
3. Choose Add to Home Screen.
4. Start Hermes Control from the new home-screen icon.

### Install on Android

1. Open the deck in the browser.
2. Open the browser menu.
3. Choose Install app or Add to Home screen.
4. Start Hermes Control from the installed icon.

Mobile browsers normally require HTTPS for a fully installable PWA outside a
local development origin. Network security, certificates, firewall rules, and
the private network are intentionally managed outside this repository.

## 9. Normal start and stop

Start:

```text
npm start
```

Stop Hermes Control by returning to its terminal and pressing `Ctrl+C` once.
Stopping Hermes Control does not stop Hermes WebUI or Codex processes that were
started independently. An active Codex child run is subject to the server's
normal stop and cleanup behavior.

## 10. Update safely

Save a private backup of your configuration and record the current version.
Check the new release notes. Stop your panel with Ctrl+C before replacing
its files. Keep the previous copy until the updated panel passes the checks.

**ZIP installation.** Extract the newer ZIP into a separate folder. Repeat
step 2 there before creating a configuration. Compare the new template with
your private settings. Bring over the settings you need, keeping your token
private. Use the new folder for steps 6 and 7. A ZIP has no Git history.

**Git installation.** First record the current commit with
`git rev-parse HEAD` and inspect `git status --short`. Resolve unexpected
changes before pulling. Keep the working `.env` in place. If you want to run
the full test suite, use a separate clean checkout.

```sh
git pull --ff-only
npm install
npm run check
```

Compare `.env.example` with the local settings and add only required keys.
Repeat steps 6 and 7. Do not copy another person's configuration.

## 11. Roll back an update

Stop the new panel before starting the previous version. For ZIP installs,
return to the previous folder. For Git, use a separate checkout of the
recorded commit. Install dependencies in that checkout and restore the
matching private settings. Repeat the local checks. Avoid destructive resets
and keep your local files out of support requests.

## 12. Troubleshooting

### `node` or `npm` is not found

Install Node.js with npm, open a fresh terminal and verify both version commands.
On Windows, try `npm.cmd --version` if PowerShell rejects the script wrapper.

### The installer cannot find package.json

Extract the ZIP first. Open your terminal in the folder containing both
`package.json` and `.env.example`. Check the current directory before retrying.

### The public configuration test fails

Run `npm test` in a fresh copy without `.env`. Leave your configured copy alone.

### The audit fails

Leave `npm start` running in the first terminal. Run the audit from the same
project folder in a second terminal. Check the printed address, the enabled
runtimes and any environment overrides. A successful health response alone
does not show that the upstream services are usable.

### The server rejects `CONTROL_AUTH_TOKEN`

Generate a new token, paste it into `.env` without quotes or spaces, restart
Hermes Control, and enter the same value in the browser. Do not use the Hermes
password as the control token.

### Hermes is offline or returns 401

Confirm that Hermes WebUI is already running and accepts its own password.
Check `HERMES_BASE_URL`, `HERMES_API_PREFIX`, `HERMES_AUTH_MODE`, and
`HERMES_PASSWORD`. Hermes Control does not start Hermes WebUI for you.

### Codex CLI is unavailable

From the same terminal and workspace, run:

```text
codex --version
```

If that fails, fix the Codex CLI installation or set an absolute
`CODEX_EXECUTABLE`. Confirm that `CODEX_WORKDIR` exists and is writable.

### The selected port is already in use

Choose an unused `CONTROL_SERVER_PORT` in your local file and start the panel
again. Leave the existing service running.

### The phone cannot connect

Verify the private network path, exact allowed origin, listening interface,
firewall, and HTTPS configuration. Keep the computer browser working while you
diagnose phone access.

### A task remains running

Refresh the runtime status, inspect EVENTS, and use STOP once. Do not repeatedly
submit the same prompt. The default event store is in memory, so restarting
Hermes Control clears its local task display but does not rewrite upstream
Hermes session data.

### The iPhone shows native Safari input UI

The Clean prompt uses a standard 16-pixel textarea and requests focus directly.
Safari may still display native keyboard or text-editing controls. Installing
the PWA from the home screen can change browser chrome, but it is not guaranteed
to remove every native text-input element.

## 13. Optional integrations

Do not enable optional transports during the first setup.

- Hermes Gateway/TUI and approval bridge: `docs/HERMES_GATEWAY_TUI.md`
- Experimental Codex Desktop add-on: `docs/EXPERIMENTAL_CODEX_DESKTOP.md`
- Complete variable reference: `CONFIGURATION.md`
- General diagnostics: `TROUBLESHOOTING.md`

These integrations have separate compatibility and security requirements. The
Clean UI does not require them.

## 14. Remove Hermes Control

1. Stop Hermes Control with `Ctrl+C`.
2. Remove the installed PWA shortcut if you created one.
3. Delete only the extracted or cloned Hermes Control folder after verifying the exact path.

Removing this repository does not uninstall Hermes WebUI or Codex CLI and does
not remove their session data.
