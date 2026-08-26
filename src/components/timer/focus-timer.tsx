"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  BellOff,
  BookOpen,
  Coffee,
  Expand,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
  Shield,
  ShieldCheck,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { finishSession, type FinishResult, type SessionEvent } from "@/actions/sessions";
import { cn, formatClock } from "@/lib/utils";

type SubjectLite = { id: string; name: string; color: string };
type AppLite = { id: string; name: string; icon: string; color: string; detections: number };
type GuardLog = { id: number; time: string; text: string; tone: "ok" | "warn" | "info" };
type Phase = "idle" | "running" | "paused" | "done";

const FOCUS_PRESETS = [25, 45, 50, 90];
const BREAK_PRESETS = [5, 10, 15];

function blip(freq: number, dur = 0.18, gain = 0.05, type: OscillatorType = "sine") {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
    osc.onended = () => ctx.close();
  } catch {
    /* audio unavailable */
  }
}

function chime() {
  blip(660, 0.35, 0.06);
  setTimeout(() => blip(880, 0.4, 0.06), 160);
  setTimeout(() => blip(1320, 0.5, 0.05), 340);
}

function GuardChip({
  icon,
  label,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wide transition",
        active
          ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
          : "border-white/10 bg-white/[0.04] text-zinc-500",
        onClick && "cursor-pointer hover:border-violet-400/40 hover:text-violet-300"
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function CountUp({ value }: { value: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 900);
      setV(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span>{v}</span>;
}

export function FocusTimer({
  subjects,
  blockedApps,
  initialAura,
}: {
  subjects: SubjectLite[];
  blockedApps: AppLite[];
  initialAura: number;
}) {
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [minutes, setMinutes] = useState(25);
  const [subjectId, setSubjectId] = useState<string | null>(subjects[0]?.id ?? null);
  const [shieldOn, setShieldOn] = useState(true);
  const [phase, setPhase] = useState<Phase>("idle");
  const [totalSec, setTotalSec] = useState(25 * 60);
  const [remaining, setRemaining] = useState(25 * 60);
  const [events, setEvents] = useState<SessionEvent[]>([]);
  const [logs, setLogs] = useState<GuardLog[]>([]);
  const [result, setResult] = useState<FinishResult | null>(null);
  const [notifGranted, setNotifGranted] = useState(false);
  const [wakeActive, setWakeActive] = useState(false);
  const [, startTransition] = useTransition();
  const [saving, setSaving] = useState(false);

  const endAtRef = useRef(0);
  const remainingRef = useRef(remaining);
  const startedAtRef = useRef("");
  const wakeRef = useRef<{ release: () => Promise<void> } | null>(null);
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logIdRef = useRef(0);
  const phaseRef = useRef(phase);
  const modeRef = useRef(mode);
  const shieldRef = useRef(shieldOn);
  remainingRef.current = remaining;
  phaseRef.current = phase;
  modeRef.current = mode;
  shieldRef.current = shieldOn;

  const subject = subjects.find((s) => s.id === subjectId) ?? null;
  const running = phase === "running";
  const elapsed = totalSec - remaining;
  const elapsedMin = Math.floor(elapsed / 60);

  /* ---- hydrate shield preference + notification state ---- */
  useEffect(() => {
    try {
      const stored = localStorage.getItem("aura-shield");
      if (stored !== null) setShieldOn(stored === "1");
    } catch { /* noop */ }
    setNotifGranted(typeof Notification !== "undefined" && Notification.permission === "granted");
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("aura-shield", shieldOn ? "1" : "0");
    } catch { /* noop */ }
  }, [shieldOn]);

  /* ---- preset switching ---- */
  function applyPreset(m: number, nextMode = mode) {
    if (phase !== "idle") return;
    setMinutes(m);
    setTotalSec(m * 60);
    setRemaining(m * 60);
  }

  function switchMode(next: "focus" | "break") {
    if (phase !== "idle") return;
    setMode(next);
    const m = next === "focus" ? FOCUS_PRESETS[0] : BREAK_PRESETS[0];
    setMinutes(m);
    setTotalSec(m * 60);
    setRemaining(m * 60);
  }

  /* ---- guard log ---- */
  const pushLog = useCallback((text: string, tone: GuardLog["tone"]) => {
    logIdRef.current += 1;
    const id = logIdRef.current;
    const time = new Date().toLocaleTimeString("en-US", { hour12: false });
    setLogs((prev) => [{ id, time, text, tone }, ...prev].slice(0, 7));
  }, []);

  /* ---- notifications ---- */
  async function ensureNotifications() {
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "default") {
      const p = await Notification.requestPermission();
      setNotifGranted(p === "granted");
    } else {
      setNotifGranted(Notification.permission === "granted");
    }
  }

  function notify(title: string, body: string) {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        new Notification(title, { body, icon: "/favicon.ico" });
      } catch { /* noop */ }
    }
  }

  /* ---- wake lock ---- */
  const releaseWake = useCallback(async () => {
    try {
      await wakeRef.current?.release();
    } catch { /* noop */ }
    wakeRef.current = null;
    setWakeActive(false);
  }, []);

  const requestWake = useCallback(async () => {
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };
      };
      if (nav.wakeLock && phaseRef.current === "running" && shieldRef.current) {
        wakeRef.current = await nav.wakeLock.request("screen");
        setWakeActive(true);
        wakeRef.current?.release?.bind(wakeRef.current);
        (wakeRef.current as unknown as { addEventListener?: (e: string, cb: () => void) => void }).addEventListener?.("release", () => setWakeActive(false));
      }
    } catch {
      setWakeActive(false);
    }
  }, []);

  /* ---- finish / save ---- */
  const save = useCallback(
    (completed: boolean, remainingSec: number, total: number) => {
      const actualMinutes = Math.max(0, Math.floor((total - remainingSec) / 60));
      const isFocus = modeRef.current === "focus";
      const threshold = isFocus ? 60 : 30;
      if (total - remainingSec < threshold) {
        setPhase("idle");
        setResult(null);
        setEvents([]);
        setLogs([]);
        const m = Math.round(total / 60);
        setMinutes(m);
        setTotalSec(total);
        setRemaining(total);
        releaseWake();
        return;
      }
      setSaving(true);
      startTransition(async () => {
        const res = await finishSession({
          subjectId: isFocus ? subjectId : null,
          mode: modeRef.current,
          plannedMinutes: Math.round(total / 60),
          actualMinutes: Math.max(1, actualMinutes),
          completed,
          startedAt: startedAtRef.current || new Date().toISOString(),
          endedAt: new Date().toISOString(),
          events: isFocus ? events : [],
        });
        setSaving(false);
        setResult(res);
        setPhase("done");
        releaseWake();
        if (completed) {
          chime();
          notify(
            isFocus ? "Focus session complete ✦" : "Break over",
            isFocus
              ? `+${res.auraEarned} aura earned. Beautiful work.`
              : "Ready for another deep session?"
          );
        }
      });
    },
    [events, subjectId, releaseWake, startTransition]
  );

  /* ---- main countdown engine (timestamp-based: survives background tabs) ---- */
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((endAtRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) {
        clearInterval(id);
        save(true, 0, totalSec);
      }
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, totalSec]);

  /* ---- document title countdown ---- */
  useEffect(() => {
    if (running || phase === "paused") {
      document.title = `${formatClock(remaining)} · ${mode === "focus" ? "Focusing" : "Break"} — Aura`;
    } else {
      document.title = "Focus Timer — Aura";
    }
    return () => {
      document.title = "Aura";
    };
  }, [remaining, running, phase, mode]);

  /* ---- tab-switch distraction detection ---- */
  useEffect(() => {
    function onVisibility() {
      if (document.hidden) {
        if (phaseRef.current === "running" && modeRef.current === "focus") {
          const ev: SessionEvent = {
            kind: "tab",
            source: "Left study tab",
            at: new Date().toISOString(),
          };
          setEvents((prev) => [...prev, ev]);
          pushLog("Focus break detected — you left the study tab (−8 aura)", "warn");
          blip(220, 0.25, 0.05, "triangle");
        }
      } else {
        requestWake();
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [pushLog, requestWake]);

  /* ---- background app scan simulation (Focus Guard engine) ---- */
  useEffect(() => {
    if (!running || !shieldOn || mode !== "focus") {
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
      return;
    }
    let cancelled = false;
    const arm = (delay: number) => {
      scanTimerRef.current = setTimeout(() => {
        if (cancelled) return;
        const detectable = blockedApps.length > 0;
        const roll = Math.random();
        if (detectable && roll < 0.34 && !document.hidden) {
          const app = blockedApps[Math.floor(Math.random() * blockedApps.length)];
          const ev: SessionEvent = { kind: "app", source: app.name, at: new Date().toISOString() };
          setEvents((prev) => [...prev, ev]);
          pushLog(`${app.name} tried to open in background — blocked (−8 aura)`, "warn");
          blip(180, 0.3, 0.055, "square");
        } else if (roll < 0.42) {
          pushLog("Notification batch silenced", "info");
        } else {
          pushLog("Background scan — no distractions found", "ok");
        }
        arm(14000 + Math.random() * 22000);
      }, delay);
    };
    arm(9000 + Math.random() * 8000);
    return () => {
      cancelled = true;
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, shieldOn, mode]);

  /* ---- controls ---- */
  function start() {
    endAtRef.current = Date.now() + minutes * 60 * 1000;
    startedAtRef.current = new Date().toISOString();
    setTotalSec(minutes * 60);
    setRemaining(minutes * 60);
    setEvents([]);
    setLogs([]);
    setResult(null);
    setPhase("running");
    ensureNotifications();
    if (shieldOn) {
      requestWake();
      pushLog(`Focus Guard armed — ${blockedApps.length} apps on the blocklist`, "info");
      pushLog("Notifications silenced until session ends", "info");
    }
  }

  function pause() {
    remainingRef.current = remaining;
    setPhase("paused");
    pushLog("Timer paused — guard standing by", "info");
  }

  function resume() {
    endAtRef.current = Date.now() + remainingRef.current * 1000;
    setPhase("running");
    requestWake();
  }

  function reset() {
    setPhase("idle");
    setEvents([]);
    setLogs([]);
    setResult(null);
    setTotalSec(minutes * 60);
    setRemaining(minutes * 60);
    releaseWake();
  }

  function endEarly() {
    save(false, remaining, totalSec);
  }

  /* ring geometry */
  const R = 118;
  const C = 2 * Math.PI * R;
  const progress = totalSec > 0 ? remaining / totalSec : 0;
  const ringColor = mode === "focus" ? "#a78bfa" : "#34d399";

  return (
    <div className="mx-auto max-w-5xl">
      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        {/* =============== TIMER CARD =============== */}
        <div className="glass relative overflow-hidden rounded-3xl p-6 sm:p-10">
          {/* ambient blobs */}
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 size-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-1000"
            style={{
              background: `radial-gradient(circle, ${mode === "focus" ? "rgba(139,92,246,0.22)" : "rgba(52,211,153,0.16)"}, transparent 65%)`,
              opacity: running ? 1 : 0.35,
              animation: running ? "pulse-glow 4s ease-in-out infinite" : "none",
            }}
          />

          {/* mode tabs */}
          <div className="relative mx-auto flex w-fit rounded-xl border border-white/10 bg-white/[0.04] p-1">
            {(["focus", "break"] as const).map((m) => (
              <button
                key={m}
                onClick={() => switchMode(m)}
                disabled={phase !== "idle"}
                className={cn(
                  "relative flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-5 text-sm font-medium capitalize transition disabled:cursor-not-allowed",
                  mode === m ? "text-white" : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                {mode === m && (
                  <motion.span
                    layoutId="mode-pill"
                    className={cn(
                      "absolute inset-0 rounded-lg",
                      m === "focus"
                        ? "bg-gradient-to-r from-violet-500 to-fuchsia-500"
                        : "bg-gradient-to-r from-emerald-500 to-teal-500"
                    )}
                  />
                )}
                <span className="relative flex items-center gap-1.5">
                  {m === "focus" ? <BookOpen className="size-3.5" /> : <Coffee className="size-3.5" />}
                  {m}
                </span>
              </button>
            ))}
          </div>

          {/* ring */}
          <div className="relative mx-auto mt-8 w-fit">
            {running && (
              <>
                <span
                  className="absolute inset-0 rounded-full border border-violet-400/40"
                  style={{ animation: "pulse-ring 3s ease-out infinite" }}
                />
                <span
                  className="absolute inset-0 rounded-full border border-fuchsia-400/30"
                  style={{ animation: "pulse-ring 3s ease-out infinite 1.5s" }}
                />
              </>
            )}
            <svg
              width="280"
              height="280"
              viewBox="0 0 280 280"
              className="relative -rotate-90"
              style={{
                filter: running ? `drop-shadow(0 0 22px ${ringColor}55)` : undefined,
                width: "min(280px, 70vw)",
                height: "min(280px, 70vw)",
              }}
            >
              <defs>
                <linearGradient id="auraGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  {mode === "focus" ? (
                    <>
                      <stop offset="0%" stopColor="#8b5cf6" />
                      <stop offset="55%" stopColor="#d946ef" />
                      <stop offset="100%" stopColor="#22d3ee" />
                    </>
                  ) : (
                    <>
                      <stop offset="0%" stopColor="#34d399" />
                      <stop offset="100%" stopColor="#22d3ee" />
                    </>
                  )}
                </linearGradient>
              </defs>
              <circle cx="140" cy="140" r={R} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="9" />
              <circle
                cx="140"
                cy="140"
                r={R}
                fill="none"
                stroke="url(#auraGrad)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={C}
                strokeDashoffset={C * (1 - progress)}
                style={{ transition: "stroke-dashoffset 0.3s linear" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className="font-mono text-6xl font-bold tabular-nums tracking-tight text-white sm:text-7xl">
                {formatClock(remaining)}
              </p>
              <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.25em] text-zinc-400">
                {phase === "running"
                  ? mode === "focus"
                    ? "in deep focus"
                    : "recharging"
                  : phase === "paused"
                    ? "paused"
                    : phase === "done"
                      ? "complete"
                      : mode === "focus"
                        ? "ready to focus"
                        : "ready to rest"}
              </p>
              {subject && mode === "focus" && phase !== "done" && (
                <span
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
                  style={{ color: subject.color, backgroundColor: `${subject.color}14` }}
                >
                  <span className="size-1.5 rounded-full" style={{ backgroundColor: subject.color }} />
                  {subject.name}
                </span>
              )}
            </div>
          </div>

          {/* controls */}
          <div className="relative mt-8 flex items-center justify-center gap-3">
            {phase === "idle" && (
              <button
                onClick={start}
                className="group relative h-14 cursor-pointer rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-10 text-base font-semibold text-white shadow-xl shadow-violet-500/35 transition hover:shadow-violet-500/55 hover:brightness-110 active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Play className="size-5" /> Start {mode === "focus" ? "focus" : "break"}
                </span>
              </button>
            )}
            {running && (
              <>
                <button
                  onClick={pause}
                  className="flex h-13 cursor-pointer items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.06] px-7 text-sm font-semibold text-white transition hover:bg-white/12 active:scale-[0.98]"
                >
                  <Pause className="size-4.5" /> Pause
                </button>
                <button
                  onClick={endEarly}
                  className="flex h-13 cursor-pointer items-center gap-2 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-6 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/20 active:scale-[0.98]"
                >
                  <Square className="size-4" /> End
                </button>
              </>
            )}
            {phase === "paused" && (
              <>
                <button
                  onClick={resume}
                  className="flex h-13 cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-8 text-sm font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:brightness-110 active:scale-[0.98]"
                >
                  <Play className="size-4.5" /> Resume
                </button>
                <button
                  onClick={reset}
                  className="flex h-13 cursor-pointer items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.06] px-6 text-sm font-semibold text-zinc-300 transition hover:bg-white/12 active:scale-[0.98]"
                >
                  <RotateCcw className="size-4" /> Reset
                </button>
                <button
                  onClick={endEarly}
                  className="flex h-13 cursor-pointer items-center gap-2 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-6 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/20 active:scale-[0.98]"
                >
                  <Square className="size-4" /> End
                </button>
              </>
            )}
          </div>

          {running && mode === "focus" && elapsedMin >= 1 && (
            <p className="relative mt-4 text-center text-xs text-zinc-500">
              {elapsedMin}m focused · {events.length} distraction{events.length === 1 ? "" : "s"} so far
            </p>
          )}
        </div>

        {/* =============== SETUP / GUARD COLUMN =============== */}
        <div className="space-y-5">
          {/* session setup */}
          <div className={cn("glass rounded-3xl p-5 transition", phase !== "idle" && "pointer-events-none opacity-55")}>
            <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Session length
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {(mode === "focus" ? FOCUS_PRESETS : BREAK_PRESETS).map((m) => (
                <button
                  key={m}
                  onClick={() => applyPreset(m)}
                  className={cn(
                    "h-10 cursor-pointer rounded-xl border px-4 text-sm font-semibold transition",
                    minutes === m
                      ? mode === "focus"
                        ? "border-violet-400/50 bg-violet-500/20 text-violet-200 shadow-[0_0_16px_-4px_#8b5cf6]"
                        : "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                      : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]"
                  )}
                >
                  {m}m
                </button>
              ))}
              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-1">
                <button
                  onClick={() => applyPreset(Math.max(5, minutes - 5))}
                  className="cursor-pointer rounded-lg px-2.5 py-2 text-zinc-300 hover:bg-white/10"
                >
                  −
                </button>
                <span className="w-10 text-center font-mono text-sm font-semibold text-white">
                  {minutes}
                </span>
                <button
                  onClick={() => applyPreset(Math.min(mode === "focus" ? 180 : 30, minutes + 5))}
                  className="cursor-pointer rounded-lg px-2.5 py-2 text-zinc-300 hover:bg-white/10"
                >
                  +
                </button>
              </div>
            </div>

            {mode === "focus" && (
              <>
                <h3 className="mb-3 mt-6 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Subject
                </h3>
                {subjects.length === 0 ? (
                  <Link
                    href="/subjects"
                    className="block rounded-xl border border-dashed border-white/15 px-4 py-3 text-center text-xs text-zinc-400 transition hover:border-violet-400/40 hover:text-violet-300"
                  >
                    Create your first subject to tag sessions →
                  </Link>
                ) : (
                  <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                    <button
                      onClick={() => setSubjectId(null)}
                      className={cn(
                        "shrink-0 cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium transition",
                        subjectId === null
                          ? "border-white/40 bg-white/10 text-white"
                          : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
                      )}
                    >
                      Free focus
                    </button>
                    {subjects.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setSubjectId(s.id)}
                        className={cn(
                          "shrink-0 cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium transition",
                          subjectId === s.id ? "text-white" : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
                        )}
                        style={
                          subjectId === s.id
                            ? { borderColor: `${s.color}88`, backgroundColor: `${s.color}22`, color: s.color }
                            : undefined
                        }
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Focus Guard */}
          <div className="glass relative overflow-hidden rounded-3xl p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "relative grid size-10 place-items-center rounded-xl transition",
                    shieldOn ? "bg-emerald-400/15 text-emerald-300" : "bg-white/[0.06] text-zinc-500"
                  )}
                >
                  {shieldOn ? <ShieldCheck className="size-5" /> : <Shield className="size-5" />}
                  {shieldOn && running && (
                    <span className="absolute inset-0 rounded-xl border border-emerald-400/40" style={{ animation: "pulse-ring 2.4s ease-out infinite" }} />
                  )}
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">Focus Guard</p>
                  <p className="text-[11px] text-zinc-500">
                    {shieldOn
                      ? `${blockedApps.length} apps armed · notifications muted`
                      : "Distraction blocking is off"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShieldOn(!shieldOn)}
                className={cn(
                  "relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition",
                  shieldOn ? "bg-emerald-400/80 shadow-[0_0_14px_#34d39955]" : "bg-white/10"
                )}
                role="switch"
                aria-checked={shieldOn}
              >
                <span
                  className={cn(
                    "absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform",
                    shieldOn ? "translate-x-[22px]" : "translate-x-0.5"
                  )}
                />
              </button>
            </div>

            {shieldOn && (
              <div className="mt-4 flex flex-wrap gap-2">
                <GuardChip icon={<EyeOff className="size-3" />} label="Tab guard" active={running} />
                <GuardChip icon={<ScanLine className="size-3" />} label="App radar" active={running} />
                <GuardChip
                  icon={notifGranted ? <BellOff className="size-3" /> : <Bell className="size-3" />}
                  label={notifGranted ? "Alerts ready" : "Alerts off"}
                  active={notifGranted}
                  onClick={ensureNotifications}
                />
                <GuardChip
                  icon={<Sparkles className="size-3" />}
                  label={wakeActive ? "Screen awake" : "Wake lock"}
                  active={wakeActive}
                />
                <GuardChip
                  icon={<Expand className="size-3" />}
                  label="Fullscreen"
                  active={false}
                  onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
                />
              </div>
            )}

            {/* live guard feed */}
            <AnimatePresence mode="popLayout">
              {(running || phase === "paused") && shieldOn && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 space-y-1.5 rounded-2xl border border-white/[0.07] bg-black/30 p-3 font-mono text-[11px]">
                    {logs.length === 0 && (
                      <p className="text-zinc-500">guard: scanning…</p>
                    )}
                    <AnimatePresence initial={false}>
                      {logs.map((log) => (
                        <motion.p
                          key={log.id}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          className={cn(
                            "flex items-start gap-2",
                            log.tone === "warn"
                              ? "text-rose-300"
                              : log.tone === "ok"
                                ? "text-emerald-300/80"
                                : "text-zinc-400"
                          )}
                        >
                          <span className="shrink-0 text-zinc-600">[{log.time}]</span>
                          <span>{log.text}</span>
                        </motion.p>
                      ))}
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {blockedApps.length === 0 ? (
              <Link
                href="/shield"
                className="mt-4 block rounded-xl border border-dashed border-white/15 px-4 py-3 text-center text-xs text-zinc-400 transition hover:border-emerald-400/40 hover:text-emerald-300"
              >
                Add apps to your blocklist (Instagram, TikTok…) →
              </Link>
            ) : (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {blockedApps.slice(0, 6).map((a) => (
                  <span
                    key={a.id}
                    className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-zinc-300"
                  >
                    {a.name}
                  </span>
                ))}
                {blockedApps.length > 6 && (
                  <span className="rounded-full px-2 py-1 text-[10px] text-zinc-500">
                    +{blockedApps.length - 6} more
                  </span>
                )}
              </div>
            )}
            <p className="mt-3 text-[10px] leading-relaxed text-zinc-600">
              Web sandbox mode: Aura watches tab activity and simulates per-app blocking.
              System-level process blocking runs in the Aura mobile app.
            </p>
          </div>
        </div>
      </div>

      {/* =============== COMPLETION OVERLAY =============== */}
      <AnimatePresence>
        {phase === "done" && result && (
          <motion.div
            className="fixed inset-0 z-50 grid place-items-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md" />
            <motion.div
              initial={{ scale: 0.9, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 20, opacity: 0 }}
              transition={{ type: "spring", damping: 24, stiffness: 300 }}
              className="glass-strong relative w-full max-w-sm rounded-3xl p-8 text-center"
            >
              <div
                className="pointer-events-none absolute -top-16 left-1/2 size-48 -translate-x-1/2 rounded-full opacity-50 blur-3xl"
                style={{ backgroundColor: result.completed && result.distractions === 0 ? "#a855f7" : "#8b5cf6" }}
              />
              <motion.div
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.15, type: "spring", damping: 12 }}
                className="relative mx-auto grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-xl shadow-violet-500/40"
              >
                <Sparkles className="size-7 text-white" />
              </motion.div>

              <h3 className="relative mt-5 font-display text-xl font-bold text-white">
                {result.completed
                  ? mode === "focus"
                    ? result.distractions === 0
                      ? "Flawless deep work."
                      : "Session complete."
                    : "Break complete."
                  : "Session saved."}
              </h3>
              <p className="relative mt-1.5 text-sm text-zinc-400">
                {result.completed && mode === "focus" && result.distractions === 0
                  ? "Zero distractions — your aura is glowing."
                  : result.distractions > 0
                    ? `${result.distractions} distraction${result.distractions === 1 ? "" : "s"} dimmed your aura a little.`
                    : "Rest is part of the practice."}
              </p>

              <div className="relative mt-6 flex items-center justify-center gap-8">
                <div>
                  <p className="font-display text-4xl font-bold text-gradient">
                    +<CountUp value={result.auraEarned} />
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-zinc-500">aura earned</p>
                </div>
                <div className="h-10 w-px bg-white/10" />
                <div>
                  <p className="font-display text-4xl font-bold text-white">
                    <CountUp value={result.totalAura} />
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-zinc-500">total aura</p>
                </div>
              </div>

              <div className="relative mt-7 space-y-2">
                {mode === "focus" ? (
                  <button
                    onClick={() => {
                      switchMode("break");
                      setPhase("idle");
                      setResult(null);
                    }}
                    className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:brightness-110 active:scale-[0.98]"
                  >
                    <Coffee className="size-4" /> Take a break
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      switchMode("focus");
                      setPhase("idle");
                      setResult(null);
                    }}
                    className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 text-sm font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:brightness-110 active:scale-[0.98]"
                  >
                    <Play className="size-4" /> Focus again
                  </button>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setPhase("idle");
                      setResult(null);
                      setRemaining(minutes * 60);
                      setTotalSec(minutes * 60);
                    }}
                    className="h-11 flex-1 cursor-pointer rounded-xl border border-white/10 bg-white/[0.05] text-sm font-medium text-zinc-200 transition hover:bg-white/10"
                  >
                    Same again
                  </button>
                  <Link
                    href="/dashboard"
                    className="flex h-11 flex-1 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-sm font-medium text-zinc-200 transition hover:bg-white/10"
                  >
                    Dashboard
                  </Link>
                </div>
              </div>
              {saving && <p className="mt-3 text-xs text-zinc-500">Saving session…</p>}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        @keyframes pulse-glow {
          0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 0.9; }
          50% { transform: translate(-50%, -50%) scale(1.12); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
