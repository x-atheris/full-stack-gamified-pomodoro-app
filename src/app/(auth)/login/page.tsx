import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Sign in — Aura" };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
