import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { blockedApps } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ShieldManager, type ShieldApp } from "@/components/shield/shield-manager";

export const metadata: Metadata = { title: "Distraction Shield — Aura" };

export default async function ShieldPage() {
  const user = await requireUser();
  const rows = await db
    .select()
    .from(blockedApps)
    .where(eq(blockedApps.userId, user.id))
    .orderBy(desc(blockedApps.detections));

  const data: ShieldApp[] = rows.map((a) => ({
    id: a.id,
    name: a.name,
    category: a.category,
    icon: a.icon,
    color: a.color,
    blocked: a.blocked,
    detections: a.detections,
  }));

  return <ShieldManager initialApps={data} />;
}
