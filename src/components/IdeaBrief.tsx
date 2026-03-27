// src/components/IdeaBrief.tsx

'use client';

import { IdeaType, Complexity } from '@/types';
import { toggleStarIdea } from '@/app/actions/ideas';
import { useState } from 'react';
import Link from 'next/link';

const TYPE_COLORS: Record<IdeaType, string> = {
  saas: 'bg-blue-50 text-blue-600 ring-blue-100',
  api: 'bg-cyan-50 text-cyan-600 ring-cyan-100',
  consulting: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  content: 'bg-rose-50 text-rose-600 ring-rose-100',
  marketplace: 'bg-violet-50 text-violet-600 ring-violet-100',
  tool: 'bg-amber-50 text-amber-600 ring-amber-100',
};

const COMPLEXITY_LABELS: Record<Complexity, string> = {
  weekend: '🚀 Weekend MVP',
  month: '📅 1 Month',
  quarter: '🏛️ Quarterly Project',
};

interface IdeaBriefProps {
  id: string;
  concept: string;
  type: IdeaType;
  complexity: Complexity;
  target: string;
  isStarred?: boolean;
}

export function IdeaBrief({ id, concept, type, complexity, target, isStarred = false }: IdeaBriefProps) {
  const [starred, setStarred] = useState(isStarred);

  const toggleStar = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Optimistic update
    setStarred(!starred);
    
    const res = await toggleStarIdea(id);
    if (!res.success) {
      // Rollback
      setStarred(starred);
    }
  };

  return (
    <Link
      href={`/ideas/${id}`}
      target="_blank"
      className="block group"
    >
      <div className="bg-white rounded-lg border-l-4 border-indigo-500 p-4 shadow-sm hover:shadow-md hover:border-indigo-600 transition-all group animate-in fade-in slide-in-from-left duration-300">
        <div className="flex items-start justify-between mb-2">
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset ${TYPE_COLORS[type]}`}>
            {type}
          </span>
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-medium text-gray-400">
              {COMPLEXITY_LABELS[complexity]}
            </span>
            <button 
              onClick={toggleStar}
              className={`text-lg transition-all hover:scale-125 ${starred ? 'text-amber-400 opacity-100 drop-shadow-sm' : 'text-stone-400 opacity-60 hover:text-amber-500 hover:opacity-100'}`}
            >
              {starred ? '★' : '☆'}
            </button>
          </div>
        </div>
        <h4 className="text-sm font-semibold text-gray-900 leading-tight mb-2 group-hover:text-indigo-600 transition-colors">
          {concept}
        </h4>
        <p className="text-[11px] text-gray-500 leading-relaxed italic">
          Customer: <span className="text-gray-700 not-italic font-medium">{target}</span>
        </p>
        <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest mt-2 block opacity-0 group-hover:opacity-100 transition-opacity">
          View full idea →
        </span>
      </div>
    </Link>
  );
}
