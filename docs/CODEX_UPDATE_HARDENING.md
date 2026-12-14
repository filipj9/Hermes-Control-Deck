# Codex update hardening

This update keeps the supported CLI-first runtime unchanged and limits all
Codex Desktop renderer work to the disabled-by-default experimental add-on.

## Included changes

- API and SSE output remove nested credentials and raw transport data.
- Control routes validate the request hostname and browser origin before auth.
- Static file traversal and non-JSON mutation requests fail closed.
- The UI displays the active Codex model and reasoning as compact, read-only
  text, including on a narrow phone layout.
- Experimental Desktop reasoning activates and verifies the explicitly
  selected conversation before changing the current effort.
- Experimental Desktop RUN resolves the registered `CODEX` keycap to
  `composer.submit`, verifies one visible composer, rejects unknown keycaps and
  rejects ambiguous command runners.
- The Micro compatibility probe handles split `app-initial` / `app-shared`,
  inline persistence, and numeric webpack runtime layouts, requires the exact
  HID and joystick handlers, and follows one guarded command wrapper to its
  imported dispatcher.
- Terminal observer state cannot be revived by late output from an older turn.
- Background session polling reads the requested thread and keeps STOP, denied
  approvals, and terminal results authoritative when another conversation is
  selected.
- Hermes slow chat starts retain a bounded identity window, explicit reasoning
  fallback state, per-session WebSocket reasoning and cancelled DENY results.

## Security boundaries

- `CONTROL_SERVER_HOST` remains `127.0.0.1` by default.
- Custom proxy hostnames must be listed explicitly in `CONTROL_TRUSTED_HOSTS`.
- `CONTROL_ALLOWED_ORIGINS` remains the explicit CORS allowlist.
- The experimental CDP host remains loopback-only and the add-on remains off by
  default.
- No `.env`, key, password, token, subscription state, local path, log, backup
  or production runtime state belongs in the patch.

## Verification

Run the following from a clean checkout:

```powershell
pnpm run check
pnpm test
git diff --check
git status --short
```

When the Desktop experiment is enabled, also repeat physical session A/B
reasoning, empty RUN, prompted RUN, PROMPT, STOP, NEW and approval allow/deny
checks after every Codex Desktop update. Keep the CLI-first path enabled for the
normal public release unless the experiment is being tested intentionally.

## Codex 26.928 evidence

The follow-up was compared with Codex Desktop MSIX `26.928.2636.0` (internal
app version `26.928.21956`). The observed bundle kept the Micro detection key in
`app-initial`, imported its persistence factory from `app-shared`, kept the
native event bus in `app-shared`, and mapped the `CODEX` keycap to
`composer.submit` through a guarded local wrapper.

This is compatibility evidence, not a stable API promise. The add-on remains
off by default, never launches Codex Desktop, and still requires the physical
checks above after every application update.

## Codex 26.1023 and 26.1103 evidence

Synthetic fixtures record the inline persistence aliases and command wrapper
observed in 26.1023. Codex 26.1103 moved the renderer from named ESM assets to
numeric webpack chunks. The compatibility path therefore discovers exactly
one webpack runtime and identifies Micro modules, the native event bus, and
the composer dispatcher by stable behavior markers. It caches the verified
runtime only until renderer reload and fails closed on every missing or
ambiguous contract.

The guarded 26.1103 validation covered repeated Micro readiness, model and
reasoning, PROMPT, RUN, fast STOP, approval deny/allow, session controls, the
physical Deck, and a narrow mobile viewport. Future versions still require the
same physical gate; package or marker inspection alone is insufficient.
