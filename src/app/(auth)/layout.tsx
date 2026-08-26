import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { BellOff, Shield, Sparkles, Timer } from "lucide-react";
import { getUser } from "@/lib/auth";
import { RANKS } from "@/lib/aura";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const user = await getUser();
  if (user) redirect("/dashboard");

  return (
    <div className="aurora relative z-10 grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-center overflow-hidden px-12 xl:px-20 lg:flex">
        <div
          className="pointer-events-none absolute -left-32 top-1/3 size-[30rem] rounded-full opacity-60"
          style={{
            background:
              "radial-gradient(circle, rgba(139,92,246,0.28), rgba(217,70,239,0.12) 45%, transparent 70%)",
            animation: "float-y 7s ease-in-out infinite",
          }}
        />
        <div className="relative max-w-lg">
          <div className="mb-8 flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-xl shadow-violet-500/40">
              <Sparkles className="size-5 text-white" />
            </span>
            <span className="font-display text-2xl font-bold text-white">Aura</span>
          </div>
          <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-white xl:text-5xl">
            Own your attention.
            <br />
            <span className="text-gradient">Grow your aura.</span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-zinc-400">
            The pomodoro study timer that rewards deep, distraction-free focus.
            Every clean session feeds your aura — every Instagram detour dims it.
          </p>

          <div className="mt-10 space-y-4">
            {[
              { icon: Timer, text: "Pomodoro cycles engineered for deep study" },
              { icon: Shield, text: "Distraction Shield detects & blocks Instagram, TikTok, YouTube…" },
              { icon: BellOff, text: "Silences notifications while you flow" },
            ].map((f) => (
              <div key={f.text} className="flex items-center gap-3 text-sm text-zinc-300">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-violet-400/20 bg-violet-500/10 text-violet-300">
                  <f.icon className="size-4" />
                </span>
                {f.text}
              </div>
            ))}
          </div>

          <div className="mt-12 flex items-end gap-2">
            {RANKS.slice(1, 6).map((r, i) => (
              <div key={r.name} className="flex flex-col items-center gap-1.5">
                <div
                  className="w-9 rounded-t-lg"
                  style={{
                    height: `${28 + i * 16}px`,
                    background: `linear-gradient(180deg, ${r.color}cc, ${r.color}22)`,
                    boxShadow: `0 0 20px -6px ${r.glow}`,
                  }}
                />
                <span className="text-[9px] font-medium uppercase tracking-wide text-zinc-500">
                  {r.name.split(" ")[0]}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
