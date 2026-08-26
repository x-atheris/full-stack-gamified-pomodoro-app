import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { subjects, tasks } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { TasksManager, type TaskRow } from "@/components/tasks/tasks-manager";

export const metadata: Metadata = { title: "Tasks — Aura" };

export default async function TasksPage() {
  const user = await requireUser();
  const [taskRows, subjectRows] = await Promise.all([
    db.query.tasks.findMany({
      where: eq(tasks.userId, user.id),
      with: { subject: true },
      orderBy: desc(tasks.createdAt),
      limit: 200,
    }),
    db.select().from(subjects).where(eq(subjects.userId, user.id)),
  ]);

  const data: TaskRow[] = taskRows.map((t) => ({
    id: t.id,
    title: t.title,
    priority: t.priority,
    done: t.done,
    dueDate: t.dueDate,
    subject: t.subject ? { id: t.subject.id, name: t.subject.name, color: t.subject.color } : null,
  }));

  return (
    <TasksManager
      initialTasks={data}
      subjects={subjectRows.map((s) => ({ id: s.id, name: s.name, color: s.color }))}
    />
  );
}
