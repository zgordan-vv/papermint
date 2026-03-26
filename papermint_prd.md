# PaperMint — Product Requirements Document

**Research-to-Business-Ideas Pipeline**
*Turn academic white papers into actionable business opportunities*

| | |
|---|---|
| **Author** | Viacheslav Zgordan |
| **Company** | CodeHummus |
| **Version** | 1.0 |
| **Date** | March 2026 |
| **Status** | Draft |

---

## 1. Overview

### 1.1 Problem Statement

Thousands of academic papers are published every week across AI, marketing, sociology, and futurology. Each one contains insights that could become a product, a consulting offer, or a content business. But the signal-to-noise ratio is brutal: finding commercially relevant research requires daily monitoring of multiple sources, reading abstracts, and connecting dots across disciplines. No existing tool combines paper discovery with structured business ideation.

### 1.2 Product Vision

PaperMint is a personal dashboard that automatically monitors academic paper sources, filters for commercially relevant research, and generates structured business idea briefs using AI. It transforms the passive act of reading papers into an active ideation pipeline.

### 1.3 Target User

Primary user: the product owner (Viacheslav Zgordan). A technical entrepreneur who reads research across multiple domains and wants a systematic way to convert academic insights into business opportunities. The tool is built for one user but architected so it could be opened to others later.

### 1.4 Success Metrics

| Metric | Target (Month 1) | Target (Month 3) |
|---|---|---|
| Papers ingested per week | 50+ | 150+ |
| Business ideas generated per week | 15+ | 40+ |
| Ideas starred/saved per month | 5+ | 15+ |
| Cross-domain collision ideas per month | 2+ | 8+ |

---

## 2. Data Sources & Ingestion

### 2.1 Primary Sources

| Source | Domains Covered | Access Method | Rate Limits | Priority |
|---|---|---|---|---|
| arxiv | AI, CS, quant. social sci. | REST API + RSS | Generous / free | P0 |
| Semantic Scholar | All academic (broad coverage) | REST API | 100 req/5 min (free) | P0 |
| SSRN | Social sciences, economics | RSS feeds | No limit (RSS) | P1 |
| OpenAlex | Open metadata, 250M+ works | REST API | 100K/day, polite pool | P1 |
| Google Scholar | Cross-domain discovery | Email alerts parsing | N/A | P2 |

### 2.2 Ingestion Pipeline

1. **Fetch** new papers since last run (using timestamps/cursors)
2. **Deduplicate** by DOI, arxiv ID, or title similarity (Jaccard > 0.85)
3. **Normalize** into a unified Paper schema (see Data Model)
4. **Store** raw paper data in the database
5. **Queue** for AI enrichment processing

### 2.3 Domain Taxonomy

Papers are classified into four primary domains. Each domain has subcategories for filtering:

- **AI**: machine learning, NLP, computer vision, reinforcement learning, AI safety, generative models
- **Marketing**: consumer behavior, digital marketing, brand strategy, pricing, advertising effectiveness
- **Sociology**: social networks, urban studies, inequality, collective behavior, cultural dynamics
- **Futurology**: technology forecasting, scenario planning, emerging tech impact, societal trends

---

## 3. AI Processing Layer

### 3.1 Enrichment Pipeline

Each paper goes through a multi-stage AI enrichment process using the Claude API (claude-sonnet-4-20250514):

#### Stage 1: Summarization

- Input: paper title, abstract, and (when available) full text or introduction
- Output: 2–3 sentence plain-language summary focused on what the research found, not how
- Constraint: no jargon, written so a non-academic founder could understand it in 10 seconds

#### Stage 2: Commercial Signal Extraction

- Input: paper summary + abstract
- Output: structured commercial signal assessment

The commercial signal includes: what real-world problem does this research address, who would pay to have this problem solved, what is the current state of solutions in this space, and a novelty score (1–5) indicating how new the insight is relative to existing commercial offerings.

#### Stage 3: Business Idea Generation

- Input: paper summary + commercial signal + domain tags
- Output: 1–3 structured business idea briefs

Each idea brief contains: a one-line concept, the idea type (SaaS, API, consulting, content, marketplace, tool), a target customer segment, a revenue model suggestion, a rough complexity estimate (weekend project / month / quarter), and a moat assessment (what makes this defensible).

#### Stage 4: Cross-Domain Collision (Weekly Batch)

Once per week, the system selects the top 10 papers from each domain (by novelty score) and runs a cross-pollination prompt: given these 40 papers across 4 domains, what unexpected combinations suggest business opportunities that span disciplines. This is the highest-value stage and the primary differentiator of the tool.

### 3.2 Prompt Architecture

Prompts are stored as versioned templates in the codebase, not hardcoded. Each stage has its own prompt file with clearly marked variables. This allows for iteration without code changes. Prompt versioning is tracked so that idea quality can be compared across prompt versions.

### 3.3 Cost Estimation

| Stage | Tokens/Paper | Papers/Week | Weekly Cost |
|---|---|---|---|
| Summarization | ~1,500 | 150 | ~$0.45 |
| Commercial Signal | ~2,000 | 150 | ~$0.60 |
| Idea Generation | ~3,000 | 150 | ~$0.90 |
| Cross-Domain (batch) | ~10,000 | 1 | ~$0.03 |
| **Total** | | | **~$2/week** |

*Estimates based on Claude Sonnet pricing. Actual costs may vary with prompt iteration and full-text availability.*

---

## 4. Data Model

### 4.1 Core Entities

**Paper**

| Field | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| external_id | string | arxiv ID, DOI, or SSRN ID |
| source | enum | arxiv \| semantic_scholar \| ssrn \| openalex \| google_scholar |
| title | string | Paper title |
| authors | string[] | List of author names |
| abstract | text | Original abstract |
| published_at | datetime | Publication date |
| url | string | Link to original paper |
| domains | enum[] | ai \| marketing \| sociology \| futurology |
| summary | text | AI-generated plain-language summary |
| commercial_signal | JSON | Structured commercial analysis |
| novelty_score | int (1-5) | How new/unique the insight is |
| processing_status | enum | pending \| enriched \| failed |
| ingested_at | datetime | When the paper was added |

**Idea**

| Field | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| paper_ids | UUID[] | Source paper(s) — can be multiple for collision ideas |
| concept | string | One-line idea description |
| idea_type | enum | saas \| api \| consulting \| content \| marketplace \| tool |
| target_customer | string | Who would buy this |
| revenue_model | string | How it makes money |
| complexity | enum | weekend \| month \| quarter |
| moat | string | What makes this defensible |
| domains | enum[] | Inherited from paper(s) |
| is_collision | boolean | Cross-domain idea flag |
| starred | boolean | User-saved flag |
| notes | text | User annotations |
| created_at | datetime | When generated |

---

## 5. Dashboard UI

### 5.1 Views

**Feed View (default)**
Reverse-chronological list of enriched papers with their generated ideas. Each card shows: paper title, source badge, domain tags, summary, novelty score (visual indicator), and expandable idea briefs. Infinite scroll with filters at the top.

**Ideas View**
All generated ideas as a filterable grid. Filter by: domain, idea type, complexity, starred status, collision vs. single-paper. Sort by: date, novelty score, complexity. Each card is compact: concept line, type badge, complexity badge, star toggle.

**Collisions View**
Weekly cross-domain ideas displayed as a network visualization. Each collision idea shows the 2–4 source papers from different domains and how their insights combine. This is the flagship view — the one that makes the tool unique.

**Saved View**
Starred ideas with user notes. Organized as a kanban-style board with columns: Interesting, Researching, Validating, Building. Drag-and-drop between columns.

### 5.2 Filters & Search

- Domain filter: AI, Marketing, Sociology, Futurology (multi-select)
- Idea type filter: SaaS, API, Consulting, Content, Marketplace, Tool
- Complexity filter: Weekend, Month, Quarter
- Date range picker
- Full-text search across paper titles, summaries, and idea concepts
- Novelty score threshold slider

### 5.3 Interactions

- Star/unstar ideas with one click
- Add notes to any idea (inline editing)
- Click through to original paper
- Manual trigger for re-processing a paper (e.g., after prompt improvements)
- Export starred ideas as Markdown or JSON

---

## 6. Technical Architecture

### 6.1 Recommended Stack

| Layer | Technology | Rationale |
|---|---|---|
| Frontend | Next.js + React | Familiar stack, SSR for dashboard performance |
| Styling | Tailwind CSS | Fast iteration, utility-first |
| Database | Supabase (Postgres) | Free tier generous, built-in auth, real-time, SQL |
| AI Processing | Claude API (Sonnet) | Best quality/cost ratio for structured output |
| Scheduler | Supabase Edge Functions + pg_cron | No separate infra needed |
| Hosting | Vercel | Zero-config Next.js deployment |
| Alternative DB | Firebase/Firestore | Already familiar, but Postgres better for this use case |

### 6.2 Architecture (Logical)

```
[Data Sources] → [Ingestion Workers] → [Postgres DB] → [AI Enrichment Queue] → [Claude API] → [Enriched DB] → [Next.js Dashboard]
```

The ingestion and enrichment are decoupled: papers are stored first, then enriched asynchronously. This means the dashboard always shows papers immediately, with enrichment status visible.

### 6.3 API Design

Internal API routes (Next.js API routes or Supabase functions):

- `GET /api/papers` — list papers with filters, pagination
- `GET /api/ideas` — list ideas with filters, pagination
- `PATCH /api/ideas/:id` — update star status, notes, kanban column
- `POST /api/papers/:id/reprocess` — re-run AI enrichment
- `POST /api/collisions/generate` — trigger cross-domain batch
- `GET /api/stats` — dashboard stats (papers this week, ideas generated, etc.)

---

## 7. Build Phases

### Phase 1: Data Pipeline (Weekend 1)

1. Set up Supabase project with Paper and Idea tables
2. Build arxiv API ingestion (daily cron, CS + stat categories)
3. Build Semantic Scholar API ingestion (keyword-based queries)
4. Implement deduplication logic
5. Verify: 50+ papers ingested per run, stored correctly

*Deliverable: papers flowing into database daily, viewable via Supabase dashboard.*

### Phase 2: AI Enrichment (Weekend 2)

1. Create prompt templates for all 3 stages (summary, signal, ideas)
2. Build enrichment worker that processes pending papers
3. Implement structured output parsing (JSON mode)
4. Add error handling and retry logic
5. Verify: papers enriched with summaries + ideas within 1 hour of ingestion

*Deliverable: enriched paper data in database, inspectable via SQL.*

### Phase 3: Dashboard MVP (Weekend 3)

1. Scaffold Next.js app with Tailwind
2. Build Feed View with paper cards and expandable ideas
3. Build Ideas View with filters and search
4. Implement star/save functionality
5. Add basic stats header (papers this week, ideas count)
6. Deploy to Vercel

*Deliverable: usable dashboard at a URL you can check daily.*

### Phase 4: Polish & Collisions (Week 4+)

- Build weekly cross-domain collision batch job
- Add Collisions View with network visualization
- Build Saved View with kanban board
- Add SSRN and Google Scholar sources
- Implement Markdown/JSON export
- Prompt iteration based on idea quality feedback

---

## 8. Risks & Mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| API rate limits (Semantic Scholar) | Medium | Implement backoff, cache aggressively, use OpenAlex as fallback |
| Low-quality AI ideas (generic/obvious) | High initially | Versioned prompts, feedback loop (starring = positive signal), iterate weekly |
| Paper volume overwhelming | Medium | Add novelty pre-filter before AI enrichment; only process papers with abstracts containing commercial keywords |
| Scope creep into a product | Medium | Keep it personal for 3 months. Only consider productization after validating personal utility |
| Futurology papers hard to find | High | Broaden to adjacent categories: technology forecasting, foresight, emerging tech, long-range planning |

---

## 9. Future Considerations

These are explicitly out of scope for the initial build but worth keeping in mind:

- Telegram notifications for high-novelty papers (score 4+)
- Weekly AI-generated digest email summarizing top ideas
- Integration with Notion for idea development
- RSS feed output so the dashboard itself becomes a subscribable source
- Multi-user version with shared idea boards (potential SaaS pivot)
- Full-text PDF processing for deeper analysis (significant cost increase)
- Trend detection: track which topics are accelerating across domains
