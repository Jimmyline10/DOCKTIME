/** Esqueleto inmediato mientras carga la ficha de portería. */
export default function Loading() {
  return (
    <div className="space-y-4 p-4" aria-busy="true" aria-label="Cargando">
      <div className="h-44 animate-pulse rounded-3xl bg-slate-200" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-20 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-20 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
    </div>
  );
}
