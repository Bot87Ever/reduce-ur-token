"use client";

import { diffWords } from "diff";

export function DiffViewer({
  before,
  after,
}: {
  before: string;
  after: string;
}) {
  const parts = diffWords(before, after);

  return (
    <div className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed sm:text-sm">
      {parts.map((part, idx) => {
        if (part.added) {
          return (
            <span
              key={idx}
              className="rounded bg-emerald-500/20 px-0.5 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-300"
            >
              {part.value}
            </span>
          );
        }
        if (part.removed) {
          return (
            <span
              key={idx}
              className="rounded bg-rose-500/15 px-0.5 text-rose-700 line-through opacity-80 dark:bg-rose-500/20 dark:text-rose-300"
            >
              {part.value}
            </span>
          );
        }
        return <span key={idx}>{part.value}</span>;
      })}
    </div>
  );
}
