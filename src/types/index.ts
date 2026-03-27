// src/types/index.ts

import { Source, Domain, ProcessingStatus, IdeaType, Complexity, KanbanColumn } from '@prisma/client';

export type { Source, Domain, ProcessingStatus, IdeaType, Complexity, KanbanColumn };

export interface CommercialSignal {
  problem: string;
  whoPays: string;
  currentSolutions: string;
  noveltyScore: number;
  noveltyRationale: string;
}

export interface IdeaGenerationOutput {
  ideas: {
    concept: string;
    ideaType: IdeaType;
    targetCustomer: string;
    revenueModel: string;
    complexity: Complexity;
    moat: string;
  }[];
}

export interface CollisionOutput {
  collisions: {
    concept: string;
    ideaType: IdeaType;
    sourcePaperIds: string[];
    domainsCombined: Domain[];
    insight: string;
    targetCustomer: string;
    revenueModel: string;
    complexity: Complexity;
    moat: string;
  }[];
}
