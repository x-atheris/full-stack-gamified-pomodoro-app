"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { tasks, type Task } from "@/db/schema";
import { requireUser } from "@/lib/auth";

export type TaskInput = {
  title: string;
  priority: "low" | "medium" | "high";
  subjectId?: string | null;
  dueDate?: string | null;
};

function refresh() {
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

export async function createTask(
  input: TaskInput
): Promise<{ ok: true; task: Task } | { ok: false; error: string }> {
  const user = await requireUser();
  const title = input.title.trim();
  if (title.length < 2) return { ok: false, error: "Task title is too short." };
  if (title.length > 200) return { ok: false, error: "Keep it under 200 characters." };

  const [task] = await db
    .insert(tasks)
    .values({
      userId: user.id,
      title,
      priority: input.priority ?? "medium",
      subjectId: input.subjectId || null,
      dueDate: input.dueDate || null,
    })
    .returning();
  refresh();
  return { ok: true, task };
}

export async function toggleTask(id: string, done: boolean) {
  const user = await requireUser();
  await db
    .update(tasks)
    .set({ done, completedAt: done ? new Date() : null })
    .where(and(eq(tasks.id, id), eq(tasks.userId, user.id)));
  refresh();
  return { ok: true };
}

export async function updateTask(id: string, input: Partial<TaskInput>) {
  const user = await requireUser();
  const patch: Partial<typeof tasks.$inferInsert> = {};
  if (input.title !== undefined) {
    const title = input.title.trim();
    if (title.length < 2) return { ok: false, error: "Task title is too short." };
    patch.title = title;
  }
  if (input.priority !== undefined) patch.priority = input.priority;
  if (input.subjectId !== undefined) patch.subjectId = input.subjectId || null;
  if (input.dueDate !== undefined) patch.dueDate = input.dueDate || null;

  await db
    .update(tasks)
    .set(patch)
    .where(and(eq(tasks.id, id), eq(tasks.userId, user.id)));
  refresh();
  return { ok: true };
}

export async function deleteTask(id: string) {
  const user = await requireUser();
  await db.delete(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, user.id)));
  refresh();
  return { ok: true };
}
