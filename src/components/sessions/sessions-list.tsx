"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Coffee, History, Play, Sparkles, Trash2 } from "lucide-react";
import { deleteSession } from "@/actions/sessions";
import { sessionGrade } from "@/lib/aura";
import { cn, dayKey, formatDayLabel, formatMinutes, formatTime } from "@/lib/utils";
import { EmptyState, PageHeader } from "@/components/ui";

export type SessionRow = {
  id: string;
  mode: "focus" | "break";
  plannedMinutes: number;
  actualMinutes: number;
  completed: boolean;
  distractions: number;
  auraEarned: number;
  startedAt: string;
  endedAt: string;
  subject: { id: string; name: string; color: string } | null;
};

type SubjectLite = { id: string; name: string; color: string };

export function SessionsList({
  initialSessions,
  subjects,
}: {
  initialSessions: SessionRow[];
  subjects: SubjectLite[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialSessions);
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [modeFilter, setModeFilter] = useState<"all" | "focus" | "break">("all");
  const [, startTransition] = useTransition();

  const focusSessions = items.filter((s) => s.mode === "focus");
  const totals = {
    minutes: focusSessions.reduce((a, s) => a + s.actualMinutes, 0),
    count: focusSessions.length,
    distractions: focusSessions.reduce((a, s) => a + s.distractions, 0),
    aura: items.reduce((a, s) => a + s.auraEarned, 0),
  };

  const filtered = items.filter(
    (s) =>
      (subjectFilter === "all" || s.subject?.id === subjectFilter) &&
      (modeFilter === "all" || s.mode === modeFilter)
  );

  const groups = useMemo(() => {
    const map = new Map<string, SessionRow[]>();
    for (const s of filtered) {
      const key = dayKey(s.endedAt);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return [...map.entries()];
  }, [filtered]);

  function remove(session: SessionRow) {
    setItems((prev) => prev.filter((s) => s.id !== session.id));
    startTransition(async () => {
      await deleteSession(session.id);
      router.refresh();
    });
  }

  return (
    <div>
      <PageHeader
        title="Sessions"
        subtitle="Every pomodoro you've logged — the proof of your practice."
        action={
          <Link
            href="/timer"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 transition hover:brightness-110"
          >
            <Play className="size-4" /> New session
          </Link>
        }
      />

      {/* Summary strip */}
      <div className="glass mb-6 grid grid-cols-2 gap-4 rounded-2xl p-5 sm:grid-cols-4">
        {[
          { label: "Focus time", value: formatMinutes(totals.minutes) },
          { label: "Sessions", value: String(totals.count) },
          { label: "Distractions", value: String(totals.distractions) },
          { label: "Aura earned", value: totals.aura.toLocaleString() },
        ].map((s) => (
          <div key={s.label}>
            <p className="text-[10px] font-medium uppercase tracking-widest text-zinc-500">{s.label}</p>
            <p className="mt-1 font-display text-xl font-bold text-white sm:text-2xl">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex overflow-hidden rounded-xl border border-white/10">
          {(["all", "focus", "break"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setModeFilter(m)}
              className={cn(
                "cursor-pointer px-3.5 py-2 text-xs font-medium capitalize transition",
                modeFilter === m ? "bg-violet-500/20 text-violet-200" : "bg-white/[0.03] text-zinc-500 hover:text-zinc-300"
              )}
            >
              {m}
            </button>
          ))}
        </div>
        <span className="h-5 w-px bg-white/10" />
        <button
          onClick={() => setSubjectFilter("all")}
          className={cn(
            "cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium transition",
            subjectFilter === "all"
              ? "border-white/40 bg-white/10 text-white"
              : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
          )}
        >
          All subjects
        </button>
        {subjects.map((s) => (
          <button
            key={s.id}
            onClick={() => setSubjectFilter(subjectFilter === s.id ? "all" : s.id)}
            className={cn(
              "cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium transition",
              subjectFilter === s.id ? "text-white" : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
            )}
            style={
              subjectFilter === s.id
                ? { borderColor: `${s.color}88`, backgroundColor: `${s.color}22`, color: s.color }
                : undefined
            }
          >
            {s.name}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<History className="size-6" />}
          title="No sessions logged"
          description="Your study history will appear here after your first pomodoro."
          action={
            <Link href="/timer" className="text-sm font-medium text-violet-300 hover:text-violet-200">
              Start your first session →
            </Link>
          }
        />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<History className="size-6" />}
          title="Nothing matches these filters"
          description="Try a different subject or session type."
        />
      ) : (
        <div className="space-y-6">
          {groups.map(([key, daySessions]) => {
            const dayMinutes = daySessions
              .filter((s) => s.mode === "focus")
              .reduce((a, s) => a + s.actualMinutes, 0);
            return (
              <div key={key}>
                <div className="mb-2 flex items-baseline justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
                    {formatDayLabel(daySessions[0].endedAt)}
                  </h3>
                  {dayMinutes > 0 && (
                    <span className="text-[11px] text-zinc-500">{formatMinutes(dayMinutes)} focused</span>
                  )}
                </div>
                <div className="space-y-1.5">
                  <AnimatePresence mode="popLayout">
                    {daySessions.map((s) => {
                      const grade = sessionGrade(s.distractions);
                      return (
                        <motion.div
                          key={s.id}
                          layout
                          exit={{ opacity: 0, x: -24 }}
                          className="glass group flex items-center gap-3.5 rounded-2xl px-4 py-3"
                        >
                          <span
                            className="grid size-9 shrink-0 place-items-center rounded-xl"
                            style={{
                              backgroundColor: `${s.subject?.color ?? (s.mode === "break" ? "#34d399" : "#71717a")}16`,
                              color: s.subject?.color ?? (s.mode === "break" ? "#34d399" : "#a1a1aa"),
                            }}
                          >
                            {s.mode === "break" ? <Coffee className="size-4" /> : <BookOpen className="size-4" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-zinc-100">
                              {s.mode === "break" ? "Break" : s.subject?.name ?? "Free focus"}
                              {!s.completed && (
                                <span className="ml-2 rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-zinc-500">
                                  stopped early
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {formatTime(s.startedAt)} – {formatTime(s.endedAt)}
                              {s.mode === "focus" && (
                                <span className="ml-2" style={{ color: grade.color }}>
                                  {grade.label}
                                  {s.distractions > 0 && ` · ${s.distractions}×`}
                                </span>
                              )}
                            </p>
                          </div>
                          <span className="shrink-0 text-sm font-semibold tabular-nums text-zinc-300">
                            {formatMinutes(s.actualMinutes)}
                          </span>
                          <span className="hidden w-16 shrink-0 text-right text-xs font-semibold text-violet-300 sm:inline">
                            <Sparkles className="mr-0.5 inline size-3" />+{s.auraEarned}
                          </span>
                          <button
                            onClick={() => remove(s)}
                            className="cursor-pointer rounded-lg p-1.5 text-zinc-700 opacity-0 transition hover:bg-rose-500/15 hover:text-rose-300 group-hover:opacity-100"
                            aria-label="Delete session"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
