/**
 * Esqueleto del sistema que se muestra al instante mientras el servidor
 * verifica la sesión y prepara la página (evita la pantalla vacía).
 */
export default function RootLoading() {
  return (
    <div className="min-h-dvh" aria-busy="true" aria-label="Cargando">
      <aside className="fixed inset-y-0 left-0 hidden w-60 bg-navy-900 lg:block">
        <div className="flex h-14 items-center gap-2.5 border-b border-white/[0.06] px-4">
          <div className="h-8 w-8 rounded-md bg-brand-600" />
          <div className="space-y-1.5">
            <div className="h-3 w-20 rounded bg-white/20" />
            <div className="h-2 w-28 rounded bg-white/10" />
          </div>
        </div>
        <div className="space-y-2 px-3 py-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-8 animate-pulse rounded-md bg-white/[0.05]" />
          ))}
        </div>
      </aside>
      <div className="lg:pl-60">
        <div className="h-14 border-b border-slate-200 bg-white" />
        <div className="mx-auto max-w-[1600px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
          <div className="space-y-2">
            <div className="h-6 w-64 animate-pulse rounded bg-slate-200" />
            <div className="h-4 w-96 max-w-full animate-pulse rounded bg-slate-200/70" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="surface h-24 animate-pulse" />
            ))}
          </div>
          <div className="surface h-96 animate-pulse" />
        </div>
      </div>
    </div>
  );
}
