"use client";

import { type ReactNode, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  CalendarClock,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Settings,
  Shield,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import { logout } from "@/actions/auth";
import { rankFor } from "@/lib/aura";
import { cn, initials } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/timer", label: "Focus Timer", icon: Timer },
  { href: "/subjects", label: "Subjects", icon: BookOpen },
  { href: "/tasks", label: "Tasks", icon: ListChecks },
  { href: "/shield", label: "Distraction Shield", icon: Shield },
  { href: "/sessions", label: "Sessions", icon: CalendarClock },
  { href: "/settings", label: "Settings", icon: Settings },
];

function Logo() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <span className="relative grid size-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-violet-500/40">
        <Sparkles className="size-4.5 text-white" />
      </span>
      <span className="font-display text-lg font-bold tracking-tight text-white">
        Aura
      </span>
    </Link>
  );
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150",
              active
                ? "text-white"
                : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
            )}
          >
            {active && (
              <motion.span
                layoutId="nav-pill"
                className="absolute inset-0 rounded-xl border border-violet-400/30 bg-gradient-to-r from-violet-500/25 to-fuchsia-500/15"
                transition={{ type: "spring", damping: 30, stiffness: 400 }}
              />
            )}
            <item.icon
              className={cn(
                "relative size-4.5 transition",
                active ? "text-violet-300" : "text-zinc-500 group-hover:text-zinc-300"
              )}
            />
            <span className="relative">{item.label}</span>
            {item.href === "/timer" && (
              <span className="relative ml-auto size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function UserCard({ name, email, auraPoints }: { name: string; email: string; auraPoints: number }) {
  const { current } = rankFor(auraPoints);
  return (
    <div className="glass rounded-2xl p-3.5">
      <div className="flex items-center gap-3">
        <span
          className="grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
          style={{
            background: `linear-gradient(135deg, ${current.color}, ${current.color}88)`,
            boxShadow: `0 0 18px ${current.glow}`,
          }}
        >
          {initials(name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{name}</p>
          <p className="truncate text-[11px]" style={{ color: current.color }}>
            {current.name} · {auraPoints.toLocaleString()} aura
          </p>
        </div>
        <form action={logout}>
          <button
            title="Sign out"
            className="cursor-pointer rounded-lg p-2 text-zinc-500 transition hover:bg-white/10 hover:text-rose-300"
          >
            <LogOut className="size-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: { name: string; email: string; auraPoints: number };
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="aurora min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-68 flex-col gap-6 border-r border-white/[0.07] bg-[#0a0a13]/80 px-4 py-6 backdrop-blur-xl lg:flex">
        <div className="px-1.5">
          <Logo />
        </div>
        <div className="flex-1 overflow-y-auto">
          <NavItems />
        </div>
        <UserCard {...user} />
      </aside>

      {/* Mobile topbar */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-white/[0.07] bg-[#0a0a13]/85 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Logo />
        <div className="flex items-center gap-2">
          <AuraChip auraPoints={user.auraPoints} />
          <button
            onClick={() => setOpen(true)}
            className="cursor-pointer rounded-xl border border-white/10 bg-white/[0.05] p-2 text-zinc-300"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 320 }}
              className="absolute inset-y-0 left-0 flex w-72 flex-col gap-6 border-r border-white/10 bg-[#0c0c16] px-4 py-6"
            >
              <div className="flex items-center justify-between px-1.5">
                <Logo />
                <button
                  onClick={() => setOpen(false)}
                  className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-white/10"
                  aria-label="Close menu"
                >
                  <X className="size-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <NavItems onNavigate={() => setOpen(false)} />
              </div>
              <UserCard {...user} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:pl-[19rem] lg:pr-8 lg:pt-9">
        {children}
      </main>
    </div>
  );
}

function AuraChip({ auraPoints }: { auraPoints: number }) {
  const { current } = rankFor(auraPoints);
  return (
    <Link
      href="/settings"
      className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold"
      style={{ color: current.color }}
    >
      <Sparkles className="size-3.5" />
      {auraPoints.toLocaleString()}
    </Link>
  );
}
