-- =============================================================================
-- 0012 · Rol "Seguridad" (portería)
-- El personal de seguridad solo escanea el QR de la cita, ve su información y
-- registra la llegada / salida del vehículo. No ve listados, empresas ni
-- documentos (las políticas RLS existentes no le dan acceso: no es staff ni
-- proveedor). Todo lo que necesita pasa por las funciones de este archivo.
-- Ejecutar DESPUÉS de 0011. Se puede ejecutar más de una vez.
-- =============================================================================

alter type public.user_role add value if not exists 'security';

-- Nota: se compara role::text para poder usar el valor nuevo en la misma ejecución.
create or replace function public.is_gate()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role::text in ('security', 'admin', 'operator') and status = 'active'
  );
$$;
revoke all on function public.is_gate() from public, anon;
grant execute on function public.is_gate() to authenticated;

-- -----------------------------------------------------------------------------
-- Ficha de la cita por código (lo que ve el vigilante al escanear)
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
    'arrived_at', v_app.arrived_at,
    'completed_at', v_app.completed_at,
    'company', jsonb_build_object('name', c.business_name, 'ruc', c.ruc, 'phone', c.phone),
    'request', (
      select jsonb_build_object(
        'code', r.code,
        'cargo_type', r.cargo_type,
        'packages', r.packages_qty,
        'weight', r.weight_kg,
        'docs_total', (select count(*) from public.request_documents x where x.request_id = r.id),
        'docs_ok', (select count(*) from public.request_documents x where x.request_id = r.id and x.status = 'approved')
      )
      from public.appointment_requests r where r.id = v_app.request_id
    ),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('name', p.full_name, 'dni', p.dni, 'type', p.visitor_type) order by p.is_main desc, p.created_at)
      from public.request_visitors p where p.request_id = v_app.request_id
    ), (
      select jsonb_agg(jsonb_build_object('name', h.full_name, 'dni', h.document, 'type', 'helper') order by h.created_at)
      from public.appointment_helpers h where h.appointment_id = v_app.id
    ), '[]'::jsonb)
  ) into v_out
  from public.docks d, public.companies c
  where d.id = v_app.dock_id and c.id = v_app.company_id;

  return v_out;
end $$;
revoke all on function public.gate_lookup(text) from public, anon;
grant execute on function public.gate_lookup(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Llegadas del día (para la pestaña "Hoy" del vigilante)
-- -----------------------------------------------------------------------------
create or replace function public.gate_today()
returns table (code text, status text, start_time time, end_time time, plate text, company text, dock text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_gate() then raise exception 'FORBIDDEN'; end if;
  return query
    select a.code::text, a.status::text, a.start_time, a.end_time, a.vehicle_plate::text, c.business_name::text, coalesce(d.name, d.code)::text
    from public.appointments a
    join public.docks d on d.id = a.dock_id
    join public.companies c on c.id = a.company_id
    where a.slot_date = (now() at time zone 'America/Lima')::date
      and a.status <> 'cancelled'
    order by a.start_time, a.code;
end $$;
revoke all on function public.gate_today() from public, anon;
grant execute on function public.gate_today() to authenticated;

-- -----------------------------------------------------------------------------
-- Registro en portería: llegada (programada → en portería) y salida (→ completada)
-- -----------------------------------------------------------------------------
create or replace function public.gate_register(p_id uuid, p_action text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_app  public.appointments;
  v_next public.appointment_status;
begin
  if not public.is_gate() then raise exception 'FORBIDDEN'; end if;

  select * into v_app from public.appointments where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;

  if p_action = 'arrive' and v_app.status = 'scheduled' then
    v_next := 'arrived';
  elsif p_action = 'exit' and v_app.status in ('arrived', 'unloading') then
    v_next := 'completed';
  else
    raise exception 'INVALID_TRANSITION';
  end if;

  update public.appointments set
    status       = v_next,
    arrived_at   = case when v_next = 'arrived' then now() else arrived_at end,
    completed_at = case when v_next = 'completed' then now() else completed_at end
  where id = p_id;

  insert into public.appointment_status_history (appointment_id, from_status, to_status, changed_by, note)
  values (p_id, v_app.status, v_next, auth.uid(), case when v_next = 'arrived' then 'Ingreso registrado en portería' else 'Salida registrada en portería' end);

  return v_next::text;
end $$;
revoke all on function public.gate_register(uuid, text) from public, anon;
grant execute on function public.gate_register(uuid, text) to authenticated;
