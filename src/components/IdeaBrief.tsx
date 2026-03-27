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
  type?: IdeaType;
  complexity?: Complexity | null;
  target?: string | null;
  isStarred?: boolean;
}

export function IdeaBrief({ 
  id, 
  concept, 
  type = 'saas' as IdeaType, 
  complexity = 'weekend' as Complexity, 
  target = 'Market', 
  isStarred = false 
}: IdeaBriefProps) {
  const comp = complexity || 'weekend';
  const displayTarget = target || 'Market';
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
      className="block group h-full"
    >
      <div className="bg-white rounded-lg border-l-4 border-indigo-500 p-5 shadow-sm hover:shadow-lg hover:border-indigo-600 transition-all duration-300 h-full flex flex-col animate-in fade-in slide-in-from-left duration-300">
        <div className="flex items-start justify-between mb-4">
          <span className={`px-2.5 py-1 rounded text-[10px] font-black uppercase tracking-widest ring-1 ring-inset ${TYPE_COLORS[type]}`}>
            {type}
          </span>
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
              {COMPLEXITY_LABELS[comp]}
            </span>
            <button 
              onClick={toggleStar}
              className={`text-xl transition-all hover:scale-125 ${starred ? 'text-amber-400 opacity-100 drop-shadow-sm' : 'text-stone-300 opacity-40 hover:text-amber-500 hover:opacity-100'}`}
            >
              {starred ? '★' : '☆'}
            </button>
          </div>
        </div>
        
        <div className="flex-1 mb-6">
          <h4 className="text-base font-black font-serif text-stone-900 leading-tight mb-3 group-hover:text-indigo-600 transition-colors">
            {concept}
          </h4>
          <p className="text-[11px] text-stone-500 leading-relaxed italic">
            Customer: <span className="text-stone-700 not-italic font-bold">{displayTarget}</span>
          </p>
        </div>

        <div className="mt-auto pt-4 border-t border-stone-50">
          <span className="text-[10px] text-indigo-500 font-black uppercase tracking-[0.2em] flex items-center gap-2 group-hover:gap-3 transition-all">
            Open Idea <span className="text-xs">→</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
