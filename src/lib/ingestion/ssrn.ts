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

const parser = new Parser({
  headers: {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    'Accept': 'application/rss+xml, application/xml, text/xml, */*'
  }
});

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
  // Support both abstract_id= and abstract= patterns
  const match = url.match(/abstract(?:_id)?=(\d+)/);
  if (match) return match[1];
  
  // Also support direct ID in URL patterns
  const directMatch = url.match(/\/(\d{6,8})(?:\/|$)/);
  if (directMatch) return directMatch[1];
  
  return url;
}
