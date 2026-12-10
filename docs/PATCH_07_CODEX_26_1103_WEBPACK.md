# Patch 07: Codex 26.1103 webpack compatibility follow-up

This optional follow-up affects only the disabled-by-default experimental
Codex Desktop add-on. The supported public default remains Codex CLI.

## Why the follow-up exists

Codex Desktop 26.1103 replaced the previously observed named ESM renderer
assets with numeric webpack/Rspack chunks. Prefix-based discovery could no
longer locate Micro persistence, the native event bus, or the registered
`composer.submit` dispatcher.

## Behavior

- Discover exactly one webpack runtime from loaded renderer resources.
- Identify one Micro detection module and one command bridge by stable string
  markers instead of numeric or minified module IDs.
- Find exactly one instantiated native event bus in the webpack cache.
- Dispatch window ownership before device state when that contract exists.
- Require exactly one HID handler and one joystick handler.
- Resolve the `CODEX` keycap through the registered `composer.submit` command
  wrapper and its imported dispatcher.
- Accept both string and object Statsig gate override arguments.
- Use the surviving `data-selected-reasoning-effort` selector.
- Cache the verified runtime until renderer reload.
- Fail closed when any runtime, module, bus, handler, keycap, or dispatcher is
  missing or ambiguous.

The add-on still does not start, restart, or terminate Codex Desktop. Users
must expose CDP themselves on a loopback-only address as documented in
`EXPERIMENTAL_CODEX_DESKTOP.md`.

## Synthetic fixtures

The repository includes sanitized fixtures for:

- 26.1023 inline persistence and command dispatch;
- 26.1103 webpack Micro activation;
- webpack cache native host-message dispatch;
- webpack command-wrapper dependency tracing.

The fixtures contain no application bundle, credentials, account data,
private endpoints, local paths, or production state.

## Verified snapshot

The guarded reference used MSIX `26.1103.4239.0`, internal app version
`26.1103.32239`. Validation covered syntax and full automated tests, repeated
Micro probes, model/reasoning, PROMPT, RUN, fast STOP, approval deny/allow,
session controls, physical Deck controls, and a 390x844 mobile viewport.

This is evidence for one snapshot, not a stable API guarantee. Repeat static,
automated, and physical checks after every Codex Desktop update. If the
contract changes, disable the experiment and continue using Codex CLI.

## Verification

From a clean checkout:

```powershell
pnpm run check
pnpm test
git diff --check
git status --short
```

When intentionally testing the Desktop experiment, also repeat session
selection, reasoning restore, PROMPT, RUN, STOP, NEW, and approval allow/deny
on a dedicated harmless test session.
