// src/app/favorites/page.tsx

import prisma from '@/lib/db';
import { IdeaBrief } from '@/components/IdeaBrief';
import { Complexity } from '@prisma/client';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

async function getFavoriteIdeas() {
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

export default async function FavoritesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = 'favorites' } = await searchParams;
  const favorites = await getFavoriteIdeas();
  const recentlyViewed = await getRecentlyViewed();

  return (
    <main className="min-h-screen bg-[#fafaf8] p-6 lg:p-12 pb-32">
      <header className="max-w-7xl mx-auto mb-12">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-10 h-1 bg-indigo-500 rounded-full"></span>
          <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-[0.2em]">Curated Focus</span>
        </div>
        <h1 className="text-4xl font-black font-serif text-stone-900 mb-2">My Collections</h1>
        <p className="text-stone-500 font-medium">Your hand-picked business opportunities and research history.</p>

        {/* Tab Switcher */}
        <div className="flex gap-8 mt-10 border-b border-stone-200">
          <Link 
            href="/favorites?tab=favorites" 
            className={`pb-4 text-[11px] font-black uppercase tracking-widest transition-all relative ${tab === 'favorites' ? 'text-indigo-600' : 'text-stone-400 hover:text-stone-600'}`}
          >
            Pinned Ideas
            {tab === 'favorites' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-indigo-600" />}
          </Link>
          <Link 
            href="/favorites?tab=history" 
            className={`pb-4 text-[11px] font-black uppercase tracking-widest transition-all relative ${tab === 'history' ? 'text-indigo-600' : 'text-stone-400 hover:text-stone-600'}`}
          >
            Recently Watched
            {tab === 'history' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-indigo-600" />}
          </Link>
        </div>
      </header>

      <div className="max-w-7xl mx-auto">
        {tab === 'favorites' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {favorites.map((idea) => (
              <IdeaBrief 
                key={idea.id}
                id={idea.id}
                concept={idea.concept}
                type={idea.ideaType}
                complexity={idea.complexity || Complexity.weekend}
                target={idea.targetCustomer || 'Generic Market'}
                isStarred={true}
              />
            ))}
            {favorites.length === 0 && (
              <div className="col-span-full flex flex-col items-center justify-center py-40 border-2 border-dashed border-stone-200 rounded-3xl opacity-50">
                <span className="text-3xl grayscale mb-6">⭐</span>
                <p className="font-serif text-xl font-medium text-stone-400 tracking-tight italic text-center max-w-md">
                  Your star list is empty. Click the star on any idea card to pin it here.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {recentlyViewed.map((idea) => (
              <IdeaBrief 
                key={idea.id}
                id={idea.id}
                concept={idea.concept}
                type={idea.ideaType}
                complexity={idea.complexity || Complexity.weekend}
                target={idea.targetCustomer || 'Generic Market'}
                isStarred={idea.starred}
              />
            ))}
            {recentlyViewed.length === 0 && (
              <div className="col-span-full py-20 text-center opacity-30">
                <p className="text-sm font-bold uppercase tracking-widest text-stone-400">No activity history yet</p>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
