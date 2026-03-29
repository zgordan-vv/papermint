// src/app/favorites/page.tsx

import prisma from '@/lib/db';
import { IdeaBrief } from '@/components/IdeaBrief';
import { SearchIdeas } from '@/components/SearchIdeas';
import { SimilaritySlider } from '@/components/SimilaritySlider';
import { generateEmbedding } from '@/lib/embeddings';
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

async function searchSimilarIdeas(query: string, threshold: number = 0.35) {
  try {
    const embedding = await generateEmbedding(query);
    const embeddingStr = `[${embedding.join(',')}]`;
    
    // Perform vector search with Cosine distance (<=>)
    // 1 - distance = similarity (0 to 1)
    const results: any[] = await prisma.$queryRawUnsafe(`
      SELECT id, concept, idea_type, complexity, target_customer, starred,
             (1 - (embedding <=> $1::vector)) as similarity
      FROM ideas
      WHERE embedding IS NOT NULL 
        AND (1 - (embedding <=> $1::vector)) >= $2
      ORDER BY similarity DESC
      LIMIT 20
    `, embeddingStr, threshold);

    return results.map(r => ({
      id: r.id,
      concept: r.concept,
      ideaType: r.idea_type, // Map DB fields back
      complexity: r.complexity,
      targetCustomer: r.target_customer,
      starred: r.starred,
      similarityScore: r.similarity // for debugging/UI if needed
    }));
  } catch (err) {
    console.error('[Semantic Search] Failed:', err);
    return [];
  }
}

export default async function LabPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; threshold?: string }> }) {
  const { tab = 'pinned', q, threshold: thresholdParam } = await searchParams;
  const threshold = parseFloat(thresholdParam || '0.35');

  if (q) {
    const searchResults = await searchSimilarIdeas(q, threshold);
    return <LabResults 
              tab="search" 
              results={searchResults} 
              query={q} 
              threshold={threshold}
            />;
  }

  const pinnedIdeas = await getPinnedIdeas();
  const recentlyViewed = await getRecentlyViewed();

  return <LabResults 
            tab={tab as any} 
            pinned={pinnedIdeas as any} 
            history={recentlyViewed as any} 
          />;
}

function LabResults({ tab, pinned, history, results, query, threshold }: any) {
  const currentList = tab === 'search' ? results : (tab === 'pinned' ? pinned : history);

  return (
    <main className="min-h-screen bg-[#fafaf8] p-6 lg:p-12 pb-40">
      <header className="max-w-7xl mx-auto mb-16">
        <div className="flex items-center gap-2 mb-6">
          <span className="w-12 h-1.5 bg-indigo-500 rounded-full"></span>
          <span className="text-[11px] font-black text-indigo-500 uppercase tracking-[0.2em] pt-0.5">Control Center</span>
        </div>
        
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-12">
          <div className="flex-1">
            <h1 className="text-5xl font-black font-serif text-stone-900 mb-3 tracking-tight">The Lab</h1>
            <p className="text-xl text-stone-500 font-medium max-w-2xl leading-relaxed">
              {tab === 'search' 
                ? `Exploring ideas similar to "${query}"...`
                : "Your research highlights and visit logs. Review pinned breakthroughs and deep-dive into your recent findings."
              }
            </p>
          </div>

          <div className="flex flex-col md:flex-row items-center gap-10 w-full xl:w-fit">
            <SimilaritySlider />
            <SearchIdeas />

            {/* TAB SWITCHER */}
            <nav className="flex bg-stone-100 p-2 rounded-2xl border-2 border-stone-200 w-full md:w-fit shrink-0">
              <Link 
                href="/favorites?tab=pinned" 
                className={`flex-1 md:flex-none px-10 py-5 rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all duration-300 flex items-center justify-center gap-3 ${
                  tab === 'pinned' ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-200/50 scale-[1.05]' : 'text-stone-400 hover:text-stone-900 hover:bg-white'
                }`}
              >
                <span>⭐</span> Pinned
              </Link>
              <Link 
                href="/favorites?tab=history" 
                className={`flex-1 md:flex-none px-10 py-5 rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all duration-300 flex items-center justify-center gap-3 ${
                  tab === 'history' ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-200/50 scale-[1.05]' : 'text-stone-400 hover:text-stone-900 hover:bg-white'
                }`}
              >
                <span>📖</span> Recent
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto">
        {tab === 'search' && (
          <div className="mb-10 flex items-center gap-4">
            <Link href="/favorites" className="text-xs font-black text-stone-400 hover:text-stone-900 transition-colors bg-stone-100 px-4 py-2 rounded-full flex items-center gap-2">
              ✕ Clear Search
            </Link>
            <span className="text-xs font-bold text-stone-300 uppercase tracking-widest px-4 border-l-2 border-stone-100">
               {currentList.length} high-fidelity matches found ({ (threshold * 100).toFixed(0) }% focus)
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-8 gap-y-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
          {currentList.map((idea: any) => (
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
              <span className="text-5xl grayscale mb-8 animate-pulse text-stone-100">
                {tab === 'pinned' ? '🌌' : (tab === 'search' ? '🎯' : '🕓')}
              </span>
              <p className="font-serif text-2xl font-medium text-stone-400 italic text-center max-w-sm">
                {tab === 'pinned' 
                  ? "Your lab is empty. Pin an idea to start your collection." 
                  : (tab === 'search' 
                      ? (threshold > 0.6 ? `No ideas meet the ${ (threshold * 100).toFixed(0) }% focus criteria. Try broadening your research scope.` : `No ideas closely matching "${query}" found.`)
                      : "No research logs found yet.")
                }
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
