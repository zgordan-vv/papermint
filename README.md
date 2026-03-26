# PaperMint — Research-to-Business Pipeline

**PaperMint** is a personal dashboard that monitors academic paper sources, filters for commercially relevant research, and generates structured business idea briefs using AI.

## Features
- **Daily Harvesting**: Automated fetching from arXiv, Semantic Scholar, OpenAlex, and SSRN (RSS).
- **AI Enrichment**: Multi-stage analysis with Claude 3.5 Sonnet to generate summaries and business ideas.
- **Premium Dashboard**: Professional, serif-heavy dark/light mode for idea exploration and execution tracking.

## Deployment to Vercel

The project is fully configured for zero-config Vercel deployment with automated cron jobs at 2:00 AM daily.

### 1. Connect Repository
Push this repository to GitHub/GitLab and connect it to a new project on [Vercel](https://vercel.com).

### 2. Configure Environment Variables
Set the following variables in your Vercel project settings:
- `ANTHROPIC_API_KEY`: Your sk-ant key.
- `DATABASE_URL`: The pooler connection string from Supabase.
- `DIRECT_URL`: The direct connection string for Prisma migrations.
- `CRON_SECRET`: Set this to `papermint_harvest_secret_2026` (as configured in the API routes).

### 3. Finalize Deployment
Once deployed, Vercel will automatically detect the `vercel.json` file and schedule your Daily Paper Harvesting and AI Enrichment jobs.

---

## Local Development
1. `npm install`
2. `npx prisma migrate dev`
3. `npm run dev`
4. Visit `http://localhost:3000` and click "Harvest Now" to begin your first manual harvest!
