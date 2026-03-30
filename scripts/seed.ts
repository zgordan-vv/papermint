// scripts/seed.ts

import { PrismaClient, Source, Domain, ProcessingStatus, IdeaType, Complexity, KanbanColumn } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import 'dotenv/config';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool as any);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding initial data...');

  // 1. Seed some enriched papers
  const paper1 = await prisma.paper.upsert({
    where: { source_externalId: { source: Source.arxiv, externalId: '2403.00001' } },
    update: {},
    create: {
      externalId: '2403.00001',
      source: Source.arxiv,
      title: 'Attention Is All You Need for Local E-commerce Optimization',
      authors: ['Ashish Vaswani', 'Noam Shazeer'],
      abstract: 'This paper explores how Transformer architectures can be applied to local e-commerce ranking problems where user behavior is highly seasonal and geographically constrained...',
      publishedAt: new Date(),
      url: 'https://arxiv.org/abs/1706.03762', // Just a placeholder url
      domains: [Domain.ai, Domain.marketing],
      summary: 'Transformers are not just for language — they are incredibly efficient at predicting what local customers want by looking at neighborhood buying patterns. This research suggests a way to build highly targeted local recommendation engines without massive datasets.',
      noveltyScore: 4,
      processingStatus: ProcessingStatus.enriched,
      enrichedAt: new Date(),
    },
  });

  // 2. Seed some business ideas
  await prisma.idea.create({
    data: {
      concept: 'Hyper-Local Inventory Prediction API',
      ideaType: IdeaType.api,
      targetCustomer: 'Mid-sized retail chains and dark stores',
      revenueModel: 'SaaS / Usage-based',
      complexity: Complexity.weekend,
      moat: 'Proprietary fine-tuning on neighborhood-specific seasonality data patterns.',
      domains: [Domain.ai, Domain.marketing],
      starred: true,
      kanbanColumn: KanbanColumn.interesting,
      papers: {
        create: { paperId: paper1.id }
      }
    }
  });

  const paper2 = await prisma.paper.upsert({
    where: { source_externalId: { source: Source.semantic_scholar, externalId: 's2-98765' } },
    update: {},
    create: {
      externalId: 's2-98765',
      source: Source.semantic_scholar,
      title: 'The Sociology of Remote Work: Impact on Urban Core Revitalization',
      authors: ['Jane Doe', 'John Smith'],
      abstract: 'We analyze the migration patterns of high-earning remote workers from urban centers to secondary cities and the resulting shift in demand for physical infrastructure...',
      publishedAt: new Date(),
      url: 'https://semanticscholar.org/paper/remote-work-sociology',
      domains: [Domain.sociology, Domain.futurology],
      summary: 'The "urban core" is moving to the suburbs. As knowledge workers leave big cities, a new market for "Professional Hubs" is emerging — high-end coworking spaces that are built into coffee shops and residential complexes rather than office towers.',
      noveltyScore: 5,
      processingStatus: ProcessingStatus.enriched,
      enrichedAt: new Date(),
    },
  });

  await prisma.idea.create({
    data: {
      concept: '"Hub-and-Coffee" Franchise Model',
      ideaType: IdeaType.consulting,
      targetCustomer: 'Commercial real estate developers in secondary cities',
      revenueModel: 'Franchise fee + Revenue share',
      complexity: Complexity.month,
      moat: 'First-mover advantage in high-end neighborhood workplace branding.',
      domains: [Domain.sociology, Domain.futurology],
      starred: true,
      kanbanColumn: KanbanColumn.researching,
      papers: {
        create: { paperId: paper2.id }
      }
    }
  });

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
