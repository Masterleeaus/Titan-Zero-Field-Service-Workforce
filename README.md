# Titan-Zero-Field-Service-Workforce — Titan Zero integration reference

**Current repository role | 18 December 2026:** retained source, design and verification evidence for the one native [Titan Zero platform](https://github.com/Masterleeaus/Titan-Zero) at https://titanzero.pro. Field work, dispatch, cleaning industry profiles, job evidence and workforce modules. Preserve its existing governed runtime/test evidence as donor material; no separate marketed Titan Field app under the final product. No separate product launch, signup, subscription, customer record writer or model runtime. Existing source is not proof of live integration; preserve it until native acceptance, data reconciliation, licence review and rollback are verified.

## Current product contract
[Titan Zero roadmap #615](https://github.com/Masterleeaus/Titan-Zero/issues/615) and [integration owner #706](https://github.com/Masterleeaus/Titan-Zero/issues/706) govern delivery. One Business/Field/Customer adaptive experience, persistent chat plus structured screens, website popup/embedded/optional PWA, canonical enquiry → quote → booking/job → completion → invoice/payment and retention. Phone/email/SMS/WhatsApp and supported channels use customer-owned accounts/direct billing. Independent Free Scheduling & Enquiries Manager remains local and zero-hosted-cost; paid Assistant is reactive, Team governed proactive. Zero constructs, Infinity challenges and proposes an alternative, Unity synthesises both proposals, Variation offers economically viable choices. No Central/Logto or duplicated authority. Preserve original tests, source provenance, secure tool/tenant boundaries, and verified evidence; do not revive a historical product direction.

## Source engineering and verification reference
The following describes this repository's own source and dated test observations, not active Titan Zero product scope or verified production availability. Local test/inspection instructions are for donor evaluation only; native integration belongs to the owning Titan Zero issue.

## Measured evidence

This repository currently has **focused verification**, not a single benchmark that proves end-to-end production readiness.

| Evidence | Current status | Reproduce / inspect |
| --- | --- | --- |
| Native workforce contract lane | **Runnable from a clean checkout** | `pnpm --filter @titan-zero/titan-platform test:workforce-native` |
| Six native agent maps | **Implemented** | `packages/titan-platform/src/workforce-native/contracts.ts` |
| Runtime authority revalidation | **Implemented in source** | `packages/runtime/authority/runtime-authority-gateway.mjs` |
| Broader route/session/communications checks | **Recorded as scoped local evidence** | repository docs and focused tests |
| Live DirectAdmin commissioning / provider delivery | **Environment-dependent** | not claimed by repository-only verification |
| Full production readiness | **Not claimed** | requires exact-head deployment evidence |

The focused workforce command compiles the native workforce source and exercises contract, agent-map, workflow, and parity checks without requiring provider credentials or live authority. The [Workforce Verification workflow](.github/workflows/workforce-verification.yml) is the canonical CI lane for this evidence.

## What is new

The technical signature is a **company-scoped AI workforce in which identity, recommendation, authority, execution, and evidence are separate states**.

| Mechanism | Engineering distinction | Primary implementation |
| --- | --- | --- |
| **Native role contracts** | Reception, Sales, Booking, Scheduling, Jobs, and Customer Care have explicit operations, handoff targets, and ownership instead of prompt-only personas. | `packages/titan-platform/src/workforce-native/contracts.ts` |
| **Company-scoped truth** | Native maps bind to `company_id` and explicitly reject identity as an authority grant. | workforce-native contracts |
| **Authority revalidation at execution** | Consequential execution rechecks company, capability, actor, and idempotency context immediately before the execution gateway. | `packages/runtime/authority/runtime-authority-gateway.mjs` |
| **Existing operational APIs as source of truth** | Workforce maps point to booking, estimate, property, job, visit, work-order, and user APIs instead of creating parallel business state. | platform/runtime adapters |
| **Recoverable hosted runtime** | Readiness, conversations, bounded adapters, storage checks, and recovery paths are explicit runtime concerns. | `services/workforce/src/server.ts` |

### Evidence status

- **Implemented:** native role maps, company-scoped contracts, hosted workforce runtime, operational adapters, and authority gateway.
- **Focused verification available:** native workforce compile/contract/workflow/parity lane.
- **Environment-dependent:** provider credentials, DirectAdmin forwarding, live delivery, upstream services, and deployment commissioning.
- **Not claimed:** blanket production readiness or a repository-wide security score.


<p align="center">
  <img src="docs/images/F2BED790-8EF0-473B-988E-F42E9488B1AE.png" alt="Titan Zero field service workforce operating model" width="100%" />
</p>

## Verified capabilities

- **Six native agent roles:** Reception, Sales, Booking, Scheduling, Jobs, and Customer Care are explicit maps in `packages/titan-platform/src/workforce-native/contracts.ts`, each with named operations, handoff targets, and canonical Business Ops ownership.
- **Company-scoped business truth:** Every native agent map declares `company_id` as its boundary and `identityGrantsAuthority: false`; identity can provide context, but it does not authorize an action by itself.
- **Operational execution:** The maps point to existing client, booking-request, estimate, property, job, visit, work-order, and user APIs instead of creating a parallel source of truth.
- **Hosted workforce runtime:** `services/workforce/src/server.ts` provides readiness probes, conversation handling, bounded adapters, DirectAdmin forwarding controls, recovery paths, and separate runtime/identity storage checks.

## Architecture that keeps intelligence governable

The central design choice is to keep understanding, decision, authority, execution, and evidence as separate states. A recommendation can be useful without becoming permission to act, and an approved action can be rechecked immediately before execution.

<p align="center">
  <img src="docs/images/workforce-architecture.svg" alt="Titan Zero Field Service Workforce dataflow from interaction and signal through decision, authority, Nexus workforce orchestration, operations, and evidence" width="100%" />
</p>

The runtime authority gateway in `packages/runtime/authority/runtime-authority-gateway.mjs` re-evaluates current authority at the consequential execution boundary. It binds the operation to company, capability, actor, and idempotency context, records the refreshed decision, and only then calls the execution gateway.

## Engineering map

| Area | Responsibility |
| --- | --- |
| `apps/web/` | Next.js operational web surfaces and authenticated workflows. |
| `services/workforce/` | Hosted HTTP runtime, conversations, readiness, recovery, storage checks, and DirectAdmin composition. |
| `packages/titan-platform/` | Native agent maps, platform contracts, workforce evidence, and the focused verification lane. |
| `packages/runtime/` | Authority and execution boundaries, including revalidation and idempotency. |
| `packages/storage/`, `db/` | SQLite/native storage and migration history. |
| `packages/tools/` | Bounded execution adapters and gateway calls. |
| `ai/`, `docs/`, `tests/` | Canonical rules, contracts, evidence records, and focused test suites. |

## Evidence and verification

The focused native workforce evaluator is runnable without provider credentials or live authority:

```bash
pnpm --filter @titan-zero/titan-platform test:workforce-native
```

It compiles the native Workforce source and exercises the selected contract, six-agent, workflow, and parity checks. The [Workforce Verification workflow](.github/workflows/workforce-verification.yml) defines and publishes this focused lane; run it at the exact head before treating current verification as evidence.

The repository also retains broader local evidence for route/session, DirectAdmin owner, and communications checks. Those results are scoped observations, not a combined security score, coverage claim, or production certification.

## Quickstart

For a clean checkout, Node.js `>=20.9.0` and pnpm `9.12.0` are required:

```bash
cp .env.example .env
pnpm install
pnpm db:migrate
pnpm dev:web
```

The default local path is SQLite. `pnpm db:migrate:server` is a separate compatibility path for shared PostgreSQL and requires `MIGRATION_DATABASE_URL` or `DATABASE_URL`. On Windows, run Bash-based gates and migrations from Git Bash or WSL.

## Portfolio scope

Titan Zero Field Service Workforce is active development rather than a blanket production-readiness claim. Live DirectAdmin commissioning, upstream credentials, provider delivery, deployment evidence, and the full repository gate remain environment-dependent.

The `archive/` tree and release candidates are retained for provenance and integration review. The relationship between this canonical field-service product and the separate TitanPro/Titan-Zero repositories should be described through their actual boundaries, not assumed from shared naming.

For the detailed code map and evidence boundaries, see [docs/PORTFOLIO.md](docs/PORTFOLIO.md).