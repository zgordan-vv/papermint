// src/app/actions/ideas.ts

'use server';

import prisma from '@/lib/db';
import { KanbanColumn } from '@prisma/client';
import { revalidatePath } from 'next/cache';

export async function toggleStarIdea(id: string) {
  try {
    const idea = await prisma.idea.findUnique({ where: { id } });
    if (!idea) throw new Error('Idea not found');

    const updated = await prisma.idea.update({
      where: { id },
      data: { 
        starred: !idea.starred,
        // Default to "interesting" when first starred
        kanbanColumn: !idea.starred ? 'interesting' : idea.kanbanColumn
      }
    });

    revalidatePath('/');
    revalidatePath('/ideas');
    revalidatePath('/saved');
    revalidatePath('/favorites');
    revalidatePath(`/ideas/${id}`);

    return { success: true, starred: updated.starred };
  } catch (err) {
    console.error('Toggle Star Error:', err);
    return { success: false, error: String(err) };
  }
}

export async function updateIdeaKanban(id: string, column: KanbanColumn) {
  try {
    await prisma.idea.update({
      where: { id },
      data: { kanbanColumn: column }
    });
    revalidatePath('/saved');
    return { success: true };
  } catch (err) {
    console.error('Update Kanban Error:', err);
    return { success: false, error: String(err) };
  }
}
