# CLAUDE.md — k8s-inference-guide

@AGENTS.md

## Claude Code specifics

- Homebrew `node` is broken on this machine. Use the local Node 24: `export PATH=~/.local/node24/bin:$PATH` before any `npm`/`node` command.
- `npm run test:e2e` drives the system Chrome through `playwright-core`; no browser download is needed. Set `SHOTS_DIR=<dir>` to save screenshots of key pages.
- Run all quality gates in AGENTS.md before saying a task is done, and report any failure verbatim.
- Visual changes: look at light and dark screenshots (375 px and 1280 px) of an affected page, not only the test results.
- The lab repo is checked out next to this one (`../k8s-inference-lab`). When a page references a lab path, check it exists there.
