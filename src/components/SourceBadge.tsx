// src/components/SourceBadge.tsx

import { Source } from '@/types';

const SOURCE_NAMES: Record<Source, string> = {
  arxiv: 'arXiv',
  semantic_scholar: 'Semantic Scholar',
  openalex: 'OpenAlex',
  ssrn: 'SSRN',
  google_scholar: 'Google Scholar',
};

export function SourceBadge({ source }: { source: Source }) {
  return (
    <span className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">
      {SOURCE_NAMES[source] || source}
    </span>
  );
}
