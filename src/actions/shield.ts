"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { blockedApps, type BlockedApp } from "@/db/schema";
import { requireUser } from "@/lib/auth";

export type BlockedAppInput = {
  name: string;
  icon: string;
  color: string;
  category: string;
};

function refresh() {
  revalidatePath("/shield");
  revalidatePath("/timer");
  revalidatePath("/dashboard");
}

export async function addBlockedApp(
  input: BlockedAppInput
): Promise<{ ok: true; app: BlockedApp } | { ok: false; error: string }> {
  const user = await requireUser();
  const name = input.name.trim();
  if (name.length < 2) return { ok: false, error: "App name is too short." };
  if (name.length > 40) return { ok: false, error: "Keep the name under 40 characters." };

  const [existing] = await db
    .select()
    .from(blockedApps)
    .where(and(eq(blockedApps.userId, user.id), eq(blockedApps.name, name)))
    .limit(1);
  if (existing) return { ok: false, error: `${name} is already on your shield.` };

  const [app] = await db
    .insert(blockedApps)
    .values({ userId: user.id, ...input, name })
    .returning();
  refresh();
  return { ok: true, app };
}

export async function toggleBlockedApp(id: string, blocked: boolean) {
  const user = await requireUser();
  await db
    .update(blockedApps)
    .set({ blocked })
    .where(and(eq(blockedApps.id, id), eq(blockedApps.userId, user.id)));
  refresh();
  return { ok: true };
}

export async function removeBlockedApp(id: string) {
  const user = await requireUser();
  await db
    .delete(blockedApps)
    .where(and(eq(blockedApps.id, id), eq(blockedApps.userId, user.id)));
  refresh();
  return { ok: true };
}
