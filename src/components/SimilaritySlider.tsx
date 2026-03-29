// src/components/SimilaritySlider.tsx

'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';

export function SimilaritySlider() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [val, setVal] = useState(parseFloat(searchParams.get('threshold') || '0.35'));

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newThreshold = parseFloat(e.target.value);
    setVal(newThreshold);
    
    // Update URL with debounce or just direct push
    const params = new URLSearchParams(searchParams.toString());
    params.set('threshold', newThreshold.toString());
    router.push(`/favorites?${params.toString()}`);
  };

  if (!searchParams.get('q')) return null;

  return (
    <div className="flex flex-col gap-2 w-48">
      <div className="flex items-center justify-between px-1">
        <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Similarity Threshold</span>
        <span className="text-xs font-black text-indigo-500">{(val * 100).toFixed(0)}%</span>
      </div>
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={val}
        onChange={handleChange}
        className="w-full accent-indigo-500 h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer"
      />
      <div className="flex justify-between text-[8px] font-black text-stone-300 uppercase px-0.5">
        <span>Broad</span>
        <span>Strict Focus</span>
      </div>
    </div>
  );
}
