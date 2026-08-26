"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { subjects, type Subject } from "@/db/schema";
import { requireUser } from "@/lib/auth";

export type SubjectInput = { name: string; color: string; goalMinutes: number };

function refresh() {
  revalidatePath("/subjects");
  revalidatePath("/dashboard");
  revalidatePath("/timer");
}

export async function createSubject(
  input: SubjectInput
): Promise<{ ok: true; subject: Subject } | { ok: false; error: string }> {
  const user = await requireUser();
  const name = input.name.trim();
  if (name.length < 2) return { ok: false, error: "Subject name is too short." };
  if (name.length > 60) return { ok: false, error: "Keep the name under 60 characters." };
  const goal = Math.min(1440, Math.max(15, Math.round(input.goalMinutes) || 120));

  const [subject] = await db
    .insert(subjects)
    .values({ userId: user.id, name, color: input.color, goalMinutes: goal })
    .returning();
  refresh();
  return { ok: true, subject };
}

export async function updateSubject(
  id: string,
  input: SubjectInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser();
  const name = input.name.trim();
  if (name.length < 2) return { ok: false, error: "Subject name is too short." };
  const goal = Math.min(1440, Math.max(15, Math.round(input.goalMinutes) || 120));

  await db
    .update(subjects)
    .set({ name, color: input.color, goalMinutes: goal })
    .where(and(eq(subjects.id, id), eq(subjects.userId, user.id)));
  refresh();
  return { ok: true };
}

export async function deleteSubject(id: string) {
  const user = await requireUser();
  await db
    .delete(subjects)
    .where(and(eq(subjects.id, id), eq(subjects.userId, user.id)));
  refresh();
  return { ok: true };
}
