# SentinelLayer Observer (VS Code Extension)

A production-grade VS Code extension that observes coding sessions, captures available context, detects AI-origin edits, and computes a deterministic Context-to-Output Relevance (COR v0) score. Outputs an append-only JSON trace, per-event COR cards, and a webview visualization. Includes a CLI report for quick inspection.

---

## Goals (MVP)
- Capture key context sources (visible editors, recent files, git diffs, terminals, Copilot chat/logs) at the time of significant code edits
- Detect assistant-like edits (large insertions in short time) and allow manual snapshots via command
- Compute COR v0 (0–1) based on lexical and identifier overlap, substring matches, and import hints
- Produce a COR Card (JSON) and an event JSONL log under `.sentinellayer/trace/`
- Show a webview panel ranking sources by coverage and showing evidence
- CLI `npx sentinellayer-cor report --last` to pretty-print the latest event

## Architecture Overview
- TypeScript, strict mode, SOLID principles, dependency injection and interfaces
- Separation of concerns:
  - Core: scoring engine, tokenization, text processing
  - Infra: event collectors, filesystem, git, terminal, Copilot parsers, logging
  - App: command handlers, webview, configuration
- Robust error handling (typed errors, try/catch, telemetry/logging)
- Memory and lifecycle safety (disposable pattern for all listeners, caches with size/time bounds)
- Performance target: <200ms COR compute for ~5k chars output text

## Directory Structure (planned)
```
.
├─ src/
│  ├─ extension.ts                # entry point (activate/deactivate)
│  ├─ app/
│  │  ├─ commands/observeNow.ts   # manual snapshot command
│  │  ├─ webview/Panel.ts         # COR card panel
│  │  └─ config.ts                # settings schema & validation
│  ├─ core/
│  │  ├─ cor/
│  │  │  ├─ CorEngine.ts          # COR v0 aggregation
│  │  │  ├─ Evidence.ts           # extraction of n-grams/identifiers
│  │  │  ├─ Similarity.ts         # jaccard/substring/import scoring
│  │  │  └─ Types.ts              # Source/Evidence/CORResult/EditEvent
│  │  ├─ text/
│  │  │  ├─ normalize.ts          # whitespace normalization
│  │  │  ├─ identifiers.ts        # camelCase/PascalCase/snake_case
│  │  │  └─ ngrams.ts             # n=3..6 n-grams
│  │  └─ tokens/
│  │     ├─ TokenCounter.ts       # model-based token estimates
│  │     └─ backends.ts           # js-tiktoken & anthropic tokenizer
│  ├─ infra/
│  │  ├─ events/
│  │  │  ├─ FileEvents.ts         # open/save/change/create/delete/rename
│  │  │  ├─ EditorEvents.ts       # visible editors, active editor, selections
│  │  │  ├─ TerminalEvents.ts     # shell start/end
│  │  │  └─ AIDetection.ts        # assistant-like edit heuristic
│  │  ├─ context/
│  │  │  ├─ Snapshot.ts           # build Source[] snapshot
│  │  │  ├─ VisibleSources.ts
│  │  │  ├─ RecentFiles.ts        # ring buffer of last 10 docs
│  │  │  ├─ GitContext.ts         # branch + staged diff
│  │  │  ├─ TerminalContext.ts
│  │  │  └─ CopilotContext.ts     # chat sessions + logs
│  │  ├─ fs/
│  │  │  ├─ TraceWriter.ts        # JSONL and per-event JSON
│  │  │  └─ CacheStore.ts         # file n-grams/ids/token caches
│  │  ├─ git/
│  │  │  └─ GitClient.ts          # spawn git safely
│  │  ├─ logging/
│  │  │  └─ Logger.ts             # structured logs
│  │  └─ utils/
│  │     ├─ Clock.ts              # time source for testability
│  │     ├─ Hash.ts               # content hash for cache keys
│  │     └─ Guards.ts             # type and path guards
│  └─ di/
│     └─ container.ts             # simple DI wiring
├─ test/
│  ├─ unit/...
│  └─ integration/...
├─ .sentinellayer/
│  ├─ trace/                      # events.jsonl + <event_id>.json
│  └─ cache/                      # <hash>.json
├─ package.json
├─ tsconfig.json
├─ .vscodeignore
└─ .gitignore
```

## Data Model (Core Types)
```ts
export type SourceType = 'visible' | 'selection' | 'recent' | 'chat' | 'git' | 'terminal';
export interface Source {
  uri: string; type: SourceType; textHash: string; tokensApprox: number; capturedAt: string; text?: string;
}
export interface Evidence { ngram?: string; identifier?: string; from: string; line?: number; }
export interface CORResult { score: number; perSource: Record<string, number>; noveltyRatio: number; topEvidence: Evidence[]; }
export interface EditEvent {
  id: string; ts: string; kind: 'edit'|'command'|'observe';
  output: { chars: number; lines: number; sample?: string; };
  sources: Source[]; cor: CORResult;
  provenance: { assistantLike: boolean; latencyMs?: number; model?: string; };
}
```

## COR v0 Algorithm (Deterministic)
- Inputs: sources[] and outputText
- Processing:
  - Normalize text (lowercase, compress whitespace; preserve identifiers)
  - Extract identifiers via regex for camelCase/PascalCase/snake_case
  - Extract n-grams for n=3..6 (tokenized by whitespace & punctuation boundaries)
- Per-source signals:
  - Lexical overlap: Jaccard similarity on n-grams
  - Identifier reuse: proportion of output identifiers found in source (higher weight)
  - Substring matches: exact matches ≥20 chars
  - Import/path hints: import statements referencing the source uri or basename
  - Visibility/recency: +10% bonus if visible or currently selected
- Aggregation:
  - coverage(source) = w1*lexical + w2*identifier + w3*substring + w4*imports (weights tuned, deterministic)
  - Clamp to [0,1]; rank sources by coverage
  - COR v0 = sum of top-k coverages, capped at 1.0
  - Novelty ratio = 1 - COR v0
  - Evidence: top 5 n-grams/identifiers with source attribution
- Interpretation:
  - 0.00–0.30: low attribution; 0.31–0.70: mixed; 0.71–1.00: high attribution

## Event Collection
- File operations: open/save/change/create/delete/rename
- Editor state: visible editors, active editor, selections, visible ranges
- Terminal activity: shell start/end via VS Code shell integration
- AI-origin detection: large insertion (>N lines) within <150ms window
- Context snapshot: unify visible, recent, git, terminal, and Copilot sources
- Clean disposal of all listeners (Disposable pattern)

## Context Sources
1) Visible editors (URIs, visible ranges, selections)
2) Recent files (ring buffer of 10)
3) Git context (branch + staged diff via `git --no-pager diff`)
4) Terminal commands (shell start/end events)
5) Copilot chat (workspaceStorage chatSessions JSON)
6) Copilot logs (TRACE level output channel)

## Token Counting
- OpenAI models: `js-tiktoken`
- Claude models: `@anthropic-ai/tokenizer`
- Cache token counts per text hash to avoid recomputation

## Output & Reporting
- JSONL events: `.sentinellayer/trace/events.jsonl`
- COR cards per event: `.sentinellayer/trace/<event_id>.json`
- Cache: `.sentinellayer/cache/<hash>.json` with n-grams/identifiers/tokens
- Webview panel: ranked sources with coverage bars and evidence
- CLI: `npx sentinellayer-cor report --last`

## Security & Performance
- No arbitrary code execution; validate and sanitize file paths
- Defensive parsing for logs/storage; bound inputs; timeouts on subprocesses
- Performance target: <200ms COR compute for ~5k chars; precompute caches; short-circuit on high-confidence matches

## Testing Strategy
- Unit tests: text normalization, identifier extraction, n-gram builder, similarity metrics, token counting, AI-edit heuristic
- Integration tests: simulated edit events → snapshot → COR computation → file outputs
- Coverage: >80%

## Development Workflow
1. Scaffold extension (TypeScript, strict)
2. Implement collectors and snapshot with disposables
3. Build COR engine and tokenizers
4. Wire reporting (JSON & webview)
5. Add CLI reporter
6. Write and run tests; profile and optimize

## Commands
- `Sentinellayer: Observe Now` → triggers snapshot + COR card
- `Sentinellayer: Show COR Card (Picker)` → choose which card to open via QuickPick
- `Sentinellayer: Show Latest COR Card (Instant)` → open the most recent card directly

## Build & Scripts (Planned)
- Build: esbuild or webpack; strict TS
- Test: mocha + @vscode/test-electron for integration
- Lint/type-check: tsc --noEmit

## Next Steps
- Initialize extension scaffold and install dependencies
- Implement core event collectors and snapshot
- Implement COR engine and token counting
- Wire logging and webview; add CLI
- Add tests and CI hooks



## Glossary of Core Terms (Well-defined)
- N-gram generation: contiguous sequences of n tokens (n=3..6) produced after normalization and tokenization on non-alphanumeric boundaries; used to quantify lexical overlap across sources and output.
- Jaccard similarity: set-based similarity |A ∩ B| / |A ∪ B|; we compute it between the n-gram sets of a source and the output.
- Identifier extraction: detection of code identifiers (camelCase, PascalCase, snake_case) via regex; measures direct reuse of named entities from sources in the output.
- Substring matching (≥20 chars): exact matching of normalized substrings at least 20 characters long; signals high-confidence direct reuse.
- Import/path hints: heuristics that score when output references source filenames/paths via import/require statements or obvious include patterns.
- Coverage (per-source): a deterministic weighted combination of lexical overlap, identifier reuse, substring matches, and import/path hints, clamped to [0,1].
- Top-k aggregation: COR v0 is the sum of the top-k per-source coverages (k fixed, capped to 1.0) to avoid over-attributing to tail sources.
- Novelty ratio: defined as 1 - COR v0; the fraction of output not attributed to observed context.
- Assistant-like edit heuristic: flags edits that insert many lines within a short time window (<150ms), a proxy for AI-origin changes.

## Code Index (Implemented so far)
- src/extension.ts — Activation entry and command wiring. Relates to: initializes RecentFilesTracker, TraceWriter, and event collectors; invokes Snapshot to capture sources.
- src/core/cor/Types.ts — Core data types (Source, Evidence, CORResult, EditEvent). Relates to: used throughout collectors, snapshot, and trace writing.
- src/infra/events/FileEvents.ts — Listeners for open/save/change/create/delete/rename. Relates to: signals for context updates and AI edit detection.
- src/infra/events/EditorEvents.ts — Tracks active/visible editors and selections. Relates to: feeds Snapshot and logging for visibility/selection context.
- src/infra/events/TerminalEvents.ts — Terminal open/close and optional shell start/end. Relates to: terminal context sources and future git/CLI evidence.
- src/infra/events/AIDetection.ts — Assistant-like edit heuristic on change events. Relates to: provenance.assistantLike and triggering snapshots.
- src/infra/context/RecentFiles.ts — Ring buffer of last 10 documents. Relates to: included by Snapshot as recent sources.
- src/infra/context/Snapshot.ts — Builds a Source[] from visible (and recent) context. Relates to: called by the Observe Now command and future auto-snapshots.
- src/infra/fs/TraceWriter.ts — Appends events.jsonl and writes per-event COR card JSON. Relates to: called by Observe Now to persist artifacts.
- src/infra/logging/Logger.ts — Thin wrapper over VS Code output channel for structured logs. Relates to: future replacement of ad-hoc logging.
- src/config/Settings.ts — Settings schema/normalizer. Relates to: used in extension.ts to control snapshot and terminal history.
- test/unit/settings.test.js — Tests settings defaults/overrides. Relates to: src/config/Settings.ts.
- test/unit/cli_report.test.js — Tests CLI filters, args, CSV. Relates to: tools/cli/report.js.


Status: "Sentinellayer: Observe Now" is implemented — it captures a snapshot, writes `.sentinellayer/trace/events.jsonl` and a per-event COR card JSON.
## Configuration

You can configure behavior in VS Code settings (search for "Sentinellayer Observer"):
- sentinellayer.tokenBackend: "openai" (default) or "anthropic" — choose tokenizer for tokensApprox.
- sentinellayer.includeGit: boolean, default true — include Git branch + staged diff as a source.
- sentinellayer.includeTerminal: boolean, default true — include recent terminal commands as a source.
- sentinellayer.terminalHistoryLimit: number, default 20 — max number of terminal commands captured.
- sentinellayer.autoObserveOnAssistantEdit: boolean, default true — auto-capture a snapshot when an assistant-like edit is detected.
- sentinellayer.autoObserveDebounceMs: number, default 3000 — minimum interval between auto snapshots per document.
- sentinellayer.statusBarPersistLastCor: boolean, default true — keep last COR visible in the status bar; if false, revert to "Sentinellayer" after showing.
- sentinellayer.includeChat: boolean, default true — include recent AI chat messages (best-effort).
- sentinellayer.chatProvider: "copilot" | "none" (default: "copilot").
- sentinellayer.chatHistoryLimit: number, default 50 — max number of chat messages captured.

These settings affect what buildContextSnapshot() includes and which tokenizer backend is used.

## Getting Started: Run the extension after cloning

Follow these steps exactly in your main VS Code window (not the Dev Host):

1) Prerequisites
- Install Node.js 18+ and npm
- Install VS Code

2) Clone and open
- Clone this repo and open the repo folder in VS Code (the folder with `package.json`).

3) Install dependencies
- Run `npm install` in the built-in terminal.

4) Run the Extension Development Host
- Press F5 (or open the Run and Debug panel and choose "Run Extension").
- A new window titled "Extension Development Host" will open automatically with this project folder loaded.
- The build runs in watch mode. Once you see this line in the terminal, debugging will start:
  - `[watch] build finished, watching for changes...`

5) Verify logs
- In the Dev Host window: View → Output → choose "Sentinellayer Observer" in the dropdown.
- You should see `[activate]` and `[editor]` logs as the window initializes.

6) Create your first COR card (manual)
- In the Dev Host window, open any file (e.g., `README.md`).
- Press Ctrl/Cmd+Shift+P → run "Sentinellayer: Observe Now".
- Expected:
  - Status bar (bottom-right) shows: `Sentinellayer: Latest COR NN%`.
  - A COR card JSON is written under `.sentinellayer/trace/` and a webview can be opened via "Sentinellayer: Show Latest COR Card (Instant)".

7) Test the status bar persistence setting
- Open Settings (Dev Host) and search for "Sentinellayer Observer".
- `sentinellayer.statusBarPersistLastCor` (default: true):
  - true → the status bar keeps the last COR visible until replaced
  - false → after each snapshot, the status bar reverts to "Sentinellayer" after a few seconds
- Toggle it and run "Sentinellayer: Observe Now" again to observe the difference.

8) Optional: Auto snapshot on AI-like edits
- Ensure `sentinellayer.autoObserveOnAssistantEdit` is true (default).
- In any file, paste a large block (15–20 lines) in one go.
- Expected: Status bar shows `Sentinellayer: Auto COR NN%` and the Output shows `[autoObserve] ...`.
- Debounce: `sentinellayer.autoObserveDebounceMs` (default 3000ms) suppresses repeats within that window per document.

Notes
- After changing `package.json` contributions (e.g., configuration schema), reload the Dev Host window (Command Palette → "Developer: Reload Window").
- The status bar item opens the latest COR card directly via the command `Sentinellayer: Show Latest COR Card (Instant)`.
- Artifacts: JSONL events in `.sentinellayer/trace/events.jsonl` and per-event COR card JSON files in the same folder.


### CLI reporter filters and exports
- List with filters: `node tools/cli/report.js list --from=2024-01-01 --to=2024-12-31 --kind=observe`
- Summary with filters: `node tools/cli/report.js summary --kind=observe`
- Export Markdown summary: `npm run report:export`
- Export CSV: `npm run report:export-csv` (writes cor-events.csv)


Next: Implement the COR v0 engine (normalization, identifiers, n-grams, Jaccard, substring, import hints), integrate it into the command, and add unit tests.
