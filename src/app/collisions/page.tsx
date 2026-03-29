// src/app/collisions/page.tsx

import prisma from '@/lib/db';
import { DomainTag } from '@/components/DomainTag';
import { NoveltyBadge } from '@/components/NoveltyBadge';
import Link from 'next/link';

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
    <main className="min-h-screen bg-stone-950 p-6 lg:p-12 text-stone-100 selection:bg-indigo-500/30">
      <header className="max-w-7xl mx-auto mb-20">
        <div className="flex items-center gap-3 mb-8">
          <span className="w-16 h-1 bg-indigo-500 rounded-full"></span>
          <span className="text-[11px] font-black text-indigo-400 uppercase tracking-[0.4em] pt-0.5">The Strategic Smash</span>
        </div>
        
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-12">
          <div className="max-w-3xl">
            <h1 className="text-7xl font-black font-serif text-white mb-6 leading-[0.9] tracking-tighter">Cross-Domain Collisions</h1>
            <p className="text-xl text-stone-400 font-medium leading-relaxed max-w-2xl">
              Where disparate disciplines collide to reveal high-velocity market opportunities invisible to specialists.
            </p>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto grid grid-cols-1 gap-16">
        {collisions.map((collision) => (
          <article key={collision.id} className="relative group flex flex-col lg:flex-row gap-12 bg-stone-900/40 border border-white/5 rounded-[40px] p-8 lg:p-12 backdrop-blur-3xl overflow-hidden hover:border-indigo-500/20 transition-all duration-700">
            {/* Visual Equation */}
            <div className="absolute top-0 right-0 p-8 flex items-center gap-3 opacity-20 pointer-events-none select-none">
              {collision.domains.map((d, i) => (
                <div key={d} className="flex items-center gap-3">
                  {i > 0 && <span className="text-xl font-black text-indigo-500">×</span>}
                  <div className="text-[10px] font-black uppercase tracking-widest text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-full">
                    {d}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex-1 space-y-10 relative z-10">
              <div className="space-y-4">
                <div className="flex items-center gap-3 mb-6">
                  <span className="px-3 py-1 rounded-full text-[10px] font-black bg-indigo-500 text-white uppercase tracking-widest shadow-lg shadow-indigo-500/20">
                    High Signal
                  </span>
                  <span className="text-[10px] font-black text-stone-500 uppercase tracking-widest">
                    Synthesis Formula {collision.domains.join(' + ')}
                  </span>
                </div>
                
                <h2 className="text-4xl lg:text-5xl font-serif font-black text-white leading-[1.1] tracking-tight group-hover:text-indigo-200 transition-colors">
                  {collision.concept}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10 py-10 border-y border-white/5">
                <div>
                  <h3 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-4">Strategic Play</h3>
                  <p className="text-stone-300 text-base leading-relaxed font-medium capitalize">
                    {collision.problem || "Emergent market opportunity from cross-disciplinary synthesis."}
                  </p>
                </div>
                <div>
                  <h3 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-4">The Defensive Moat</h3>
                  <p className="text-stone-300 text-base leading-relaxed font-medium">
                    {collision.moat || "Cross-disciplinary complexity that prevents fast replication."}
                  </p>
                </div>
                <div>
                  <h3 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-4">Market Segment</h3>
                  <p className="text-stone-300 text-base leading-relaxed font-medium">
                    {collision.targetCustomer}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-8 pt-4">
                 <div className="flex flex-col gap-4">
                    <h3 className="text-[9px] font-black text-stone-600 uppercase tracking-widest">Scientific Anchors (Collaborating Papers)</h3>
                    <div className="flex flex-wrap gap-4">
                      {collision.papers.map(cp => (
                        <a 
                          key={cp.paperId} 
                          href={cp.paper.url} 
                          target="_blank" 
                          className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-indigo-500/30 transition-all text-stone-300 group/link"
                        >
                          <span className="text-xs font-bold line-clamp-1 max-w-[200px]">{cp.paper.title}</span>
                          <span className="text-xs text-stone-600 group-hover/link:text-indigo-400">→</span>
                        </a>
                      ))}
                    </div>
                 </div>

                 <Link 
                    href={`/ideas/${collision.id}`}
                    className="shrink-0 px-8 py-5 rounded-3xl bg-white text-stone-900 text-xs font-black uppercase tracking-[0.2em] shadow-xl hover:scale-105 transition-all"
                 >
                    Dossier Deep Dive
                 </Link>
              </div>
            </div>
          </article>
        ))}

        {collisions.length === 0 && (
          <div className="py-40 text-center border-2 border-dashed border-stone-800 rounded-[60px]">
            <p className="font-serif text-2xl italic text-stone-500">Wait for the smash. Harvesting new intersections...</p>
          </div>
        )}
      </div>
    </main>
  );
}
