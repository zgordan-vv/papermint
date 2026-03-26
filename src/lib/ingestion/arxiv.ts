// src/lib/ingestion/arxiv.ts

import { parseStringPromise } from 'xml2js';

const ARXIV_API = 'http://export.arxiv.org/api/query';

// Category mappings to our domains
export const DOMAIN_CATEGORIES: Record<string, string[]> = {
  ai: ['cs.AI', 'cs.LG', 'cs.CL', 'cs.CV', 'stat.ML', 'cs.NE'],
  marketing: ['econ.GN', 'cs.CY'],  // Limited coverage — supplement with Semantic Scholar
  sociology: ['cs.SI', 'physics.soc-ph', 'econ.GN'],
  futurology: ['cs.ET', 'cs.CY'],   // Limited — supplement with OpenAlex
};

export interface ArxivPaper {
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
  const queryParams = new URLSearchParams({
    search_query: catQuery,
    sortBy: 'submittedDate',
    sortOrder: 'descending',
    start: startIndex.toString(),
    max_results: maxResults.toString(),
  });

  const url = `${ARXIV_API}?${queryParams.toString()}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Arxiv API error ${response.status}: ${await response.text()}`);
  }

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
  if (idUrl.includes('/abs/')) {
    return idUrl.split('/abs/')[1].split('/')[0];
  }
  return idUrl;
}
