"use client";

import { motion } from "framer-motion";
import { formatMinutes } from "@/lib/utils";

export type WeekDay = { label: string; minutes: number; isToday: boolean };

export function WeeklyBars({ data }: { data: WeekDay[] }) {
  const max = Math.max(60, ...data.map((d) => d.minutes));
  return (
    <div className="flex h-44 items-end gap-2 sm:gap-3">
      {data.map((d, i) => (
        <div key={d.label + i} className="group flex flex-1 flex-col items-center gap-2">
          <span className="text-[10px] font-medium text-zinc-500 opacity-0 transition group-hover:opacity-100">
            {d.minutes > 0 ? formatMinutes(d.minutes) : "—"}
          </span>
          <div className="flex h-28 w-full items-end">
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: `${Math.max(d.minutes > 0 ? 6 : 2, (d.minutes / max) * 100)}%` }}
              transition={{ delay: i * 0.05, type: "spring", damping: 22, stiffness: 200 }}
              className={
                "w-full rounded-t-lg transition-colors " +
                (d.minutes > 0
                  ? d.isToday
                    ? "bg-gradient-to-t from-violet-500 to-fuchsia-400 shadow-[0_0_18px_-4px_#a855f7]"
                    : "bg-gradient-to-t from-violet-500/60 to-violet-400/50 group-hover:from-violet-500 group-hover:to-fuchsia-400"
                  : "bg-white/[0.06]")
              }
            />
          </div>
          <span
            className={
              "text-[10px] font-semibold uppercase tracking-wide " +
              (d.isToday ? "text-violet-300" : "text-zinc-500")
            }
          >
            {d.label}
          </span>
        </div>
      ))}
    </div>
  );
}
