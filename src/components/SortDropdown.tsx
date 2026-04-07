// src/components/SortDropdown.tsx

'use client';

import { useRouter, useSearchParams } from 'next/navigation';

export function SortDropdown() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentSort = searchParams.get('sort') || 'db_newest';
  const onlyEnriched = searchParams.get('filter') === 'enriched';

  if (!onlyEnriched) return null;

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('sort', e.target.value);
    params.set('page', '1'); // Reset to page 1 on sort change
    router.push(`/?${params.toString()}`);
  };

  return (
    <div className="flex items-center gap-3">
      <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest pt-0.5">Sort by:</span>
      <select 
        value={currentSort}
        onChange={handleSortChange}
        className="bg-white border-2 border-stone-100 rounded-xl px-4 py-2 text-xs font-bold text-stone-700 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 transition-all cursor-pointer hover:border-stone-200"
      >
        <option value="recently_enriched">Recently Enriched Ideas</option>
        <option value="paper_newest">Latest Academic Research</option>
        <option value="db_newest">Latest in Database</option>
        <option value="shuffle">Serendipity (Shuffle)</option>
      </select>
    </div>
  );
}
