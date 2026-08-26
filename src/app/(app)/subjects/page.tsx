import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { focusSessions, subjects } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { dayKey } from "@/lib/utils";
import { SubjectsBoard, type SubjectWithStats } from "@/components/subjects/subjects-board";

export const metadata: Metadata = { title: "Subjects — Aura" };

export default async function SubjectsPage() {
  const user = await requireUser();
  const [subjectRows, sessionRows] = await Promise.all([
    db.select().from(subjects).where(eq(subjects.userId, user.id)),
    db
      .select({
        subjectId: focusSessions.subjectId,
        actualMinutes: focusSessions.actualMinutes,
        endedAt: focusSessions.endedAt,
        mode: focusSessions.mode,
      })
      .from(focusSessions)
      .where(eq(focusSessions.userId, user.id)),
  ]);

  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 6);

  const stats = new Map<string, { week: number; total: number; count: number }>();
  for (const s of sessionRows) {
    if (!s.subjectId || s.mode !== "focus") continue;
    const entry = stats.get(s.subjectId) ?? { week: 0, total: 0, count: 0 };
    entry.total += s.actualMinutes;
    entry.count += 1;
    if (s.endedAt >= weekAgo) entry.week += s.actualMinutes;
    stats.set(s.subjectId, entry);
  }

  const data: SubjectWithStats[] = subjectRows
    .map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      goalMinutes: s.goalMinutes,
      weekMinutes: stats.get(s.id)?.week ?? 0,
      totalMinutes: stats.get(s.id)?.total ?? 0,
      sessionCount: stats.get(s.id)?.count ?? 0,
    }))
    .sort((a, b) => b.weekMinutes - a.weekMinutes);

  return <SubjectsBoard initialSubjects={data} />;
}
