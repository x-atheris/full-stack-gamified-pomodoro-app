import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { blockedApps, subjects } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { FocusTimer } from "@/components/timer/focus-timer";

export const metadata: Metadata = { title: "Focus Timer — Aura" };

export default async function TimerPage() {
  const user = await requireUser();
  const [subjectRows, appRows] = await Promise.all([
    db.select().from(subjects).where(eq(subjects.userId, user.id)),
    db
      .select()
      .from(blockedApps)
      .where(and(eq(blockedApps.userId, user.id), eq(blockedApps.blocked, true))),
  ]);

  return (
    <FocusTimer
      subjects={subjectRows.map((s) => ({ id: s.id, name: s.name, color: s.color }))}
      blockedApps={appRows.map((a) => ({
        id: a.id,
        name: a.name,
        icon: a.icon,
        color: a.color,
        detections: a.detections,
      }))}
      initialAura={user.auraPoints}
    />
  );
}
