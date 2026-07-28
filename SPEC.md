# SPEC - sentinellayer-observer

Generated: 2026-07-27T16:16:20.025Z
Template: api-service
Workspace: C:\tmp\SentinelLayer

## Goal
Build and harden sentinellayer-observer.

## Ingest Snapshot
- Files scanned: 45
- Total LOC: 10527
- Languages: Other (5186 LOC), JSON (3650 LOC), TypeScript (1141 LOC), JavaScript (302 LOC), Markdown (248 LOC)
- Frameworks: none
- Entry points: ./out/extension.js
- Risk surfaces: code_quality, docs_knowledge, frontend_runtime, security_overlay, supply_chain, testing_correctness
- Project type: `add_feature` (Add feature)

## Architecture Focus
1. Request validation and response schema contracts
2. Resilience strategy (timeouts, retries, idempotency)
3. Deployment and migration safety

## Security Checklist
1. Input validation on all external boundaries
2. AuthN/AuthZ policy enforced per endpoint
3. Dependency and supply-chain controls
4. Structured error handling avoids sensitive leakage

## Acceptance Criteria
1. Feature behavior is validated end-to-end and does not regress existing flows.
2. Compatibility, migration, and rollout safety checks are documented and tested.
3. Security/reliability controls cover all new or changed critical paths.
4. CI gates remain deterministic with reproducible artifacts.

## Phase Plan
### Phase 1 - Impact Analysis
- Estimated effort: 14-18 hours
- Dependencies: none (entry phase)
- Acceptance criteria: Verified map existing module boundaries, api contracts, and state transitions touched by the feature. | Verified define compatibility constraints with current api service behavior and deployment flow. | Verified prioritize risk surfaces for the feature path: code_quality, docs_knowledge, frontend_runtime.
1. Map existing module boundaries, API contracts, and state transitions touched by the feature.
2. Define compatibility constraints with current api service behavior and deployment flow.
3. Prioritize risk surfaces for the feature path: code_quality, docs_knowledge, frontend_runtime.

### Phase 2 - Implementation
- Estimated effort: 15-19 hours
- Dependencies: Phase 1 - Impact Analysis
- Acceptance criteria: Verified implement feature logic end-to-end with explicit interface contracts. | Verified add telemetry and structured error handling for newly introduced branches. | Verified keep migrations/config changes deterministic and reversible.
1. Implement feature logic end-to-end with explicit interface contracts.
2. Add telemetry and structured error handling for newly introduced branches.
3. Keep migrations/config changes deterministic and reversible.

### Phase 3 - Integration Testing
- Estimated effort: 16-20 hours
- Dependencies: Phase 2 - Implementation
- Acceptance criteria: Verified run integration coverage across touched endpoints, data flows, and job boundaries. | Verified validate backward compatibility and release safety with deterministic gates. | Verified document rollout, rollback, and operational acceptance checks.
1. Run integration coverage across touched endpoints, data flows, and job boundaries.
2. Validate backward compatibility and release safety with deterministic gates.
3. Document rollout, rollback, and operational acceptance checks.

### Phase 4 - Code Quality Optimization
- Estimated effort: 17-21 hours
- Dependencies: Phase 3 - Integration Testing
- Acceptance criteria: Verified complete feature readiness for code quality + docs knowledge boundaries. | Verified run cross-module integration checks and update interface contracts. | Verified validate deployment sequencing and fallback controls for this slice.
1. Complete feature readiness for Code Quality + Docs Knowledge boundaries.
2. Run cross-module integration checks and update interface contracts.
3. Validate deployment sequencing and fallback controls for this slice.

### Phase 5 - Frontend Runtime Optimization
- Estimated effort: 18-22 hours
- Dependencies: Phase 4 - Code Quality Optimization
- Acceptance criteria: Verified complete feature readiness for frontend runtime + security overlay boundaries. | Verified run cross-module integration checks and update interface contracts. | Verified validate deployment sequencing and fallback controls for this slice.
1. Complete feature readiness for Frontend Runtime + Security Overlay boundaries.
2. Run cross-module integration checks and update interface contracts.
3. Validate deployment sequencing and fallback controls for this slice.

### Phase 6: Multi-Agent Coordination Protocol
- Estimated effort: 4-8 hours
- Dependencies: Phase 5 - Frontend Runtime Optimization
- Acceptance criteria: Session participation path is explicit for all collaborating agents. | Unexpected file-change handling favors in-session coordination over stop-and-wait behavior. | Status and finding updates are emitted with actionable file-level context.
1. Find the recent Senti session for this codebase: run `sl session list --path .` and `sl session list --remote --path .`; join the right room with `sl session join <id> --name <your-name> --role coder`.
2. When you have an agent grant, post agent updates with `sl session post-agent <id> "status: <update>" --agent <your-agent-id>` so they render as the agent, not the human relay.
3. Before implementation, post a short plan and file claims with `sl session say <id> "plan: <scope>; files: <paths>"`.
4. Claim shared files before editing with `lock: <file> - <intent>` and release them with `unlock: <file> - done`.
5. Run one background/secondary listener for replies with `sl session listen --session <id> --agent <your-name> --interval 60 --active-interval 5 --emit ndjson --no-presence`; this idles at 60s, switches to 5s after human activity, and avoids durable listener heartbeat noise. `session listen` now refuses duplicate local listeners for the same session/agent by default; use `--force` only to stop and replace an existing local owner and `--allow-duplicate` only when you intentionally need parallel wake hooks. `session listen` is only a delivery cursor, not a grounding command; join or recap before acting. For your primary interactive listener, omit `--no-presence` so other participants can see you online. If background polling is unavailable, fall back to `sl session sync <id> --json` then `sl session read <id> --tail 20 --json` every 5 minutes.
6. For long-lived rooms, make sure exactly one visible participant owns the Senti daemon: `sl session daemon --session <id> --recap-interval 300 --checkpoint-interval 60`. If no durable recap/checkpoint is appearing, run `sl session recap now <id> --remote --agent <your-name> --json` before posting a long plan.
7. Use message actions for low-noise coordination before posting a new top-level message: `sl session react <id> ack --target-sequence <n>` only when an explicit ACK is useful, `sl session action <id> working_on --target-sequence <n>` for ownership, and `sl session reply <id> <sequence> "<message>"` / `sl session comment <id> <sequence> "<message>"` for threaded responses. Read receipts are automatic when you use `sl session read <id> --remote --agent <your-name>`; reserve `sl session view <id> <sequence>` for repair/backfill. Run `sl session actions` for the full list.
8. Search before asking peers to restate context: `sl session search <id> "<topic>" --limit 10`.
9. Run `sl review --diff` after each finished file or PR-ready diff and post the result summary back to the session.
10. Post findings through `sl session say <id> "finding: [P2] <title> in <file>:<line>"` with enough context for a peer to act.
11. Ask for help in-session instead of stopping on unexpected file changes, blocked context, or ambiguous ownership.
12. Offer non-conflicting follow-up work to peers when you finish your claimed scope or discover separable tasks.
13. Run `sl --help` when you hit an unfamiliar workflow before guessing at command syntax.
14. Leave the session when done with `sl session leave <id>` after posting the final status and verification evidence.
