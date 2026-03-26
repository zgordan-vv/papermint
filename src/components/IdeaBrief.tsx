// src/components/IdeaBrief.tsx

import { IdeaType, Complexity } from '@/types';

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
  concept: string;
  type: IdeaType;
  complexity: Complexity;
  target: string;
}

export function IdeaBrief({ concept, type, complexity, target }: IdeaBriefProps) {
  return (
    <div className="bg-white rounded-lg border-l-4 border-indigo-500 p-4 shadow-sm hover:shadow-md transition-shadow group animate-in fade-in slide-in-from-left duration-300">
      <div className="flex items-start justify-between mb-2">
        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset ${TYPE_COLORS[type]}`}>
          {type}
        </span>
        <span className="text-[10px] font-medium text-gray-400">
          {COMPLEXITY_LABELS[complexity]}
        </span>
      </div>
      <h4 className="text-sm font-semibold text-gray-900 leading-tight mb-2 group-hover:text-indigo-600 transition-colors">
        {concept}
      </h4>
      <p className="text-[11px] text-gray-500 leading-relaxed italic">
        Customer: <span className="text-gray-700 not-italic font-medium">{target}</span>
      </p>
    </div>
  );
}
