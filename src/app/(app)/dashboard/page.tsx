import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  Coffee,
  Flame,
  Play,
  Shield,
  Sparkles,
  Timer as TimerIcon,
  TrendingUp,
} from "lucide-react";
import { db } from "@/db";
import { blockedApps, focusSessions, tasks } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { rankFor, sessionGrade } from "@/lib/aura";
import { cn, dayKey, formatMinutes, formatTime, formatDayLabel } from "@/lib/utils";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { WeeklyBars, type WeekDay } from "@/components/dashboard/weekly-bars";
import { QuickTasks, type QuickTask } from "@/components/dashboard/quick-tasks";
import { SubjectDonut } from "@/components/dashboard/donut";

function computeStreak(sessions: { endedAt: Date; completed: boolean; mode: string }[]) {
  const days = new Set<string>();
  for (const s of sessions) {
    if (s.mode === "focus" && s.completed) days.add(dayKey(s.endedAt));
  }
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export default async function DashboardPage() {
  const user = await requireUser();

  const [sessions, subjects, openTasks, apps] = await Promise.all([
    db.query.focusSessions.findMany({
      where: eq(focusSessions.userId, user.id),
      with: { subject: true },
      orderBy: desc(focusSessions.endedAt),
      limit: 400,
    }),
    db.query.subjects.findMany({ where: (s, { eq: e }) => e(s.userId, user.id) }),
    db.query.tasks.findMany({
      where: (t, { and: a, eq: e }) => a(e(t.userId, user.id), e(t.done, false)),
      with: { subject: true },
      orderBy: desc(tasks.createdAt),
      limit: 30,
    }),
    db.select().from(blockedApps).where(eq(blockedApps.userId, user.id)),
  ]);

  const focusOnly = sessions.filter((s) => s.mode === "focus");
  const todayKey = dayKey(new Date());
  const todayMinutes = focusOnly
    .filter((s) => dayKey(s.endedAt) === todayKey)
    .reduce((a, s) => a + s.actualMinutes, 0);
  const streak = computeStreak(sessions);

  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 6);
  weekAgo.setHours(0, 0, 0, 0);
  const weekSessions = focusOnly.filter((s) => s.endedAt >= weekAgo);
  const weekCount = weekSessions.length;

  const appsBlocked = apps.filter((a) => a.blocked).length;
  const totalDetections = apps.reduce((a, x) => a + x.detections, 0);

  // weekly chart data
  const week: WeekDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dayKey(d);
    week.push({
      label: d.toLocaleDateString("en-US", { weekday: "short" }),
      minutes: focusOnly
        .filter((s) => dayKey(s.endedAt) === key)
        .reduce((a, s) => a + s.actualMinutes, 0),
      isToday: key === todayKey,
    });
  }

  // subject mix
  const bySubject = new Map<string, { name: string; color: string; minutes: number }>();
  for (const s of focusOnly) {
    const key = s.subject?.id ?? "none";
    const entry = bySubject.get(key) ?? {
      name: s.subject?.name ?? "Untagged",
      color: s.subject?.color ?? "#71717a",
      minutes: 0,
    };
    entry.minutes += s.actualMinutes;
    bySubject.set(key, entry);
  }
  const slices = [...bySubject.values()].sort((a, b) => b.minutes - a.minutes);

  // upcoming tasks: due first
  const upcoming: QuickTask[] = [...openTasks]
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"))
    .slice(0, 4)
    .map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      dueDate: t.dueDate,
      subject: t.subject ? { name: t.subject.name, color: t.subject.color } : null,
    }));

  const rank = rankFor(user.auraPoints);
  const hour = new Date().getHours();
  const greeting =
    hour < 5 ? "Burning the midnight oil" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const stats = [
    {
      label: "Focus today",
      value: formatMinutes(todayMinutes),
      icon: TimerIcon,
      color: "#8b5cf6",
      sub: todayMinutes > 0 ? "Keep the streak alive" : "Start your first session",
    },
    {
      label: "Day streak",
      value: `${streak}`,
      icon: Flame,
      color: "#fb923c",
      sub: streak > 0 ? "days of deep work" : "Complete a session today",
    },
    {
      label: "Sessions this week",
      value: `${weekCount}`,
      icon: TrendingUp,
      color: "#22d3ee",
      sub: "pomodoros completed",
    },
    {
      label: "Distractions blocked",
      value: `${totalDetections}`,
      icon: Shield,
      color: "#34d399",
      sub: `${appsBlocked} apps on shield`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-zinc-500">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {greeting},{" "}
            <span className="text-gradient">{user.name.split(" ")[0]}</span>
          </h1>
        </div>
        <Link
          href="/timer"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 text-sm font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:shadow-violet-500/50 hover:brightness-110 active:scale-[0.98]"
        >
          <Play className="size-4" /> Start focusing
        </Link>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-4 sm:p-5" glow={`${s.color}22`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                {s.label}
              </span>
              <span
                className="grid size-8 place-items-center rounded-lg"
                style={{ backgroundColor: `${s.color}1a`, color: s.color }}
              >
                <s.icon className="size-4" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
              {s.value}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-zinc-500">{s.sub}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Weekly focus */}
        <Card className="p-5 xl:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Weekly focus
              </h2>
              <p className="text-xs text-zinc-500">
                {formatMinutes(week.reduce((a, d) => a + d.minutes, 0))} across the last 7 days
              </p>
            </div>
            <CalendarCheck2 className="size-4 text-zinc-600" />
          </div>
          <WeeklyBars data={week} />
        </Card>

        {/* Aura rank */}
        <Card className="relative overflow-hidden p-5" glow={rank.current.glow}>
          <div
            className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full opacity-30 blur-3xl"
            style={{ backgroundColor: rank.current.color }}
          />
          <div className="relative">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              <Sparkles className="size-3.5" style={{ color: rank.current.color }} />
              Aura rank
            </div>
            <p className="mt-3 font-display text-2xl font-bold text-white">
              {rank.current.name}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              {rank.current.tagline}
            </p>

            <div className="mt-5">
              <div className="mb-1.5 flex justify-between text-[11px] text-zinc-400">
                <span className="font-semibold" style={{ color: rank.current.color }}>
                  {user.auraPoints.toLocaleString()} aura
                </span>
                {rank.next && <span>{rank.toNext.toLocaleString()} to {rank.next.name}</span>}
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.max(4, rank.progress * 100)}%`,
                    background: `linear-gradient(90deg, ${rank.current.color}, ${rank.current.color}aa)`,
                    boxShadow: `0 0 12px ${rank.current.glow}`,
                  }}
                />
              </div>
            </div>

            <Link
              href="/timer"
              className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] text-sm font-medium text-white transition hover:bg-white/10"
            >
              <Play className="size-4" /> Earn more aura
            </Link>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Recent sessions */}
        <Card className="p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              Recent sessions
            </h2>
            <Link href="/sessions" className="text-xs font-medium text-violet-300 hover:text-violet-200">
              View all
            </Link>
          </div>
          {sessions.length === 0 ? (
            <EmptyState
              icon={<TimerIcon className="size-6" />}
              title="No sessions yet"
              description="Start your first pomodoro and watch your aura grow."
              action={
                <Link
                  href="/timer"
                  className="text-sm font-medium text-violet-300 hover:text-violet-200"
                >
                  Open the timer →
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {sessions.slice(0, 5).map((s) => {
                const grade = sessionGrade(s.distractions);
                return (
                  <div key={s.id} className="flex items-center gap-3 py-2.5">
                    <span
                      className="grid size-9 shrink-0 place-items-center rounded-xl"
                      style={{
                        backgroundColor: `${s.subject?.color ?? "#71717a"}16`,
                        color: s.subject?.color ?? "#a1a1aa",
                      }}
                    >
                      {s.mode === "break" ? (
                        <Coffee className="size-4" />
                      ) : (
                        <BookOpen className="size-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-200">
                        {s.mode === "break" ? "Break" : s.subject?.name ?? "Free focus"}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {formatDayLabel(s.endedAt)} · {formatTime(s.startedAt)}
                      </p>
                    </div>
                    {s.mode === "focus" && (
                      <span className="hidden text-[10px] font-medium sm:inline" style={{ color: grade.color }}>
                        {grade.label}
                      </span>
                    )}
                    <span className="text-sm font-semibold tabular-nums text-zinc-300">
                      {formatMinutes(s.actualMinutes)}
                    </span>
                    <span className="w-14 text-right text-xs font-semibold text-violet-300">
                      +{s.auraEarned}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Up next */}
        <Card className="p-5">
          <h2 className="mb-4 font-display text-base font-semibold text-white">Up next</h2>
          {upcoming.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck2 className="size-6" />}
              title="All clear"
              description="No open tasks. Add one and pair it with a focus session."
              action={
                <Link href="/tasks" className="text-sm font-medium text-violet-300 hover:text-violet-200">
                  Add a task →
                </Link>
              }
            />
          ) : (
            <QuickTasks tasks={upcoming} />
          )}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Subject mix */}
        <Card className="p-5">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Subject mix</h2>
            <Link href="/subjects" className="text-xs font-medium text-violet-300 hover:text-violet-200">
              Manage
            </Link>
          </div>
          {slices.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="size-6" />}
              title="No subjects yet"
              description="Create your first subject to tag study sessions."
              action={
                <Link href="/subjects" className="text-sm font-medium text-violet-300 hover:text-violet-200">
                  Add a subject →
                </Link>
              }
            />
          ) : (
            <SubjectDonut slices={slices} />
          )}
        </Card>

        {/* Shield status */}
        <Card className="p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
                <Shield className="size-4.5" />
              </span>
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Distraction Shield
                </h2>
                <p className="text-xs text-zinc-500">
                  {appsBlocked} of {apps.length} apps actively blocked
                </p>
              </div>
            </div>
            <Link
              href="/shield"
              className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-violet-200"
            >
              Configure <ArrowRight className="size-3" />
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {apps.slice(0, 8).map((app) => (
              <span
                key={app.id}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium",
                  app.blocked
                    ? "border-white/10 bg-white/[0.05] text-zinc-200"
                    : "border-white/[0.06] bg-transparent text-zinc-500 line-through"
                )}
              >
                <span
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: app.blocked ? app.color : "#52525b" }}
                />
                {app.name}
                <span className="text-[10px] text-zinc-500">×{app.detections}</span>
              </span>
            ))}
            {apps.length === 0 && (
              <p className="text-sm text-zinc-500">
                No apps shielded yet — add Instagram, TikTok & friends.
              </p>
            )}
          </div>
          <p className="mt-4 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.06] px-4 py-3 text-xs leading-relaxed text-emerald-200/80">
            While a focus session runs, the shield silences notifications, watches for tab
            switches and kills distracting apps that pop up in the background.
          </p>
        </Card>
      </div>
    </div>
  );
}
