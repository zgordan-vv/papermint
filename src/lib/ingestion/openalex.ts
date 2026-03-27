// src/lib/ingestion/openalex.ts

const OA_API = 'https://api.openalex.org';
const OA_API_KEY = process.env.OPENALEX_API_KEY;
const OA_EMAIL = process.env.OPENALEX_EMAIL;  // For polite pool

export const OA_DOMAIN_SEARCHES: Record<string, string> = {
  ai: 'machine learning OR artificial intelligence OR deep learning OR large language model',
  marketing: 'consumer behavior OR digital marketing OR brand strategy OR advertising',
  sociology: 'social network OR collective behavior OR inequality OR cultural dynamics',
  futurology: 'future studies OR technology forecasting OR future of work OR emerging technology OR scenario planning OR future science',
};

export interface OAWork {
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
  query: string,
  cursor: string = '*',
  perPage: number = 50
): Promise<{ works: OAWork[]; nextCursor: string | null }> {
  const params = new URLSearchParams({
    search: query,
    filter: 'has_abstract:true,from_publication_date:' + getRecentDate(30),
    sort: 'publication_date:desc',
    per_page: perPage.toString(),
    cursor,
  });

  if (OA_API_KEY) params.set('api_key', OA_API_KEY);
  if (OA_EMAIL) params.set('mailto', OA_EMAIL);

  const response = await fetch(`${OA_API}/works?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`OpenAlex API error ${response.status}: ${await response.text()}`);
  }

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

function getRecentDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
}
