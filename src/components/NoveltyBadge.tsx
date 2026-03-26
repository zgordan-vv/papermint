// src/components/NoveltyBadge.tsx

export function NoveltyBadge({ score }: { score: number }) {
  const getIntensity = (s: number) => {
    if (s >= 5) return 'bg-purple-600 text-white';
    if (s >= 4) return 'bg-purple-500 text-white';
    if (s >= 3) return 'bg-purple-400 text-white';
    if (s >= 2) return 'bg-purple-200 text-purple-800';
    return 'bg-purple-100 text-purple-600';
  };

  return (
    <div className="flex items-center gap-1">
      <span className={`w-6 h-6 flex items-center justify-center rounded text-[10px] font-bold ${getIntensity(score)}`}>
        {score}
      </span>
      <span className="text-[10px] text-gray-400 font-medium uppercase tracking-tighter">Novelty</span>
    </div>
  );
}
