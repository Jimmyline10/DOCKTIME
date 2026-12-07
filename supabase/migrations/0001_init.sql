-- =============================================================================
-- DOCKTIME · Esquema inicial
-- Sistema de gestión de citas de recepción para proveedores (empresas).
--
-- Principios:
--   * Toda escritura sensible pasa por funciones RPC transaccionales (SECURITY
--     DEFINER) que validan rol, estado de la cuenta y reglas de negocio.
--   * Row Level Security en TODAS las tablas: un proveedor solo ve los datos
--     de su empresa. La disponibilidad se expone mediante una función que NO
--     revela qué proveedor ocupa cada espacio.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.user_role          as enum ('admin', 'operator', 'supplier');
create type public.account_status     as enum ('pending', 'active', 'suspended');
create type public.appointment_status as enum ('scheduled', 'arrived', 'unloading', 'completed', 'no_show', 'cancelled');
create type public.document_type      as enum ('invoice', 'guide');

-- -----------------------------------------------------------------------------
-- Utilidades
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- -----------------------------------------------------------------------------
-- Empresas (proveedores)
-- -----------------------------------------------------------------------------
create table public.companies (
  id            uuid primary key default gen_random_uuid(),
  ruc           varchar(11) not null unique check (ruc ~ '^[0-9]{11}$'),
  business_name text not null check (char_length(business_name) between 2 and 200),
  trade_name    text,
  address       text,
  phone         text,
  status        public.account_status not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger trg_companies_updated before update on public.companies
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Perfiles de usuario (1:1 con auth.users)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  company_id uuid references public.companies (id) on delete set null,
  full_name  text not null,
  email      text not null,
  phone      text,
  position   text,
  role       public.user_role not null default 'supplier',
  status     public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_profiles_company on public.profiles (company_id);
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Catálogos de operación
-- -----------------------------------------------------------------------------
create table public.docks (
  id          uuid primary key default gen_random_uuid(),
  code        varchar(10) not null unique,
  name        text not null,
  description text,
  is_active   boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table public.time_slots (
  id         uuid primary key default gen_random_uuid(),
  start_time time not null,
  end_time   time not null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  constraint chk_slot_range check (end_time > start_time),
  constraint uq_slot unique (start_time, end_time)
);

create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.settings (
  id                 smallint primary key default 1 check (id = 1),
  timezone           text not null default 'America/Lima',
  working_days       smallint[] not null default '{1,2,3,4,5,6}', -- ISO: 1=Lunes … 7=Domingo
  min_hours_ahead    int not null default 2  check (min_hours_ahead between 0 and 168),
  max_days_ahead     int not null default 30 check (max_days_ahead between 1 and 180),
  cancel_hours_ahead int not null default 12 check (cancel_hours_ahead between 0 and 168),
  max_file_mb        int not null default 10 check (max_file_mb between 1 and 50),
  updated_at         timestamptz not null default now()
);
create trigger trg_settings_updated before update on public.settings
  for each row execute function public.set_updated_at();

create table public.slot_blocks (
  id           uuid primary key default gen_random_uuid(),
  block_date   date not null,
  time_slot_id uuid references public.time_slots (id) on delete cascade, -- null = todo el día
  dock_id      uuid references public.docks (id) on delete cascade,      -- null = todos los espacios
  reason       text,
  created_by   uuid references public.profiles (id),
  created_at   timestamptz not null default now()
);
create index idx_slot_blocks_date on public.slot_blocks (block_date);

-- -----------------------------------------------------------------------------
-- Citas
-- -----------------------------------------------------------------------------
create sequence public.appointment_code_seq;

create table public.appointments (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique
                  default ('CT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.appointment_code_seq')::text, 6, '0')),
  company_id      uuid not null references public.companies (id),
  created_by      uuid not null references public.profiles (id),
  dock_id         uuid not null references public.docks (id),
  time_slot_id    uuid not null references public.time_slots (id),
  slot_date       date not null,
  start_time      time not null,
  end_time        time not null,
  status          public.appointment_status not null default 'scheduled',
  vehicle_plate   varchar(10) not null,
  driver_name     text not null,
  driver_document varchar(15),
  pallets_qty     int check (pallets_qty between 0 and 999),
  category        text,
  notes           text,
  cancel_reason   text,
  arrived_at      timestamptz,
  completed_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
-- Evita la doble reserva incluso ante concurrencia.
create unique index uq_appointment_slot
  on public.appointments (dock_id, slot_date, time_slot_id)
  where status <> 'cancelled';
create index idx_appointments_company_date on public.appointments (company_id, slot_date);
create index idx_appointments_date on public.appointments (slot_date);
create trigger trg_appointments_updated before update on public.appointments
  for each row execute function public.set_updated_at();

create table public.appointment_helpers (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  full_name      text not null,
  document       varchar(15),
  created_at     timestamptz not null default now()
);
create index idx_helpers_appointment on public.appointment_helpers (appointment_id);

create table public.appointment_documents (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  doc_type       public.document_type not null,
  doc_number     varchar(30) not null,
  file_path      text not null unique,
  file_name      text not null,
  file_size      int,
  uploaded_by    uuid references public.profiles (id),
  created_at     timestamptz not null default now()
);
create index idx_documents_appointment on public.appointment_documents (appointment_id);

create table public.appointment_status_history (
  id             bigserial primary key,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  from_status    public.appointment_status,
  to_status      public.appointment_status not null,
  changed_by     uuid references public.profiles (id),
  note           text,
  created_at     timestamptz not null default now()
);
create index idx_history_appointment on public.appointment_status_history (appointment_id);

-- -----------------------------------------------------------------------------
-- Funciones de contexto de seguridad
-- -----------------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'operator') and status = 'active'
  );
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

create or replace function public.my_company_id()
returns uuid language sql stable security definer set search_path = public as $$
  select company_id from public.profiles where id = auth.uid();
$$;

-- -----------------------------------------------------------------------------
-- Alta automática de perfil + empresa al registrarse
--   * El rol SIEMPRE es 'supplier' (los metadatos no pueden elevar privilegios).
--   * Si el RUC ya existe, el usuario queda 'pending' hasta que un
--     administrador lo apruebe (evita suplantar a otra empresa).
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_meta    jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_ruc     text  := nullif(trim(v_meta ->> 'ruc'), '');
  v_company uuid;
  v_status  public.account_status := 'active';
begin
  if v_ruc is not null then
    select id into v_company from public.companies where ruc = v_ruc;
    if v_company is null then
      insert into public.companies (ruc, business_name, trade_name, address, phone)
      values (
        v_ruc,
        upper(coalesce(nullif(trim(v_meta ->> 'business_name'), ''), 'EMPRESA ' || v_ruc)),
        nullif(trim(v_meta ->> 'trade_name'), ''),
        nullif(trim(v_meta ->> 'address'), ''),
        nullif(trim(v_meta ->> 'company_phone'), '')
      )
      returning id into v_company;
    else
      v_status := 'pending';
    end if;
  end if;

  insert into public.profiles (id, company_id, full_name, email, phone, position, role, status)
  values (
    new.id,
    v_company,
    coalesce(nullif(trim(v_meta ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(trim(v_meta ->> 'phone'), ''),
    nullif(trim(v_meta ->> 'position'), ''),
    'supplier',
    v_status
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- RPC: disponibilidad (sin revelar qué proveedor ocupa el espacio)
-- -----------------------------------------------------------------------------
create or replace function public.get_availability(p_from date, p_to date)
returns table (
  slot_date      date,
  time_slot_id   uuid,
  dock_id        uuid,
  state          text,      -- free | taken | mine | blocked | past
  appointment_id uuid,      -- solo si es propia o si el usuario es staff
  block_id       uuid       -- solo para staff
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_staff   boolean := public.is_staff();
  v_company uuid    := public.my_company_id();
  s         public.settings;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if p_to < p_from or p_to - p_from > 42 then
    raise exception 'INVALID_RANGE';
  end if;
  select * into s from public.settings where id = 1;

  return query
  select
    g.day::date,
    ts.id,
    dk.id,
    case
      when a.id is not null and a.company_id = v_company then 'mine'
      when a.id is not null then 'taken'
      when b.id is not null then 'blocked'
      when ((g.day::date + ts.start_time) at time zone s.timezone) < now() + make_interval(hours => s.min_hours_ahead) then 'past'
      when g.day::date > (now() at time zone s.timezone)::date + s.max_days_ahead then 'past'
      else 'free'
    end,
    case when a.id is not null and (v_staff or a.company_id = v_company) then a.id end,
    case when v_staff then b.id end
  from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') as g(day)
  cross join public.time_slots ts
  cross join public.docks dk
  left join public.appointments a
         on a.dock_id = dk.id and a.slot_date = g.day::date and a.time_slot_id = ts.id and a.status <> 'cancelled'
  left join lateral (
    select sb.id from public.slot_blocks sb
    where sb.block_date = g.day::date
      and (sb.dock_id is null or sb.dock_id = dk.id)
      and (sb.time_slot_id is null or sb.time_slot_id = ts.id)
    limit 1
  ) b on true
  where ts.is_active and dk.is_active
    and extract(isodow from g.day)::smallint = any (s.working_days);
end $$;

-- -----------------------------------------------------------------------------
-- RPC: reservar cita (transaccional)
-- -----------------------------------------------------------------------------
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
  p_company_id      uuid default null -- solo staff: reservar a nombre de una empresa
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
  if coalesce(char_length(trim(p_driver_name)), 0) < 3 then
    raise exception 'INVALID_DRIVER';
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
  -- Los archivos deben estar en la carpeta de la empresa.
  for v_doc in select * from jsonb_array_elements(coalesce(p_documents, '[]'::jsonb)) loop
    if (v_doc ->> 'file_path') is null or (v_doc ->> 'file_path') not like v_company.id::text || '/%' then
      raise exception 'INVALID_DOCUMENT_PATH';
    end if;
  end loop;

  insert into public.appointments (
    company_id, created_by, dock_id, time_slot_id, slot_date, start_time, end_time,
    vehicle_plate, driver_name, driver_document, pallets_qty, category, notes
  ) values (
    v_company.id, v_profile.id, p_dock_id, p_time_slot_id, p_slot_date, v_slot.start_time, v_slot.end_time,
    upper(trim(p_vehicle_plate)), trim(p_driver_name), nullif(trim(p_driver_document), ''),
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

-- -----------------------------------------------------------------------------
-- RPC: cambio de estado (staff) con máquina de estados
-- -----------------------------------------------------------------------------
create or replace function public.change_appointment_status(
  p_id     uuid,
  p_status public.appointment_status,
  p_note   text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_app public.appointments;
  v_ok  boolean;
begin
  if not public.is_staff() then raise exception 'FORBIDDEN'; end if;

  select * into v_app from public.appointments where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;

  v_ok := case v_app.status
    when 'scheduled' then p_status in ('arrived', 'no_show', 'cancelled')
    when 'arrived'   then p_status in ('unloading', 'completed', 'cancelled')
    when 'unloading' then p_status in ('completed')
    else false
  end;
  if not v_ok then raise exception 'INVALID_TRANSITION'; end if;

  update public.appointments set
    status        = p_status,
    arrived_at    = case when p_status = 'arrived' then now() else arrived_at end,
    completed_at  = case when p_status = 'completed' then now() else completed_at end,
    cancel_reason = case when p_status = 'cancelled' then nullif(trim(p_note), '') else cancel_reason end
  where id = p_id;

  insert into public.appointment_status_history (appointment_id, from_status, to_status, changed_by, note)
  values (p_id, v_app.status, p_status, auth.uid(), nullif(trim(p_note), ''));
end $$;

-- -----------------------------------------------------------------------------
-- RPC: cancelación por parte del proveedor
-- -----------------------------------------------------------------------------
create or replace function public.cancel_my_appointment(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_app public.appointments;
  v_set public.settings;
begin
  select * into v_app from public.appointments where id = p_id for update;
  if not found or v_app.company_id is distinct from public.my_company_id() then
    raise exception 'NOT_FOUND';
  end if;
  if v_app.status <> 'scheduled' then raise exception 'INVALID_TRANSITION'; end if;
  if coalesce(char_length(trim(p_reason)), 0) < 5 then raise exception 'REASON_REQUIRED'; end if;

  select * into v_set from public.settings where id = 1;
  if ((v_app.slot_date + v_app.start_time) at time zone v_set.timezone)
       < now() + make_interval(hours => v_set.cancel_hours_ahead) then
    raise exception 'CANCEL_TOO_LATE';
  end if;

  update public.appointments set status = 'cancelled', cancel_reason = trim(p_reason) where id = p_id;
  insert into public.appointment_status_history (appointment_id, from_status, to_status, changed_by, note)
  values (p_id, 'scheduled', 'cancelled', auth.uid(), trim(p_reason));
end $$;

-- -----------------------------------------------------------------------------
-- RPC: actualizar mi perfil (sin poder tocar rol/estado/empresa)
-- -----------------------------------------------------------------------------
create or replace function public.update_my_profile(p_full_name text, p_phone text, p_position text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(char_length(trim(p_full_name)), 0) < 3 then raise exception 'INVALID_NAME'; end if;
  update public.profiles
     set full_name = trim(p_full_name),
         phone     = nullif(trim(p_phone), ''),
         position  = nullif(trim(p_position), '')
   where id = auth.uid();
end $$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.companies                  enable row level security;
alter table public.profiles                   enable row level security;
alter table public.docks                      enable row level security;
alter table public.time_slots                 enable row level security;
alter table public.categories                 enable row level security;
alter table public.settings                   enable row level security;
alter table public.slot_blocks                enable row level security;
alter table public.appointments               enable row level security;
alter table public.appointment_helpers        enable row level security;
alter table public.appointment_documents      enable row level security;
alter table public.appointment_status_history enable row level security;

-- Empresas
create policy companies_select on public.companies for select to authenticated
  using (public.is_staff() or id = public.my_company_id());
create policy companies_update on public.companies for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Perfiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy profiles_update on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Catálogos: lectura para autenticados, escritura solo admin
create policy docks_read on public.docks for select to authenticated using (true);
create policy docks_write on public.docks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy slots_read on public.time_slots for select to authenticated using (true);
create policy slots_write on public.time_slots for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy categories_read on public.categories for select to authenticated using (true);
create policy categories_write on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy settings_read on public.settings for select to authenticated using (true);
create policy settings_write on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Bloqueos: solo staff
create policy blocks_staff on public.slot_blocks for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Citas y detalle: staff ve todo, proveedor solo lo suyo. Sin escritura directa (solo RPC).
create policy appointments_select on public.appointments for select to authenticated
  using (public.is_staff() or company_id = public.my_company_id());

create policy helpers_select on public.appointment_helpers for select to authenticated
  using (exists (
    select 1 from public.appointments a
    where a.id = appointment_id and (public.is_staff() or a.company_id = public.my_company_id())
  ));

create policy documents_select on public.appointment_documents for select to authenticated
  using (exists (
    select 1 from public.appointments a
    where a.id = appointment_id and (public.is_staff() or a.company_id = public.my_company_id())
  ));

create policy history_select on public.appointment_status_history for select to authenticated
  using (exists (
    select 1 from public.appointments a
    where a.id = appointment_id and (public.is_staff() or a.company_id = public.my_company_id())
  ));

-- Permisos de ejecución de RPC
revoke execute on function public.get_availability(date, date) from public, anon;
revoke execute on function public.book_appointment(uuid, uuid, date, text, text, text, int, text, text, jsonb, jsonb, uuid) from public, anon;
revoke execute on function public.change_appointment_status(uuid, public.appointment_status, text) from public, anon;
revoke execute on function public.cancel_my_appointment(uuid, text) from public, anon;
revoke execute on function public.update_my_profile(text, text, text) from public, anon;
grant execute on function public.get_availability(date, date) to authenticated;
grant execute on function public.book_appointment(uuid, uuid, date, text, text, text, int, text, text, jsonb, jsonb, uuid) to authenticated;
grant execute on function public.change_appointment_status(uuid, public.appointment_status, text) to authenticated;
grant execute on function public.cancel_my_appointment(uuid, text) to authenticated;
grant execute on function public.update_my_profile(text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Storage: documentos (PDF) privados, organizados por empresa
--   Ruta: {company_id}/{yyyy-mm}/{uuid}.pdf
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('appointment-docs', 'appointment-docs', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;

create policy docs_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'appointment-docs'
    and (public.is_staff() or (storage.foldername(name))[1] = public.my_company_id()::text)
  );

create policy docs_select on storage.objects for select to authenticated
  using (
    bucket_id = 'appointment-docs'
    and (public.is_staff() or (storage.foldername(name))[1] = public.my_company_id()::text)
  );

-- Solo se puede borrar un archivo propio que aún no está asociado a una cita
-- (limpieza cuando falla una reserva).
create policy docs_delete_orphan on storage.objects for delete to authenticated
  using (
    bucket_id = 'appointment-docs'
    and owner_id = auth.uid()::text
    and not exists (select 1 from public.appointment_documents d where d.file_path = name)
  );
