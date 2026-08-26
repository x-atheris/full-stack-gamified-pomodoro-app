import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { focusSessions, subjects } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { SessionsList, type SessionRow } from "@/components/sessions/sessions-list";

export const metadata: Metadata = { title: "Sessions — Aura" };

export default async function SessionsPage() {
  const user = await requireUser();
  const [rows, subjectRows] = await Promise.all([
    db.query.focusSessions.findMany({
      where: eq(focusSessions.userId, user.id),
      with: { subject: true },
      orderBy: desc(focusSessions.endedAt),
      limit: 300,
    }),
    db.select().from(subjects).where(eq(subjects.userId, user.id)),
  ]);

  const data: SessionRow[] = rows.map((s) => ({
    id: s.id,
    mode: s.mode,
    plannedMinutes: s.plannedMinutes,
    actualMinutes: s.actualMinutes,
    completed: s.completed,
    distractions: s.distractions,
    auraEarned: s.auraEarned,
    startedAt: s.startedAt.toISOString(),
    endedAt: s.endedAt.toISOString(),
    subject: s.subject ? { id: s.subject.id, name: s.subject.name, color: s.subject.color } : null,
  }));

  return (
    <SessionsList
      initialSessions={data}
      subjects={subjectRows.map((s) => ({ id: s.id, name: s.name, color: s.color }))}
    />
  );
}
