import { formatMinutes } from "@/lib/utils";

export type DonutSlice = { name: string; color: string; minutes: number };

export function SubjectDonut({ slices }: { slices: DonutSlice[] }) {
  const total = slices.reduce((a, s) => a + s.minutes, 0);
  const R = 15.9155; // circumference = 100
  let offset = 25; // start at top

  return (
    <div className="flex items-center gap-5">
      <div className="relative size-32 shrink-0">
        <svg viewBox="0 0 42 42" className="size-full -rotate-90">
          <circle
            cx="21"
            cy="21"
            r={R}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="5"
          />
          {total > 0 &&
            slices.map((s) => {
              const pct = (s.minutes / total) * 100;
              const el = (
                <circle
                  key={s.name}
                  cx="21"
                  cy="21"
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="5"
                  strokeDasharray={`${Math.max(pct - 1.2, 0.4)} ${100 - pct + 1.2}`}
                  strokeDashoffset={offset}
                  strokeLinecap="round"
                />
              );
              offset -= pct;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <div className="text-center">
            <p className="font-display text-lg font-bold text-white">
              {formatMinutes(total)}
            </p>
            <p className="text-[9px] uppercase tracking-widest text-zinc-500">total</p>
          </div>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2">
        {slices.slice(0, 5).map((s) => (
          <li key={s.name} className="flex items-center gap-2 text-xs">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: s.color, boxShadow: `0 0 8px ${s.color}88` }}
            />
            <span className="min-w-0 flex-1 truncate text-zinc-300">{s.name}</span>
            <span className="shrink-0 font-medium text-zinc-400">
              {formatMinutes(s.minutes)}
            </span>
          </li>
        ))}
        {slices.length === 0 && (
          <li className="text-xs text-zinc-500">No focus time logged yet.</li>
        )}
      </ul>
    </div>
  );
}
