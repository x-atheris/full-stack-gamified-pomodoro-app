export type AuraRank = {
  name: string;
  min: number;
  color: string;
  glow: string;
  tagline: string;
};

export const RANKS: AuraRank[] = [
  {
    name: "Dormant Spark",
    min: 0,
    color: "#94a3b8",
    glow: "rgba(148,163,184,0.35)",
    tagline: "Every legend starts with a single session.",
  },
  {
    name: "Kindling Mind",
    min: 150,
    color: "#fbbf24",
    glow: "rgba(251,191,36,0.35)",
    tagline: "The habit is catching fire.",
  },
  {
    name: "Steady Glow",
    min: 450,
    color: "#fb923c",
    glow: "rgba(251,146,60,0.35)",
    tagline: "Consistency is becoming your superpower.",
  },
  {
    name: "Radiant Focus",
    min: 1000,
    color: "#22d3ee",
    glow: "rgba(34,211,238,0.35)",
    tagline: "Distractions bounce right off you.",
  },
  {
    name: "Luminous Flow",
    min: 2000,
    color: "#8b5cf6",
    glow: "rgba(139,92,246,0.4)",
    tagline: "You enter flow like it's nothing.",
  },
  {
    name: "Aura Sage",
    min: 3800,
    color: "#d946ef",
    glow: "rgba(217,70,239,0.4)",
    tagline: "Your focus radiates to everyone around you.",
  },
  {
    name: "Transcendent",
    min: 7000,
    color: "#f0abfc",
    glow: "rgba(240,171,252,0.5)",
    tagline: "Pure, unbreakable concentration.",
  },
];

export function rankFor(points: number) {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (points >= RANKS[i].min) idx = i;
  }
  const current = RANKS[idx];
  const next = RANKS[idx + 1] ?? null;
  const span = next ? next.min - current.min : 1;
  const into = next ? points - current.min : 1;
  const progress = next ? Math.min(1, into / span) : 1;
  return { current, next, progress, toNext: next ? next.min - points : 0, index: idx };
}

/** Aura awarded for a study session. Focused, long, distraction-free == big aura. */
export function auraForSession(
  mode: "focus" | "break",
  minutes: number,
  distractions: number,
  completed: boolean
) {
  if (mode === "break") return completed ? 5 : 2;
  let points = minutes * 3;
  if (completed) points += 20 + Math.floor(minutes / 5) * 3;
  if (completed && distractions === 0) points += 25; // deep work bonus
  points -= distractions * 8;
  const floor = completed ? 10 : 2;
  return Math.max(floor, Math.round(points));
}

export type AuraEvent = "clean" | "good" | "shaky" | "chaotic";

export function sessionGrade(distractions: number): {
  label: string;
  color: string;
} {
  if (distractions === 0) return { label: "Deep work", color: "#34d399" };
  if (distractions <= 2) return { label: "Focused", color: "#22d3ee" };
  if (distractions <= 4) return { label: "Shaky", color: "#fbbf24" };
  return { label: "Distracted", color: "#fb7185" };
}
