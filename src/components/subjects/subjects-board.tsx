"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Pencil, Plus, Target, Trash2 } from "lucide-react";
import {
  createSubject,
  deleteSubject,
  updateSubject,
} from "@/actions/subjects";
import { cn, formatMinutes, SUBJECT_COLORS } from "@/lib/utils";
import { Button, EmptyState, Field, Input, Modal, PageHeader, Select } from "@/components/ui";

export type SubjectWithStats = {
  id: string;
  name: string;
  color: string;
  goalMinutes: number;
  weekMinutes: number;
  totalMinutes: number;
  sessionCount: number;
};

type FormState = { name: string; color: string; goalMinutes: number };

const GOALS = [60, 90, 120, 150, 180, 240, 300, 360];

export function SubjectsBoard({ initialSubjects }: { initialSubjects: SubjectWithStats[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialSubjects);
  const [modal, setModal] = useState<null | { mode: "create" } | { mode: "edit"; subject: SubjectWithStats }>(null);
  const [confirmDelete, setConfirmDelete] = useState<SubjectWithStats | null>(null);
  const [form, setForm] = useState<FormState>({ name: "", color: SUBJECT_COLORS[0], goalMinutes: 150 });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function openCreate() {
    setForm({ name: "", color: SUBJECT_COLORS[items.length % SUBJECT_COLORS.length], goalMinutes: 150 });
    setError(null);
    setModal({ mode: "create" });
  }

  function openEdit(subject: SubjectWithStats) {
    setForm({ name: subject.name, color: subject.color, goalMinutes: subject.goalMinutes });
    setError(null);
    setModal({ mode: "edit", subject });
  }

  function submit() {
    const name = form.name.trim();
    if (name.length < 2) {
      setError("Give your subject a name (2+ characters).");
      return;
    }
    setError(null);

    if (modal?.mode === "create") {
      const tempId = `temp-${Date.now()}`;
      const optimistic: SubjectWithStats = {
        id: tempId,
        name,
        color: form.color,
        goalMinutes: form.goalMinutes,
        weekMinutes: 0,
        totalMinutes: 0,
        sessionCount: 0,
      };
      setItems((prev) => [optimistic, ...prev]);
      setModal(null);
      startTransition(async () => {
        const res = await createSubject({ name, color: form.color, goalMinutes: form.goalMinutes });
        if (res.ok) {
          setItems((prev) => prev.map((s) => (s.id === tempId ? { ...optimistic, id: res.subject.id } : s)));
        } else {
          setItems((prev) => prev.filter((s) => s.id !== tempId));
          setError(res.error);
        }
        router.refresh();
      });
    } else if (modal?.mode === "edit") {
      const target = modal.subject;
      const before = items;
      setItems((prev) =>
        prev.map((s) =>
          s.id === target.id ? { ...s, name, color: form.color, goalMinutes: form.goalMinutes } : s
        )
      );
      setModal(null);
      startTransition(async () => {
        const res = await updateSubject(target.id, { name, color: form.color, goalMinutes: form.goalMinutes });
        if (!res.ok) setItems(before);
        router.refresh();
      });
    }
  }

  function remove(subject: SubjectWithStats) {
    setConfirmDelete(null);
    const before = items;
    setItems((prev) => prev.filter((s) => s.id !== subject.id));
    startTransition(async () => {
      await deleteSubject(subject.id);
      router.refresh();
    });
  }

  return (
    <div>
      <PageHeader
        title="Subjects"
        subtitle="Organise your study sessions by course and track weekly goals."
        action={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> New subject
          </Button>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="size-6" />}
          title="No subjects yet"
          description="Create subjects like Mathematics or Computer Science to tag your focus sessions and track goals."
          action={
            <Button onClick={openCreate} variant="soft">
              <Plus className="size-4" /> Create your first subject
            </Button>
          }
        />
      ) : (
        <motion.div layout className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {items.map((s) => {
              const pct = Math.min(1, s.weekMinutes / s.goalMinutes);
              const R = 20;
              const C = 2 * Math.PI * R;
              return (
                <motion.div
                  key={s.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ type: "spring", damping: 26, stiffness: 320 }}
                  className="glass group relative overflow-hidden rounded-2xl p-5"
                >
                  <div
                    className="pointer-events-none absolute -right-8 -top-8 size-28 rounded-full opacity-20 blur-2xl transition group-hover:opacity-40"
                    style={{ backgroundColor: s.color }}
                  />
                  <div className="relative flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <span
                        className="grid size-11 place-items-center rounded-xl text-white"
                        style={{ backgroundColor: `${s.color}26`, color: s.color, boxShadow: `0 0 20px -6px ${s.color}66` }}
                      >
                        <BookOpen className="size-5" />
                      </span>
                      <div>
                        <h3 className="font-display text-base font-semibold text-white">{s.name}</h3>
                        <p className="text-xs text-zinc-500">
                          {s.sessionCount} session{s.sessionCount === 1 ? "" : "s"} · {formatMinutes(s.totalMinutes)} total
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 transition group-hover:opacity-100">
                      <button
                        onClick={() => openEdit(s)}
                        className="cursor-pointer rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                        aria-label="Edit subject"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        onClick={() => setConfirmDelete(s)}
                        className="cursor-pointer rounded-lg p-1.5 text-zinc-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                        aria-label="Delete subject"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="relative mt-5 flex items-center gap-4">
                    <div className="relative size-14 shrink-0">
                      <svg viewBox="0 0 48 48" className="size-full -rotate-90">
                        <circle cx="24" cy="24" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
                        <circle
                          cx="24"
                          cy="24"
                          r={R}
                          fill="none"
                          stroke={s.color}
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeDasharray={C}
                          strokeDashoffset={C * (1 - pct)}
                          style={{ transition: "stroke-dashoffset 0.6s cubic-bezier(0.22,1,0.36,1)" }}
                        />
                      </svg>
                      <span className="absolute inset-0 grid place-items-center text-[11px] font-bold text-white">
                        {Math.round(pct * 100)}%
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-medium text-zinc-200">
                        <Target className="size-3.5 text-zinc-500" />
                        Weekly goal
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {formatMinutes(s.weekMinutes)} of {formatMinutes(s.goalMinutes)} this week
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Create / edit modal */}
      <Modal
        open={modal !== null}
        onClose={() => setModal(null)}
        title={modal?.mode === "edit" ? "Edit subject" : "New subject"}
      >
        <div className="space-y-4">
          <Field label="Name">
            <Input
              autoFocus
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Organic Chemistry"
              maxLength={60}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
          </Field>
          <Field label="Color">
            <div className="flex flex-wrap gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setForm((f) => ({ ...f, color: c }))}
                  className={cn(
                    "size-8 cursor-pointer rounded-full transition-transform hover:scale-110",
                    form.color === c && "ring-2 ring-white ring-offset-2 ring-offset-zinc-900"
                  )}
                  style={{ backgroundColor: c, boxShadow: `0 0 14px ${c}55` }}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </Field>
          <Field label="Weekly goal" hint={`${form.goalMinutes} minutes per week`}>
            <Select
              value={form.goalMinutes}
              onChange={(e) => setForm((f) => ({ ...f, goalMinutes: Number(e.target.value) }))}
            >
              {GOALS.map((g) => (
                <option key={g} value={g}>
                  {formatMinutes(g)} / week
                </option>
              ))}
            </Select>
          </Field>
          {error && <p className="text-sm text-rose-300">{error}</p>}
          <div className="flex gap-2 pt-1">
            <Button onClick={submit} loading={pending} className="flex-1">
              {modal?.mode === "edit" ? "Save changes" : "Create subject"}
            </Button>
            <Button variant="ghost" onClick={() => setModal(null)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title="Delete subject?"
      >
        <p className="text-sm leading-relaxed text-zinc-400">
          <span className="font-semibold text-white">{confirmDelete?.name}</span> will be removed.
          Past sessions keep their history but become untagged.
        </p>
        <div className="mt-5 flex gap-2">
          <Button variant="danger" onClick={() => confirmDelete && remove(confirmDelete)} className="flex-1">
            <Trash2 className="size-4" /> Delete
          </Button>
          <Button variant="ghost" onClick={() => setConfirmDelete(null)}>
            Keep it
          </Button>
        </div>
      </Modal>
    </div>
  );
}
