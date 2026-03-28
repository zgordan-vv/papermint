// src/components/SearchIdeas.tsx

'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

export function SearchIdeas() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    if (query) {
      params.set('q', query);
      params.set('tab', 'history'); // Show search results in history/recent tab for now or just any
    } else {
      params.delete('q');
    }
    router.push(`/favorites?${params.toString()}`);
  };

  return (
    <form onSubmit={handleSearch} className="relative w-full md:w-96 group">
      <div className="absolute inset-y-0 left-5 flex items-center pointer-events-none">
        <span className="text-stone-400 group-focus-within:text-indigo-500 transition-colors">🔍</span>
      </div>
      <input
        type="text"
        placeholder="Search with meaning... (e.g. 'mental health AI')"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="w-full bg-white border-2 border-stone-100 rounded-2xl py-4 pl-14 pr-6 text-sm font-medium text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 transition-all shadow-sm group-hover:border-stone-200"
      />
      {query && (
        <button 
          type="button"
          onClick={() => { setQuery(''); router.push('/favorites'); }}
          className="absolute inset-y-0 right-4 flex items-center text-stone-300 hover:text-stone-600 transition-colors"
        >
          ✕
        </button>
      )}
    </form>
  );
}
