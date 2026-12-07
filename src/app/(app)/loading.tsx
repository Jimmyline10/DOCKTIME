export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="h-12 w-80 animate-pulse rounded-xl bg-ink-800" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-ink-800/70" />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-xl bg-ink-800/50" />
    </div>
  );
}
