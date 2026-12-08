-- Vega Connect · 0009
-- Se retira la orden de compra del sistema: la mercadería solo requiere FACTURA y GUÍA DE REMISIÓN.
-- (Incluye la corrección de la 0008, por lo que basta con ejecutar este archivo.)

alter table public.appointment_requests alter column purchase_order drop not null;

create or replace function public.request_missing_items(p_id uuid)
returns text[] language plpgsql stable security definer set search_path = public as $$
declare
  v_missing text[] := '{}';
  r record;
  have_doc boolean;
begin
  if not public.can_view_request(p_id) then raise exception 'FORBIDDEN'; end if;
  if not exists (select 1 from request_visitors where request_id = p_id and visitor_type = 'driver') then
    v_missing := v_missing || 'Registre al menos un conductor'::text;
  end if;
  if not exists (select 1 from request_vehicles where request_id = p_id and vehicle_kind = 'vehiculo') then
    v_missing := v_missing || 'Registre al menos un vehículo'::text;
  end if;

  for r in select * from request_visitors where request_id = p_id loop
    if not exists (select 1 from request_documents where visitor_id = r.id and doc_kind = 'dni') then
      v_missing := v_missing || ('DNI de ' || r.full_name);
    end if;
    if r.visitor_type = 'driver' and not exists (select 1 from request_documents where visitor_id = r.id and doc_kind = 'licencia') then
      v_missing := v_missing || ('Licencia de conducir de ' || r.full_name);
    end if;
    if not exists (select 1 from request_documents where visitor_id = r.id and doc_kind = 'sctr') then
      v_missing := v_missing || ('SCTR de ' || r.full_name);
    end if;
  end loop;

  for r in select * from request_vehicles where request_id = p_id loop
    if not exists (select 1 from request_documents where vehicle_id = r.id and doc_kind = 'tarjeta_propiedad') then
      v_missing := v_missing || ('Tarjeta de propiedad de ' || r.plate);
    end if;
    if r.vehicle_kind = 'vehiculo' and not exists (select 1 from request_documents where vehicle_id = r.id and doc_kind = 'soat') then
      v_missing := v_missing || ('SOAT de ' || r.plate);
    end if;
  end loop;

  select exists (select 1 from request_documents where request_id = p_id and owner_kind = 'cargo' and doc_kind = 'guia_remision') into have_doc;
  if not have_doc then v_missing := v_missing || 'Guía de remisión'::text; end if;
  select exists (select 1 from request_documents where request_id = p_id and owner_kind = 'cargo' and doc_kind = 'factura') into have_doc;
  if not have_doc then v_missing := v_missing || 'Factura'::text; end if;

  return v_missing;
end $$;

notify pgrst, 'reload schema';
