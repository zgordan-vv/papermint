// src/lib/ingestion/orchestrator.ts

import prisma from '@/lib/db';
import { Source, Domain } from '@prisma/client';
import { fetchArxivPapers, DOMAIN_CATEGORIES } from './arxiv';
import { fetchS2Papers, S2_DOMAIN_QUERIES } from './semantic-scholar';
import { fetchOpenAlexWorks, OA_DOMAIN_SEARCHES, reconstructAbstract } from './openalex';
import { fetchSSRNPapers } from './ssrn';
import { isDuplicate } from './dedup';

async function safeCreatePaper(data: any) {
  try {
    return await prisma.paper.create({ data });
  } catch (err: any) {
    if (err.code === 'P2002') {
      console.log(`Skipping duplicate paper caught by DB: ${data.title}`);
      return null;
    }
    throw err;
  }
}

export async function runIngestion() {
  console.log('Starting ingestion run...');

  // 1. Arxiv Ingestion
  for (const [domain, categories] of Object.entries(DOMAIN_CATEGORIES)) {
    console.log(`Fetching Arxiv papers for domain: ${domain}`);
    try {
      const papers = await fetchArxivPapers(categories, 20);
      for (const p of papers) {
        if (await isDuplicate(p.externalId, Source.arxiv, p.title)) continue;

        await safeCreatePaper({
          externalId: p.externalId,
          source: Source.arxiv,
          title: p.title,
          authors: p.authors,
          abstract: p.abstract,
          publishedAt: p.publishedAt,
          url: p.url,
          domains: [domain as Domain],
        });
      }
    } catch (err) {
      console.error(`Error ingesting Arxiv papers for ${domain}:`, err);
    }
  }

  // 2. Semantic Scholar Ingestion
  for (const [domain, queries] of Object.entries(S2_DOMAIN_QUERIES)) {
    for (const query of queries) {
      console.log(`Fetching Semantic Scholar papers for domain: ${domain}, query: ${query}`);
      try {
        const { papers } = await fetchS2Papers(query);
        for (const p of papers) {
          if (await isDuplicate(p.paperId, Source.semantic_scholar, p.title)) continue;

          await safeCreatePaper({
            externalId: p.paperId,
            source: Source.semantic_scholar,
            title: p.title,
            authors: p.authors.map(a => a.name),
            abstract: p.abstract,
            publishedAt: p.publicationDate ? new Date(p.publicationDate) : null,
            url: p.url,
            domains: [domain as Domain],
          });
        }
      } catch (err) {
        console.error(`Error ingesting S2 papers for ${domain}:`, err);
      }
    }
  }

  // 3. OpenAlex Ingestion
  for (const [domain, query] of Object.entries(OA_DOMAIN_SEARCHES)) {
    console.log(`Fetching OpenAlex works for domain: ${domain}`);
    try {
      const { works } = await fetchOpenAlexWorks(query);
      for (const w of works) {
        if (await isDuplicate(w.id, Source.openalex, w.title)) continue;

        await safeCreatePaper({
          externalId: w.id,
          source: Source.openalex,
          title: w.title,
          authors: w.authorships.map(a => a.author.display_name),
          abstract: w.abstract_inverted_index ? reconstructAbstract(w.abstract_inverted_index) : null,
          publishedAt: w.publication_date ? new Date(w.publication_date) : null,
          url: w.primary_location?.landing_page_url || w.id,
          domains: [domain as Domain],
        });
      }
    } catch (err) {
      console.error(`Error ingesting OpenAlex works for ${domain}:`, err);
    }
  }

  // 4. SSRN Ingestion
  for (const domain of Object.keys(Domain)) {
    const d = domain.toLowerCase() as Domain;
    console.log(`Fetching SSRN papers for domain: ${d}`);
    try {
      const papers = await fetchSSRNPapers(d);
      for (const p of papers) {
        if (await isDuplicate(p.externalId, Source.ssrn, p.title)) continue;

        await safeCreatePaper({
          externalId: p.externalId,
          source: Source.ssrn,
          title: p.title,
          authors: p.authors,
          abstract: p.abstract,
          publishedAt: p.publishedAt,
          url: p.url,
          domains: [d],
        });
      }
    } catch (err) {
      // Intentionally quiet fallback for configured domains
    }
  }

  console.log('Ingestion run complete.');
}
