import type { Metadata } from "next";
import { Check, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { RANKS, rankFor } from "@/lib/aura";
import { cn, initials } from "@/lib/utils";
import { Card, PageHeader } from "@/components/ui";
import { PasswordForm, ProfileForm, NotificationCard } from "@/components/settings/settings-panels";

export const metadata: Metadata = { title: "Settings — Aura" };

export default async function SettingsPage() {
  const user = await requireUser();
  const rank = rankFor(user.auraPoints);

  return (
    <div>
      <PageHeader title="Settings" subtitle="Your profile, security, and how the aura system works." />

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          {/* Profile */}
          <Card className="p-5">
            <div className="mb-5 flex items-center gap-4">
              <span
                className="grid size-14 place-items-center rounded-2xl text-base font-bold text-white"
                style={{
                  background: `linear-gradient(135deg, ${rank.current.color}, ${rank.current.color}77)`,
                  boxShadow: `0 0 24px ${rank.current.glow}`,
                }}
              >
                {initials(user.name)}
              </span>
              <div>
                <p className="font-display text-lg font-semibold text-white">{user.name}</p>
                <p className="text-sm text-zinc-500">{user.email}</p>
              </div>
            </div>
            <ProfileForm initialName={user.name} />
          </Card>

          {/* Security */}
          <Card className="p-5">
            <h2 className="mb-1 font-display text-base font-semibold text-white">Security</h2>
            <p className="mb-4 text-xs text-zinc-500">Change your password.</p>
            <PasswordForm />
          </Card>

          <NotificationCard />
        </div>

        {/* Aura ranks */}
        <Card className="h-fit p-5" glow={rank.current.glow}>
          <div className="mb-1 flex items-center gap-2">
            <Sparkles className="size-4" style={{ color: rank.current.color }} />
            <h2 className="font-display text-base font-semibold text-white">The aura ladder</h2>
          </div>
          <p className="mb-5 text-xs leading-relaxed text-zinc-500">
            Aura measures deep, distraction-free study. Clean sessions earn big points;
            every detected distraction costs you 8. Rank up and flex your focus.
          </p>
          <div className="space-y-1.5">
            {RANKS.map((r, i) => {
              const isCurrent = i === rank.index;
              const isPassed = user.auraPoints >= r.min;
              return (
                <div
                  key={r.name}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition",
                    isCurrent
                      ? "border-white/20 bg-white/[0.07]"
                      : "border-transparent"
                  )}
                  style={isCurrent ? { boxShadow: `0 0 24px -8px ${r.glow}` } : undefined}
                >
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-bold",
                      isPassed ? "text-black/70" : "text-zinc-500"
                    )}
                    style={{
                      backgroundColor: isPassed ? r.color : "rgba(255,255,255,0.07)",
                      boxShadow: isPassed ? `0 0 12px ${r.glow}` : undefined,
                    }}
                  >
                    {isPassed ? <Check className="size-3" strokeWidth={3.5} /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm font-semibold", isPassed ? "text-white" : "text-zinc-500")}>
                      {r.name}
                      {isCurrent && (
                        <span
                          className="ml-2 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                          style={{ color: r.color, backgroundColor: `${r.color}18` }}
                        >
                          you
                        </span>
                      )}
                    </p>
                  </div>
                  <span className={cn("text-xs font-medium tabular-nums", isPassed ? "text-zinc-300" : "text-zinc-600")}>
                    {r.min.toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
            <div className="mb-1.5 flex justify-between text-[11px] text-zinc-400">
              <span style={{ color: rank.current.color }} className="font-semibold">
                {user.auraPoints.toLocaleString()} aura
              </span>
              {rank.next && <span>{rank.toNext.toLocaleString()} to {rank.next.name}</span>}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(4, rank.progress * 100)}%`,
                  background: `linear-gradient(90deg, ${rank.current.color}, ${rank.current.color}aa)`,
                  boxShadow: `0 0 12px ${rank.current.glow}`,
                }}
              />
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
