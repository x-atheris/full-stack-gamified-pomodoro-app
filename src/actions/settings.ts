"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, requireUser, verifyPassword } from "@/lib/auth";

export async function updateProfile(name: string) {
  const user = await requireUser();
  const trimmed = name.trim();
  if (trimmed.length < 2) return { ok: false, error: "Name must be at least 2 characters." };
  if (trimmed.length > 60) return { ok: false, error: "Keep the name under 60 characters." };
  await db.update(users).set({ name: trimmed }).where(eq(users.id, user.id));
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function changePassword(current: string, next: string) {
  const user = await requireUser();
  if (!verifyPassword(current, user.passwordHash)) {
    return { ok: false, error: "Current password is incorrect." };
  }
  if (next.length < 8) return { ok: false, error: "New password must be at least 8 characters." };
  await db
    .update(users)
    .set({ passwordHash: hashPassword(next) })
    .where(eq(users.id, user.id));
  return { ok: true };
}
