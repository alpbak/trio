# Trio for Mac

Trio brings Claude, Codex and Grok Build into one Mac app. Ask one agent a question, compare all three answers, or approve a plan and review the proposed file changes before applying them.

[English and Turkish user guide](Trio-Kullanim.md) · [Source and build notes](trio/README.md)

## Development

The source, tests and build script live in [trio/](trio/). Use an Apple Silicon Mac with Xcode Command Line Tools and Node.js 22.13 or later.

```sh
cd trio
npm ci --ignore-scripts
node --test tests/*.test.mjs
```

Tests use simulated model responses. The macOS isolation tests need permission to run `sandbox-exec`.

## Build the app

From the same directory, pass the path to the [Grok Build CLI](https://docs.grok.com/build/overview) as the second argument. The executable is distributed separately.

```sh
bash build.sh "$PWD/build/Trio.app" "/absolute/path/to/grok"
codesign --verify --deep --strict build/Trio.app
```

Install Claude Code and Codex locally to use their subscription clients. Website reviews also require Chrome or Chromium. Keep API keys, session data and compiled app bundles outside version control.
