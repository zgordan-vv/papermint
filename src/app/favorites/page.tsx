// src/app/favorites/page.tsx

import prisma from '@/lib/db';
import { IdeaBrief } from '@/components/IdeaBrief';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

async function getPinnedIdeas() {
  return await prisma.idea.findMany({
    where: { starred: true },
    orderBy: { createdAt: 'desc' },
  });
}

async function getRecentlyViewed() {
  try {
    // We attempt to fetch the 20 most recently deep-dived ideas
    return await prisma.idea.findMany({
      where: { viewedAt: { not: null } } as any,
      orderBy: { viewedAt: 'desc' } as any,
      take: 20
    });
  } catch (err) {
    console.warn('[DB] History fetch failed:', err);
    return [];
  }
}

export default async function LabPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = 'pinned' } = await searchParams;
  const pinnedIdeas = await getPinnedIdeas();
  const recentlyViewed = await getRecentlyViewed();

  const currentList = tab === 'pinned' ? pinnedIdeas : recentlyViewed;

  return (
    <main className="min-h-screen bg-[#fafaf8] p-6 lg:p-12 pb-40">
      <header className="max-w-7xl mx-auto mb-16">
        <div className="flex items-center gap-2 mb-6">
          <span className="w-12 h-1.5 bg-indigo-500 rounded-full"></span>
          <span className="text-[11px] font-black text-indigo-500 uppercase tracking-[0.2em] pt-0.5">Control Center</span>
        </div>
        
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-12">
          <div className="flex-1">
            <h1 className="text-5xl font-black font-serif text-stone-900 mb-3 tracking-tight">The Lab</h1>
            <p className="text-xl text-stone-500 font-medium max-w-2xl leading-relaxed">
              Your research highlights and visit logs. Review your pinned breakthroughs and see what you've recently deep-dived into.
            </p>
          </div>

          {/* LARGE TAB SWITCHER */}
          <nav className="flex bg-stone-100 p-2 rounded-2xl border-2 border-stone-200 w-full md:w-fit shrink-0">
            <Link 
              href="/favorites?tab=pinned" 
              className={`flex-1 md:flex-none px-12 py-5 rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all duration-300 flex items-center justify-center gap-3 ${
                tab === 'pinned' 
                  ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-200/50 scale-[1.05]' 
                  : 'text-stone-400 hover:text-stone-900 hover:bg-white'
              }`}
            >
              <span>⭐</span> Pinned
            </Link>
            <Link 
              href="/favorites?tab=history" 
              className={`flex-1 md:flex-none px-12 py-5 rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all duration-300 flex items-center justify-center gap-3 ${
                tab === 'history' 
                  ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-200/50 scale-[1.05]' 
                  : 'text-stone-400 hover:text-stone-900 hover:bg-white'
              }`}
            >
              <span>📖</span> Recent
            </Link>
          </nav>
        </div>
      </header>

      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-8 gap-y-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
          {currentList.map((idea) => (
            <IdeaBrief 
              key={idea.id}
              id={idea.id}
              concept={idea.concept}
              type={idea.ideaType}
              complexity={idea.complexity}
              target={idea.targetCustomer}
              isStarred={idea.starred}
            />
          ))}

          {currentList.length === 0 && (
            <div className="col-span-full py-48 flex flex-col items-center justify-center border-2 border-dashed border-stone-200 rounded-[32px] bg-stone-50/50">
              <span className="text-5xl grayscale mb-8 animate-pulse">{tab === 'pinned' ? '🌟' : '🕓'}</span>
              <p className="font-serif text-2xl font-medium text-stone-400 italic text-center max-w-sm">
                {tab === 'pinned' 
                  ? "Your lab is empty. Pin an idea to start your collection." 
                  : "No research logs found yet. Dive into some ideas first!"
                }
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
