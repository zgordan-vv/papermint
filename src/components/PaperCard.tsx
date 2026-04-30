'use client';

import { Source, Domain, ProcessingStatus } from '@/types';
import { SourceBadge } from './SourceBadge';
import { DomainTag } from './DomainTag';
import { NoveltyBadge } from './NoveltyBadge';
import { IdeaBrief } from './IdeaBrief';
import { retrySinglePaperAction } from '@/app/actions/harvest';
import { useState } from 'react';

interface PaperCardProps {
  paper: {
    id: string;
    title: string;
    authors: string[];
    abstract: string | null;
    summary: string | null;
    source: Source;
    domains: Domain[];
    noveltyScore: number | null;
    processingStatus: ProcessingStatus;
    publishedAt: Date | null;
    url: string;
    ideas: {
      id: string;
      concept: string;
      ideaType: any;
      complexity: any;
      targetCustomer: string | null;
      starred: boolean;
    }[];
  };
}

export function PaperCard({ paper }: PaperCardProps) {
  const [status, setStatus] = useState<ProcessingStatus>(paper.processingStatus);
  const [loading, setLoading] = useState(false);

  const handleRetry = async () => {
    setLoading(true);
    const res = await retrySinglePaperAction(paper.id);
    if (res.success) {
      setStatus('pending' as any);
      // Optional: you could trigger the global enrichment here or just let the user click the main button
    }
    setLoading(false);
  };

  return (
    <div className="bg-stone-50/50 rounded-2xl border border-stone-200 p-6 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.1)] transition-all duration-300 group">
      <div className="flex flex-col md:flex-row justify-between items-start gap-4 mb-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <SourceBadge source={paper.source} />
            {paper.noveltyScore && <NoveltyBadge score={paper.noveltyScore} />}
          </div>
          <h2 className="text-xl font-bold font-serif text-stone-900 group-hover:text-indigo-900 transition-colors leading-tight">
            <a href={paper.url} target="_blank" rel="noopener noreferrer">
              {paper.title}
            </a>
          </h2>
          <p className="text-[11px] text-stone-400 font-medium mt-1">
            {paper.authors.join(', ')} • {paper.publishedAt ? new Date(paper.publishedAt).toLocaleDateString() : 'Unknown date'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {Array.isArray(paper.domains) && paper.domains.map(d => <DomainTag key={d} domain={d} />)}
        </div>
      </div>

      <div className="mb-6">
        {paper.summary ? (
          <div className="bg-white/60 rounded-xl p-4 border border-stone-100">
            <span className="text-[10px] font-bold text-stone-300 uppercase tracking-widest block mb-2">FOUNDER SUMMARY</span>
            <p className="text-sm text-stone-600 leading-relaxed font-medium line-clamp-3 group-hover:line-clamp-none transition-all duration-500">
              {paper.summary}
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <div className={`w-2.5 h-2.5 rounded-full ${
                status === 'enriching' ? 'bg-indigo-400 animate-pulse' : 
                status === 'failed' ? 'bg-rose-400' : 'bg-stone-300'
              }`}></div>
              <span className="text-xs font-bold tracking-wide uppercase">
                {status === 'enriching' ? (
                  <span className="text-indigo-600/60">AI thinking...</span>
                ) : status === 'failed' ? (
                  <span className="text-rose-500/80">Enrichment Failed</span>
                ) : (
                  <span className="text-stone-400">Ready for AI</span>
                )}
              </span>
            </div>

            {status === 'failed' && (
              <button 
                onClick={handleRetry}
                disabled={loading}
                className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100 transition-all disabled:opacity-50"
              >
                {loading ? 'Resetting...' : 'Retry Enrichment'}
              </button>
            )}
          </div>
        )}
      </div>

      {paper.ideas.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-4 border-t border-stone-100">
          {paper.ideas.map((idea: any) => (
            <IdeaBrief 
              key={idea.id} 
              id={idea.id}
              concept={idea.concept}
              type={idea.ideaType}
              complexity={idea.complexity}
              target={idea.targetCustomer || 'Undisclosed Market'}
              isStarred={idea.starred}
            />
          ))}
        </div>
      )}
    </div>
  );
}
