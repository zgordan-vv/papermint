// src/types/index.ts

import { Source, Domain, ProcessingStatus, IdeaType, Complexity, KanbanColumn } from '@prisma/client';

export type { Source, Domain, ProcessingStatus, IdeaType, Complexity, KanbanColumn };

export interface CommercialSignal {
  problem: string;
  who_pays: string;
  current_solutions: string;
  novelty_score: number;
  novelty_rationale: string;
}

export interface IdeaGenerationOutput {
  ideas: {
    concept: string;
    idea_type: IdeaType;
    target_customer: string;
    revenue_model: string;
    complexity: Complexity;
    moat: string;
  }[];
}

export interface CollisionOutput {
  collisions: {
    concept: string;
    idea_type: IdeaType;
    source_paper_ids: string[];
    domains_combined: Domain[];
    insight: string;
    target_customer: string;
    revenue_model: string;
    complexity: Complexity;
    moat: string;
  }[];
}
