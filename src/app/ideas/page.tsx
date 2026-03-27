// src/app/ideas/page.tsx

import prisma from '@/lib/db';
import { IdeaBrief } from '@/components/IdeaBrief';
import { IdeaType, Complexity } from '@prisma/client';

export const dynamic = 'force-dynamic';

async function getIdeas() {
  return await prisma.idea.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      papers: {
        include: {
          paper: {
            select: {
              title: true
            }
          }
        }
      }
    }
  });
}

export default async function IdeasPage() {
  const ideas = await getIdeas();

  return (
    <main className="min-h-screen bg-[#fafaf8] p-6 lg:p-12">
      <header className="max-w-7xl mx-auto mb-12">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-10 h-1 bg-indigo-500 rounded-full"></span>
          <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-[0.2em]">Personal Idea Bank</span>
        </div>
        <h1 className="text-4xl font-black font-serif text-stone-900 mb-2">Market Opportunities</h1>
        <p className="text-stone-500 font-medium">All business ideas generated from recent Research-to-Business harvesting runs.</p>
      </header>

      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {ideas.map((idea) => (
          <div key={idea.id} className="flex flex-col">
            <IdeaBrief 
              id={idea.id}
              concept={idea.concept}
              type={idea.ideaType}
              complexity={idea.complexity || Complexity.weekend}
              target={idea.targetCustomer || 'Generic Market'}
              isStarred={idea.starred}
            />
            <p className="mt-2 text-[10px] text-stone-300 font-bold uppercase tracking-wider px-1">
              Derived from: {idea.papers[0]?.paper.title || 'Unknown Source'}
            </p>
          </div>
        ))}
      </div>

      {ideas.length === 0 && (
        <div className="flex flex-col items-center justify-center py-40 border-2 border-dashed border-stone-200 rounded-3xl opacity-50 max-w-7xl mx-auto">
          <p className="font-serif text-xl font-medium text-stone-400 italic">
            Wait for the enrichment engine to process papers into ideas.
          </p>
        </div>
      )}
    </main>
  );
}
