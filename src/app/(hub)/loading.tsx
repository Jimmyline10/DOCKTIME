/** Esqueleto inmediato mientras carga Inicio / Descargas. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6" aria-busy="true" aria-label="Cargando">
      <div className="h-36 animate-pulse rounded-3xl bg-slate-200" />
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
        ))}
      </div>
    </div>
  );
}
