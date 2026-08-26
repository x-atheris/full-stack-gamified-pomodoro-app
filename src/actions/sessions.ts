"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { blockedApps, distractionEvents, focusSessions, users } from "@/db/schema";
import { auraForSession } from "@/lib/aura";
import { requireUser } from "@/lib/auth";

export type SessionEvent = {
  kind: "app" | "tab" | "notification";
  source: string;
  at: string;
};

export type FinishPayload = {
  subjectId: string | null;
  mode: "focus" | "break";
  plannedMinutes: number;
  actualMinutes: number;
  completed: boolean;
  startedAt: string;
  endedAt: string;
  events: SessionEvent[];
};

export type FinishResult = {
  ok: boolean;
  auraEarned: number;
  totalAura: number;
  distractions: number;
  completed: boolean;
};

const clampMin = (n: number) => Math.min(720, Math.max(0, Math.round(n)));

export async function finishSession(payload: FinishPayload): Promise<FinishResult> {
  const user = await requireUser();

  const plannedMinutes = Math.min(720, Math.max(1, clampMin(payload.plannedMinutes)));
  const actualMinutes = clampMin(payload.actualMinutes);
  if (actualMinutes < 1)
    return { ok: false, auraEarned: 0, totalAura: user.auraPoints, distractions: 0, completed: false };

  const events = (payload.events ?? []).slice(0, 60);
  const distractions = payload.mode === "focus" ? events.length : 0;
  const completed = Boolean(payload.completed);
  const auraEarned = auraForSession(payload.mode, actualMinutes, distractions, completed);

  const startedAt = new Date(payload.startedAt);
  const endedAt = new Date(payload.endedAt);

  // Verify subject ownership if provided
  let subjectId: string | null = null;
  if (payload.subjectId) {
    const [sub] = await db.query.subjects.findMany({
      where: (s, { and: a, eq: e }) => a(e(s.id, payload.subjectId!), e(s.userId, user.id)),
      limit: 1,
    });
    subjectId = sub ? payload.subjectId : null;
  }

  const [session] = await db
    .insert(focusSessions)
    .values({
      userId: user.id,
      subjectId,
      mode: payload.mode === "break" ? "break" : "focus",
      plannedMinutes,
      actualMinutes,
      completed,
      distractions,
      auraEarned,
      startedAt: isNaN(startedAt.getTime()) ? new Date() : startedAt,
      endedAt: isNaN(endedAt.getTime()) ? new Date() : endedAt,
    })
    .returning();

  if (events.length > 0) {
    await db.insert(distractionEvents).values(
      events.map((ev) => {
        const kind: "app" | "tab" | "notification" =
          ev.kind === "tab" || ev.kind === "notification" ? ev.kind : "app";
        return {
          sessionId: session.id,
          kind,
          source: String(ev.source).slice(0, 80),
          at: isNaN(new Date(ev.at).getTime()) ? new Date() : new Date(ev.at),
        };
      })
    );

    // Tally detections per blocked app by name
    const counts = new Map<string, number>();
    for (const ev of events) {
      if (ev.kind === "app") counts.set(ev.source, (counts.get(ev.source) ?? 0) + 1);
    }
    for (const [name, count] of counts) {
      await db
        .update(blockedApps)
        .set({ detections: sql`${blockedApps.detections} + ${count}` })
        .where(and(eq(blockedApps.userId, user.id), eq(blockedApps.name, name)));
    }
  }

  await db
    .update(users)
    .set({ auraPoints: sql`${users.auraPoints} + ${auraEarned}` })
    .where(eq(users.id, user.id));

  revalidatePath("/dashboard");
  revalidatePath("/sessions");
  revalidatePath("/shield");

  return {
    ok: true,
    auraEarned,
    totalAura: user.auraPoints + auraEarned,
    distractions,
    completed,
  };
}

export async function deleteSession(id: string) {
  const user = await requireUser();
  const [session] = await db
    .select()
    .from(focusSessions)
    .where(and(eq(focusSessions.id, id), eq(focusSessions.userId, user.id)))
    .limit(1);
  if (session) {
    await db.delete(focusSessions).where(eq(focusSessions.id, id));
    await db
      .update(users)
      .set({ auraPoints: sql`GREATEST(0, ${users.auraPoints} - ${session.auraEarned})` })
      .where(eq(users.id, user.id));
  }
  revalidatePath("/sessions");
  revalidatePath("/dashboard");
  return { ok: true };
}
