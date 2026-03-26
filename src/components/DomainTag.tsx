// src/components/DomainTag.tsx

import { Domain } from '@/types';

const DOMAIN_COLORS: Record<Domain, string> = {
  ai: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  marketing: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  sociology: 'bg-rose-100 text-rose-700 border-rose-200',
  futurology: 'bg-amber-100 text-amber-700 border-amber-200',
};

export function DomainTag({ domain }: { domain: Domain }) {
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${DOMAIN_COLORS[domain] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
      {domain}
    </span>
  );
}
