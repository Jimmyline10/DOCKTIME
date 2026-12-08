-- =============================================================================
-- Vega Connect · 0006 · Solicitudes con validación documentaria + notificaciones
--
-- Flujo (similar a portales de operadores logísticos):
--   1. El proveedor registra una SOLICITUD (datos de la entrega)            -> draft
--   2. Agrega visitantes (conductor/ayudantes), vehículos y documentos
--   3. Envía a revisión                                                      -> in_review
--   4. El administrador aprueba o rechaza cada documento y luego:
--        - Observa la solicitud (el proveedor corrige y reenvía)            -> observed
--        - Aprueba la solicitud                                             -> approved
--   5. El proveedor elige su cupo en la agenda (se crea la cita + QR)       -> scheduled
--
-- Seguridad: RLS en todas las tablas; los cambios de estado SOLO por funciones
-- (security definer) que validan rol, empresa y estado. Los campos de estado no
-- tienen permiso de escritura directa para usuarios.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.request_status as enum ('draft', 'in_review', 'observed', 'approved', 'scheduled', 'cancelled');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.req_doc_status as enum ('in_review', 'approved', 'rejected');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.visitor_type as enum ('driver', 'helper');
exception when duplicate_object then null; end $$;

create sequence if not exists public.request_code_seq;

-- ---------------------------------------------------------------------------
-- Solicitud
-- ---------------------------------------------------------------------------
create table if not exists public.appointment_requests (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique
                  default ('SOL-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.request_code_seq')::text, 6, '0')),
  company_id      uuid not null references public.companies (id),
  created_by      uuid not null references public.profiles (id),
  status          public.request_status not null default 'draft',
  motive          text not null check (motive in ('Entrega de mercadería', 'Devolución', 'Entrega de muestras', 'Otro')),
  category        text not null check (char_length(category) between 2 and 60),
  cargo_type      text not null default 'normal' check (cargo_type in ('normal', 'peligrosa')),
  unit_type       text not null check (unit_type in ('Camioneta', 'Furgón', 'Camión', 'Tracto + semirremolque', 'Otro')),
  weight_kg       numeric(10, 2) not null check (weight_kg > 0 and weight_kg <= 60000),
  packages_qty    int not null check (packages_qty between 1 and 100000),
  pallets_qty     int not null check (pallets_qty between 0 and 999),
  purchase_order  varchar(20) not null check (purchase_order ~ '^[A-Z0-9-]{3,20}$'),
  description     text check (description is null or char_length(description) <= 500),
  observation     text,
  submitted_at    timestamptz,
  reviewed_at     timestamptz,
  reviewed_by     uuid references public.profiles (id),
  appointment_id  uuid references public.appointments (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists idx_requests_company on public.appointment_requests (company_id, created_at desc);
create index if not exists idx_requests_status on public.appointment_requests (status, created_at desc);
drop trigger if exists trg_requests_updated on public.appointment_requests;
create trigger trg_requests_updated before update on public.appointment_requests
  for each row execute function public.set_updated_at();

alter table public.appointments add column if not exists request_id uuid references public.appointment_requests (id);

-- ---------------------------------------------------------------------------
-- Visitantes (conductor / ayudantes)
-- ---------------------------------------------------------------------------
create table if not exists public.request_visitors (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references public.appointment_requests (id) on delete cascade,
  dni          varchar(8) not null check (dni ~ '^[0-9]{8}$'),
  full_name    text not null check (char_length(full_name) between 5 and 80),
  phone        varchar(9) check (phone is null or phone ~ '^9[0-9]{8}$'),
  email        text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'),
  visitor_type public.visitor_type not null,
  is_main      boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (request_id, dni)
);
create index if not exists idx_visitors_request on public.request_visitors (request_id);

-- ---------------------------------------------------------------------------
-- Vehículos
-- ---------------------------------------------------------------------------
create table if not exists public.request_vehicles (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references public.appointment_requests (id) on delete cascade,
  plate        varchar(8) not null check (plate ~ '^([A-Z0-9]{3}-[0-9]{3}|[A-Z]{2}-[0-9]{4})$'),
  vehicle_kind text not null check (vehicle_kind in ('vehiculo', 'acoplado')),
  driver_id    uuid references public.request_visitors (id) on delete set null,
  created_at   timestamptz not null default now(),
  unique (request_id, plate)
);
create index if not exists idx_vehicles_request on public.request_vehicles (request_id);

-- ---------------------------------------------------------------------------
-- Documentos (uno por tipo y por titular)
-- ---------------------------------------------------------------------------
create table if not exists public.request_documents (
  id            uuid primary key default gen_random_uuid(),
  request_id    uuid not null references public.appointment_requests (id) on delete cascade,
  owner_kind    text not null check (owner_kind in ('visitor', 'vehicle', 'cargo')),
  visitor_id    uuid references public.request_visitors (id) on delete cascade,
  vehicle_id    uuid references public.request_vehicles (id) on delete cascade,
  doc_kind      text not null check (doc_kind in (
                  'dni', 'licencia', 'sctr', 'induccion',
                  'tarjeta_propiedad', 'soat', 'revision_tecnica',
                  'guia_remision', 'orden_compra', 'factura', 'otro')),
  doc_number    varchar(30) check (doc_number is null or doc_number ~ '^[A-Z0-9-]{1,30}$'),
  file_path     text not null unique,
  file_name     text not null check (char_length(file_name) between 1 and 200),
  file_size     int not null check (file_size > 0 and file_size <= 10485760),
  mime_type     text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
  status        public.req_doc_status not null default 'in_review',
  reject_reason text,
  uploaded_by   uuid references public.profiles (id),
  uploaded_at   timestamptz not null default now(),
  reviewed_by   uuid references public.profiles (id),
  reviewed_at   timestamptz,
  check (
    (owner_kind = 'visitor' and visitor_id is not null and vehicle_id is null) or
    (owner_kind = 'vehicle' and vehicle_id is not null and visitor_id is null) or
    (owner_kind = 'cargo'   and visitor_id is null and vehicle_id is null)
  )
);
create unique index if not exists uq_request_doc_slot on public.request_documents
  (request_id, owner_kind, coalesce(visitor_id, '00000000-0000-0000-0000-000000000000'::uuid),
   coalesce(vehicle_id, '00000000-0000-0000-0000-000000000000'::uuid), doc_kind);
create index if not exists idx_request_docs_request on public.request_documents (request_id);

-- ---------------------------------------------------------------------------
-- Historial de la solicitud (auditoría)
-- ---------------------------------------------------------------------------
create table if not exists public.request_events (
  id          bigserial primary key,
  request_id  uuid not null references public.appointment_requests (id) on delete cascade,
  actor_id    uuid references public.profiles (id),
  action      text not null,
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_request_events on public.request_events (request_id, created_at);

-- ---------------------------------------------------------------------------
-- Notificaciones (bandeja dentro de la app) y suscripciones push (fuera de la app)
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 120),
  body        text not null check (char_length(body) between 1 and 400),
  link        text check (link is null or link ~ '^/[A-Za-z0-9/_?=&.-]*$'),
  kind        text not null default 'info',
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists idx_notifications_user on public.notifications (user_id, created_at desc);

create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  endpoint    text not null unique check (endpoint ~ '^https://'),
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_push_user on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------------------
-- Reglas de documentos requeridos (fuente de verdad en la base de datos)
-- ---------------------------------------------------------------------------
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
  select exists (select 1 from request_documents where request_id = p_id and owner_kind = 'cargo' and doc_kind = 'orden_compra') into have_doc;
  if not have_doc then v_missing := v_missing || 'Orden de compra'::text; end if;

  return v_missing;
end $$;

create or replace function public.can_edit_request(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from appointment_requests r
    join profiles p on p.id = auth.uid() and p.status = 'active'
    where r.id = p_id and r.company_id = p.company_id and r.status in ('draft', 'observed')
  );
$$;

create or replace function public.can_view_request(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from appointment_requests r where r.id = p_id and r.company_id = public.my_company_id()
  );
$$;

-- ---------------------------------------------------------------------------
-- Transiciones de estado
-- ---------------------------------------------------------------------------
create or replace function public.submit_request(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_missing text[];
begin
  if not public.can_edit_request(p_id) then raise exception 'REQUEST_NOT_EDITABLE'; end if;
  v_missing := public.request_missing_items(p_id);
  if array_length(v_missing, 1) > 0 then
    raise exception 'REQUEST_INCOMPLETE: %', array_to_string(v_missing, ' · ');
  end if;
  if exists (select 1 from request_documents where request_id = p_id and status = 'rejected') then
    raise exception 'REQUEST_HAS_REJECTED_DOCS';
  end if;
  update appointment_requests set status = 'in_review', submitted_at = now(), observation = null where id = p_id;
  insert into request_events (request_id, actor_id, action) values (p_id, auth.uid(), 'Enviada a revisión');
end $$;

create or replace function public.review_request_document(p_doc_id uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_req appointment_requests;
begin
  if not public.is_staff() then raise exception 'FORBIDDEN'; end if;
  select r.* into v_req from appointment_requests r join request_documents d on d.request_id = r.id where d.id = p_doc_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_req.status <> 'in_review' then raise exception 'REQUEST_NOT_IN_REVIEW'; end if;
  if not p_approve and coalesce(char_length(trim(p_reason)), 0) < 5 then raise exception 'REASON_REQUIRED'; end if;
  update request_documents
     set status = case when p_approve then 'approved'::req_doc_status else 'rejected'::req_doc_status end,
         reject_reason = case when p_approve then null else trim(p_reason) end,
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_doc_id;
end $$;

create or replace function public.finalize_request_review(p_id uuid, p_approve boolean, p_observation text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_req appointment_requests;
begin
  if not public.is_staff() then raise exception 'FORBIDDEN'; end if;
  select * into v_req from appointment_requests where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_req.status <> 'in_review' then raise exception 'REQUEST_NOT_IN_REVIEW'; end if;

  if p_approve then
    if array_length(public.request_missing_items(p_id), 1) > 0 then raise exception 'REQUEST_INCOMPLETE'; end if;
    if exists (select 1 from request_documents where request_id = p_id and status <> 'approved') then
      raise exception 'DOCS_NOT_APPROVED';
    end if;
    update appointment_requests set status = 'approved', reviewed_at = now(), reviewed_by = auth.uid(), observation = null where id = p_id;
    insert into request_events (request_id, actor_id, action) values (p_id, auth.uid(), 'Solicitud aprobada');
  else
    if coalesce(char_length(trim(p_observation)), 0) < 5 then raise exception 'REASON_REQUIRED'; end if;
    update appointment_requests set status = 'observed', reviewed_at = now(), reviewed_by = auth.uid(), observation = trim(p_observation) where id = p_id;
    insert into request_events (request_id, actor_id, action, note) values (p_id, auth.uid(), 'Solicitud observada', trim(p_observation));
  end if;
end $$;

create or replace function public.cancel_request(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_req appointment_requests;
begin
  select * into v_req from appointment_requests where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not (public.is_staff() or v_req.company_id = public.my_company_id()) then raise exception 'FORBIDDEN'; end if;
  if v_req.status in ('scheduled', 'cancelled') then raise exception 'REQUEST_NOT_EDITABLE'; end if;
  if coalesce(char_length(trim(p_reason)), 0) < 5 then raise exception 'REASON_REQUIRED'; end if;
  update appointment_requests set status = 'cancelled', observation = trim(p_reason) where id = p_id;
  insert into request_events (request_id, actor_id, action, note) values (p_id, auth.uid(), 'Solicitud cancelada', trim(p_reason));
end $$;

-- Elegir cupo: crea la cita a partir de la solicitud aprobada (transaccional).
create or replace function public.schedule_request(p_id uuid, p_dock_id uuid, p_time_slot_id uuid, p_slot_date date)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_req     appointment_requests;
  v_profile profiles;
  v_slot    time_slots;
  v_set     settings;
  v_start   timestamptz;
  v_driver  request_visitors;
  v_vehicle request_vehicles;
  v_id      uuid;
begin
  select * into v_profile from profiles where id = auth.uid();
  if not found or v_profile.status <> 'active' then raise exception 'USER_NOT_ACTIVE'; end if;

  select * into v_req from appointment_requests where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_req.company_id <> v_profile.company_id and v_profile.role not in ('admin', 'operator') then raise exception 'FORBIDDEN'; end if;
  if v_req.status <> 'approved' then raise exception 'REQUEST_NOT_APPROVED'; end if;
  if (select status from companies where id = v_req.company_id) <> 'active' then raise exception 'COMPANY_NOT_ACTIVE'; end if;

  select * into v_slot from time_slots where id = p_time_slot_id and is_active;
  if not found then raise exception 'INVALID_SLOT'; end if;
  perform 1 from docks where id = p_dock_id and is_active;
  if not found then raise exception 'INVALID_DOCK'; end if;

  select * into v_set from settings where id = 1;
  if not (extract(isodow from p_slot_date)::smallint = any (v_set.working_days)) then raise exception 'NON_WORKING_DAY'; end if;
  v_start := (p_slot_date + v_slot.start_time) at time zone v_set.timezone;
  if v_start < now() + make_interval(hours => v_set.min_hours_ahead) then raise exception 'TOO_LATE'; end if;
  if p_slot_date > (now() at time zone v_set.timezone)::date + v_set.max_days_ahead then raise exception 'TOO_FAR'; end if;
  if exists (
    select 1 from slot_blocks sb
    where sb.block_date = p_slot_date
      and (sb.dock_id is null or sb.dock_id = p_dock_id)
      and (sb.time_slot_id is null or sb.time_slot_id = p_time_slot_id)
  ) then raise exception 'SLOT_BLOCKED'; end if;

  select * into v_driver from request_visitors where request_id = p_id and visitor_type = 'driver' order by is_main desc, created_at limit 1;
  select * into v_vehicle from request_vehicles where request_id = p_id and vehicle_kind = 'vehiculo' order by created_at limit 1;

  insert into appointments (
    company_id, created_by, dock_id, time_slot_id, slot_date, start_time, end_time,
    vehicle_plate, driver_name, driver_document, pallets_qty, category, notes, request_id
  ) values (
    v_req.company_id, v_profile.id, p_dock_id, p_time_slot_id, p_slot_date, v_slot.start_time, v_slot.end_time,
    v_vehicle.plate, v_driver.full_name, v_driver.dni, v_req.pallets_qty, v_req.category,
    nullif(concat_ws(' · ', 'Solicitud ' || v_req.code, 'OC ' || v_req.purchase_order, v_req.description), ''), p_id
  ) returning id into v_id;

  insert into appointment_helpers (appointment_id, full_name, document)
  select v_id, full_name, dni from request_visitors where request_id = p_id and visitor_type = 'helper';

  insert into appointment_status_history (appointment_id, from_status, to_status, changed_by, note)
  values (v_id, null, 'scheduled', v_profile.id, 'Cupo reservado desde la solicitud ' || v_req.code);

  update appointment_requests set status = 'scheduled', appointment_id = v_id where id = p_id;
  insert into request_events (request_id, actor_id, action) values (p_id, auth.uid(), 'Cupo reservado');
  return v_id;
exception
  when unique_violation then raise exception 'SLOT_TAKEN';
end $$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.appointment_requests enable row level security;
alter table public.request_visitors     enable row level security;
alter table public.request_vehicles     enable row level security;
alter table public.request_documents    enable row level security;
alter table public.request_events       enable row level security;
alter table public.notifications        enable row level security;
alter table public.push_subscriptions   enable row level security;

drop policy if exists requests_select on public.appointment_requests;
create policy requests_select on public.appointment_requests for select to authenticated
  using (public.is_staff() or company_id = public.my_company_id());
drop policy if exists requests_insert on public.appointment_requests;
create policy requests_insert on public.appointment_requests for insert to authenticated
  with check (company_id = public.my_company_id() and created_by = auth.uid() and status = 'draft');
drop policy if exists requests_update on public.appointment_requests;
create policy requests_update on public.appointment_requests for update to authenticated
  using (public.can_edit_request(id)) with check (company_id = public.my_company_id());

drop policy if exists visitors_select on public.request_visitors;
create policy visitors_select on public.request_visitors for select to authenticated using (public.can_view_request(request_id));
drop policy if exists visitors_write on public.request_visitors;
create policy visitors_write on public.request_visitors for all to authenticated
  using (public.can_edit_request(request_id)) with check (public.can_edit_request(request_id));

drop policy if exists vehicles_select on public.request_vehicles;
create policy vehicles_select on public.request_vehicles for select to authenticated using (public.can_view_request(request_id));
drop policy if exists vehicles_write on public.request_vehicles;
create policy vehicles_write on public.request_vehicles for all to authenticated
  using (public.can_edit_request(request_id)) with check (public.can_edit_request(request_id));

drop policy if exists rdocs_select on public.request_documents;
create policy rdocs_select on public.request_documents for select to authenticated using (public.can_view_request(request_id));
drop policy if exists rdocs_insert on public.request_documents;
create policy rdocs_insert on public.request_documents for insert to authenticated
  with check (public.can_edit_request(request_id) and status = 'in_review' and uploaded_by = auth.uid()
              and file_path like (public.my_company_id()::text || '/' || request_id::text || '/%'));
drop policy if exists rdocs_delete on public.request_documents;
create policy rdocs_delete on public.request_documents for delete to authenticated
  using (public.can_edit_request(request_id) and status <> 'approved');

drop policy if exists revents_select on public.request_events;
create policy revents_select on public.request_events for select to authenticated using (public.can_view_request(request_id));

drop policy if exists notif_select on public.notifications;
create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notif_update on public.notifications;
create policy notif_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists push_own on public.push_subscriptions;
create policy push_own on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Permisos (proyectos nuevos de Supabase no los otorgan automáticamente).
-- Columnas de estado / revisión SIN permiso de escritura directa.
-- ---------------------------------------------------------------------------
grant select on public.appointment_requests, public.request_visitors, public.request_vehicles,
  public.request_documents, public.request_events, public.notifications, public.push_subscriptions to authenticated;
grant insert (company_id, created_by, motive, category, cargo_type, unit_type, weight_kg, packages_qty, pallets_qty, purchase_order, description)
  on public.appointment_requests to authenticated;
grant update (motive, category, cargo_type, unit_type, weight_kg, packages_qty, pallets_qty, purchase_order, description)
  on public.appointment_requests to authenticated;
grant insert, update, delete on public.request_visitors, public.request_vehicles to authenticated;
grant insert (request_id, owner_kind, visitor_id, vehicle_id, doc_kind, doc_number, file_path, file_name, file_size, mime_type, uploaded_by)
  on public.request_documents to authenticated;
grant delete on public.request_documents to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant insert, delete on public.push_subscriptions to authenticated;
grant usage on sequence public.request_code_seq to authenticated;
grant all on public.appointment_requests, public.request_visitors, public.request_vehicles, public.request_documents,
  public.request_events, public.notifications, public.push_subscriptions to service_role;
grant usage, select on all sequences in schema public to service_role;

revoke execute on function public.request_missing_items(uuid) from public, anon;
revoke execute on function public.can_edit_request(uuid) from public, anon;
revoke execute on function public.can_view_request(uuid) from public, anon;
revoke execute on function public.submit_request(uuid) from public, anon;
revoke execute on function public.review_request_document(uuid, boolean, text) from public, anon;
revoke execute on function public.finalize_request_review(uuid, boolean, text) from public, anon;
revoke execute on function public.cancel_request(uuid, text) from public, anon;
revoke execute on function public.schedule_request(uuid, uuid, uuid, date) from public, anon;
grant execute on function public.request_missing_items(uuid), public.can_edit_request(uuid), public.can_view_request(uuid),
  public.submit_request(uuid), public.review_request_document(uuid, boolean, text),
  public.finalize_request_review(uuid, boolean, text), public.cancel_request(uuid, text),
  public.schedule_request(uuid, uuid, uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: documentos de solicitudes (PDF / JPG / PNG, máx. 10 MB)
--   Ruta: {company_id}/{request_id}/{uuid}.{ext}
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-docs', 'request-docs', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists rdocs_storage_insert on storage.objects;
create policy rdocs_storage_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'request-docs'
    and (storage.foldername(name))[1] = public.my_company_id()::text
    and public.can_edit_request(((storage.foldername(name))[2])::uuid)
  );
drop policy if exists rdocs_storage_select on storage.objects;
create policy rdocs_storage_select on storage.objects for select to authenticated
  using (
    bucket_id = 'request-docs'
    and (public.is_staff() or (storage.foldername(name))[1] = public.my_company_id()::text)
  );
drop policy if exists rdocs_storage_delete on storage.objects;
create policy rdocs_storage_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'request-docs'
    and owner_id = auth.uid()::text
    and not exists (select 1 from public.request_documents d where d.file_path = name and d.status = 'approved')
  );

-- ---------------------------------------------------------------------------
-- Tiempo real: la campana recibe las notificaciones al instante
-- ---------------------------------------------------------------------------
-- ---------------------------------------------------------------------------
-- Flujo obligatorio: un proveedor solo obtiene cita desde una solicitud aprobada
-- (schedule_request). Las reservas directas quedan para el personal de Vega.
-- ---------------------------------------------------------------------------
create or replace function public.enforce_request_flow()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.request_id is null and not public.is_staff() then
    raise exception 'REQUEST_REQUIRED';
  end if;
  return new;
end $$;
drop trigger if exists trg_appointments_request_flow on public.appointments;
create trigger trg_appointments_request_flow before insert on public.appointments
  for each row execute function public.enforce_request_flow();

do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; when undefined_object then null; end $$;

notify pgrst, 'reload schema';
