// src/app/collisions/page.tsx

import prisma from '@/lib/db';
import { DomainTag } from '@/components/DomainTag';
import { NoveltyBadge } from '@/components/NoveltyBadge';

export const dynamic = 'force-dynamic';

async function getCollisions() {
  return await prisma.idea.findMany({
    where: { isCollision: true },
    orderBy: { createdAt: 'desc' },
    include: {
      papers: {
        include: {
          paper: true
        }
      }
    }
  });
}

export default async function CollisionsPage() {
  const collisions = await getCollisions();

  return (
    <main className="min-h-screen bg-stone-900 p-6 lg:p-12 text-stone-100">
      <header className="max-w-[1400px] mx-auto mb-16">
        <div className="flex items-center gap-2 mb-6">
          <span className="w-10 h-1 bg-indigo-500 rounded-full"></span>
          <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-[0.3em]">Cross-Domain High Value Signals</span>
        </div>
        <h1 className="text-6xl font-black font-serif text-white mb-6 leading-tight max-w-2xl tracking-tight">Unexpected Disciplinary Intersections</h1>
        <p className="text-xl text-stone-400 font-medium leading-relaxed max-w-2xl">
          Where insights from AI, marketing, sociology, and futurology collide to create truly unique market opportunities.
        </p>
      </header>

      <div className="max-w-[1400px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
        {collisions.map((collision) => (
          <div key={collision.id} className="relative group overflow-hidden bg-stone-800/40 rounded-[2.5rem] border border-stone-700/50 p-10 backdrop-blur-3xl shadow-[0_30px_60px_-15px_rgba(0,0,0,0.3)] hover:shadow-indigo-500/10 transition-all duration-700">
            {/* Background Glow */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2 group-hover:bg-indigo-500/20 transition-all duration-700"></div>

            <div className="relative z-10">
              <div className="flex flex-wrap gap-2 mb-8">
                {collision.domains.map(d => <DomainTag key={d} domain={d} />)}
                <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ring-1 ring-white/10 ring-inset">High Signal Collision</span>
              </div>

              <h2 className="text-4xl font-serif font-black text-white mb-8 group-hover:text-indigo-300 transition-colors leading-[1.15] tracking-tight">
                {collision.concept}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 mb-10 pb-8 border-b border-stone-700/50">
                <div>
                  <h3 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-3 select-none">Target Segment</h3>
                  <p className="text-stone-300 font-medium text-base tracking-wide">{collision.targetCustomer}</p>
                </div>
                <div>
                  <h3 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-3 select-none">Complexity Rank</h3>
                  <p className="text-stone-300 font-medium text-base tracking-wide capitalize">{collision.complexity}</p>
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="text-[10px] font-black text-stone-500 uppercase tracking-[0.2em] select-none">Derived from collision of:</h3>
                <div className="space-y-4">
                  {collision.papers.map(cp => (
                    <div key={cp.paperId} className="flex gap-4 p-4 rounded-3xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors cursor-default">
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold text-stone-200 line-clamp-1">{cp.paper.title}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[9px] font-bold text-stone-500 uppercase">{cp.paper.source}</span>
                          <span className="text-stone-600 font-bold text-[9px]">/</span>
                          {cp.paper.noveltyScore && <NoveltyBadge score={cp.paper.noveltyScore} />}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {collisions.length === 0 && (
        <div className="flex flex-col items-center justify-center py-60 border-2 border-dashed border-stone-700 rounded-[3rem] opacity-30 max-w-7xl mx-auto">
          <p className="font-serif text-3xl font-black text-stone-400 tracking-tight italic">
             No collisions detected this week. Harvesting in progress.
          </p>
        </div>
      )}
    </main>
  );
}
