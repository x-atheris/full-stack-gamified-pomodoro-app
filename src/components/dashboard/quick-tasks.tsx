"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { toggleTask } from "@/actions/tasks";
import { cn } from "@/lib/utils";

export type QuickTask = {
  id: string;
  title: string;
  priority: string;
  dueDate: string | null;
  subject: { name: string; color: string } | null;
};

export function QuickTasks({ tasks }: { tasks: QuickTask[] }) {
  const router = useRouter();
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());
  const [, startTransition] = useTransition();

  function toggle(id: string) {
    const done = !doneIds.has(id);
    setDoneIds((prev) => {
      const next = new Set(prev);
      if (done) next.add(id);
      else next.delete(id);
      return next;
    });
    startTransition(async () => {
      await toggleTask(id, done);
      router.refresh();
    });
  }

  return (
    <div className="space-y-1.5">
      {tasks.map((task) => {
        const done = doneIds.has(task.id);
        return (
          <div
            key={task.id}
            className={cn(
              "group flex items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 transition hover:border-white/[0.07] hover:bg-white/[0.03]",
              done && "opacity-50"
            )}
          >
            <button
              onClick={() => toggle(task.id)}
              className={cn(
                "grid size-5 shrink-0 cursor-pointer place-items-center rounded-md border transition-all",
                done
                  ? "border-emerald-400 bg-emerald-400/90 shadow-[0_0_10px_#34d39966]"
                  : "border-white/20 bg-white/[0.04] hover:border-violet-400"
              )}
              aria-label={done ? "Mark as not done" : "Mark as done"}
            >
              {done && <Check className="size-3 text-emerald-950" strokeWidth={3.5} />}
            </button>
            <div className="min-w-0 flex-1">
              <p className={cn("truncate text-sm text-zinc-200", done && "line-through")}>
                {task.title}
              </p>
            </div>
            {task.subject && (
              <span
                className="hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium sm:inline"
                style={{ color: task.subject.color, backgroundColor: `${task.subject.color}14` }}
              >
                {task.subject.name}
              </span>
            )}
            <span
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                task.priority === "high"
                  ? "bg-rose-400"
                  : task.priority === "medium"
                    ? "bg-amber-400"
                    : "bg-zinc-500"
              )}
            />
          </div>
        );
      })}
      <Link
        href="/tasks"
        className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/10 py-2.5 text-xs font-medium text-zinc-400 transition hover:border-violet-400/40 hover:text-violet-300"
      >
        View all tasks <ArrowRight className="size-3.5" />
      </Link>
    </div>
  );
}
