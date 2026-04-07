// src/app/page.tsx

import prisma from '@/lib/db';
import { PaperCard } from '@/components/PaperCard';
import { HarvestButton } from '@/components/HarvestButton';
import { ProcessingStatus } from '@prisma/client';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;

async function getPapers(page: number, onlyEnriched: boolean, sort: string = 'db_newest') {
  const skip = (page - 1) * PAGE_SIZE;
  const where = onlyEnriched ? { processingStatus: ProcessingStatus.enriched } : {};
  
  let papers: any[] = [];
  let total = 0;

  if (sort === 'shuffle' && onlyEnriched) {
    // True random shuffle for serendipity mode
    papers = await prisma.$queryRaw`
      SELECT * FROM papers 
      WHERE processing_status = 'enriched' 
      ORDER BY RANDOM() 
      LIMIT ${PAGE_SIZE} OFFSET ${skip}
    `;
    total = await prisma.paper.count({ where });
  } else {
    // Deterministic sorting
    const orderBy: any = sort === 'paper_newest' 
      ? { publishedAt: 'desc' } 
      : sort === 'recently_enriched'
        ? { enrichedAt: 'desc' }
        : { ingestedAt: 'desc' };

    [papers, total] = await Promise.all([
      prisma.paper.findMany({
        where,
        orderBy,
        skip,
        take: PAGE_SIZE,
      }),
      prisma.paper.count({ where }),
    ]);
  }

  // Fetch idea links separately to avoid Prisma Rust panic with nested
  // includes through join tables (known issue with pg driver adapter)
  const paperIds = papers.map((p: any) => p.id);
  const ideaLinks = paperIds.length > 0
    ? await prisma.ideaPaper.findMany({
        where: { paperId: { in: paperIds } },
        include: { idea: true },
      })
    : [];

  const ideasByPaperId = ideaLinks.reduce((acc: any, link: any) => {
    if (!acc[link.paperId]) acc[link.paperId] = [];
    acc[link.paperId].push({
      id: link.idea.id,
      concept: link.idea.concept,
      ideaType: link.idea.ideaType,
      complexity: link.idea.complexity,
      targetCustomer: link.idea.targetCustomer,
      starred: link.idea.starred,
    });
    return acc;
  }, {} as Record<string, any[]>);

  return {
    papers: papers.map((p: any) => ({
      ...p,
      // Map DB snake_case fields back to camelCase if they came from Raw SQL
      externalId: p.externalId || p.external_id,
      publishedAt: p.publishedAt || p.published_at,
      commercialSignal: p.commercialSignal || p.commercial_signal,
      noveltyScore: p.noveltyScore || p.novelty_score,
      processingStatus: p.processingStatus || p.processing_status,
      processingError: p.processingError || p.processing_error,
      promptVersion: p.promptVersion || p.prompt_version,
      ingestedAt: p.ingestedAt || p.ingested_at,
      enrichedAt: p.enrichedAt || p.enriched_at,
      domains: Array.isArray(p.domains) 
        ? p.domains 
        : (typeof p.domains === 'string' 
            ? p.domains.replace(/[{}]/g, '').split(',').filter(Boolean) 
            : []),
      ideas: ideasByPaperId[p.id] ?? [],
    })),
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
  };
}

async function getStatusCounts() {
  const counts = await prisma.paper.groupBy({
    by: ['processingStatus'],
    _count: { _all: true },
  });
  const map = Object.fromEntries(counts.map((c: any) => [c.processingStatus, c._count._all]));
  return {
    total: counts.reduce((s: number, c: any) => s + c._count._all, 0),
    enriched: map[ProcessingStatus.enriched] ?? 0,
    pending: map[ProcessingStatus.pending] ?? 0,
    failed: map[ProcessingStatus.failed] ?? 0,
  };
}

import { SortDropdown } from '@/components/SortDropdown';

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; filter?: string; sort?: string }>;
}) {
  const { page: pageParam, filter, sort = 'db_newest' } = await searchParams;
  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1);
  const onlyEnriched = filter === 'enriched';

  const [{ papers, total, totalPages }, counts] = await Promise.all([
    getPapers(page, onlyEnriched, sort),
    getStatusCounts(),
  ]);

  const pageUrl = (p: number) => `/?page=${p}${onlyEnriched ? '&filter=enriched' : ''}${sort !== 'db_newest' ? `&sort=${sort}` : ''}`;

  return (
    <main className="min-h-screen bg-[#fafaf8] p-6 lg:p-12 selection:bg-indigo-100 selection:text-indigo-900">
      <header className="max-w-6xl mx-auto mb-10 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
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
        
        <div className="flex flex-col items-end gap-4 h-fit">
          <HarvestButton />
          
          {/* Stats block — fixed padding and rounded corners */}
          <div className="flex flex-row items-center gap-8 px-6 py-4 bg-white rounded-2xl border border-stone-200 shadow-sm">
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest leading-none mb-1">Total</span>
              <span className="text-2xl font-black font-serif text-stone-900">{counts.total}</span>
            </div>
            <div className="flex flex-col items-end border-l border-stone-100 pl-6">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest leading-none mb-1">Ready</span>
              <span className="text-2xl font-black font-serif text-emerald-600">{counts.enriched}</span>
            </div>
            <div className="flex flex-col items-end border-l border-stone-100 pl-6">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest leading-none mb-1">Pending</span>
              <span className="text-2xl font-black font-serif text-amber-600">{counts.pending}</span>
            </div>
            <div className="flex flex-col items-end border-l border-stone-100 pl-6">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest leading-none mb-1">Err</span>
              <span className="text-2xl font-black font-serif text-red-400">{counts.failed}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Filter bar */}
      <div className="max-w-6xl mx-auto mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <a
            href="/?page=1"
            className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest border transition-all ${
              !onlyEnriched
                ? 'bg-stone-900 text-white border-stone-900'
                : 'bg-white text-stone-500 border-stone-200 hover:border-stone-400 hover:text-stone-700'
            }`}
          >
            All Papers
          </a>
          <a
            href="/?page=1&filter=enriched"
            className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest border transition-all ${
              onlyEnriched
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-stone-500 border-stone-200 hover:border-emerald-300 hover:text-emerald-600'
            }`}
          >
            Enriched only · {counts.enriched}
          </a>
        </div>
        
        <SortDropdown />
      </div>

      <section className="max-w-6xl mx-auto grid grid-cols-1 gap-8">
        {papers.map((paper: any) => (
          <PaperCard key={paper.id} paper={paper} />
        ))}
        {papers.length === 0 && (
          <div className="flex flex-col items-center justify-center py-40 border-2 border-dashed border-stone-200 rounded-3xl opacity-50">
            <span className="text-3xl grayscale mb-6">🍃</span>
            <p className="font-serif text-xl font-medium text-stone-400 tracking-tight italic">
              {onlyEnriched ? 'No enriched papers yet. Run the AI pipeline to process papers.' : 'No papers harvested yet. Click the button to begin harvesting.'}
            </p>
          </div>
        )}
      </section>

      {/* Pagination */}
      {total > 0 && (
        <div className="max-w-6xl mx-auto mt-12 flex flex-col sm:flex-row items-center justify-between gap-6 border-t border-stone-200 pt-8">
          <div className="flex flex-col items-center sm:items-start">
            <span className="text-xs text-stone-400 font-medium tracking-tight">
              Page {page} of {totalPages || 1}
            </span>
            <span className="text-[10px] text-stone-300 font-bold uppercase tracking-widest mt-1">
              {total} items total
            </span>
          </div>

          <div className="flex items-center gap-1.5 grayscale hover:grayscale-0 transition-all duration-500">
            {/* Prev */}
            {page > 1 ? (
              <a
                href={pageUrl(page - 1)}
                className="w-10 h-10 flex items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 hover:border-indigo-300 hover:text-indigo-600 transition-all shadow-sm"
              >
                ←
              </a>
            ) : (
              <span className="w-10 h-10 flex items-center justify-center rounded-xl border border-stone-100 bg-stone-50 text-stone-300 cursor-default select-none">
                ←
              </span>
            )}

            {/* Page numbers — showing up to 5 around current page */}
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(p => p === 1 || p === totalPages || (p >= page - 1 && p <= page + 1))
              .map((p, i, arr) => (
                <div key={p} className="flex items-center gap-1.5">
                  {i > 0 && arr[i - 1] !== p - 1 && (
                    <span className="text-stone-300 px-1 text-xs">...</span>
                  )}
                  <a
                    href={pageUrl(p)}
                    className={`w-10 h-10 flex items-center justify-center rounded-xl border text-xs font-bold transition-all ${
                      p === page
                        ? 'bg-stone-900 border-stone-900 text-white shadow-md'
                        : 'bg-white border-stone-200 text-stone-500 hover:border-indigo-300 hover:text-indigo-600'
                    }`}
                  >
                    {p}
                  </a>
                </div>
              ))}

            {/* Next */}
            {page < totalPages ? (
              <a
                href={pageUrl(page + 1)}
                className="w-10 h-10 flex items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 hover:border-indigo-300 hover:text-indigo-600 transition-all shadow-sm"
              >
                →
              </a>
            ) : (
              <span className="w-10 h-10 flex items-center justify-center rounded-xl border border-stone-100 bg-stone-50 text-stone-300 cursor-default select-none">
                →
              </span>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
