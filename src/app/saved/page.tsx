// src/app/saved/page.tsx

import prisma from '@/lib/db';
import { KanbanColumn } from '@prisma/client';
import { IdeaBrief } from '@/components/IdeaBrief';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

async function getSavedIdeas() {
  return await prisma.idea.findMany({
    where: { starred: true },
    orderBy: { createdAt: 'desc' },
  });
}

async function getRecentlyViewed() {
  return await prisma.idea.findMany({
    where: { viewedAt: { not: null } },
    orderBy: { viewedAt: 'desc' },
    take: 20
  });
}

export default async function SavedPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = 'board' } = await searchParams;
  const savedIdeas = await getSavedIdeas();
  const recentlyViewed = await getRecentlyViewed();

  const columns: Record<KanbanColumn, any[]> = {
    interesting: savedIdeas.filter(i => i.kanbanColumn === 'interesting'),
    researching: savedIdeas.filter(i => i.kanbanColumn === 'researching'),
    validating: savedIdeas.filter(i => i.kanbanColumn === 'validating'),
    building: savedIdeas.filter(i => i.kanbanColumn === 'building'),
  };

  return (
    <main className="min-h-screen bg-[#fafaf8] p-6 lg:p-12 pb-32">
      <header className="max-w-7xl mx-auto mb-12">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-10 h-1 bg-indigo-500 rounded-full"></span>
          <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-[0.2em]">Execution Board</span>
        </div>
        <h1 className="text-4xl font-black font-serif text-stone-900 mb-2">My Sandbox</h1>
        <p className="text-stone-500 font-medium">Tracking the lifecycle of business ideas derived from harvested research.</p>

        {/* Tab Switcher */}
        <div className="flex gap-8 mt-10 border-b border-stone-200">
          <Link 
            href="/saved?tab=board" 
            className={`pb-4 text-[11px] font-black uppercase tracking-widest transition-all relative ${tab === 'board' ? 'text-indigo-600' : 'text-stone-400 hover:text-stone-600'}`}
          >
            Pipeline Board
            {tab === 'board' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-indigo-600" />}
          </Link>
          <Link 
            href="/saved?tab=history" 
            className={`pb-4 text-[11px] font-black uppercase tracking-widest transition-all relative ${tab === 'history' ? 'text-indigo-600' : 'text-stone-400 hover:text-stone-600'}`}
          >
            Recently Watched
            {tab === 'history' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-indigo-600" />}
          </Link>
        </div>
      </header>

      <div className="max-w-7xl mx-auto">
        {tab === 'board' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {(Object.keys(columns) as KanbanColumn[]).map((col) => (
              <div key={col} className="bg-stone-100/50 rounded-2xl p-4 min-h-[600px] border border-stone-200/50">
                <h3 className="text-[10px] font-black text-stone-400 font-sans uppercase tracking-[0.2em] mb-6 px-1 flex items-center justify-between">
                  {col}
                  <span className="bg-stone-200 text-stone-500 px-1.5 py-0.5 rounded-md text-[9px] font-black">{columns[col].length}</span>
                </h3>
                <div className="space-y-4">
                  {columns[col].map((idea) => (
                    <IdeaBrief 
                      key={idea.id}
                      id={idea.id}
                      concept={idea.concept}
                      type={idea.ideaType}
                      complexity={idea.complexity || 'weekend'}
                      target={idea.targetCustomer || 'Market'}
                      isStarred={idea.starred}
                    />
                  ))}
                  {columns[col].length === 0 && (
                    <div className="aspect-[4/1] rounded-xl border border-dashed border-stone-200 flex items-center justify-center grayscale opacity-30">
                      <span className="text-xs font-bold text-stone-400 uppercase tracking-tighter italic">Empty</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {recentlyViewed.map((idea) => (
              <IdeaBrief 
                key={idea.id}
                id={idea.id}
                concept={idea.concept}
                type={idea.ideaType}
                complexity={idea.complexity || 'weekend'}
                target={idea.targetCustomer || 'Market'}
                isStarred={idea.starred}
              />
            ))}
            {recentlyViewed.length === 0 && (
              <div className="col-span-full py-20 text-center opacity-30">
                <p className="text-sm font-bold uppercase tracking-widest text-stone-400">No history yet</p>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
