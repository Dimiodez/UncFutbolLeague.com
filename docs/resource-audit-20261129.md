# UFL resource audit — November 29, 2026

## Scope and evidence

Read-only Cloudflare inventory, D1 table counts/payload lengths, aggregate Worker metrics for November 28 15:00 through November 29 15:00 UTC, follow-up metrics after the earlier hosted-feed fix, and canonical GitHub source/workflow artifacts. Secret values were neither printed nor copied into source. There were no database schema changes or historical record deletions.

| Resource | Observed state | Decision |
| --- | --- | --- |
| `ufl-preview-league-collector` | Five-minute timer; shared hosted-feed coordinator and 6v6/Internationals collection. The audited day included 203 `exceededResources` responses before the earlier fix. Follow-up metrics from 14:42 UTC showed zero errors. | Preserve schedule, dispatch credential and database; reduce redundant collector work. |
| `ufl-10v10-league-collector` | Five-minute timer; zero recorded errors in the audited day. | Keep automatic coverage; filter its database reads to its own format. |
| `unc-futbol-bot` | Minute timer; 1,458 invocations and zero recorded errors in the audited day. Minute checks serve match watchers and scheduled reminders; slower tasks have their own cadence/version checks. | Keep the minute timer and existing functionality. Background application-owner discovery still runs each minute; no authorization-caching change is bundled into this cleanup. |
| `unc-ufl-match-bridge` | Private read-only service bridge; no scheduled timer. | Retain the website's existing service binding. No duplicate autonomous collector was found. |
| Website Pages project | Git-connected to `Dimiodez/UncFutbolLeague.com`, production branch `master`; successful production deployment. | Preserve connection and deployment controls. |
| Two older preview Pages projects | Retained preview deployments; no independent scheduled Worker associated with either preview was found. | Do not remove potentially referenced previews as part of runtime optimization. |
| D1 `ufl-major-update-preview` | 24,186,880 allocated bytes; 125 archived matches, 150 distinct raw observations; about 26,122 collection-run rows at inventory. Subsequent classification found 24,084 idle-status rows. | Keep scores, observations and correction audits. Reduce future redundant idle logging and full-document writes. |
| D1 `unc-futbol-bot` | 2,387,968 allocated bytes; house-team archive, watchers and reminder state. | Preserve all history and active scheduling state. |
| D1 `ufl-production` | 1,028,096 allocated bytes; users, picks, rosters and hub state. | Preserve records. Small expired game/cooldown/session records are not the source of resource pressure. |
| R2 media bucket | Latest available storage sample: three objects, 257,347 payload bytes, zero unfinished multipart uploads. | No media-storage buildup found. |
| GitHub website build artifacts | Each full website artifact is about 123 MB. Fifteen sampled successful push builds alone retain over 1.8 GB, and PR builds previously uploaded another full copy. | Stop uploading full-site artifacts for PRs; retain future main-site build archives for 14 days. Keep collector artifacts for 30 days on main and seven days on PRs. Existing archives are not deleted. |

## Changes

Each format-specific collector now filters league rows in D1 before transferring and parsing their histories. The cross-format JavaScript guard remains as defense in depth. A successful check with unchanged league data updates health and feed-success timestamps without rewriting the full draft or advancing its content revision. Real calendar, score, player-stat and pending-review changes still advance the revision with the same optimistic concurrency protection.

Replaying an identical archived review candidate during an idle tick no longer changes its `lastSeenAt` timestamp: no new EA response was fetched. New or changed archived evidence still passes through the full recovery pipeline. Archived games are deliberately still replayed so staff/import recovery and later stat corrections remain functional.

Every live/catch-up run, failure, warning transition, data change and revision conflict remains logged. Repeated identical idle checks are represented by an hourly run record, while `checked_at` and health still update every five minutes. Raw match observations, correction audits, historical scores and player statistics have no new expiry policy.

The GitHub artifact policy applies to future uploads; source history and existing deployment artifacts remain available. Cloudflare's Git connection, credentials, timers and data bindings are preserved.

## Validation

Eighty targeted tests passed before GitHub CI, covering both club formats and Internationals, exact collection windows, hosted-feed authentication/retries, unchanged idle revisions, hourly idle logging, recovery from newly added archived evidence, stable pending-review timestamps, visible live failures and concurrent staff-edit protection. Verify full GitHub CI and deploy only its immutable merged-commit collector artifact. After deployment, compare accepted-result and raw-evidence counts, observe the timers, and verify fresh hosted-feed receipts.

Aggregate metrics establish the recorded outcomes for their sampled time ranges; they are not a guarantee of future provider availability or exact CPU attribution for every route. D1's `dbstat` virtual table was unavailable, so table payload lengths and database allocated sizes were used instead of claiming exact per-table disk usage.
