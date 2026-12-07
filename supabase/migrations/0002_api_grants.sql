-- =============================================================================
-- DockTime · 0002 · Permisos de tabla para la Data API (PostgREST)
-- -----------------------------------------------------------------------------
-- Los proyectos recientes de Supabase NO otorgan privilegios automáticos a los
-- roles `anon`/`authenticated` sobre las tablas creadas por SQL. Sin estos GRANT
-- toda lectura devuelve "permission denied for table ..." y la app entra en un
-- bucle /panel ⇄ /login. RLS (0001) sigue filtrando QUÉ filas ve cada usuario;
-- aquí solo se habilitan las operaciones que la app realmente usa.
-- Idempotente: puede ejecutarse más de una vez.
-- =============================================================================

grant usage on schema public to anon, authenticated;

-- Lectura (las políticas RLS restringen filas por rol/empresa)
grant select on
  public.companies,
  public.profiles,
  public.docks,
  public.time_slots,
  public.categories,
  public.settings,
  public.slot_blocks,
  public.appointments,
  public.appointment_helpers,
  public.appointment_documents,
  public.appointment_status_history
to authenticated;

-- Escritura directa permitida por RLS solo a administradores / personal interno
grant update on public.companies, public.profiles, public.settings to authenticated;
grant insert, update on public.docks, public.time_slots, public.categories to authenticated;
grant insert, delete on public.slot_blocks to authenticated;

-- Citas, estibadores, documentos e historial se escriben SOLO vía RPC (security definer).

-- Funciones auxiliares usadas dentro de las políticas RLS
grant execute on function public.is_staff(), public.is_admin(), public.my_company_id() to authenticated;

-- Secuencias (historial bigserial) por si se inserta desde funciones del invocador
grant usage, select on all sequences in schema public to authenticated;

-- Recargar el esquema expuesto por la API
notify pgrst, 'reload schema';
