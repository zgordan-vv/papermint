# PaperMint — Technical Implementation Plan

**Detailed engineering specification for building the Research-to-Ideas pipeline**

Version 1.0 | March 2026

---

## 1. Project Structure

```
papermint/
├── .env.local                    # Local environment variables
├── .env.example                  # Template for env vars
├── next.config.js
├── package.json
├── tailwind.config.js
├── tsconfig.json
│
├── prisma/
│   ├── schema.prisma             # Database schema (Prisma ORM)
│   └── migrations/               # Auto-generated migrations
│
├── src/
│   ├── app/                      # Next.js App Router
│   │   ├── layout.tsx
│   │   ├── page.tsx              # Feed View (default)
│   │   ├── ideas/
│   │   │   └── page.tsx          # Ideas View
│   │   ├── collisions/
│   │   │   └── page.tsx          # Collisions View
│   │   ├── saved/
│   │   │   └── page.tsx          # Saved / Kanban View
│   │   └── api/
│   │       ├── papers/
│   │       │   ├── route.ts      # GET /api/papers
│   │       │   └── [id]/
│   │       │       └── reprocess/
│   │       │           └── route.ts  # POST reprocess
│   │       ├── ideas/
│   │       │   ├── route.ts      # GET /api/ideas
│   │       │   └── [id]/
│   │       │       └── route.ts  # PATCH /api/ideas/:id
│   │       ├── collisions/
│   │       │   └── generate/
│   │       │       └── route.ts  # POST trigger collision batch
│   │       ├── stats/
│   │       │   └── route.ts      # GET /api/stats
│   │       └── cron/
│   │           ├── ingest/
│   │           │   └── route.ts  # Cron: daily ingestion
│   │           └── enrich/
│   │               └── route.ts  # Cron: AI enrichment
│   │
│   ├── lib/
│   │   ├── db.ts                 # Prisma client singleton
│   │   ├── claude.ts             # Claude API wrapper
│   │   ├── ingestion/
│   │   │   ├── arxiv.ts          # arxiv API client
│   │   │   ├── semantic-scholar.ts
│   │   │   ├── openalex.ts
│   │   │   ├── ssrn.ts           # RSS parser
│   │   │   └── dedup.ts          # Deduplication logic
│   │   ├── enrichment/
│   │   │   ├── pipeline.ts       # Orchestrates all stages
│   │   │   ├── summarize.ts      # Stage 1
│   │   │   ├── commercial-signal.ts  # Stage 2
│   │   │   ├── idea-gen.ts       # Stage 3
│   │   │   └── collision.ts      # Stage 4 (weekly)
│   │   └── prompts/
│   │       ├── v1/
│   │       │   ├── summarize.txt
│   │       │   ├── commercial-signal.txt
│   │       │   ├── idea-gen.txt
│   │       │   └── collision.txt
│   │       └── README.md         # Prompt versioning notes
│   │
│   ├── components/
│   │   ├── PaperCard.tsx
│   │   ├── IdeaCard.tsx
│   │   ├── IdeaBrief.tsx
│   │   ├── CollisionGraph.tsx
│   │   ├── KanbanBoard.tsx
│   │   ├── FilterBar.tsx
│   │   ├── NoveltyBadge.tsx
│   │   ├── DomainTag.tsx
│   │   ├── SourceBadge.tsx
│   │   ├── StatsHeader.tsx
│   │   └── StarButton.tsx
│   │
│   └── types/
│       └── index.ts              # Shared TypeScript types
│
└── scripts/
    ├── seed.ts                   # Seed DB with test data
    └── backfill-enrichment.ts    # One-off enrichment of existing papers
```

---

## 2. Database Schema

Using Prisma with Supabase (Postgres). This schema maps directly to the PRD data model but adds practical fields for operations.

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")  // Supabase requires this for migrations
}

enum Source {
  arxiv
  semantic_scholar
  openalex
  ssrn
  google_scholar
}

enum Domain {
  ai
  marketing
  sociology
  futurology
}

enum ProcessingStatus {
  pending
  enriching
  enriched
  failed
}

enum IdeaType {
  saas
  api
  consulting
  content
  marketplace
  tool
}

enum Complexity {
  weekend
  month
  quarter
}

enum KanbanColumn {
  interesting
  researching
  validating
  building
}

model Paper {
  id                String           @id @default(uuid())
  externalId        String           @map("external_id")
  source            Source
  title             String
  authors           String[]
  abstract          String?          @db.Text
  publishedAt       DateTime?        @map("published_at")
  url               String
  domains           Domain[]
  summary           String?          @db.Text
  commercialSignal  Json?            @map("commercial_signal")
  noveltyScore      Int?             @map("novelty_score") @db.SmallInt
  processingStatus  ProcessingStatus @default(pending) @map("processing_status")
  processingError   String?          @map("processing_error")
  promptVersion     String?          @map("prompt_version")
  ingestedAt        DateTime         @default(now()) @map("ingested_at")
  enrichedAt        DateTime?        @map("enriched_at")

  ideas             IdeaPaper[]

  @@unique([source, externalId])
  @@index([processingStatus])
  @@index([publishedAt(sort: Desc)])
  @@index([noveltyScore(sort: Desc)])
  @@index([domains])
  @@map("papers")
}

model Idea {
  id              String       @id @default(uuid())
  concept         String
  ideaType        IdeaType     @map("idea_type")
  targetCustomer  String?      @map("target_customer")
  revenueModel    String?      @map("revenue_model")
  complexity      Complexity?
  moat            String?
  domains         Domain[]
  isCollision     Boolean      @default(false) @map("is_collision")
  starred         Boolean      @default(false)
  notes           String?      @db.Text
  kanbanColumn    KanbanColumn? @map("kanban_column")
  promptVersion   String?      @map("prompt_version")
  createdAt       DateTime     @default(now()) @map("created_at")

  papers          IdeaPaper[]

  @@index([starred])
  @@index([isCollision])
  @@index([ideaType])
  @@index([complexity])
  @@index([createdAt(sort: Desc)])
  @@map("ideas")
}

model IdeaPaper {
  ideaId  String @map("idea_id")
  paperId String @map("paper_id")

  idea    Idea   @relation(fields: [ideaId], references: [id], onDelete: Cascade)
  paper   Paper  @relation(fields: [paperId], references: [id], onDelete: Cascade)

  @@id([ideaId, paperId])
  @@map("idea_papers")
}

model IngestionCursor {
  id        String   @id
  source    Source
  cursor    String   // Last timestamp, page token, or offset
  updatedAt DateTime @default(now()) @updatedAt @map("updated_at")

  @@map("ingestion_cursors")
}
```

### Index strategy

The schema includes indexes on every field used for filtering or sorting in the dashboard. The `@@unique([source, externalId])` constraint handles deduplication at the database level — attempting to insert a duplicate paper from the same source will throw a known error that the ingestion code catches and skips.

### Migrations

```bash
# Initial setup
npx prisma migrate dev --name init

# After schema changes
npx prisma migrate dev --name <description>

# Production
npx prisma migrate deploy
```

---

## 3. Data Source Integrations

### 3.1 arxiv

The arxiv API returns Atom XML. The Python `arxiv` library is the cleanest wrapper, but since we're in a Node.js stack, we'll use the REST API directly.

**Endpoint**: `http://export.arxiv.org/api/query`

**Query strategy**: Search by category, sorted by submission date descending. Run one query per domain-relevant category set.

```typescript
// src/lib/ingestion/arxiv.ts

import { parseStringPromise } from 'xml2js';

const ARXIV_API = 'http://export.arxiv.org/api/query';

// Category mappings to our domains
const DOMAIN_CATEGORIES: Record<string, string[]> = {
  ai: ['cs.AI', 'cs.LG', 'cs.CL', 'cs.CV', 'stat.ML', 'cs.NE'],
  marketing: ['econ.GN', 'cs.CY'],  // Limited coverage — supplement with Semantic Scholar
  sociology: ['cs.SI', 'physics.soc-ph', 'econ.GN'],
  futurology: ['cs.ET', 'cs.CY'],   // Limited — supplement with OpenAlex
};

interface ArxivPaper {
  externalId: string;
  title: string;
  authors: string[];
  abstract: string;
  publishedAt: Date;
  url: string;
  categories: string[];
}

export async function fetchArxivPapers(
  categories: string[],
  maxResults: number = 50,
  startIndex: number = 0
): Promise<ArxivPaper[]> {
  const catQuery = categories.map(c => `cat:${c}`).join('+OR+');
  const url = `${ARXIV_API}?search_query=${catQuery}&sortBy=submittedDate&sortOrder=descending&start=${startIndex}&max_results=${maxResults}`;

  const response = await fetch(url);
  const xml = await response.text();
  const parsed = await parseStringPromise(xml);

  const entries = parsed.feed?.entry || [];
  return entries.map((entry: any) => ({
    externalId: extractArxivId(entry.id[0]),
    title: entry.title[0].replace(/\s+/g, ' ').trim(),
    authors: entry.author?.map((a: any) => a.name[0]) || [],
    abstract: entry.summary?.[0]?.replace(/\s+/g, ' ').trim() || '',
    publishedAt: new Date(entry.published[0]),
    url: entry.id[0],
    categories: entry.category?.map((c: any) => c.$.term) || [],
  }));
}

function extractArxivId(idUrl: string): string {
  // http://arxiv.org/abs/2401.12345v1 → 2401.12345v1
  return idUrl.split('/abs/')[1] || idUrl;
}
```

**Rate limiting**: arxiv asks for no more than 1 request per 3 seconds. The ingestion job runs once daily and makes ~4 requests (one per domain group), so this is well within limits.

**Cursor strategy**: Store the `publishedAt` of the most recent paper per category group in `IngestionCursor`. On next run, only fetch papers newer than the cursor.

### 3.2 Semantic Scholar

The bulk search endpoint is most appropriate — it supports sorting and pagination.

**Endpoint**: `https://api.semanticscholar.org/graph/v1/paper/search/bulk`

**Rate limits**: 1 request per second with an API key (free to request), 100 requests per 5 minutes without.

```typescript
// src/lib/ingestion/semantic-scholar.ts

const S2_API = 'https://api.semanticscholar.org/graph/v1';
const S2_API_KEY = process.env.SEMANTIC_SCHOLAR_API_KEY;

const DOMAIN_QUERIES: Record<string, string[]> = {
  ai: ['machine learning applications', 'generative AI business', 'NLP practical'],
  marketing: ['consumer behavior digital', 'marketing strategy AI', 'advertising effectiveness'],
  sociology: ['social network dynamics', 'collective behavior online', 'urban technology'],
  futurology: ['technology forecasting', 'future of work', 'emerging technology impact'],
};

const FIELDS = 'paperId,externalIds,title,abstract,authors,publicationDate,url,fieldsOfStudy';

interface S2Paper {
  paperId: string;
  externalIds?: { DOI?: string; ArXiv?: string };
  title: string;
  abstract: string | null;
  authors: { name: string }[];
  publicationDate: string | null;
  url: string;
  fieldsOfStudy: string[] | null;
}

export async function fetchS2Papers(
  query: string,
  token?: string  // Pagination token
): Promise<{ papers: S2Paper[]; token: string | null }> {
  const params = new URLSearchParams({
    query,
    fields: FIELDS,
    limit: '100',
    sort: 'publicationDate:desc',
  });
  if (token) params.set('token', token);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (S2_API_KEY) headers['x-api-key'] = S2_API_KEY;

  const response = await fetch(`${S2_API}/paper/search/bulk?${params}`, { headers });

  if (response.status === 429) {
    // Rate limited — wait and retry
    const retryAfter = parseInt(response.headers.get('Retry-After') || '5');
    await sleep(retryAfter * 1000);
    return fetchS2Papers(query, token);
  }

  const data = await response.json();
  return {
    papers: data.data || [],
    token: data.token || null,
  };
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
```

**Cursor strategy**: Use the pagination `token` from bulk search. Store the last token and the timestamp of last run.

### 3.3 OpenAlex

OpenAlex has the broadest coverage and a very well-designed filter system. It's especially useful for marketing, sociology, and futurology papers that arxiv doesn't cover well.

**Endpoint**: `https://api.openalex.org/works`

**Rate limits**: 100,000 credits/day with a free API key (1 credit per request). More than enough.

```typescript
// src/lib/ingestion/openalex.ts

const OA_API = 'https://api.openalex.org';
const OA_API_KEY = process.env.OPENALEX_API_KEY;
const OA_EMAIL = process.env.OPENALEX_EMAIL;  // For polite pool

// OpenAlex topic IDs mapped to our domains
// These need to be discovered via the /topics endpoint first
const DOMAIN_FILTERS: Record<string, string> = {
  ai: 'topics.id:T10001|T10002',        // Replace with actual topic IDs after discovery
  marketing: 'topics.id:T20001|T20002',
  sociology: 'topics.id:T30001|T30002',
  futurology: 'topics.id:T40001|T40002',
};

// Alternative: keyword-based search (more flexible, no topic ID lookup needed)
const DOMAIN_SEARCHES: Record<string, string> = {
  ai: 'machine learning OR artificial intelligence OR deep learning OR large language model',
  marketing: 'consumer behavior OR digital marketing OR brand strategy OR advertising',
  sociology: 'social network OR collective behavior OR inequality OR cultural dynamics',
  futurology: 'technology forecasting OR future of work OR emerging technology OR scenario planning',
};

interface OAWork {
  id: string;
  doi: string | null;
  title: string;
  abstract_inverted_index: Record<string, number[]> | null;
  authorships: { author: { display_name: string } }[];
  publication_date: string | null;
  primary_location: { landing_page_url: string } | null;
  topics: { display_name: string; subfield: { display_name: string } }[];
}

export async function fetchOpenAlexWorks(
  domain: string,
  cursor: string = '*',
  perPage: number = 50
): Promise<{ works: OAWork[]; nextCursor: string | null }> {
  const searchQuery = DOMAIN_SEARCHES[domain];

  const params = new URLSearchParams({
    search: searchQuery,
    filter: 'has_abstract:true,from_publication_date:' + getThirtyDaysAgo(),
    sort: 'publication_date:desc',
    per_page: perPage.toString(),
    cursor,
  });

  if (OA_API_KEY) params.set('api_key', OA_API_KEY);
  if (OA_EMAIL) params.set('mailto', OA_EMAIL);

  const response = await fetch(`${OA_API}/works?${params}`);
  const data = await response.json();

  return {
    works: data.results || [],
    nextCursor: data.meta?.next_cursor || null,
  };
}

// OpenAlex stores abstracts as inverted indexes — reconstruct to plain text
export function reconstructAbstract(invertedIndex: Record<string, number[]>): string {
  const words: [number, string][] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      words.push([pos, word]);
    }
  }
  words.sort((a, b) => a[0] - b[0]);
  return words.map(w => w[1]).join(' ');
}

function getThirtyDaysAgo(): string {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().split('T')[0];
}
```

**Important**: OpenAlex stores abstracts as inverted indexes, not plain text. The `reconstructAbstract` function handles reconstruction. This is a common gotcha.

### 3.4 SSRN (RSS)

SSRN doesn't have a public API but offers RSS feeds per research network.

```typescript
// src/lib/ingestion/ssrn.ts

import Parser from 'rss-parser';

const SSRN_FEEDS: Record<string, string[]> = {
  marketing: [
    'https://papers.ssrn.com/sol3/Jeljour_results.cfm?form_name=journalBrowse&journal_id=955467&Network=no&lim=false&npage=1&SortOrder=ab_approval_date&stype=rss',
  ],
  sociology: [
    'https://papers.ssrn.com/sol3/Jeljour_results.cfm?form_name=journalBrowse&journal_id=955466&Network=no&lim=false&npage=1&SortOrder=ab_approval_date&stype=rss',
  ],
  futurology: [
    'https://papers.ssrn.com/sol3/Jeljour_results.cfm?form_name=journalBrowse&journal_id=955465&Network=no&lim=false&npage=1&SortOrder=ab_approval_date&stype=rss',
  ],
};

const parser = new Parser();

export async function fetchSSRNPapers(domain: string): Promise<any[]> {
  const feeds = SSRN_FEEDS[domain] || [];
  const papers = [];

  for (const feedUrl of feeds) {
    try {
      const feed = await parser.parseURL(feedUrl);
      for (const item of feed.items || []) {
        papers.push({
          externalId: extractSSRNId(item.link || ''),
          title: item.title || '',
          authors: [item.creator || item['dc:creator'] || 'Unknown'],
          abstract: item.contentSnippet || item.content || '',
          publishedAt: item.pubDate ? new Date(item.pubDate) : new Date(),
          url: item.link || '',
        });
      }
    } catch (err) {
      console.error(`SSRN feed error for ${domain}:`, err);
    }
  }

  return papers;
}

function extractSSRNId(url: string): string {
  const match = url.match(/abstract_id=(\d+)/);
  return match ? match[1] : url;
}
```

**Note**: SSRN RSS feed URLs may change. The URLs above are templates — you'll need to find the actual feed URLs for your target research networks from the SSRN browse page. This is a P1 source, so don't block Phase 1 on it.

### 3.5 Deduplication

```typescript
// src/lib/ingestion/dedup.ts

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Primary dedup: by source + externalId (handled by DB unique constraint)
// Secondary dedup: by DOI across sources
// Tertiary dedup: by title similarity (Jaccard on word sets)

export async function isDuplicate(
  externalId: string,
  source: string,
  title: string,
  doi?: string
): Promise<boolean> {
  // Check exact match by source + externalId
  const exactMatch = await prisma.paper.findUnique({
    where: { source_externalId: { source: source as any, externalId } },
  });
  if (exactMatch) return true;

  // Check by DOI if available
  if (doi) {
    const doiMatch = await prisma.paper.findFirst({
      where: {
        commercialSignal: { path: ['doi'], equals: doi },
      },
    });
    if (doiMatch) return true;
  }

  // Fuzzy title check (Jaccard similarity > 0.85)
  // Only check recent papers to keep it fast
  const recentPapers = await prisma.paper.findMany({
    where: {
      ingestedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    },
    select: { title: true },
  });

  const inputWords = new Set(normalizeTitle(title).split(' '));
  for (const paper of recentPapers) {
    const paperWords = new Set(normalizeTitle(paper.title).split(' '));
    if (jaccardSimilarity(inputWords, paperWords) > 0.85) return true;
  }

  return false;
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  const intersection = new Set([...a].filter(x => b.has(x)));
  const union = new Set([...a, ...b]);
  return intersection.size / union.size;
}
```

**Performance note**: The Jaccard check loads recent paper titles into memory. At 150 papers/week this is ~600 papers in the 30-day window, which is fine. If volume grows significantly, replace with a pg_trgm index and do the fuzzy matching in Postgres.

---

## 4. AI Enrichment Pipeline

### 4.1 Claude API Wrapper

```typescript
// src/lib/claude.ts

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const CLAUDE_MODEL = 'claude-sonnet-4-20250514';

interface ClaudeMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ClaudeResponse {
  content: { type: string; text: string }[];
  usage: { input_tokens: number; output_tokens: number };
}

export async function callClaude(
  systemPrompt: string,
  messages: ClaudeMessage[],
  maxTokens: number = 2000
): Promise<{ text: string; usage: { input: number; output: number } }> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Claude API error ${response.status}: ${error}`);
  }

  const data: ClaudeResponse = await response.json();
  const text = data.content
    .filter(block => block.type === 'text')
    .map(block => block.text)
    .join('\n');

  return {
    text,
    usage: {
      input: data.usage.input_tokens,
      output: data.usage.output_tokens,
    },
  };
}
```

### 4.2 Prompt Templates

Prompts live as plain text files with `{{variable}}` placeholders. This makes them easy to iterate on without touching code.

```
// src/lib/prompts/v1/summarize.txt

You are an expert at translating academic research into plain language
that a non-technical entrepreneur can understand.

Given the following academic paper, write a 2-3 sentence summary that:
- Focuses on WHAT was found, not HOW the research was conducted
- Uses no jargon or academic terminology
- A founder with no science background should understand it in 10 seconds
- Emphasizes any practical or real-world implications

Paper title: {{title}}

Paper abstract:
{{abstract}}

Respond with ONLY the summary, nothing else.
```

```
// src/lib/prompts/v1/commercial-signal.txt

You are a venture analyst who reads academic research to find
commercial opportunities.

Given this paper and its plain-language summary, analyze the commercial
potential. Respond ONLY with valid JSON (no markdown, no backticks):

{
  "problem": "What real-world problem does this research address?",
  "who_pays": "Who would pay to have this problem solved?",
  "current_solutions": "What solutions exist today in this space?",
  "novelty_score": 3,
  "novelty_rationale": "Why this score (1-5, where 5 = completely new insight with no commercial equivalent)"
}

Paper title: {{title}}
Summary: {{summary}}
Abstract: {{abstract}}

Scoring guide:
1 = well-known, many existing solutions
2 = known problem, but research adds a meaningful angle
3 = interesting twist that could differentiate a product
4 = genuinely new insight with few commercial applications
5 = breakthrough finding that could create a new market category
```

```
// src/lib/prompts/v1/idea-gen.txt

You are a serial entrepreneur with deep knowledge of SaaS, consulting,
and digital products. You read academic research to find business ideas.

Given this paper, its summary, and its commercial signal analysis,
generate 1-3 business ideas. Each idea must be specific enough that
someone could start building it this weekend.

Respond ONLY with valid JSON (no markdown, no backticks):

{
  "ideas": [
    {
      "concept": "One-line description of the business idea",
      "idea_type": "saas|api|consulting|content|marketplace|tool",
      "target_customer": "Specific customer segment",
      "revenue_model": "How this makes money",
      "complexity": "weekend|month|quarter",
      "moat": "What makes this defensible"
    }
  ]
}

Paper title: {{title}}
Summary: {{summary}}
Commercial signal: {{commercial_signal}}
Domains: {{domains}}

Rules:
- Be specific. "AI tool for businesses" is too vague. "Chrome extension
  that detects pricing manipulation on e-commerce sites using the
  deception patterns from this research" is specific enough.
- Weekend = a solo developer could build an MVP in 2-3 days
- Month = needs proper infrastructure, maybe a small team
- Quarter = requires significant data, partnerships, or regulatory work
- Every idea needs a real moat — "first mover" is not a moat
```

```
// src/lib/prompts/v1/collision.txt

You are an innovation strategist who specializes in cross-disciplinary
insights. You find business opportunities at the intersection of
different fields that nobody else is looking at.

Below are the top papers from 4 different domains this week.
Your job: find unexpected combinations — ideas that require insights
from 2 or more domains simultaneously.

These collision ideas are the most valuable because they're invisible
to anyone who only reads within one domain.

Respond ONLY with valid JSON (no markdown, no backticks):

{
  "collisions": [
    {
      "concept": "One-line business idea",
      "idea_type": "saas|api|consulting|content|marketplace|tool",
      "source_paper_ids": ["id1", "id2"],
      "domains_combined": ["ai", "sociology"],
      "insight": "Why combining these domains creates something new",
      "target_customer": "Who would buy this",
      "revenue_model": "How it makes money",
      "complexity": "weekend|month|quarter",
      "moat": "What makes this defensible"
    }
  ]
}

Generate 3-5 collision ideas.

=== AI PAPERS ===
{{ai_papers}}

=== MARKETING PAPERS ===
{{marketing_papers}}

=== SOCIOLOGY PAPERS ===
{{sociology_papers}}

=== FUTUROLOGY PAPERS ===
{{futurology_papers}}
```

### 4.3 Enrichment Pipeline

```typescript
// src/lib/enrichment/pipeline.ts

import { PrismaClient } from '@prisma/client';
import { callClaude } from '../claude';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();
const PROMPT_VERSION = 'v1';
const BATCH_SIZE = 10;

function loadPrompt(stage: string, vars: Record<string, string>): string {
  const template = fs.readFileSync(
    path.join(process.cwd(), `src/lib/prompts/${PROMPT_VERSION}/${stage}.txt`),
    'utf-8'
  );
  return Object.entries(vars).reduce(
    (text, [key, value]) => text.replaceAll(`{{${key}}}`, value),
    template
  );
}

export async function enrichPendingPapers(): Promise<{
  processed: number;
  failed: number;
  tokensUsed: number;
}> {
  let tokensUsed = 0;
  let processed = 0;
  let failed = 0;

  // Grab a batch of pending papers
  const papers = await prisma.paper.findMany({
    where: { processingStatus: 'pending' },
    orderBy: { ingestedAt: 'asc' },
    take: BATCH_SIZE,
  });

  for (const paper of papers) {
    try {
      // Mark as enriching (prevents double-processing)
      await prisma.paper.update({
        where: { id: paper.id },
        data: { processingStatus: 'enriching' },
      });

      // Stage 1: Summarize
      const summaryPrompt = loadPrompt('summarize', {
        title: paper.title,
        abstract: paper.abstract || 'No abstract available.',
      });
      const summaryResult = await callClaude(
        'You are a research summarizer.',
        [{ role: 'user', content: summaryPrompt }],
        500
      );
      tokensUsed += summaryResult.usage.input + summaryResult.usage.output;
      const summary = summaryResult.text.trim();

      // Stage 2: Commercial Signal
      const signalPrompt = loadPrompt('commercial-signal', {
        title: paper.title,
        summary,
        abstract: paper.abstract || '',
      });
      const signalResult = await callClaude(
        'You are a venture analyst. Respond only with valid JSON.',
        [{ role: 'user', content: signalPrompt }],
        800
      );
      tokensUsed += signalResult.usage.input + signalResult.usage.output;
      const commercialSignal = JSON.parse(
        signalResult.text.replace(/```json\n?|```/g, '').trim()
      );

      // Stage 3: Idea Generation
      const ideaPrompt = loadPrompt('idea-gen', {
        title: paper.title,
        summary,
        commercial_signal: JSON.stringify(commercialSignal),
        domains: paper.domains.join(', '),
      });
      const ideaResult = await callClaude(
        'You are a serial entrepreneur. Respond only with valid JSON.',
        [{ role: 'user', content: ideaPrompt }],
        1500
      );
      tokensUsed += ideaResult.usage.input + ideaResult.usage.output;
      const ideaData = JSON.parse(
        ideaResult.text.replace(/```json\n?|```/g, '').trim()
      );

      // Write everything to DB in a transaction
      await prisma.$transaction(async (tx) => {
        // Update paper
        await tx.paper.update({
          where: { id: paper.id },
          data: {
            summary,
            commercialSignal,
            noveltyScore: commercialSignal.novelty_score,
            processingStatus: 'enriched',
            promptVersion: PROMPT_VERSION,
            enrichedAt: new Date(),
          },
        });

        // Create ideas
        for (const idea of ideaData.ideas || []) {
          const createdIdea = await tx.idea.create({
            data: {
              concept: idea.concept,
              ideaType: idea.idea_type,
              targetCustomer: idea.target_customer,
              revenueModel: idea.revenue_model,
              complexity: idea.complexity,
              moat: idea.moat,
              domains: paper.domains,
              isCollision: false,
              promptVersion: PROMPT_VERSION,
            },
          });

          await tx.ideaPaper.create({
            data: {
              ideaId: createdIdea.id,
              paperId: paper.id,
            },
          });
        }
      });

      processed++;

      // Throttle to avoid rate limits
      await new Promise(r => setTimeout(r, 1000));

    } catch (err) {
      console.error(`Enrichment failed for paper ${paper.id}:`, err);
      await prisma.paper.update({
        where: { id: paper.id },
        data: {
          processingStatus: 'failed',
          processingError: err instanceof Error ? err.message : String(err),
        },
      });
      failed++;
    }
  }

  return { processed, failed, tokensUsed };
}
```

### 4.4 Cross-Domain Collision (Weekly)

```typescript
// src/lib/enrichment/collision.ts

import { PrismaClient } from '@prisma/client';
import { callClaude } from '../claude';

const prisma = new PrismaClient();

export async function generateCollisions(): Promise<number> {
  // Get top 10 papers per domain from the last 7 days
  const domains = ['ai', 'marketing', 'sociology', 'futurology'] as const;
  const domainPapers: Record<string, any[]> = {};

  for (const domain of domains) {
    domainPapers[domain] = await prisma.paper.findMany({
      where: {
        domains: { has: domain },
        processingStatus: 'enriched',
        enrichedAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      },
      orderBy: { noveltyScore: 'desc' },
      take: 10,
    });
  }

  // Format papers for the prompt
  const formatPapers = (papers: any[]) =>
    papers.map(p => `[${p.id}] ${p.title}\n${p.summary}`).join('\n\n');

  const prompt = loadPrompt('collision', {
    ai_papers: formatPapers(domainPapers.ai),
    marketing_papers: formatPapers(domainPapers.marketing),
    sociology_papers: formatPapers(domainPapers.sociology),
    futurology_papers: formatPapers(domainPapers.futurology),
  });

  const result = await callClaude(
    'You are an innovation strategist. Respond only with valid JSON.',
    [{ role: 'user', content: prompt }],
    3000
  );

  const data = JSON.parse(
    result.text.replace(/```json\n?|```/g, '').trim()
  );

  let created = 0;
  for (const collision of data.collisions || []) {
    await prisma.$transaction(async (tx) => {
      const idea = await tx.idea.create({
        data: {
          concept: collision.concept,
          ideaType: collision.idea_type,
          targetCustomer: collision.target_customer,
          revenueModel: collision.revenue_model,
          complexity: collision.complexity,
          moat: collision.moat,
          domains: collision.domains_combined,
          isCollision: true,
          promptVersion: PROMPT_VERSION,
        },
      });

      // Link to source papers
      for (const paperId of collision.source_paper_ids) {
        const paperExists = await tx.paper.findUnique({ where: { id: paperId } });
        if (paperExists) {
          await tx.ideaPaper.create({
            data: { ideaId: idea.id, paperId },
          });
        }
      }
    });
    created++;
  }

  return created;
}
```

---

## 5. API Routes

### 5.1 Cron Endpoints

These are called by Vercel Cron Jobs (configured in `vercel.json`).

```typescript
// src/app/api/cron/ingest/route.ts

import { NextResponse } from 'next/server';
import { fetchArxivPapers } from '@/lib/ingestion/arxiv';
import { fetchS2Papers } from '@/lib/ingestion/semantic-scholar';
import { fetchOpenAlexWorks, reconstructAbstract } from '@/lib/ingestion/openalex';
import { isDuplicate } from '@/lib/ingestion/dedup';
import { prisma } from '@/lib/db';

export const maxDuration = 300; // 5 min timeout for Vercel

export async function GET(request: Request) {
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const results = { arxiv: 0, s2: 0, openalex: 0, duplicates: 0, errors: 0 };

  // --- arxiv ---
  const arxivCategories = {
    ai: ['cs.AI', 'cs.LG', 'cs.CL', 'stat.ML'],
    sociology: ['cs.SI', 'physics.soc-ph'],
  };
  for (const [domain, cats] of Object.entries(arxivCategories)) {
    try {
      const papers = await fetchArxivPapers(cats, 30);
      for (const p of papers) {
        if (await isDuplicate(p.externalId, 'arxiv', p.title)) {
          results.duplicates++;
          continue;
        }
        await prisma.paper.create({
          data: {
            externalId: p.externalId,
            source: 'arxiv',
            title: p.title,
            authors: p.authors,
            abstract: p.abstract,
            publishedAt: p.publishedAt,
            url: p.url,
            domains: [domain as any],
          },
        }).catch(() => { results.duplicates++; }); // Unique constraint catch
        results.arxiv++;
      }
      await new Promise(r => setTimeout(r, 3000)); // arxiv rate limit
    } catch (err) {
      console.error(`arxiv ${domain} error:`, err);
      results.errors++;
    }
  }

  // --- Semantic Scholar ---
  const s2Queries = {
    marketing: 'consumer behavior digital marketing',
    sociology: 'social networks collective behavior',
    futurology: 'technology forecasting emerging technology',
  };
  for (const [domain, query] of Object.entries(s2Queries)) {
    try {
      const { papers } = await fetchS2Papers(query);
      for (const p of papers) {
        if (!p.abstract) continue;
        if (await isDuplicate(p.paperId, 'semantic_scholar', p.title)) {
          results.duplicates++;
          continue;
        }
        await prisma.paper.create({
          data: {
            externalId: p.paperId,
            source: 'semantic_scholar',
            title: p.title,
            authors: p.authors.map(a => a.name),
            abstract: p.abstract,
            publishedAt: p.publicationDate ? new Date(p.publicationDate) : null,
            url: `https://www.semanticscholar.org/paper/${p.paperId}`,
            domains: [domain as any],
          },
        }).catch(() => { results.duplicates++; });
        results.s2++;
      }
      await new Promise(r => setTimeout(r, 1100)); // S2 rate limit
    } catch (err) {
      console.error(`S2 ${domain} error:`, err);
      results.errors++;
    }
  }

  // --- OpenAlex ---
  for (const domain of ['ai', 'marketing', 'sociology', 'futurology']) {
    try {
      const { works } = await fetchOpenAlexWorks(domain, '*', 30);
      for (const w of works) {
        const abstract = w.abstract_inverted_index
          ? reconstructAbstract(w.abstract_inverted_index)
          : null;
        if (!abstract) continue;

        const externalId = w.id.replace('https://openalex.org/', '');
        if (await isDuplicate(externalId, 'openalex', w.title)) {
          results.duplicates++;
          continue;
        }

        await prisma.paper.create({
          data: {
            externalId,
            source: 'openalex',
            title: w.title,
            authors: w.authorships.map(a => a.author.display_name),
            abstract,
            publishedAt: w.publication_date ? new Date(w.publication_date) : null,
            url: w.primary_location?.landing_page_url || w.id,
            domains: [domain as any],
          },
        }).catch(() => { results.duplicates++; });
        results.openalex++;
      }
    } catch (err) {
      console.error(`OpenAlex ${domain} error:`, err);
      results.errors++;
    }
  }

  return NextResponse.json(results);
}
```

```typescript
// src/app/api/cron/enrich/route.ts

import { NextResponse } from 'next/server';
import { enrichPendingPapers } from '@/lib/enrichment/pipeline';

export const maxDuration = 300;

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result = await enrichPendingPapers();
  return NextResponse.json(result);
}
```

### 5.2 Vercel Cron Configuration

```json
// vercel.json
{
  "crons": [
    {
      "path": "/api/cron/ingest",
      "schedule": "0 6 * * *"
    },
    {
      "path": "/api/cron/enrich",
      "schedule": "30 6 * * *"
    },
    {
      "path": "/api/cron/enrich",
      "schedule": "0 7 * * *"
    },
    {
      "path": "/api/collisions/generate",
      "schedule": "0 8 * * 1"
    }
  ]
}
```

The schedule: ingest runs at 6:00 AM UTC daily, enrichment runs twice (6:30 and 7:00) to handle batches of 10 each, collisions run Monday at 8:00 AM.

### 5.3 Dashboard API Routes

```typescript
// src/app/api/papers/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  const where: any = {};

  // Domain filter
  const domains = params.get('domains')?.split(',');
  if (domains?.length) {
    where.domains = { hasSome: domains };
  }

  // Status filter
  const status = params.get('status');
  if (status) where.processingStatus = status;

  // Novelty threshold
  const minNovelty = params.get('min_novelty');
  if (minNovelty) where.noveltyScore = { gte: parseInt(minNovelty) };

  // Search
  const search = params.get('q');
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { summary: { contains: search, mode: 'insensitive' } },
    ];
  }

  // Date range
  const from = params.get('from');
  const to = params.get('to');
  if (from || to) {
    where.publishedAt = {};
    if (from) where.publishedAt.gte = new Date(from);
    if (to) where.publishedAt.lte = new Date(to);
  }

  // Pagination
  const page = parseInt(params.get('page') || '1');
  const perPage = parseInt(params.get('per_page') || '20');

  const [papers, total] = await Promise.all([
    prisma.paper.findMany({
      where,
      include: {
        ideas: {
          include: { idea: true },
        },
      },
      orderBy: { publishedAt: 'desc' },
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    prisma.paper.count({ where }),
  ]);

  return NextResponse.json({
    papers,
    pagination: {
      page,
      perPage,
      total,
      totalPages: Math.ceil(total / perPage),
    },
  });
}
```

```typescript
// src/app/api/ideas/[id]/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await request.json();

  const updateData: any = {};
  if (body.starred !== undefined) updateData.starred = body.starred;
  if (body.notes !== undefined) updateData.notes = body.notes;
  if (body.kanbanColumn !== undefined) updateData.kanbanColumn = body.kanbanColumn;

  const idea = await prisma.idea.update({
    where: { id: params.id },
    data: updateData,
  });

  return NextResponse.json(idea);
}
```

```typescript
// src/app/api/stats/route.ts

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalPapers,
    papersThisWeek,
    totalIdeas,
    ideasThisWeek,
    starredIdeas,
    collisionIdeas,
    pendingPapers,
    failedPapers,
  ] = await Promise.all([
    prisma.paper.count(),
    prisma.paper.count({ where: { ingestedAt: { gte: weekAgo } } }),
    prisma.idea.count(),
    prisma.idea.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.idea.count({ where: { starred: true } }),
    prisma.idea.count({ where: { isCollision: true } }),
    prisma.paper.count({ where: { processingStatus: 'pending' } }),
    prisma.paper.count({ where: { processingStatus: 'failed' } }),
  ]);

  return NextResponse.json({
    totalPapers,
    papersThisWeek,
    totalIdeas,
    ideasThisWeek,
    starredIdeas,
    collisionIdeas,
    pendingPapers,
    failedPapers,
  });
}
```

---

## 6. Environment Variables

```bash
# .env.example

# Database (Supabase)
DATABASE_URL="postgresql://postgres:[password]@db.[project].supabase.co:5432/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres:[password]@db.[project].supabase.co:5432/postgres"

# AI
ANTHROPIC_API_KEY="sk-ant-..."

# Data Sources
SEMANTIC_SCHOLAR_API_KEY=""       # Optional but recommended (free)
OPENALEX_API_KEY=""               # Required since Feb 2025 (free)
OPENALEX_EMAIL=""                 # For polite pool

# Cron Security
CRON_SECRET="generate-a-random-string-here"
```

---

## 7. Dependencies

```json
// package.json (key dependencies)
{
  "dependencies": {
    "next": "^15.0",
    "react": "^19.0",
    "react-dom": "^19.0",
    "@prisma/client": "^6.0",
    "xml2js": "^0.6",              // arxiv XML parsing
    "rss-parser": "^3.13",         // SSRN RSS
    "tailwindcss": "^4.0",
    "@dnd-kit/core": "^6.0",       // Kanban drag-and-drop
    "@dnd-kit/sortable": "^8.0",
    "d3": "^7.9",                  // Collision network graph
    "lucide-react": "^0.400"       // Icons
  },
  "devDependencies": {
    "prisma": "^6.0",
    "typescript": "^5.5",
    "@types/react": "^19.0",
    "@types/xml2js": "^0.4"
  }
}
```

---

## 8. Deployment

### Supabase Setup

1. Create project at supabase.com (free tier)
2. Copy the connection strings to `.env.local`
3. Run `npx prisma migrate deploy`
4. Enable pg_cron extension if using Supabase cron instead of Vercel cron

### Vercel Setup

1. Connect GitHub repo
2. Add all environment variables
3. Deploy — `vercel.json` cron config auto-activates on Pro plan
4. If on Hobby plan (no cron), use an external cron service (cron-job.org, free) to hit the endpoints

### Alternative: Self-hosted on a VPS

If you want to avoid Vercel Pro pricing for cron:

1. Deploy Next.js on any VPS (DigitalOcean droplet is fine)
2. Use system crontab for scheduling
3. Nginx reverse proxy in front
4. Total cost: ~$6/month (droplet) + ~$0 (Supabase free tier) + ~$8/month (Claude API)

---

## 9. Phase Checklist

### Phase 1: Data Pipeline (Weekend 1)

- [ ] `npx create-next-app papermint --typescript --tailwind --app`
- [ ] Install dependencies: `prisma`, `xml2js`, `rss-parser`
- [ ] Set up Supabase project, get connection strings
- [ ] Write `prisma/schema.prisma`
- [ ] Run initial migration
- [ ] Implement `src/lib/ingestion/arxiv.ts`
- [ ] Implement `src/lib/ingestion/semantic-scholar.ts`
- [ ] Implement `src/lib/ingestion/openalex.ts`
- [ ] Implement `src/lib/ingestion/dedup.ts`
- [ ] Implement `src/app/api/cron/ingest/route.ts`
- [ ] Test: trigger ingestion manually, verify papers in Supabase dashboard
- [ ] Set up cron (Vercel or external)

### Phase 2: AI Enrichment (Weekend 2)

- [ ] Get Anthropic API key
- [ ] Implement `src/lib/claude.ts`
- [ ] Write all 4 prompt templates in `src/lib/prompts/v1/`
- [ ] Implement `src/lib/enrichment/pipeline.ts`
- [ ] Implement `src/app/api/cron/enrich/route.ts`
- [ ] Test: manually trigger enrichment, verify summaries + ideas in DB
- [ ] Run `scripts/backfill-enrichment.ts` on papers from Phase 1
- [ ] Verify JSON parsing handles edge cases (malformed Claude responses)
- [ ] Set up enrichment cron

### Phase 3: Dashboard MVP (Weekend 3)

- [ ] Implement `src/app/api/papers/route.ts`
- [ ] Implement `src/app/api/ideas/route.ts` and `[id]/route.ts`
- [ ] Implement `src/app/api/stats/route.ts`
- [ ] Build `StatsHeader` component
- [ ] Build `PaperCard` with expandable idea briefs
- [ ] Build `FilterBar` with domain, type, complexity, search
- [ ] Build Feed View (`src/app/page.tsx`)
- [ ] Build Ideas View (`src/app/ideas/page.tsx`)
- [ ] Implement star/unstar (optimistic UI)
- [ ] Deploy to Vercel
- [ ] Verify end-to-end: ingestion → enrichment → dashboard

### Phase 4: Polish & Collisions (Week 4+)

- [ ] Implement `src/lib/enrichment/collision.ts`
- [ ] Build `CollisionGraph` component (d3 network visualization)
- [ ] Build Collisions View
- [ ] Build `KanbanBoard` component (drag-and-drop with @dnd-kit)
- [ ] Build Saved View
- [ ] Add SSRN RSS ingestion
- [ ] Add inline note editing on ideas
- [ ] Add Markdown/JSON export for starred ideas
- [ ] Implement reprocess endpoint
- [ ] Prompt iteration based on first few weeks of usage

---

## 10. Testing Strategy

No formal test suite for the MVP — this is a personal tool. Instead:

**Manual verification at each phase**:
- Phase 1: Query Supabase directly. Check paper count, source distribution, dedup working.
- Phase 2: Read 10 random summaries. Are they clear? Read 10 idea briefs. Are they specific?
- Phase 3: Use the dashboard daily for a week. Note friction points.

**Error monitoring**:
- Console logs for ingestion/enrichment failures
- `processingStatus: 'failed'` papers viewable in dashboard
- Vercel function logs for cron job monitoring

**Prompt quality feedback loop**:
- Starring an idea = positive signal
- After 2 weeks, query: "what % of ideas from each prompt version get starred?"
- Iterate prompts based on this data

---

## 11. Cost Summary

| Item | Monthly Cost |
|---|---|
| Supabase (free tier) | $0 |
| Vercel (Hobby) | $0 |
| Claude API (~150 papers/week) | ~$8 |
| Semantic Scholar API key | $0 (free) |
| OpenAlex API key | $0 (free) |
| Domain (optional) | ~$1 |
| **Total** | **~$9/month** |

If using Vercel Pro for cron jobs: add $20/month. Alternative: use cron-job.org (free) to hit endpoints externally.
