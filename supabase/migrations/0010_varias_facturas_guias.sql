-- =============================================================================
-- 0010 · Varias facturas y guías de remisión por solicitud
-- Antes: un solo documento por tipo (cargar otra factura reemplazaba la anterior).
-- Ahora:
--   * Visitantes y vehículos siguen con un documento por tipo y por titular.
--   * Mercadería (factura / guía) admite varios archivos, pero el mismo N°
--     no puede repetirse dentro de la misma solicitud.
-- Ejecutar DESPUÉS de 0009.
-- =============================================================================

drop index if exists public.uq_request_doc_slot;

-- Un documento por tipo para cada visitante / vehículo (y para "otro" de mercadería).
create unique index if not exists uq_request_doc_slot on public.request_documents
  (request_id, owner_kind, coalesce(visitor_id, '00000000-0000-0000-0000-000000000000'::uuid),
   coalesce(vehicle_id, '00000000-0000-0000-0000-000000000000'::uuid), doc_kind)
  where not (owner_kind = 'cargo' and doc_kind in ('factura', 'guia_remision'));

-- Facturas y guías: varias por solicitud, sin repetir el número.
create unique index if not exists uq_request_cargo_doc_number on public.request_documents
  (request_id, doc_kind, doc_number)
  where owner_kind = 'cargo' and doc_kind in ('factura', 'guia_remision') and doc_number is not null;
