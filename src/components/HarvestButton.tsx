// src/components/HarvestButton.tsx

'use client';

import { useState } from 'react';

export function HarvestButton() {
  const [status, setStatus] = useState<'idle' | 'harvesting' | 'enriching' | 'done' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  const startHarvest = async () => {
    setStatus('harvesting');
    setError(null);
    try {
      const ingestRes = await fetch('/api/cron/ingest');
      if (!ingestRes.ok) throw new Error('Ingestion failed');
      
      setStatus('enriching');
      const enrichRes = await fetch('/api/cron/enrich');
      if (!enrichRes.ok) throw new Error('Enrichment failed');
      
      setStatus('done');
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <button 
        onClick={startHarvest}
        disabled={status === 'harvesting' || status === 'enriching'}
        className={`px-6 py-3 rounded-full text-xs font-black uppercase tracking-widest border transition-all duration-300 ${
          status === 'harvesting' || status === 'enriching'
            ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-wait'
            : 'bg-indigo-600 text-white border-indigo-500 hover:bg-indigo-700 hover:shadow-lg hover:scale-105 active:scale-95'
        }`}
      >
        {status === 'idle' && 'Harvest Now'}
        {status === 'harvesting' && 'Picking Papers...'}
        {status === 'enriching' && 'AI Thinking...'}
        {status === 'done' && 'Harvested!'}
        {status === 'error' && 'Failed'}
      </button>
      {error && <span className="text-[10px] text-rose-500 font-bold uppercase">{error}</span>}
      {status === 'done' && <span className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest">Board Updated</span>}
    </div>
  );
}
