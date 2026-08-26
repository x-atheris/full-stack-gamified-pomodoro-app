"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Calendar, Check, CircleAlert, ListChecks, Plus, Trash2 } from "lucide-react";
import { createTask, deleteTask, toggleTask } from "@/actions/tasks";
import { cn } from "@/lib/utils";
import { Button, EmptyState, Input, PageHeader, Select } from "@/components/ui";

export type TaskRow = {
  id: string;
  title: string;
  priority: "low" | "medium" | "high";
  done: boolean;
  dueDate: string | null;
  subject: { id: string; name: string; color: string } | null;
};

type SubjectLite = { id: string; name: string; color: string };
type Filter = "all" | "active" | "done";

function dueLabel(dueDate: string | null): { text: string; tone: "overdue" | "today" | "soon" | "later" } | null {
  if (!dueDate) return null;
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const t = iso(today);
  const tomorrow = iso(new Date(today.getTime() + 86400000));
  if (dueDate < t) return { text: "Overdue", tone: "overdue" };
  if (dueDate === t) return { text: "Today", tone: "today" };
  if (dueDate === tomorrow) return { text: "Tomorrow", tone: "soon" };
  const d = new Date(dueDate + "T00:00:00");
  const days = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (days <= 6) return { text: `in ${days}d`, tone: "soon" };
  return { text: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }), tone: "later" };
}

const toneStyles = {
  overdue: "text-rose-300 bg-rose-500/10 border-rose-400/20",
  today: "text-amber-300 bg-amber-500/10 border-amber-400/20",
  soon: "text-sky-300 bg-sky-500/10 border-sky-400/20",
  later: "text-zinc-400 bg-white/[0.04] border-white/10",
};

const priorityDot = { low: "bg-zinc-500", medium: "bg-amber-400", high: "bg-rose-400" };

export function TasksManager({
  initialTasks,
  subjects,
}: {
  initialTasks: TaskRow[];
  subjects: SubjectLite[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialTasks);
  const [filter, setFilter] = useState<Filter>("all");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [subjectId, setSubjectId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function add() {
    const trimmed = title.trim();
    if (trimmed.length < 2) {
      setError("Write a task title first.");
      return;
    }
    setError(null);
    const tempId = `temp-${Date.now()}`;
    const subject = subjects.find((s) => s.id === subjectId) ?? null;
    const optimistic: TaskRow = {
      id: tempId,
      title: trimmed,
      priority,
      done: false,
      dueDate: dueDate || null,
      subject,
    };
    setItems((prev) => [optimistic, ...prev]);
    setTitle("");
    setDueDate("");
    startTransition(async () => {
      const res = await createTask({
        title: trimmed,
        priority,
        subjectId: subjectId || null,
        dueDate: dueDate || null,
      });
      if (res.ok) {
        setItems((prev) => prev.map((t) => (t.id === tempId ? { ...optimistic, id: res.task.id } : t)));
      } else {
        setItems((prev) => prev.filter((t) => t.id !== tempId));
        setError(res.error);
      }
      router.refresh();
    });
  }

  function toggle(task: TaskRow) {
    const done = !task.done;
    setItems((prev) => prev.map((t) => (t.id === task.id ? { ...t, done } : t)));
    startTransition(async () => {
      await toggleTask(task.id, done);
      router.refresh();
    });
  }

  function remove(task: TaskRow) {
    setItems((prev) => prev.filter((t) => t.id !== task.id));
    startTransition(async () => {
      await deleteTask(task.id);
      router.refresh();
    });
  }

  const counts = {
    all: items.length,
    active: items.filter((t) => !t.done).length,
    done: items.filter((t) => t.done).length,
  };

  const visible = items
    .filter((t) => (filter === "all" ? true : filter === "active" ? !t.done : t.done))
    .sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
    });

  return (
    <div>
      <PageHeader
        title="Tasks"
        subtitle="Break studying into clear, finishable tasks — then crush them one pomodoro at a time."
      />

      {/* Add bar */}
      <div className="glass mb-6 rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="flex-1">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add()}
              placeholder="Add a task — e.g. Review chapter 5 notes"
              maxLength={200}
            />
          </div>
          <div className="flex gap-2">
            <div className="flex overflow-hidden rounded-xl border border-white/10">
              {(["low", "medium", "high"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPriority(p)}
                  className={cn(
                    "cursor-pointer px-3 py-2 text-xs font-medium capitalize transition",
                    priority === p
                      ? p === "high"
                        ? "bg-rose-500/20 text-rose-300"
                        : p === "medium"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-zinc-500/20 text-zinc-300"
                      : "bg-white/[0.03] text-zinc-500 hover:text-zinc-300"
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
            <Select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-40"
            >
              <option value="">No subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="h-10 cursor-pointer rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-zinc-300 outline-none [color-scheme:dark] focus:border-violet-400/60"
            />
            <Button onClick={add} className="shrink-0">
              <Plus className="size-4" /> Add
            </Button>
          </div>
        </div>
        {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
      </div>

      {/* Filter tabs */}
      <div className="mb-4 flex gap-1.5">
        {(["all", "active", "done"] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-4 text-sm font-medium capitalize transition",
              filter === f
                ? "border-violet-400/40 bg-violet-500/15 text-violet-200"
                : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
            )}
          >
            {f}
            <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold">
              {counts[f]}
            </span>
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="size-6" />}
          title="No tasks yet"
          description="Add your first task above — small, specific tasks pair beautifully with pomodoros."
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Check className="size-6" />}
          title={filter === "done" ? "Nothing completed yet" : "All caught up"}
          description={filter === "done" ? "Complete a task and it will land here." : "Every task is done. Time to celebrate — or plan the next sprint."}
        />
      ) : (
        <motion.div layout className="space-y-2">
          <AnimatePresence mode="popLayout">
            {visible.map((task) => {
              const due = dueLabel(task.dueDate);
              return (
                <motion.div
                  key={task.id}
                  layout
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -30, transition: { duration: 0.18 } }}
                  transition={{ type: "spring", damping: 28, stiffness: 350 }}
                  className={cn(
                    "glass group flex items-center gap-3.5 rounded-2xl px-4 py-3",
                    task.done && "opacity-55"
                  )}
                >
                  <button
                    onClick={() => toggle(task)}
                    className={cn(
                      "grid size-6 shrink-0 cursor-pointer place-items-center rounded-lg border transition-all",
                      task.done
                        ? "border-emerald-400 bg-emerald-400/90 shadow-[0_0_12px_#34d39955]"
                        : "border-white/20 bg-white/[0.04] hover:border-violet-400 hover:shadow-[0_0_10px_#8b5cf644]"
                    )}
                    aria-label={task.done ? "Mark as not done" : "Mark as done"}
                  >
                    {task.done && <Check className="size-3.5 text-emerald-950" strokeWidth={3.5} />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-sm font-medium text-zinc-100", task.done && "line-through")}>
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {task.subject && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
                          style={{ color: task.subject.color, backgroundColor: `${task.subject.color}14` }}
                        >
                          <span className="size-1 rounded-full" style={{ backgroundColor: task.subject.color }} />
                          {task.subject.name}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[10px] text-zinc-500">
                        <span className={cn("size-1.5 rounded-full", priorityDot[task.priority])} />
                        {task.priority}
                      </span>
                      {due && !task.done && (
                        <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium", toneStyles[due.tone])}>
                          {due.tone === "overdue" ? <CircleAlert className="size-2.5" /> : <Calendar className="size-2.5" />}
                          {due.text}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => remove(task)}
                    className="cursor-pointer rounded-lg p-2 text-zinc-600 opacity-0 transition hover:bg-rose-500/15 hover:text-rose-300 group-hover:opacity-100"
                    aria-label="Delete task"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
