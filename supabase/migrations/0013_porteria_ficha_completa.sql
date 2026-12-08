-- =============================================================================
-- 0013 · Portería: ficha completa de la cita al escanear el QR
-- La ficha muestra todo lo que el proveedor llenó en su solicitud: datos de la
-- entrega, personas, vehículos y cada documento (con su número y estado), y
-- permite abrir el archivo. Seguridad solo puede abrir documentos de citas
-- vigentes (no canceladas, de ayer en adelante).
-- Ejecutar DESPUÉS de 0012. Se puede ejecutar más de una vez.
-- =============================================================================

-- ¿La cita está vigente para portería? (no cancelada y de ayer en adelante)
create or replace function public.gate_appointment_open(p_appointment_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.appointments a
    where a.id = p_appointment_id
      and a.status <> 'cancelled'
      and a.slot_date >= (now() at time zone 'America/Lima')::date - 1
  );
$$;
revoke all on function public.gate_appointment_open(uuid) from public, anon;
grant execute on function public.gate_appointment_open(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Ficha completa
-- -----------------------------------------------------------------------------
create or replace function public.gate_lookup(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_code text := upper(trim(coalesce(p_code, '')));
  v_app  public.appointments;
  v_out  jsonb;
begin
  if not public.is_gate() then raise exception 'FORBIDDEN'; end if;
  if v_code !~ '^[A-Z0-9-]{4,40}$' then return null; end if;

  select * into v_app from public.appointments where code = v_code;
  if not found then return null; end if;

  select jsonb_build_object(
    'id', v_app.id,
    'code', v_app.code,
    'status', v_app.status,
    'slot_date', v_app.slot_date,
    'start_time', v_app.start_time,
    'end_time', v_app.end_time,
    'dock', coalesce(d.name, d.code),
    'plate', v_app.vehicle_plate,
    'driver_name', v_app.driver_name,
    'driver_document', v_app.driver_document,
    'pallets', v_app.pallets_qty,
    'category', v_app.category,
    'notes', v_app.notes,
    'arrived_at', v_app.arrived_at,
    'completed_at', v_app.completed_at,
    'company', jsonb_build_object('name', c.business_name, 'ruc', c.ruc, 'phone', c.phone),
    'request', (
      select jsonb_build_object(
        'code', r.code,
        'motive', r.motive,
        'cargo_type', r.cargo_type,
        'unit_type', r.unit_type,
        'packages', r.packages_qty,
        'weight', r.weight_kg,
        'description', r.description,
        'docs_total', (select count(*) from public.request_documents x where x.request_id = r.id),
        'docs_ok', (select count(*) from public.request_documents x where x.request_id = r.id and x.status = 'approved')
      )
      from public.appointment_requests r where r.id = v_app.request_id
    ),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name, 'dni', p.dni, 'phone', p.phone, 'type', p.visitor_type) order by p.is_main desc, p.created_at)
      from public.request_visitors p where p.request_id = v_app.request_id
    ), (
      select jsonb_agg(jsonb_build_object('id', h.id, 'name', h.full_name, 'dni', h.document, 'phone', null, 'type', 'helper') order by h.created_at)
      from public.appointment_helpers h where h.appointment_id = v_app.id
    ), '[]'::jsonb),
    'vehicles', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'plate', v.plate, 'kind', v.vehicle_kind, 'driver', dv.full_name) order by v.created_at)
      from public.request_vehicles v
      left join public.request_visitors dv on dv.id = v.driver_id
      where v.request_id = v_app.request_id
    ), '[]'::jsonb),
    'documents', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', x.id, 'source', 'request', 'owner', x.owner_kind, 'visitor_id', x.visitor_id, 'vehicle_id', x.vehicle_id,
        'kind', x.doc_kind, 'number', x.doc_number, 'status', x.status, 'file_name', x.file_name, 'mime', x.mime_type
      ) order by x.owner_kind, x.doc_kind, x.uploaded_at)
      from public.request_documents x where x.request_id = v_app.request_id
    ), (
      -- Citas antiguas (sin solicitud): facturas y guías adjuntas a la cita.
      select jsonb_agg(jsonb_build_object(
        'id', ad.id, 'source', 'appointment', 'owner', 'cargo', 'visitor_id', null, 'vehicle_id', null,
        'kind', case ad.doc_type when 'invoice' then 'factura' else 'guia_remision' end,
        'number', ad.doc_number, 'status', 'approved', 'file_name', ad.file_name, 'mime', 'application/pdf'
      ) order by ad.doc_type, ad.created_at)
      from public.appointment_documents ad where ad.appointment_id = v_app.id
    ), '[]'::jsonb)
  ) into v_out
  from public.docks d, public.companies c
  where d.id = v_app.dock_id and c.id = v_app.company_id;

  return v_out;
end $$;
revoke all on function public.gate_lookup(text) from public, anon;
grant execute on function public.gate_lookup(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Ruta del archivo de un documento (solo citas vigentes)
-- -----------------------------------------------------------------------------
create or replace function public.gate_document_file(p_id uuid, p_source text)
returns table (bucket text, path text, file_name text, mime text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_gate() then raise exception 'FORBIDDEN'; end if;
  if p_source = 'request' then
    return query
      select 'request-docs'::text, x.file_path, x.file_name, x.mime_type
      from public.request_documents x
      join public.appointments a on a.request_id = x.request_id
      where x.id = p_id and public.gate_appointment_open(a.id)
      limit 1;
  elsif p_source = 'appointment' then
    return query
      select 'appointment-docs'::text, ad.file_path, ad.file_name, 'application/pdf'::text
      from public.appointment_documents ad
      where ad.id = p_id and public.gate_appointment_open(ad.appointment_id)
      limit 1;
  end if;
end $$;
revoke all on function public.gate_document_file(uuid, text) from public, anon;
grant execute on function public.gate_document_file(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Storage: seguridad puede leer (URL temporal) solo archivos de citas vigentes
-- -----------------------------------------------------------------------------
drop policy if exists gate_rdocs_select on storage.objects;
create policy gate_rdocs_select on storage.objects for select to authenticated
  using (
    bucket_id = 'request-docs'
    and public.is_gate()
    and exists (
      select 1 from public.request_documents x
      join public.appointments a on a.request_id = x.request_id
      where x.file_path = name and public.gate_appointment_open(a.id)
    )
  );

drop policy if exists gate_adocs_select on storage.objects;
create policy gate_adocs_select on storage.objects for select to authenticated
  using (
    bucket_id = 'appointment-docs'
    and public.is_gate()
    and exists (
      select 1 from public.appointment_documents ad
      where ad.file_path = name and public.gate_appointment_open(ad.appointment_id)
    )
  );
