// src/app/favorites/page.tsx

import prisma from '@/lib/db';
import { IdeaBrief } from '@/components/IdeaBrief';
import { Complexity } from '@prisma/client';

export const dynamic = 'force-dynamic';

async function getFavoriteIdeas() {
  return await prisma.idea.findMany({
    where: { starred: true },
    orderBy: { createdAt: 'desc' },
  });
}

export default async function FavoritesPage() {
  const favorites = await getFavoriteIdeas();

  return (
    <main className="min-h-screen bg-[#fafaf8] p-6 lg:p-12">
      <header className="max-w-7xl mx-auto mb-12">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-10 h-1 bg-indigo-500 rounded-full"></span>
          <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-[0.2em]">Curated Focus</span>
        </div>
        <h1 className="text-4xl font-black font-serif text-stone-900 mb-2">Favourite Ideas</h1>
        <p className="text-stone-500 font-medium">Your hand-picked business opportunities ready for execution.</p>
      </header>

      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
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
    </main>
  );
}
