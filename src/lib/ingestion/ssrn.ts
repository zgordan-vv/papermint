// src/lib/ingestion/ssrn.ts

import Parser from 'rss-parser';

export const SSRN_FEEDS: Record<string, string[]> = {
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
      for (const item of (feed.items || [])) {
        papers.push({
          externalId: extractSSRNId(item.link || ''),
          title: item.title || '',
          authors: [item.creator || (item as any)['dc:creator'] || 'Unknown'],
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
