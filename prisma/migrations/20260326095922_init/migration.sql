-- CreateEnum
CREATE TYPE "Source" AS ENUM ('arxiv', 'semantic_scholar', 'openalex', 'ssrn', 'google_scholar');

-- CreateEnum
CREATE TYPE "Domain" AS ENUM ('ai', 'marketing', 'sociology', 'futurology');

-- CreateEnum
CREATE TYPE "ProcessingStatus" AS ENUM ('pending', 'enriching', 'enriched', 'failed');

-- CreateEnum
CREATE TYPE "IdeaType" AS ENUM ('saas', 'api', 'consulting', 'content', 'marketplace', 'tool');

-- CreateEnum
CREATE TYPE "Complexity" AS ENUM ('weekend', 'month', 'quarter');

-- CreateEnum
CREATE TYPE "KanbanColumn" AS ENUM ('interesting', 'researching', 'validating', 'building');

-- CreateTable
CREATE TABLE "papers" (
    "id" TEXT NOT NULL,
    "external_id" TEXT NOT NULL,
    "source" "Source" NOT NULL,
    "title" TEXT NOT NULL,
    "authors" TEXT[],
    "abstract" TEXT,
    "published_at" TIMESTAMP(3),
    "url" TEXT NOT NULL,
    "domains" "Domain"[],
    "summary" TEXT,
    "commercial_signal" JSONB,
    "novelty_score" SMALLINT,
    "processing_status" "ProcessingStatus" NOT NULL DEFAULT 'pending',
    "processing_error" TEXT,
    "prompt_version" TEXT,
    "ingested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enriched_at" TIMESTAMP(3),

    CONSTRAINT "papers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ideas" (
    "id" TEXT NOT NULL,
    "concept" TEXT NOT NULL,
    "idea_type" "IdeaType" NOT NULL,
    "target_customer" TEXT,
    "revenue_model" TEXT,
    "complexity" "Complexity",
    "moat" TEXT,
    "domains" "Domain"[],
    "is_collision" BOOLEAN NOT NULL DEFAULT false,
    "starred" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "kanban_column" "KanbanColumn",
    "prompt_version" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ideas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idea_papers" (
    "idea_id" TEXT NOT NULL,
    "paper_id" TEXT NOT NULL,

    CONSTRAINT "idea_papers_pkey" PRIMARY KEY ("idea_id","paper_id")
);

-- CreateTable
CREATE TABLE "ingestion_cursors" (
    "id" TEXT NOT NULL,
    "source" "Source" NOT NULL,
    "cursor" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ingestion_cursors_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "papers_processing_status_idx" ON "papers"("processing_status");

-- CreateIndex
CREATE INDEX "papers_published_at_idx" ON "papers"("published_at" DESC);

-- CreateIndex
CREATE INDEX "papers_novelty_score_idx" ON "papers"("novelty_score" DESC);

-- CreateIndex
CREATE INDEX "papers_domains_idx" ON "papers"("domains");

-- CreateIndex
CREATE UNIQUE INDEX "papers_source_external_id_key" ON "papers"("source", "external_id");

-- CreateIndex
CREATE INDEX "ideas_starred_idx" ON "ideas"("starred");

-- CreateIndex
CREATE INDEX "ideas_is_collision_idx" ON "ideas"("is_collision");

-- CreateIndex
CREATE INDEX "ideas_idea_type_idx" ON "ideas"("idea_type");

-- CreateIndex
CREATE INDEX "ideas_complexity_idx" ON "ideas"("complexity");

-- CreateIndex
CREATE INDEX "ideas_created_at_idx" ON "ideas"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "idea_papers" ADD CONSTRAINT "idea_papers_idea_id_fkey" FOREIGN KEY ("idea_id") REFERENCES "ideas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idea_papers" ADD CONSTRAINT "idea_papers_paper_id_fkey" FOREIGN KEY ("paper_id") REFERENCES "papers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
