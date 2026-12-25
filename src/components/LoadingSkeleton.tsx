import React from 'react';

export function LessonCardSkeleton() {
  return (
    <div className="lesson-card-skeleton flex items-center gap-3 py-2.5">
      <div className="skeleton-shimmer h-4 min-w-0 flex-1 rounded" />
      <div className="skeleton-shimmer h-3 w-7 shrink-0 rounded" />
    </div>
  );
}
