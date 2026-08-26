"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Eye, Sparkles } from "lucide-react";
import { login, loginDemo, signup, type AuthState } from "@/actions/auth";
import { Button, Field, Input } from "@/components/ui";

const initial: AuthState = {};

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const action = mode === "login" ? login : signup;
  const [state, formAction, pending] = useActionState(action, initial);

  return (
    <div>
      <div className="mb-8 lg:hidden">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-violet-500/40">
            <Sparkles className="size-4.5 text-white" />
          </span>
          <span className="font-display text-xl font-bold text-white">Aura</span>
        </div>
      </div>

      <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
        {mode === "login" ? "Welcome back" : "Create your account"}
      </h2>
      <p className="mt-2 text-sm text-zinc-400">
        {mode === "login"
          ? "Your aura missed you. Ready for a deep session?"
          : "Start earning aura for every focused minute."}
      </p>

      <form action={formAction} className="mt-8 space-y-4">
        {mode === "signup" && (
          <Field label="Name">
            <Input name="name" placeholder="Ada Lovelace" autoComplete="name" required />
          </Field>
        )}
        <Field label="Email">
          <Input
            name="email"
            type="email"
            placeholder="you@campus.edu"
            autoComplete="email"
            required
          />
        </Field>
        <Field label="Password" hint={mode === "signup" ? "At least 8 characters" : undefined}>
          <Input
            name="password"
            type="password"
            placeholder="••••••••"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
          />
        </Field>

        {state.error && (
          <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {state.error}
          </div>
        )}

        <Button type="submit" size="lg" loading={pending} className="w-full">
          {mode === "login" ? "Sign in" : "Create account"}
        </Button>
      </form>

      {mode === "login" && (
        <div className="mt-5">
          <div className="flex items-center gap-3 text-xs text-zinc-500">
            <span className="h-px flex-1 bg-white/10" />
            or
            <span className="h-px flex-1 bg-white/10" />
          </div>
          <form action={loginDemo} className="mt-4">
            <Button type="submit" variant="soft" size="lg" className="w-full">
              <Eye className="size-4" />
              Explore the live demo account
            </Button>
          </form>
          <p className="mt-2 text-center text-[11px] text-zinc-500">
            demo@aura.study · comes pre-loaded with 3 weeks of study data
          </p>
        </div>
      )}

      <p className="mt-8 text-center text-sm text-zinc-400">
        {mode === "login" ? (
          <>
            New to Aura?{" "}
            <Link href="/signup" className="font-medium text-violet-300 hover:text-violet-200">
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-violet-300 hover:text-violet-200">
              Sign in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
