# PaperMint — Codebase Inspection Report

**Date:** 2026-03-26
**Scope:** Security, Performance, Memory Leaks, Code Quality
**Project:** Next.js 16.2 + Prisma + PostgreSQL (Supabase) + Anthropic Claude

---

## Overview

PaperMint ingests academic papers from four external APIs (arXiv, Semantic Scholar, OpenAlex, SSRN), enriches them with Claude AI to produce business-idea briefs, and displays results in a dashboard. It is a single-user personal tool with no user authentication on the frontend.

---

## CRITICAL — Security

### 1. Live Credentials Committed to Git

**File:** `.env`

The `.env` file has been committed to the repository and contains live, working secrets:

- Full Supabase database URL including username and password
- A live Anthropic API key (`sk-ant-api03-...`)
- The `CRON_SECRET` value in plain text

**Action required immediately:** Rotate the Anthropic API key, rotate the Supabase database password. Remove the file from git history using `git filter-branch` or BFG Repo Cleaner. The `.gitignore` lists `.env*` but the file was committed before or despite this.

---

### 2. CRON_SECRET Published in README

**File:** `README.md` line 22

```
- `CRON_SECRET`: Set this to `papermint_harvest_secret_2026`
```

The secret value is hardcoded into the documentation. Anyone reading the README knows the cron secret.

---

### 3. Cron Auth Bypass in Non-Production (`&&` instead of `||`)

**Files:** `src/app/api/cron/ingest/route.ts`, `src/app/api/cron/enrich/route.ts`

```ts
if (authHeader !== `Bearer ${process.env.CRON_SECRET}` && process.env.NODE_ENV === 'production') {
  return new Response('Unauthorized', { status: 401 });
}
```

The logic is inverted. This reads: "block only if token is wrong **AND** we are in production." In any environment where `NODE_ENV !== 'production'` (staging, preview, development), **anyone** can trigger a full ingestion + enrichment run with no credentials. The condition should use `||`.

---

### 4. HarvestButton Calls Cron Endpoints Without Auth Token

**File:** `src/components/HarvestButton.tsx`

```ts
const ingestRes = await fetch('/api/cron/ingest');
const enrichRes = await fetch('/api/cron/enrich');
```

No `Authorization: Bearer ...` header is sent. In production (where the auth check actually runs), clicking the HarvestButton will always return 401 — the button is silently broken in production. In development, it works only because of the inverted auth logic above.

---

### 5. Cron Endpoints Use GET for State-Mutating Operations

Both cron routes are `GET` handlers that write to the database, call external paid APIs, and run AI inference. HTTP GET is semantically safe and idempotent. GET endpoints can be triggered by browser prefetching, crawler bots, and CDN cache warming. They should be POST requests.

---

### 6. No Validation of External API Response Data

**Files:** `src/lib/ingestion/arxiv.ts`, `semantic-scholar.ts`, `openalex.ts`, `ssrn.ts`

External API responses are parsed and inserted directly into the database with no schema validation. If the API response shape changes or is malformed:
- Array accesses like `entry.id[0]`, `entry.title[0]` will throw or insert `undefined`
- No length limits are enforced on `title`, `abstract`, `url`, or `authors` fields
- The OpenAlex `url` field falls back to an internal OpenAlex URI (`https://openalex.org/W...`) rather than a browsable paper URL

---

### 7. Full Error Messages Returned to HTTP Clients

**Files:** `src/app/api/cron/ingest/route.ts` line 19, `src/app/api/cron/enrich/route.ts` line 19

```ts
return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
```

Full error strings (including database error codes, internal paths, stack frames) are serialized and returned to any HTTP caller.

---

### 8. ArXiv Fetched Over Plain HTTP

**File:** `src/lib/ingestion/arxiv.ts` line 5

```ts
const ARXIV_API = 'http://export.arxiv.org/api/query';
```

ArXiv supports HTTPS. Using plain HTTP exposes the request and response to interception and modification in transit.

---

## HIGH — Performance

### 9. Full Table Scan Per Paper in Dedup (N+1 Pattern)

**File:** `src/lib/ingestion/dedup.ts` lines 28–33

```ts
const recentPapers = await prisma.paper.findMany({
  where: { ingestedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } },
  select: { title: true },
});
```

This query is executed **once per candidate paper** during ingestion. For a run ingesting 200 papers against a database with 10,000 papers from the last 30 days, this is 200 full-table fetches and 2,000,000 JavaScript-level Jaccard comparisons. The correct approach is a database-side trigram similarity index (`pg_trgm` extension with `similarity()` or `word_similarity()`).

---

### 10. Race Condition: Concurrent Ingestion + Non-Atomic Dedup

**File:** `src/lib/ingestion/orchestrator.ts`

The four ingestion sources run concurrently via `Promise.all`. Each task independently calls `isDuplicate()` then `safeCreatePaper()`. These two operations are not wrapped in a database transaction. Two concurrent tasks can both call `isDuplicate` for the same paper, both get `false`, and both attempt an insert. While `safeCreatePaper` catches `P2002` unique-constraint errors for `(source, externalId)`, title-based Jaccard dedup is not protected, so near-duplicate papers from different sources can both be inserted.

---

### 11. Unbounded Recursive Retry on Semantic Scholar 429

**File:** `src/lib/ingestion/semantic-scholar.ts` lines 43–47

```ts
if (response.status === 429) {
  await sleep(5000);
  return fetchS2Papers(query, token);
}
```

If Semantic Scholar continues returning 429 responses, this recursion never terminates. Each recursive call adds a frame to the call stack. There is no maximum retry count, no exponential backoff, and no circuit breaker.

---

### 12. `fs.readFileSync` Called on Every Enrichment Paper

**File:** `src/lib/enrichment/pipeline.ts` lines 11–13

```ts
function getPrompt(name: string): string {
  return fs.readFileSync(path.join(PROMPT_V1_DIR, `${name}.txt`), 'utf8');
}
```

Called three times per paper (`summarize`, `commercial-signal`, `idea-gen`). `readFileSync` blocks the Node.js event loop during file I/O. The prompts are static files that never change at runtime — they should be read once at module load time and cached in a `Map`.

---

### 13. No Fetch Timeouts on Any External API Call

**Files:** All ingestion source files

None of the `fetch()` calls use an `AbortController` with a timeout. A slow or hung external API holds a connection open until the Vercel function's hard timeout kills the entire run, potentially losing all progress from that invocation.

---

## MEDIUM — Performance

### 14. Ideas Page Has No Pagination or Limit

**File:** `src/app/ideas/page.tsx` lines 10–24

```ts
return await prisma.idea.findMany({
  orderBy: { createdAt: 'desc' },
  include: { papers: { include: { paper: { select: { title: true } } } } }
});
```

No `take` limit. All ideas ever generated are fetched on every page load. After weeks of operation, this is an unbounded and growing query.

---

### 15. `force-dynamic` and `revalidate` Are Contradictory

**File:** `src/app/page.tsx` lines 8–9

```ts
export const dynamic = 'force-dynamic';
export const revalidate = 60;
```

`force-dynamic` disables all caching for the route (equivalent to `no-store`). The `revalidate = 60` has no effect when `force-dynamic` is set — the route is never cached, so there is nothing to revalidate. The comment "Revalidate every minute" is incorrect.

---

## HIGH — Memory / Reliability

### 16. `pg.Pool` Created With No Connection Limits

**File:** `src/lib/db.ts` lines 8–10

```ts
const pool = new pg.Pool({ connectionString })
```

No `max`, `idleTimeoutMillis`, or `connectionTimeoutMillis` configured. The default maximum is 10 connections per pool. In Vercel's serverless environment, each function invocation may spawn its own pool on cold start. With many concurrent invocations, this can rapidly exhaust Supabase's connection limit.

Additionally, `globalThis.prisma` (the singleton pattern for dev hot-reload) does **not** prevent multiple pools in production — each serverless invocation gets its own module scope.

---

### 17. Papers Stuck in `enriching` Status Forever

**File:** `src/lib/enrichment/pipeline.ts`

If the three sequential Claude API calls succeed but the Prisma transaction fails, the paper is left in `enriching` status. The enrichment queue only queries `pending` papers:

```ts
where: { processingStatus: ProcessingStatus.pending }
```

A paper stuck in `enriching` is never retried and never marked failed — it becomes permanently orphaned and is silently excluded from all future enrichment runs.

---

### 18. Double Processing of Papers With Concurrent Enrichment

**File:** `src/lib/enrichment/pipeline.ts` lines 24–37

The status check (`find pending`) and the status update (`set to enriching`) are two separate, non-atomic operations. If the enrich cron fires twice concurrently (e.g., Vercel cron + HarvestButton click), the same paper can be claimed by two concurrent enrichment runs. Both will call Claude three times each and create duplicate ideas.

---

## MEDIUM — Code Quality

### 19. Completely Empty Catch Block

**File:** `src/lib/ingestion/orchestrator.ts` line 130

```ts
} catch (err) { }
```

The SSRN domain loop swallows all exceptions silently — no logging, no re-throw. SSRN ingestion failures are completely invisible in production.

---

### 20. `data: any` in `safeCreatePaper`

**File:** `src/lib/ingestion/orchestrator.ts` line 11

```ts
async function safeCreatePaper(data: any) {
```

Bypasses TypeScript type safety. A field name typo (e.g., `externalid` vs `externalId`) will not be caught at compile time. The Prisma-generated `PaperCreateInput` type should be used.

---

### 21. `source: any` in `isDuplicate`

**File:** `src/lib/ingestion/dedup.ts` line 12

The Prisma `Source` enum is available and should be used instead of `any`.

---

### 22. Excessive `any` Casts in Page Components

**Files:** `src/app/page.tsx`, `src/components/PaperCard.tsx`

Prisma `findMany` with `include` returns fully typed objects. These are cast to `any` and manually re-mapped, discarding all type safety. Prisma's inferred `Prisma.PaperGetPayload<...>` types should be used directly.

---

### 23. Collision Feature: UI Exists, Pipeline Not Implemented

**Files:** `src/app/collisions/page.tsx`, `src/lib/prompts/v1/collision.txt`, `src/types/index.ts`

The collisions feature has a UI page, a prompt file, and type definitions, but no code in the enrichment pipeline ever calls the collision prompt or sets `isCollision: true`. The collisions page will always render empty.

---

### 24. `promptVersion` Field Never Populated

**Files:** `prisma/schema.prisma`, `src/lib/enrichment/pipeline.ts`

Both `Paper` and `Idea` models have a `promptVersion` field designed to track which prompt version produced each record. The enrichment pipeline never sets this field, so the audit trail the schema was designed for does not function.

---

### 25. `IngestionCursor` Table Never Used

**File:** `prisma/schema.prisma`, `src/lib/ingestion/orchestrator.ts`

The `IngestionCursor` model exists in the schema and migration (designed for incremental ingestion), but no ingestion code reads from or writes to this table. Every run re-fetches all papers from scratch. The table also lacks a unique constraint on `source`, so duplicate cursor rows can be inserted.

---

### 26. Hardcoded Claude Model Name

**File:** `src/lib/claude.ts` line 4

```ts
const CLAUDE_MODEL = 'claude-3-5-sonnet-20241022';
```

The model is a hardcoded constant. Switching models requires a code deploy. This should be an environment variable (`CLAUDE_MODEL`) with a sensible default.

---

### 27. `prisma.config.ts` Appends `?` to Already-Parameterized URL

**File:** `prisma.config.ts`

If `DATABASE_URL` already contains query parameters (e.g., `?pgbouncer=true`), appending `?connect_timeout=30&pool_timeout=30` creates a malformed URL with two `?` separators. The append should use `&` or properly merge query parameters.

---

### 28. No Rate Limiting Between Semantic Scholar, OpenAlex, SSRN Batches

**File:** `src/lib/ingestion/orchestrator.ts`

Only arXiv has a courtesy 1-second delay between domain batches. Semantic Scholar fires 9 rapid requests (3 domains × 3 queries), OpenAlex fires 4, and SSRN iterates multiple feeds — all without any pacing delay, risking API rate-limit responses.

---

### 29. Unsafe `JSON.parse` on Raw LLM Output

**File:** `src/lib/enrichment/pipeline.ts` lines 51, 64

```ts
const commercialSignal: CommercialSignal = JSON.parse(signalJson.trim().replace(/```json\n?|\n?```/g, ''));
```

LLM output is parsed with `JSON.parse` and immediately cast to a typed interface with no runtime validation. If Claude returns malformed JSON or a schema that doesn't match `CommercialSignal`, the data is written to the database in an incorrect shape with no error.

---

## Summary Table

| Severity | Category | Finding | Location |
|----------|----------|---------|----------|
| CRITICAL | Security | Live credentials committed to git | `.env` |
| CRITICAL | Security | CRON_SECRET hardcoded in README | `README.md:22` |
| CRITICAL | Security | Cron auth bypassed in non-production (`&&` vs `||`) | `cron/ingest/route.ts`, `cron/enrich/route.ts` |
| HIGH | Security | HarvestButton sends no auth token — broken in production | `HarvestButton.tsx` |
| HIGH | Security | Cron routes are GET endpoints that mutate state | Both cron routes |
| HIGH | Security | No validation of external API response data | All ingestion files |
| HIGH | Security | Full error messages returned to HTTP clients | Both cron routes |
| HIGH | Security | ArXiv fetched over plain HTTP | `arxiv.ts:5` |
| HIGH | Performance | Full table scan per paper in dedup (N+1) | `dedup.ts:28` |
| HIGH | Performance | Race condition: concurrent ingestion + non-atomic dedup | `orchestrator.ts` |
| HIGH | Performance | Unbounded recursive retry on 429 | `semantic-scholar.ts:43` |
| HIGH | Memory | `pg.Pool` with no connection limits | `db.ts:8` |
| HIGH | Memory | Papers stuck in `enriching` forever on partial failure | `pipeline.ts` |
| HIGH | Memory | Double processing of papers with concurrent enrichment | `pipeline.ts:24` |
| MEDIUM | Performance | No `take` limit on ideas query | `ideas/page.tsx:10` |
| MEDIUM | Performance | `force-dynamic` + `revalidate` conflict | `page.tsx:8` |
| MEDIUM | Performance | No fetch timeouts on external API calls | All ingestion files |
| MEDIUM | Performance | `fs.readFileSync` on every enrichment paper | `pipeline.ts:11` |
| MEDIUM | Code Quality | Empty catch block swallows SSRN errors | `orchestrator.ts:130` |
| MEDIUM | Code Quality | Collision feature has no pipeline implementation | `collisions/page.tsx` |
| MEDIUM | Code Quality | `promptVersion` field never populated | `pipeline.ts` |
| MEDIUM | Code Quality | `IngestionCursor` table never read or written | `orchestrator.ts` |
| LOW | Code Quality | `data: any` in `safeCreatePaper` | `orchestrator.ts:11` |
| LOW | Code Quality | `source: any` in `isDuplicate` | `dedup.ts:12` |
| LOW | Code Quality | Excessive `any` casts in page components | `page.tsx`, `PaperCard.tsx` |
| LOW | Code Quality | Hardcoded Claude model name | `claude.ts:4` |
| LOW | Code Quality | Unsafe `JSON.parse` on raw LLM output | `pipeline.ts:51,64` |
| LOW | Code Quality | `prisma.config.ts` appends `?` to already-parameterized URL | `prisma.config.ts` |
| LOW | Code Quality | No rate limiting between S2/OpenAlex/SSRN batches | `orchestrator.ts` |
