"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Tabla que en el teléfono se muestra como tarjetas: copia el texto de cada encabezado
 * a `data-label` de sus celdas (el CSS `.rtable` lo muestra como etiqueta).
 * Se vuelve a etiquetar cuando cambian las filas (filtros, refresco de datos).
 */
export function ResponsiveTable({ children, minWidth = 720 }: { children: ReactNode; minWidth?: number }) {
  const ref = useRef<HTMLTableElement>(null);

  useEffect(() => {
    const table = ref.current;
    if (!table) return;
    const label = () => {
      const heads = Array.from(table.querySelectorAll("thead th")).map((th) => (th.textContent ?? "").trim());
      table.querySelectorAll("tbody tr").forEach((tr) => {
        let col = 0;
        Array.from(tr.children).forEach((cell) => {
          const el = cell as HTMLTableCellElement;
          const text = heads[col] ?? "";
          if (el.getAttribute("data-label") !== text) el.setAttribute("data-label", text);
          col += el.colSpan || 1;
        });
      });
    };
    label();
    const mo = new MutationObserver(label);
    mo.observe(table, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);

  return (
    <div className="rtable-wrap overflow-x-auto">
      <table ref={ref} className="rtable w-full border-collapse text-[13px]" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}
