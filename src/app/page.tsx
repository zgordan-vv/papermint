// src/app/page.tsx

import prisma from '@/lib/db';
import { PaperCard } from '@/components/PaperCard';
import { HarvestButton } from '@/components/HarvestButton';
import { ProcessingStatus } from '@prisma/client';

export const dynamic = 'force-dynamic';
export const revalidate = 60; // Revalidate every minute

async function getPapers() {
  const papers = await prisma.paper.findMany({
    orderBy: { publishedAt: 'desc' },
    include: {
      ideas: {
        include: {
          idea: true
        }
      }
    },
    take: 50,
  });

  // Flatten the many-to-many relationship for the UI component
  return papers.map((p: any) => ({
    ...p,
    ideas: p.ideas.map((ip: any) => ({
      id: ip.idea.id,
      concept: ip.idea.concept,
      ideaType: ip.idea.ideaType,
      complexity: ip.idea.complexity,
      targetCustomer: ip.idea.targetCustomer
    }))
  }));
}

export default async function Home() {
  const papers = await getPapers();

  return (
    <main className="min-h-screen bg-[#fafaf8] p-6 lg:p-12 selection:bg-indigo-100 selection:text-indigo-900">
      <header className="max-w-6xl mx-auto mb-16 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-10 h-1 bg-indigo-500 rounded-full"></span>
            <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-[0.2em]">Research-to-Business Pipeline</span>
          </div>
          <h1 className="text-5xl font-black font-serif text-stone-900 mb-4 tracking-tight">PaperMint</h1>
          <p className="text-base text-stone-500 font-medium leading-relaxed max-w-xl">
            Finding actionable business opportunities in the latest academic papers across AI, marketing, sociology, and futurology.
          </p>
        </div>
        
        <div className="flex flex-col items-end gap-6 h-fit">
          <HarvestButton />
          
          <div className="flex flex-col gap-2 border-l border-stone-200 pl-6">
            <div className="flex items-center justify-between gap-12 text-stone-400 font-medium text-xs uppercase tracking-widest whitespace-nowrap">
              <span>Papers Feed</span>
              <span className="text-stone-900 bg-stone-100 px-2 py-1 rounded select-none">{papers.length}</span>
            </div>
            <div className="flex items-center justify-between gap-12 text-stone-400 font-medium text-xs uppercase tracking-widest whitespace-nowrap">
              <span>Enriched</span>
              <span className="text-emerald-600 bg-emerald-50 px-2 py-1 rounded select-none">
                {papers.filter((p: any) => p.processingStatus === ProcessingStatus.enriched).length}
              </span>
            </div>
          </div>
        </div>
      </header>

      <section className="max-w-6xl mx-auto grid grid-cols-1 gap-8">
        {papers.map((paper: any) => (
          <PaperCard key={paper.id} paper={paper} />
        ))}
        {papers.length === 0 && (
          <div className="flex flex-col items-center justify-center py-40 border-2 border-dashed border-stone-200 rounded-3xl opacity-50">
            <span className="text-3xl grayscale mb-6">🍃</span>
            <p className="font-serif text-xl font-medium text-stone-400 tracking-tight italic">
              No papers harvested yet. Click the button to begin harvesting.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
