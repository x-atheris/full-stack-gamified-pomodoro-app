"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { users } from "@/db/schema";
import { createSession, clearSession, hashPassword, verifyPassword } from "@/lib/auth";

export type AuthState = { error?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  await ensureDbReady();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (name.length < 2) return { error: "Name must be at least 2 characters." };
  if (!EMAIL_RE.test(email)) return { error: "Enter a valid email address." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };

  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) return { error: "An account with this email already exists." };

  const [user] = await db
    .insert(users)
    .values({ name, email, passwordHash: hashPassword(password) })
    .returning();

  await createSession(user.id);
  redirect("/dashboard");
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  await ensureDbReady();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!EMAIL_RE.test(email)) return { error: "Enter a valid email address." };

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: "Invalid email or password." };
  }

  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await clearSession();
  redirect("/login");
}

export async function loginDemo() {
  await ensureDbReady();
  let [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, "demo@aura.study"))
    .limit(1);

  if (!user) {
    [user] = await db
      .insert(users)
      .values({
        name: "Alex Carter",
        email: "demo@aura.study",
        passwordHash: hashPassword("demo1234"),
      })
      .returning();
  }

  if (user) {
    await createSession(user.id);
    redirect("/dashboard");
  }
  redirect("/signup");
}
