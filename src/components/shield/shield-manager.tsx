"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Ban, Plus, Shield, ShieldCheck, ShieldOff, Smartphone, Trash2, Zap } from "lucide-react";
import { addBlockedApp, removeBlockedApp, toggleBlockedApp } from "@/actions/shield";
import { APP_CATALOG, ICON_KEYS } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { AppIcon } from "@/components/app-icon";
import { Button, EmptyState, Field, Input, Modal, PageHeader, Select } from "@/components/ui";

export type ShieldApp = {
  id: string;
  name: string;
  category: string;
  icon: string;
  color: string;
  blocked: boolean;
  detections: number;
};

const APP_COLORS = ["#e1306c", "#22d3ee", "#ff0033", "#60a5fa", "#facc15", "#fb923c", "#ef4444", "#818cf8"];

export function ShieldManager({ initialApps }: { initialApps: ShieldApp[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialApps);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: "", category: "social", icon: "smartphone", color: APP_COLORS[0] });
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const blockedCount = items.filter((a) => a.blocked).length;
  const totalDetections = items.reduce((a, x) => a + x.detections, 0);
  const catalogRemaining = APP_CATALOG.filter((c) => !items.some((i) => i.name === c.name));

  function addFromCatalog(c: (typeof APP_CATALOG)[number]) {
    const tempId = `temp-${Date.now()}-${c.name}`;
    const optimistic: ShieldApp = { id: tempId, detections: 0, blocked: true, ...c };
    setItems((prev) => [optimistic, ...prev]);
    startTransition(async () => {
      const res = await addBlockedApp(c);
      if (res.ok) {
        setItems((prev) => prev.map((a) => (a.id === tempId ? { ...optimistic, id: res.app.id } : a)));
      } else {
        setItems((prev) => prev.filter((a) => a.id !== tempId));
        setError(res.error);
      }
      router.refresh();
    });
  }

  function submitCustom() {
    const name = form.name.trim();
    if (name.length < 2) {
      setError("Give the app a name (2+ characters).");
      return;
    }
    if (items.some((i) => i.name.toLowerCase() === name.toLowerCase())) {
      setError(`${name} is already on your shield.`);
      return;
    }
    setError(null);
    const tempId = `temp-${Date.now()}`;
    const optimistic: ShieldApp = { id: tempId, detections: 0, blocked: true, name, category: form.category, icon: form.icon, color: form.color };
    setItems((prev) => [optimistic, ...prev]);
    setModalOpen(false);
    setForm({ name: "", category: "social", icon: "smartphone", color: APP_COLORS[0] });
    startTransition(async () => {
      const res = await addBlockedApp(optimistic);
      if (res.ok) {
        setItems((prev) => prev.map((a) => (a.id === tempId ? { ...optimistic, id: res.app.id } : a)));
      } else {
        setItems((prev) => prev.filter((a) => a.id !== tempId));
        setError(res.error);
      }
      router.refresh();
    });
  }

  function toggle(app: ShieldApp) {
    const blocked = !app.blocked;
    setItems((prev) => prev.map((a) => (a.id === app.id ? { ...a, blocked } : a)));
    startTransition(async () => {
      await toggleBlockedApp(app.id, blocked);
      router.refresh();
    });
  }

  function remove(app: ShieldApp) {
    setItems((prev) => prev.filter((a) => a.id !== app.id));
    startTransition(async () => {
      await removeBlockedApp(app.id);
      router.refresh();
    });
  }

  return (
    <div>
      <PageHeader
        title="Distraction Shield"
        subtitle="Your blocklist for deep work. The Focus Guard enforces it while the timer runs."
        action={
          <Button onClick={() => { setError(null); setModalOpen(true); }}>
            <Plus className="size-4" /> Add app
          </Button>
        }
      />

      {/* Hero status */}
      <div className="glass relative mb-6 overflow-hidden rounded-3xl p-6">
        <div
          className="pointer-events-none absolute -right-12 -top-12 size-56 rounded-full opacity-25 blur-3xl"
          style={{ backgroundColor: blockedCount > 0 ? "#34d399" : "#71717a" }}
        />
        <div className="relative flex flex-wrap items-center gap-5">
          <span
            className={cn(
              "relative grid size-16 place-items-center rounded-2xl",
              blockedCount > 0
                ? "bg-emerald-400/15 text-emerald-300 shadow-[0_0_40px_-8px_#34d399]"
                : "bg-white/[0.06] text-zinc-500"
            )}
          >
            {blockedCount > 0 ? <ShieldCheck className="size-8" /> : <ShieldOff className="size-8" />}
            {blockedCount > 0 && (
              <span className="absolute inset-0 rounded-2xl border border-emerald-400/30" style={{ animation: "pulse-ring 3s ease-out infinite" }} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-bold text-white">
              {blockedCount > 0 ? `Shield armed — ${blockedCount} app${blockedCount === 1 ? "" : "s"} blocked` : "Shield is empty"}
            </h2>
            <p className="mt-1 max-w-lg text-sm text-zinc-400">
              {blockedCount > 0
                ? "During focus sessions, Aura silences notifications, watches for tab switches, and intercepts these apps when they surface in the background."
                : "Add the apps that steal your attention. Instagram, TikTok, YouTube — they can wait 25 minutes."}
            </p>
          </div>
          <div className="flex gap-6">
            <div className="text-center">
              <p className="font-display text-3xl font-bold text-emerald-300">{totalDetections}</p>
              <p className="mt-0.5 text-[10px] uppercase tracking-widest text-zinc-500">blocked attempts</p>
            </div>
            <div className="text-center">
              <p className="font-display text-3xl font-bold text-white">{items.length}</p>
              <p className="mt-0.5 text-[10px] uppercase tracking-widest text-zinc-500">apps listed</p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick add */}
      {catalogRemaining.length > 0 && (
        <div className="mb-6">
          <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Quick add
          </h3>
          <div className="flex flex-wrap gap-2">
            {catalogRemaining.slice(0, 10).map((c) => (
              <button
                key={c.name}
                onClick={() => addFromCatalog(c)}
                className="group inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:border-violet-400/40 hover:bg-violet-500/10 hover:text-white"
              >
                <Plus className="size-3 text-zinc-500 transition group-hover:text-violet-300" />
                <AppIcon icon={c.icon} className="size-3.5" style={{ color: c.color }} />
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <p className="mb-4 rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
          {error}
        </p>
      )}

      {/* Blocklist */}
      {items.length === 0 ? (
        <EmptyState
          icon={<Shield className="size-6" />}
          title="Nothing on your shield"
          description="Add Instagram, TikTok and friends — Aura will intercept them while you study."
          action={
            <Button variant="soft" onClick={() => setModalOpen(true)}>
              <Plus className="size-4" /> Add your first app
            </Button>
          }
        />
      ) : (
        <motion.div layout className="grid gap-2.5 sm:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {items.map((app) => (
              <motion.div
                key={app.id}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: "spring", damping: 28, stiffness: 340 }}
                className={cn(
                  "glass group flex items-center gap-3.5 rounded-2xl px-4 py-3.5",
                  !app.blocked && "opacity-55"
                )}
              >
                <span
                  className="grid size-10 shrink-0 place-items-center rounded-xl"
                  style={{
                    backgroundColor: `${app.color}18`,
                    color: app.color,
                    boxShadow: app.blocked ? `0 0 18px -6px ${app.color}66` : undefined,
                  }}
                >
                  <AppIcon icon={app.icon} className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-sm font-semibold text-white", !app.blocked && "line-through")}>
                    {app.name}
                  </p>
                  <p className="text-[11px] capitalize text-zinc-500">
                    {app.category} · <span className="text-zinc-400">{app.detections} blocked</span>
                  </p>
                </div>
                <button
                  onClick={() => remove(app)}
                  className="cursor-pointer rounded-lg p-1.5 text-zinc-600 opacity-0 transition hover:bg-rose-500/15 hover:text-rose-300 group-hover:opacity-100"
                  aria-label={`Remove ${app.name}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
                <Toggle checked={app.blocked} onChange={() => toggle(app)} color="#34d399" />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {/* How it works */}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { icon: Ban, title: "App interception", text: "Focus Guard simulates process monitoring and kills blocked apps the moment they surface mid-session." },
          { icon: Zap, title: "Tab-switch detection", text: "Leaving the study tab counts as a distraction and dims your aura by 8 points per event." },
          { icon: Smartphone, title: "Runs anywhere", text: "Fully responsive PWA-style web app — works on any phone. System-level blocking ships with the native app." },
        ].map((f) => (
          <div key={f.title} className="glass rounded-2xl p-4">
            <f.icon className="size-4 text-violet-300" />
            <p className="mt-2 text-sm font-semibold text-white">{f.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">{f.text}</p>
          </div>
        ))}
      </div>

      {/* Custom app modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add app to shield">
        <div className="space-y-4">
          <Field label="App name">
            <Input
              autoFocus
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Duolingo streaks (yes, even that)"
              maxLength={40}
              onKeyDown={(e) => e.key === "Enter" && submitCustom()}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                {["social", "video", "messaging", "gaming", "shopping", "other"].map((c) => (
                  <option key={c} value={c} className="capitalize">
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Icon">
              <div className="flex h-10 items-center gap-1.5 overflow-x-auto rounded-xl border border-white/10 bg-white/[0.04] px-2 no-scrollbar">
                {ICON_KEYS.map((k) => (
                  <button
                    key={k}
                    onClick={() => setForm((f) => ({ ...f, icon: k }))}
                    className={cn(
                      "grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg transition",
                      form.icon === k ? "bg-violet-500/25 text-violet-200" : "text-zinc-500 hover:text-zinc-300"
                    )}
                    aria-label={k}
                  >
                    <AppIcon icon={k} className="size-3.5" />
                  </button>
                ))}
              </div>
            </Field>
          </div>
          <Field label="Color">
            <div className="flex flex-wrap gap-2">
              {APP_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setForm((f) => ({ ...f, color: c }))}
                  className={cn(
                    "size-8 cursor-pointer rounded-full transition-transform hover:scale-110",
                    form.color === c && "ring-2 ring-white ring-offset-2 ring-offset-zinc-900"
                  )}
                  style={{ backgroundColor: c }}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </Field>
          {error && <p className="text-sm text-rose-300">{error}</p>}
          <div className="flex gap-2 pt-1">
            <Button onClick={submitCustom} className="flex-1">
              <Shield className="size-4" /> Add to shield
            </Button>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  color,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  color: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors",
        checked ? "" : "bg-white/10"
      )}
      style={checked ? { backgroundColor: color, boxShadow: `0 0 14px ${color}55` } : undefined}
    >
      <span
        className={cn(
          "absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-[22px]" : "translate-x-0.5"
        )}
      />
    </button>
  );
}
