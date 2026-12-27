# Install Hermes Control Deck

[Follow the full installation guide](docs/CLEAN_INSTALLATION.md) for a
walkthrough, troubleshooting, optional phone access and rollback.

## 1. Prepare one runtime

Install [Node.js](https://nodejs.org/en/download) with npm. Node.js 24 LTS
is a tested choice. Start Hermes WebUI, sign in to Codex CLI, or prepare both.
Codex also needs an existing writable workspace. Leave Desktop mode disabled
for this first check.

## 2. Open the project folder

**ZIP download.** Download a ZIP from [Releases](https://github.com/filipj9/Hermes-Control-Deck/releases).
Extract it into a fresh folder and open a terminal in the directory containing
`package.json` and `.env.example`. You can skip Git.

**Git clone.** Run the following in PowerShell, Bash or a macOS shell.

```sh
git clone https://github.com/filipj9/Hermes-Control-Deck.git
cd Hermes-Control-Deck
```

## 3. Install and test

On Windows, use `npm.cmd` for `npm` if PowerShell blocks `npm.ps1`.

```sh
node --version
npm --version
npm install
npm run check
npm test
```

Tests expect a clean copy without `.env`. Keep your working configuration
intact and use a separate folder for tests if you are upgrading.

## 4. Set up a new local configuration

Run the block for your shell once. It preserves an existing `.env`.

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

In a new `.env`, replace `CONTROL_AUTH_TOKEN` with the 64-character token
on the last output line. Keep it private and separate from any runtime
password. Edit the existing settings in the file.

| Setup | Settings |
| --- | --- |
| Codex CLI only | Set `CODEX_ENABLED=true`, `HERMES_ENABLED=false` and `CODEX_WORKDIR` to an existing absolute workspace path. |
| Hermes only | Set `HERMES_ENABLED=true`, `CODEX_ENABLED=false`, `HERMES_BASE_URL` to the WebUI base URL without `/api`, and `HERMES_PASSWORD` for password login. |
| Both | Set both flags to `true` and configure both sets of runtime settings. |

If Codex is enabled, verify `codex --version` in the same terminal. Set
`CODEX_EXECUTABLE` to the full executable path if needed. On Windows prefer
the actual `codex.exe` over a shell wrapper.

## 5. Start and verify

Keep the default loopback host. If the default port is busy, choose a free
`CONTROL_SERVER_PORT` in `.env`. Run the following command and keep it open.

```sh
npm start
```

Open the printed local URL and sign in with the control token. In another
terminal in the same project folder, run the audit.

```sh
npm run audit
```

Look for seven PASS lines. Select an enabled runtime and try a harmless
prompt in a disposable workspace. A real request can incur provider charges.
Stop your panel with Ctrl+C in the first terminal.

For [updates](docs/CLEAN_INSTALLATION.md#10-update-safely) follow the Git
or ZIP procedure that matches your installation. See the [optional Windows
Desktop guide](docs/EXPERIMENTAL_CODEX_DESKTOP.md) only after CLI setup works.
