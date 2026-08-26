import "dotenv/config";
import { randomBytes, scryptSync } from "crypto";
import { eq } from "drizzle-orm";
import { db, ensureDbReady } from "./index";
import {
  blockedApps,
  distractionEvents,
  focusSessions,
  subjects,
  tasks,
  users,
} from "./schema";
import { auraForSession } from "../lib/aura";

function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

// Deterministic RNG so the demo data feels consistent.
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20260214);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

const DEMO_EMAIL = "demo@aura.study";

async function main() {
  console.log("Initializing database & seeding demo data...");
  await ensureDbReady();

  // Idempotent reseed
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, DEMO_EMAIL))
    .limit(1);
  if (existing) {
    await db.delete(users).where(eq(users.id, existing.id));
  }

  const [user] = await db
    .insert(users)
    .values({
      name: "Alex Carter",
      email: DEMO_EMAIL,
      passwordHash: hashPassword("demo1234"),
    })
    .returning();

  const subjectRows = await db
    .insert(subjects)
    .values([
      { userId: user.id, name: "Mathematics", color: "#8b5cf6", goalMinutes: 180 },
      { userId: user.id, name: "Physics", color: "#22d3ee", goalMinutes: 120 },
      { userId: user.id, name: "Computer Science", color: "#34d399", goalMinutes: 240 },
      { userId: user.id, name: "English Literature", color: "#fbbf24", goalMinutes: 90 },
      { userId: user.id, name: "Chemistry", color: "#fb7185", goalMinutes: 120 },
    ])
    .returning();
  const S = subjectRows;

  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const offsetDate = (days: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return iso(d);
  };

  await db.insert(tasks).values([
    { userId: user.id, subjectId: S[0].id, title: "Finish calculus problem set 7.2", priority: "high", dueDate: offsetDate(0) },
    { userId: user.id, subjectId: S[2].id, title: "Build recursion practice exercises", priority: "high", dueDate: offsetDate(0), done: true, completedAt: new Date() },
    { userId: user.id, subjectId: S[1].id, title: "Read chapter 12 — thermodynamics", priority: "medium", dueDate: offsetDate(1) },
    { userId: user.id, subjectId: S[3].id, title: "Annotate Act II of Hamlet", priority: "medium", dueDate: offsetDate(1), done: true, completedAt: new Date(Date.now() - 86400000) },
    { userId: user.id, subjectId: S[4].id, title: "Balance redox equations worksheet", priority: "high", dueDate: offsetDate(2) },
    { userId: user.id, subjectId: S[0].id, title: "Review linear algebra notes", priority: "low", dueDate: offsetDate(3) },
    { userId: user.id, subjectId: S[2].id, title: "Ship sorting visualizer side project", priority: "medium", dueDate: offsetDate(4) },
    { userId: user.id, subjectId: S[1].id, title: "Physics lab report draft", priority: "high", dueDate: offsetDate(-1) },
    { userId: user.id, title: "Organize study notes in Notion", priority: "low" },
    { userId: user.id, title: "Plan next week's revision schedule", priority: "medium", done: true, completedAt: new Date(Date.now() - 2 * 86400000) },
  ]);

  const appSeeds = [
    { name: "Instagram", icon: "instagram", color: "#e1306c", category: "social", detections: 34 },
    { name: "TikTok", icon: "music", color: "#22d3ee", category: "video", detections: 27 },
    { name: "YouTube", icon: "youtube", color: "#ff0033", category: "video", detections: 18 },
    { name: "X (Twitter)", icon: "twitter", color: "#60a5fa", category: "social", detections: 12 },
    { name: "Snapchat", icon: "ghost", color: "#facc15", category: "social", detections: 9 },
    { name: "Reddit", icon: "messages", color: "#fb923c", category: "social", detections: 7 },
    { name: "Netflix", icon: "tv", color: "#ef4444", category: "video", detections: 5, blocked: true },
    { name: "Discord", icon: "gamepad", color: "#818cf8", category: "gaming", detections: 3, blocked: false },
  ];
  const appRows = await db
    .insert(blockedApps)
    .values(appSeeds.map((a) => ({ ...a, userId: user.id })))
    .returning();

  // 21 days of focus history — daily plan of [duration, distractions]
  const plan: { d: number; s: [number, number][] }[] = [
    { d: 0, s: [[50, 0], [25, 1]] },
    { d: 1, s: [[25, 0], [45, 2]] },
    { d: 2, s: [[90, 1]] },
    { d: 3, s: [[25, 0], [50, 0]] },
    { d: 4, s: [[25, 2]] },
    { d: 5, s: [[45, 0]] },
    { d: 6, s: [] },
    { d: 7, s: [[25, 1], [25, 0]] },
    { d: 8, s: [[50, 3]] },
    { d: 9, s: [[25, 0]] },
    { d: 10, s: [] },
    { d: 11, s: [[90, 2], [25, 0]] },
    { d: 12, s: [[25, 4]] },
    { d: 13, s: [[50, 1], [25, 1]] },
    { d: 14, s: [] },
    { d: 15, s: [[25, 0]] },
    { d: 16, s: [[45, 2], [25, 0]] },
    { d: 17, s: [[50, 0]] },
    { d: 18, s: [[25, 1]] },
    { d: 19, s: [] },
    { d: 20, s: [[25, 0], [50, 2]] },
  ];

  const hours = [8, 10, 14, 16, 19, 21];
  let totalAura = 0;
  const appNames = appRows
    .filter((a) => a.blocked)
    .map((a) => a.name);

  for (const day of plan) {
    let hourCursor = 0;
    for (const [dur, dist] of day.s) {
      const base = new Date(today);
      base.setDate(base.getDate() - day.d);
      const hour = hours[(hourCursor * 2 + Math.floor(rand() * 2)) % hours.length];
      base.setHours(hour, Math.floor(rand() * 50), 0, 0);
      hourCursor++;

      const startedAt = new Date(base);
      const endedAt = new Date(base.getTime() + dur * 60000);
      const completed = dist <= 2 ? rand() > 0.08 : rand() > 0.3;
      const actual = completed ? dur : Math.max(5, Math.floor(dur * (0.5 + rand() * 0.4)));
      const aura = auraForSession("focus", actual, dist, completed);
      totalAura += aura;

      const [session] = await db
        .insert(focusSessions)
        .values({
          userId: user.id,
          subjectId: pick(S).id,
          mode: "focus",
          plannedMinutes: dur,
          actualMinutes: actual,
          completed,
          distractions: dist,
          auraEarned: aura,
          startedAt,
          endedAt,
        })
        .returning();

      for (let i = 0; i < dist; i++) {
        const isTab = rand() > 0.75;
        await db.insert(distractionEvents).values({
          sessionId: session.id,
          kind: isTab ? "tab" : "app",
          source: isTab ? "Left study tab" : pick(appNames),
          at: new Date(startedAt.getTime() + Math.floor(rand() * actual) * 60000),
        });
      }

      // Occasionally a proper break after a deep session
      if (completed && dur >= 50 && rand() > 0.6) {
        const breakAura = auraForSession("break", 10, 0, true);
        totalAura += breakAura;
        await db.insert(focusSessions).values({
          userId: user.id,
          mode: "break",
          plannedMinutes: 10,
          actualMinutes: 10,
          completed: true,
          distractions: 0,
          auraEarned: breakAura,
          startedAt: new Date(endedAt.getTime() + 60000),
          endedAt: new Date(endedAt.getTime() + 11 * 60000),
        });
      }
    }
  }

  await db
    .update(users)
    .set({ auraPoints: totalAura })
    .where(eq(users.id, user.id));

  console.log(
    `Seeded ${plan.reduce((a, d) => a + d.s.length, 0)} sessions, ` +
      `${appSeeds.length} blocked apps, aura=${totalAura} for ${DEMO_EMAIL} (password: demo1234)`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
