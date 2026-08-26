"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, Check, KeyRound, User } from "lucide-react";
import { changePassword, updateProfile } from "@/actions/settings";
import { Button, Field, Input, Card } from "@/components/ui";

export function ProfileForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setMessage(null);
    startTransition(async () => {
      const res = await updateProfile(name);
      setMessage(
        res.ok
          ? { ok: true, text: "Profile updated." }
          : { ok: false, text: res.error ?? "Something went wrong." }
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <Field label="Display name">
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          <Button onClick={save} loading={pending} disabled={name.trim() === initialName}>
            <User className="size-4" /> Save
          </Button>
        </div>
      </Field>
      {message && (
        <p className={`flex items-center gap-1.5 text-xs ${message.ok ? "text-emerald-300" : "text-rose-300"}`}>
          {message.ok && <Check className="size-3" />}
          {message.text}
        </p>
      )}
    </div>
  );
}

export function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setMessage(null);
    startTransition(async () => {
      const res = await changePassword(current, next);
      if (res.ok) {
        setMessage({ ok: true, text: "Password changed." });
        setCurrent("");
        setNext("");
      } else {
        setMessage({ ok: false, text: res.error ?? "Something went wrong." });
      }
    });
  }

  return (
    <div className="space-y-3">
      <Field label="Current password">
        <Input
          type="password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          autoComplete="current-password"
          placeholder="••••••••"
        />
      </Field>
      <Field label="New password" hint="At least 8 characters">
        <Input
          type="password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          autoComplete="new-password"
          placeholder="••••••••"
        />
      </Field>
      {message && (
        <p className={`flex items-center gap-1.5 text-xs ${message.ok ? "text-emerald-300" : "text-rose-300"}`}>
          {message.ok && <Check className="size-3" />}
          {message.text}
        </p>
      )}
      <Button onClick={save} loading={pending} disabled={!current || next.length < 8}>
        <KeyRound className="size-4" /> Change password
      </Button>
    </div>
  );
}

export function NotificationCard() {
  const [status, setStatus] = useState<string>("unknown");
  const [checked, setChecked] = useState(false);

  function check() {
    if (typeof Notification !== "undefined") {
      setStatus(Notification.permission);
    } else {
      setStatus("unsupported");
    }
    setChecked(true);
  }

  async function enable() {
    if (typeof Notification === "undefined") return;
    const p = await Notification.requestPermission();
    setStatus(p);
    setChecked(true);
  }

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-300">
            <Bell className="size-5" />
          </span>
          <div>
            <h2 className="font-display text-base font-semibold text-white">Notifications</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
              Let Aura ping you when a session ends — even if you wandered to another tab.
              During focus, everything else stays silent.
            </p>
          </div>
        </div>
        {checked && status === "granted" ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
            <BellRing className="size-3.5" /> Enabled
          </span>
        ) : (
          <div className="flex gap-2">
            {!checked && (
              <Button variant="ghost" size="sm" onClick={check}>
                Check status
              </Button>
            )}
            <Button variant="soft" size="sm" onClick={enable}>
              Enable alerts
            </Button>
          </div>
        )}
      </div>
      {checked && status === "denied" && (
        <p className="mt-3 rounded-xl border border-amber-400/20 bg-amber-500/[0.07] px-4 py-2.5 text-xs text-amber-200/90">
          Notifications are blocked in your browser settings — enable them for this site to get
          session alerts.
        </p>
      )}
    </Card>
  );
}
