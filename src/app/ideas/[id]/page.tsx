// src/app/ideas/[id]/page.tsx

import { notFound } from 'next/navigation';
import prisma from '@/lib/db';
import { IdeaPitchExpander } from './IdeaPitchExpander';

export const dynamic = 'force-dynamic';

export default async function IdeaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const idea = await prisma.idea.findUnique({ where: { id } });
  if (!idea) notFound();

  // Track visit (safe update to viewedAt)
  try {
    await prisma.idea.update({
      where: { id },
      data: { viewedAt: new Date() } as any
    });
  } catch (err) {
    console.warn('History tracking failed:', err);
  }

  const paperLink = await prisma.ideaPaper.findFirst({ where: { ideaId: id } });
  const sourcePaper = paperLink
    ? await prisma.paper.findUnique({ where: { id: paperLink.paperId } })
    : null;

  return (
    <main className="min-h-screen bg-[#fafaf8] p-6 lg:p-12 selection:bg-indigo-100">
      <div className="max-w-3xl mx-auto">

        {/* Back */}
        <a
          href="/"
          className="inline-flex items-center gap-2 text-[11px] font-bold text-stone-400 uppercase tracking-widest mb-10 hover:text-indigo-500 transition-colors"
        >
          ← Back to Dashboard
        </a>

        {/* Main pitch expander — client component */}
        <IdeaPitchExpander
          ideaId={id}
          concept={idea.concept}
          targetCustomer={idea.targetCustomer}
          revenueModel={idea.revenueModel}
          moat={idea.moat}
          ideaType={idea.ideaType}
          complexity={idea.complexity}
          problem={idea.problem}
          paperTitle={sourcePaper?.title ?? null}
          paperSummary={sourcePaper?.summary ?? null}
          initialPitch={idea.pitch as any ?? null}
          initialStarred={idea.starred}
        />

        {/* Source paper */}
        {sourcePaper && (
          <div className="mt-8 bg-stone-50 rounded-2xl border border-stone-200 p-6 shadow-sm">
            <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-3">Source Paper</p>
            <a
              href={sourcePaper.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-lg font-bold font-serif text-indigo-700 hover:text-indigo-900 transition-colors leading-tight block mb-3"
            >
              {sourcePaper.title}
            </a>
            {sourcePaper.summary && (
              <p className="text-sm text-stone-500 leading-relaxed">{sourcePaper.summary}</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
