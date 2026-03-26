// src/lib/ingestion/semantic-scholar.ts

const S2_API = 'https://api.semanticscholar.org/graph/v1';
const S2_API_KEY = process.env.SEMANTIC_SCHOLAR_API_KEY;

export const S2_DOMAIN_QUERIES: Record<string, string[]> = {
  ai: ['machine learning applications', 'generative AI business', 'NLP practical'],
  marketing: ['consumer behavior digital', 'marketing strategy AI', 'advertising effectiveness'],
  sociology: ['social network dynamics', 'collective behavior online', 'urban technology'],
  futurology: ['technology forecasting', 'future of work', 'emerging technology impact'],
};

const FIELDS = 'paperId,externalIds,title,abstract,authors,publicationDate,url,fieldsOfStudy';

export interface S2Paper {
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

  const response = await fetch(`${S2_API}/paper/search/bulk?${params.toString()}`, { headers });

  if (response.status === 429) {
    // Rate limited — wait 5 seconds and retry (basic)
    await sleep(5000);
    return fetchS2Papers(query, token);
  }

  if (!response.ok) {
    throw new Error(`Semantic Scholar API error ${response.status}: ${await response.text()}`);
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
