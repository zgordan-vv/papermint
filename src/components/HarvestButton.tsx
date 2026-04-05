// src/components/HarvestButton.tsx

'use client';

import { useState } from 'react';
import { triggerHarvestAction, triggerEnrichAction, retryFailedAction, triggerCollisionAction } from '@/app/actions/harvest';

export function HarvestButton() {
  const [status, setStatus] = useState<'idle' | 'harvesting' | 'enriching' | 'colliding' | 'done' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [fetchNew, setFetchNew] = useState(false);

  const startPipeline = async () => {
    setStatus(fetchNew ? 'harvesting' : 'enriching');
    setError(null);
    try {
      if (fetchNew) {
        const ingestRes = await triggerHarvestAction();
        if (!ingestRes.success) throw new Error(ingestRes.error || 'Ingestion failed');
        setStatus('enriching');
      }
      
      // Process in 5 batches of 2 (defined in the server action) to get 10 ideas total
      // and avoid Vercel's 10s timeout per request.
      const totalBatches = 5;
      for (let i = 0; i < totalBatches; i++) {
        console.log(`🚀 Processing batch ${i + 1}/${totalBatches}...`);
        const enrichRes = await triggerEnrichAction();
        if (!enrichRes.success) throw new Error(enrichRes.error || 'Enrichment failed');
      }
      
      setStatus('done');
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  };

  const startCollisions = async () => {
    setStatus('colliding');
    setError(null);
    try {
      const res = await triggerCollisionAction();
      if (!res.success) throw new Error(res.error || 'Collision failed');
      setStatus('done');
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  };

  const retryErrors = async () => {
    try {
      const res = await retryFailedAction();
      if (res.success) window.location.reload();
    } catch (err) {
      setError('Retry failed');
    }
  };

  const isProcessing = status === 'harvesting' || status === 'enriching' || status === 'colliding';

  return (
    <div className="flex flex-col items-end gap-3">
      <div className="flex items-center gap-4 bg-white p-2 pl-5 rounded-full border border-stone-200 shadow-sm">
        {/* Toggle fetch new */}
        <label className="flex items-center gap-3 cursor-pointer select-none border-r border-stone-100 pr-4 mr-1">
          <span className={`text-[10px] font-black uppercase tracking-widest transition-colors ${fetchNew ? 'text-indigo-600' : 'text-stone-400'}`}>
            Fetch New
          </span>
          <div className="relative inline-flex items-center h-5 w-9 rounded-full bg-stone-100 border border-stone-200">
            <input 
              type="checkbox" 
              checked={fetchNew} 
              onChange={(e) => setFetchNew(e.target.checked)} 
              className="sr-only peer"
            />
            <div className="w-4 h-4 rounded-full bg-white shadow-sm border border-stone-200 peer-checked:translate-x-4 transition-transform translate-x-0.5 peer-checked:bg-indigo-500 peer-checked:border-indigo-600" />
          </div>
        </label>

        <div className="flex gap-2">
          {status === 'idle' && (
            <button 
              onClick={retryErrors}
              className="px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest text-stone-400 hover:text-red-500 hover:bg-red-50 transition-all"
            >
              Retry Errors
            </button>
          )}

          <button 
            onClick={startCollisions}
            disabled={isProcessing}
            className={`px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest border transition-all ${
              isProcessing
                ? 'bg-stone-50 text-stone-300 border-stone-100'
                : 'bg-white text-stone-500 border-stone-200 hover:border-amber-400 hover:text-amber-600'
            }`}
          >
            {status === 'colliding' ? 'Smashing...' : 'Smash Intersections'}
          </button>

          <button 
            onClick={startPipeline}
            disabled={isProcessing}
            className={`px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all duration-300 min-w-[130px] ${
              isProcessing
                ? 'bg-stone-50 text-stone-400 border-stone-200 cursor-wait'
                : 'bg-indigo-600 text-white border-indigo-500 hover:bg-indigo-700 hover:shadow-lg active:scale-95'
            }`}
          >
            {status === 'harvesting' && 'Fetching...'}
            {status === 'enriching' && 'Thinking...'}
            {status === 'colliding' && 'Waiting...'}
            {status === 'idle' && (fetchNew ? 'Harvest & Think' : 'Run AI Thinking')}
            {status === 'done' && 'Done!'}
            {status === 'error' && 'Failed'}
          </button>
        </div>
      </div>
      
      {error && <span className="text-[10px] text-rose-500 font-bold uppercase tracking-widest">{error}</span>}
      {status === 'done' && <span className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest">Pipeline Complete</span>}
    </div>
  );
}
