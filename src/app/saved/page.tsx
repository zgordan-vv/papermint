// src/app/saved/page.tsx

import prisma from '@/lib/db';
import { KanbanColumn } from '@prisma/client';
import { IdeaBrief } from '@/components/IdeaBrief';

export const dynamic = 'force-dynamic';

async function getSavedIdeas() {
  return await prisma.idea.findMany({
    where: { starred: true },
    orderBy: { createdAt: 'desc' },
  });
}

export default async function SavedPage() {
  const savedIdeas = await getSavedIdeas();

  const columns: Record<KanbanColumn, any[]> = {
    interesting: savedIdeas.filter(i => i.kanbanColumn === 'interesting'),
    researching: savedIdeas.filter(i => i.kanbanColumn === 'researching'),
    validating: savedIdeas.filter(i => i.kanbanColumn === 'validating'),
    building: savedIdeas.filter(i => i.kanbanColumn === 'building'),
  };

  return (
    <main className="min-h-screen bg-[#fafaf8] p-6 lg:p-12">
      <header className="max-w-7xl mx-auto mb-12">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-10 h-1 bg-indigo-500 rounded-full"></span>
          <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-[0.2em]">Execution Board</span>
        </div>
        <h1 className="text-4xl font-black font-serif text-stone-900 mb-2">My Sandbox</h1>
        <p className="text-stone-500 font-medium">Tracking the lifecycle of business ideas derived from harvested research.</p>
      </header>

      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {(Object.keys(columns) as KanbanColumn[]).map((col) => (
          <div key={col} className="bg-stone-100/50 rounded-2xl p-4 min-h-[600px] border border-stone-200/50">
            <h3 className="text-[10px] font-black text-stone-400 font-sans uppercase tracking-[0.2em] mb-6 px-1 flex items-center justify-between">
              {col}
              <span className="bg-stone-200 text-stone-500 px-1.5 py-0.5 rounded-md text-[9px] font-black">{columns[col].length}</span>
            </h3>
            <div className="space-y-4">
              {columns[col].map((idea) => (
                <div key={idea.id} className="cursor-grab active:cursor-grabbing">
                  <IdeaBrief 
                    id={idea.id}
                    concept={idea.concept}
                    type={idea.ideaType}
                    complexity={idea.complexity || 'weekend'}
                    target={idea.targetCustomer || 'Market'}
                    isStarred={idea.starred}
                  />
                </div>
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
    </main>
  );
}
