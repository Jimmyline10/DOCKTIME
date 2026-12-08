-- =============================================================================
-- DockTime · 0005 · Validación estricta de citas + licencia de conducir (opcional)
-- - Nueva columna appointments.driver_license (1 letra + 8 dígitos).
-- - DNI del conductor obligatorio (8 dígitos); DNI de estibadores opcional (8 dígitos).
-- - Las mismas reglas del formulario se validan también aquí (defensa en profundidad).
-- =============================================================================
alter table public.appointments add column if not exists driver_license varchar(9)
  check (driver_license is null or driver_license ~ '^[A-Z][0-9]{8}$');

drop function if exists public.book_appointment(uuid, uuid, date, text, text, text, int, text, text, jsonb, jsonb, uuid);

create or replace function public.book_appointment(
  p_dock_id         uuid,
  p_time_slot_id    uuid,
  p_slot_date       date,
  p_vehicle_plate   text,
  p_driver_name     text,
  p_driver_document text,
  p_pallets_qty     int,
  p_category        text,
  p_notes           text,
  p_helpers         jsonb,   -- [{ "full_name": "...", "document": "..." }]
  p_documents       jsonb,   -- [{ "doc_type": "invoice|guide", "doc_number": "...", "file_path": "...", "file_name": "...", "file_size": 123 }]
  p_company_id      uuid default null, -- solo staff: reservar a nombre de una empresa
  p_driver_license  text default null  -- opcional: licencia de conducir
)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles;
  v_company public.companies;
  v_slot    public.time_slots;
  v_set     public.settings;
  v_staff   boolean;
  v_start   timestamptz;
  v_id      uuid;
  v_doc     jsonb;
begin
  select * into v_profile from public.profiles where id = auth.uid();
  if not found or v_profile.status <> 'active' then
    raise exception 'USER_NOT_ACTIVE';
  end if;
  v_staff := v_profile.role in ('admin', 'operator');

  -- Empresa: el proveedor SIEMPRE reserva a nombre de la suya.
  select * into v_company from public.companies
   where id = case when v_staff then p_company_id else v_profile.company_id end;
  if not found then
    raise exception 'NO_COMPANY';
  end if;
  if v_company.status <> 'active' then
    raise exception 'COMPANY_NOT_ACTIVE';
  end if;

  select * into v_slot from public.time_slots where id = p_time_slot_id and is_active;
  if not found then raise exception 'INVALID_SLOT'; end if;
  perform 1 from public.docks where id = p_dock_id and is_active;
  if not found then raise exception 'INVALID_DOCK'; end if;

  select * into v_set from public.settings where id = 1;
  if not (extract(isodow from p_slot_date)::smallint = any (v_set.working_days)) then
    raise exception 'NON_WORKING_DAY';
  end if;

  v_start := (p_slot_date + v_slot.start_time) at time zone v_set.timezone;
  if v_staff then
    if v_start < now() then raise exception 'SLOT_IN_PAST'; end if;
  else
    if v_start < now() + make_interval(hours => v_set.min_hours_ahead) then raise exception 'TOO_LATE'; end if;
    if p_slot_date > (now() at time zone v_set.timezone)::date + v_set.max_days_ahead then raise exception 'TOO_FAR'; end if;
  end if;

  if exists (
    select 1 from public.slot_blocks sb
    where sb.block_date = p_slot_date
      and (sb.dock_id is null or sb.dock_id = p_dock_id)
      and (sb.time_slot_id is null or sb.time_slot_id = p_time_slot_id)
  ) then
    raise exception 'SLOT_BLOCKED';
  end if;

  -- Validaciones de datos
  if p_vehicle_plate is null or upper(trim(p_vehicle_plate)) !~ '^[A-Z0-9]{2,3}-?[A-Z0-9]{3,4}$' then
    raise exception 'INVALID_PLATE';
  end if;
  if p_driver_name is null or trim(p_driver_name) !~ '^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ''-]{2,}( [A-Za-zÁÉÍÓÚÜÑáéíóúüñ''-]{2,})+$'
     or char_length(trim(p_driver_name)) > 80 then
    raise exception 'INVALID_DRIVER';
  end if;
  if p_driver_document is null or trim(p_driver_document) !~ '^[0-9]{8}$' then
    raise exception 'INVALID_DNI';
  end if;
  if nullif(trim(p_driver_license), '') is not null and upper(trim(p_driver_license)) !~ '^[A-Z][0-9]{8}$' then
    raise exception 'INVALID_LICENSE';
  end if;
  if p_pallets_qty is null or p_pallets_qty < 1 or p_pallets_qty > 999 then
    raise exception 'INVALID_PALLETS';
  end if;
  if jsonb_typeof(coalesce(p_helpers, '[]'::jsonb)) <> 'array'
     or jsonb_typeof(coalesce(p_documents, '[]'::jsonb)) <> 'array' then
    raise exception 'INVALID_PAYLOAD';
  end if;
  if not v_staff then
    if jsonb_array_length(coalesce(p_helpers, '[]'::jsonb)) < 1 then raise exception 'HELPERS_REQUIRED'; end if;
    if not exists (select 1 from jsonb_array_elements(p_documents) e where e ->> 'doc_type' = 'invoice') then
      raise exception 'INVOICE_REQUIRED';
    end if;
    if not exists (select 1 from jsonb_array_elements(p_documents) e where e ->> 'doc_type' = 'guide') then
      raise exception 'GUIDE_REQUIRED';
    end if;
  end if;
  if jsonb_array_length(coalesce(p_helpers, '[]'::jsonb)) > 10 or jsonb_array_length(coalesce(p_documents, '[]'::jsonb)) > 20 then
    raise exception 'INVALID_PAYLOAD';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(coalesce(p_helpers, '[]'::jsonb)) as h(full_name text, document text)
    where nullif(trim(h.document), '') is not null and trim(h.document) !~ '^[0-9]{8}$'
  ) then
    raise exception 'INVALID_DNI';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(coalesce(p_documents, '[]'::jsonb)) as x(doc_type text, doc_number text)
    where (x.doc_type = 'invoice' and upper(trim(x.doc_number)) !~ '^(F[A-Z0-9]{3}|E001|[0-9]{4})-[0-9]{1,8}$')
       or (x.doc_type = 'guide'   and upper(trim(x.doc_number)) !~ '^(T[A-Z0-9]{3}|EG[0-9]{2}|V[A-Z0-9]{3}|[0-9]{4})-[0-9]{1,8}$')
  ) then
    raise exception 'INVALID_DOCUMENT_NUMBER';
  end if;
  -- Los archivos deben estar en la carpeta de la empresa.
  for v_doc in select * from jsonb_array_elements(coalesce(p_documents, '[]'::jsonb)) loop
    if (v_doc ->> 'file_path') is null or (v_doc ->> 'file_path') not like v_company.id::text || '/%' then
      raise exception 'INVALID_DOCUMENT_PATH';
    end if;
  end loop;

  insert into public.appointments (
    company_id, created_by, dock_id, time_slot_id, slot_date, start_time, end_time,
    vehicle_plate, driver_name, driver_document, driver_license, pallets_qty, category, notes
  ) values (
    v_company.id, v_profile.id, p_dock_id, p_time_slot_id, p_slot_date, v_slot.start_time, v_slot.end_time,
    upper(trim(p_vehicle_plate)), trim(p_driver_name), nullif(trim(p_driver_document), ''),
    nullif(upper(trim(p_driver_license)), ''),
    p_pallets_qty, nullif(trim(p_category), ''), nullif(trim(p_notes), '')
  )
  returning id into v_id;

  insert into public.appointment_helpers (appointment_id, full_name, document)
  select v_id, trim(h.full_name), nullif(trim(h.document), '')
  from jsonb_to_recordset(coalesce(p_helpers, '[]'::jsonb)) as h(full_name text, document text)
  where coalesce(trim(h.full_name), '') <> '';

  insert into public.appointment_documents (appointment_id, doc_type, doc_number, file_path, file_name, file_size, uploaded_by)
  select v_id, x.doc_type::public.document_type, upper(trim(x.doc_number)), x.file_path, x.file_name, x.file_size, v_profile.id
  from jsonb_to_recordset(coalesce(p_documents, '[]'::jsonb))
       as x(doc_type text, doc_number text, file_path text, file_name text, file_size int);

  insert into public.appointment_status_history (appointment_id, from_status, to_status, changed_by, note)
  values (v_id, null, 'scheduled', v_profile.id, 'Cita registrada');

  return v_id;
exception
  when unique_violation then
    raise exception 'SLOT_TAKEN';
end $$;

revoke execute on function public.book_appointment(uuid, uuid, date, text, text, text, int, text, text, jsonb, jsonb, uuid, text) from public, anon;
grant execute on function public.book_appointment(uuid, uuid, date, text, text, text, int, text, text, jsonb, jsonb, uuid, text) to authenticated;

notify pgrst, 'reload schema';
