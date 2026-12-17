import React from 'react';

export function Skeleton({ className = 'h-4 w-full' }) {
  return <div className={`animate-pulse rounded-[8px] bg-[#dfe8ed]/70 ${className}`} />;
}

export function SkeletonCards({ count = 4 }) {
  return (
    <div className="grid gap-5 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-24 w-full rounded-[14px]" />
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 6, cols = 4 }) {
  return (
    <div className="space-y-2.5">
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, c) => (
          <Skeleton key={c} className="h-5 w-full" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <Skeleton key={r} className="h-9 w-full" />
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-10 w-36" />
      </div>
      <SkeletonCards count={4} />
      <Skeleton className="h-72 w-full rounded-[14px]" />
    </div>
  );
}
