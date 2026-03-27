// src/lib/ingestion/orchestrator.ts

import prisma from '@/lib/db';
import { Source, Domain, Prisma } from '@prisma/client';
import { fetchArxivPapers, DOMAIN_CATEGORIES } from './arxiv';
import { fetchS2Papers, S2_DOMAIN_QUERIES } from './semantic-scholar';
import { fetchOpenAlexWorks, OA_DOMAIN_SEARCHES, reconstructAbstract } from './openalex';
import { fetchSSRNPapers } from './ssrn';
import { isDuplicate } from './dedup';

async function safeCreatePaper(data: Prisma.PaperCreateInput) {
  try {
    // Cap future dates to Now
    if (data.publishedAt && new Date(data.publishedAt as Date) > new Date()) {
      data.publishedAt = new Date();
    }
    return await prisma.paper.create({ data });
  } catch (err: any) {
    if (err.code === 'P2002') {
      return null;
    }
    throw err;
  }
}

async function getCursor(source: Source): Promise<string | null> {
  const cursor = await prisma.ingestionCursor.findUnique({
    where: { source }
  });
  return cursor?.cursor || null;
}

async function updateCursor(source: Source, cursor: string) {
  const existing = await prisma.ingestionCursor.findFirst({ where: { source } });
  if (existing) {
    await prisma.ingestionCursor.update({ 
      where: { id: existing.id }, 
      data: { cursor } 
    });
  } else {
    await prisma.ingestionCursor.create({ 
      data: { source, cursor } 
    });
  }
}

export async function runIngestion() {
  console.log('Starting intelligent parallel ingestion run...');
  const startTime = Date.now();

  const tasks = [
    // 1. Arxiv
    (async () => {
      const source = Source.arxiv;
      const lastCursor = await getCursor(source);
      let latestPublished = lastCursor || '1970-01-01';

      for (const [domain, categories] of Object.entries(DOMAIN_CATEGORIES)) {
        console.log(`[Arxiv] Fetching: ${domain}`);
        try {
          const papers = await fetchArxivPapers(categories, 20);
          for (const p of papers) {
            // Skip if paper is older than our last crawl (simple cursor)
            if (p.publishedAt.toISOString() <= latestPublished) continue;
            
            if (await isDuplicate(p.externalId, source, p.title)) continue;
            
            await safeCreatePaper({
              externalId: p.externalId,
              source,
              title: p.title,
              authors: p.authors,
              abstract: p.abstract,
              publishedAt: p.publishedAt,
              url: p.url,
              domains: [domain as Domain],
            });

            if (p.publishedAt.toISOString() > latestPublished) {
              latestPublished = p.publishedAt.toISOString();
            }
          }
          await new Promise(r => setTimeout(r, 1000));
        } catch (err) {
          console.error(`Error in Arxiv ${domain}:`, err);
        }
      }
      await updateCursor(source, latestPublished);
    })(),

    // 2. Semantic Scholar
    (async () => {
      const source = Source.semantic_scholar;
      const lastCursor = await getCursor(source);
      let latestPublished = lastCursor || '1970-01-01';

      for (const [domain, queries] of Object.entries(S2_DOMAIN_QUERIES)) {
        for (const query of queries) {
          console.log(`[S2] Fetching: ${domain} - ${query}`);
          try {
            const { papers } = await fetchS2Papers(query);
            for (const p of papers) {
              const pubDate = p.publicationDate ? new Date(p.publicationDate).toISOString() : '1970-01-01';
              if (pubDate <= latestPublished) continue;

              if (await isDuplicate(p.paperId, source, p.title)) continue;
              
              await safeCreatePaper({
                externalId: p.paperId,
                source,
                title: p.title,
                authors: p.authors.map(a => a.name),
                abstract: p.abstract,
                publishedAt: p.publicationDate ? new Date(p.publicationDate) : null,
                url: p.url,
                domains: [domain as Domain],
              });

              if (pubDate > latestPublished) {
                latestPublished = pubDate;
              }
            }
          } catch (err) {
            console.error(`Error in S2 ${domain}:`, err);
          }
        }
      }
      await updateCursor(source, latestPublished);
    })(),

    // 3. OpenAlex
    (async () => {
      const source = Source.openalex;
      for (const [domain, query] of Object.entries(OA_DOMAIN_SEARCHES)) {
        console.log(`[OpenAlex] Fetching: ${domain}`);
        try {
          const { works } = await fetchOpenAlexWorks(query);
          for (const w of works) {
            if (await isDuplicate(w.id, source, w.title)) continue;
            await safeCreatePaper({
              externalId: w.id,
              source,
              title: w.title,
              authors: w.authorships.map(a => a.author.display_name),
              abstract: w.abstract_inverted_index ? reconstructAbstract(w.abstract_inverted_index) : null,
              publishedAt: w.publication_date ? new Date(w.publication_date) : null,
              url: w.primary_location?.landing_page_url || w.id,
              domains: [domain as Domain],
            });
          }
        } catch (err) {
          console.error(`Error in OpenAlex ${domain}:`, err);
        }
      }
    })(),

    // 4. SSRN
    (async () => {
      const source = Source.ssrn;
      for (const domain of Object.keys(Domain)) {
        const d = domain.toLowerCase() as Domain;
        try {
          const papers = await fetchSSRNPapers(d);
          for (const p of papers) {
            if (await isDuplicate(p.externalId, source, p.title)) continue;
            await safeCreatePaper({
              externalId: p.externalId,
              source,
              title: p.title,
              authors: p.authors,
              abstract: p.abstract,
              publishedAt: p.publishedAt,
              url: p.url,
              domains: [d],
            });
          }
        } catch (err) { }
      }
    })()
  ];

  await Promise.all(tasks);
  
  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`Intelligent Ingestion completed in ${duration}s.`);
}
