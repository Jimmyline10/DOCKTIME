-- =============================================================================
-- 0011 · Conductor automático en vehículos
-- Los vehículos ya registrados sin conductor toman el conductor de la solicitud
-- (el principal primero). Desde ahora la aplicación lo asigna sola.
-- Se puede ejecutar más de una vez.
-- =============================================================================

update public.request_vehicles v
set driver_id = (
  select rv.id
  from public.request_visitors rv
  where rv.request_id = v.request_id and rv.visitor_type = 'driver'
  order by rv.is_main desc, rv.created_at
  limit 1
)
where v.driver_id is null
  and v.vehicle_kind = 'vehiculo'
  and exists (select 1 from public.request_visitors rv where rv.request_id = v.request_id and rv.visitor_type = 'driver');
