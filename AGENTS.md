# AGENTS.md

Guidance for coding agents working in this repository. Read this before making changes.

## What this repository is

GenOS V3 is a counterfactual, biomimetic runtime for multi-agent execution: branches,
snapshots, budgets, evidence gates and recovery. It is a polyglot monorepo:

- `crates/` — Rust workspace (runtime core: cell, biology, orchestrator, store, MCP, CLI).
- `backend/` — Node.js control plane (Express REST + gRPC, SQLite WAL, MCP tool registry).
- `mcp/` — stdio MCP server (JavaScript) bridging MCP clients to the backend/CLI.
- `docs/` — technical documentation, written in French.
- `examples/`, `scripts/`, `integrations/`, `shared/`, `spec/`.

The system's core rule: a successful transport is **not** proof of a valid decision.
Never fake success; respect the evidence/promotion gates.

## Prerequisites

- Rust 1.88+ (stable toolchain)
- Node.js 22.12+ on the 22 LTS line, or 24+ (with C/C++ build tools for native `sqlite3`/`sqlite-vec`)
- Python 3 (required by the code-quality gate)

## Setup

```bash
npm ci
npm ci --prefix backend
npm ci --prefix mcp
cargo build --workspace
cp .env.example .env
```

Fill `.env` with local values. **Never commit `.env`, secrets, `*.db` or generated artifacts.**
The only generated-artifact exceptions are frozen evidence annexes that are directly
referenced by a committed campaign report or manifest. The current exceptions are
documented in `docs/06-benchmarks/README.md` and scoped explicitly in `.gitignore`;
do not extend them to new runs implicitly.

## Definition of done — run before finishing

```bash
python scripts/ci/check_code_quality.py   # or: npm run check:code-quality
npm test
cargo test --workspace
```

Targeted verification:

```bash
cargo test -p <crate>                        # single Rust crate
npm --prefix backend run test:validation     # backend safety/coherence suite
npm --prefix backend run test:mcp            # MCP lease/dispatch enforcement
npm --prefix backend run test:grpc           # gRPC services
npm --prefix backend run test:quality        # quality suite
```

There is no ESLint/Prettier config in this repo. Do not add a new linter/formatter config.

## Code style — enforced by a gate

These rules come from `.genos.md` and are enforced by `scripts/ci/check_code_quality.py`.
Run the full gate explicitly before finishing: Git hooks are local to each clone,
and this repository does not ship a `.githooks/` directory. A local size-only
pre-commit hook does not replace the full gate.

- Files: max **400 lines**.
- Functions: max **3 parameters**.
- Cyclomatic complexity: max **10**.
- SOLID boundaries; any architectural change requires an ADR in `docs/adr/`.

New violations against the debt baseline are rejected (debt must not grow).
Pass `--strict` to reject every violation, baseline included.
Do **not** add inline annotations or comments to bypass the gate.
Documentation files are outside its scope.

## How to run

- **Backend:** `npm --prefix backend start` → HTTP `http://localhost:4000`, gRPC `127.0.0.1:50051`.
  Health probes: `/healthz`, `/readyz`, `/livez`. Bootstrap admin token is printed on first boot.
- **Rust CLI:** `cargo run -p genos-cli -- --help`. Operator shim: `.\g.ps1` (PowerShell) / `g.cmd`.
- **MCP servers (stdio, fail-closed lease):** two implementations with minimal parity
  (`backend/tests/test_mcp_server_parity.js`):
  - Node: `node mcp/index.js` from the repository root. It reads
    `shared/toolDefinitions.json` (canonical catalog) and `backend/src/services/*`.
  - Rust: `cargo run -p genos-mcp` (or `target/release/genos-mcp.exe`).
  Both honor `GENOS_MCP_LEASE` + `GENOS_MCP_DISABLED_TOOLS`
  (see `docs/03-reference/outils-mcp.md`). `.mcp.json` is a Node client example
  with the explicit Codex development lease. Install the Codex profile through
  `integrations/codex/configure.cjs`; the example alone does not configure Codex.
  With no lease, both servers expose nothing.
- **Orchestration mission:** `node backend/bin/genos-orchestrate.cjs '{"mission":"...","background":true}'`
- **Safe parallel debugging demo:** `node examples/safe-debugging-demo/run-demo.mjs target/debug/genos`

## Conventions

- **Commits:** first line must start with an uppercase bracketed tag, e.g. `[FIX] ...`,
  `[FEAT] ...`, `[REFACTOR] ...`, `[DOC] ...`. Local commit hooks may enforce this;
  they are not installed by cloning the repository. When a local hook requires a
  commit receipt, list the exact staged paths and validate with
  `python scripts/ci/commit_receipt.py <message-file> --require-receipt`.
- **Docs:** French, under `docs/`, organized in numbered families (`01-concepts/`,
  `02-orchestration/`, …; `kebab-case` filenames) per `docs/CONVENTIONS.md`. Do not
  rename/move `docs/*.md` without running the provenance migration (see ADR 0005):
  the paths are sealed identifiers (`source_doc` in `agents/*.agent.json` and `.dna`).
- **Architecture facts:** keep the README/docs claims aligned with what is actually implemented;
  do not present conceptual or biological metaphors as working features.
- **Security:** paths and MCP arguments are validated at runtime; do not bypass the sandbox,
  path confinement, leases or the circuit breaker.

## Codex development through GenOS

When GenOS MCP is connected, use the `genos-development` workflow for coding:
retrieve failure memories before choosing an approach, checkpoint risky edits,
and preserve decisions and executable test evidence before reporting completion.
Use the schemas actually discovered by the client; never invent a GenOS call.
The Codex plugin and explicit development lease are maintained under
`integrations/codex/` (see its README). Missing MCP access must be reported,
not presented as verified GenOS execution. This workflow does not replace the
sandbox or evidence/promotion gates.

## Where to look first

- Product overview: `README.md`
- Documentation index: `docs/README.md`
- Backend internals: `backend/README.md`
- MCP tools, leases and enforcement: `docs/03-reference/outils-mcp.md`
- Agent runtime model: `docs/01-concepts/runtime-agentique.md`
- Evidence and promotion gates: `docs/01-concepts/epistemologie-et-evidence.md`
