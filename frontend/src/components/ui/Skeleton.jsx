function ShimmerBlock({ className = '' }) {
  return <div className={`animate-pulse rounded bg-[#1F1C18] ${className}`} />;
}

export function EventGridSkeleton({ count = 4, label = 'Loading upcoming events...' }) {
  return (
    <div role="status" aria-live="polite" aria-label={label} className="space-y-10">
      <span className="sr-only">{label}</span>

      {/* Act II Spotlight Skeleton */}
      <div className="grid grid-cols-1 gap-8 border-t border-[rgba(243,239,230,0.10)] pt-8 lg:grid-cols-12">
        <div className="aspect-[4/5] max-h-[520px] w-full animate-pulse rounded-xl bg-[#161412] lg:col-span-7" />
        <div className="space-y-4 lg:col-span-5">
          {Array.from({ length: count }).map((_, idx) => (
            <div key={idx} className="border-b border-[rgba(243,239,230,0.10)] pb-4">
              <ShimmerBlock className="h-3 w-20" />
              <ShimmerBlock className="mt-2 h-6 w-3/4" />
              <ShimmerBlock className="mt-2 h-4 w-1/2" />
            </div>
          ))}
        </div>
      </div>

      {/* Act V Ledger Skeleton */}
      <div className="space-y-3 border-t border-[rgba(243,239,230,0.10)] pt-6">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="flex flex-col justify-between gap-4 border-b border-[rgba(243,239,230,0.10)] py-4 sm:flex-row sm:items-center"
          >
            <div className="flex-1 space-y-2">
              <ShimmerBlock className="h-4 w-32" />
              <ShimmerBlock className="h-6 w-1/2" />
            </div>
            <ShimmerBlock className="h-9 w-28 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function RowListSkeleton({ count = 3, label = 'Loading items...' }) {
  return (
    <div role="status" aria-live="polite" aria-label={label} className="space-y-4">
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="rounded-xl border border-[rgba(243,239,230,0.10)] bg-[#161412] p-5"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex-1 space-y-2.5">
              <div className="flex gap-2">
                <ShimmerBlock className="h-5 w-20 rounded-full" />
                <ShimmerBlock className="h-5 w-16 rounded-full" />
              </div>
              <ShimmerBlock className="h-6 w-1/2 max-w-xs" />
              <ShimmerBlock className="h-4 w-2/3 max-w-sm" />
            </div>
            <ShimmerBlock className="h-9 w-28 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}
