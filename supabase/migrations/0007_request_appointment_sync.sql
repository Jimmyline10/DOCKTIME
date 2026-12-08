-- Vega Connect · 0007
-- Si se cancela (o se marca "no se presentó") una cita que vino de una solicitud,
-- la solicitud vuelve a "Aprobada" para que el proveedor elija otro cupo.

create or replace function public.sync_request_on_appointment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.request_id is not null
     and new.status in ('cancelled', 'no_show')
     and old.status is distinct from new.status then
    update appointment_requests
       set status = 'approved', appointment_id = null
     where id = new.request_id and appointment_id = new.id and status = 'scheduled';
    if found then
      insert into request_events (request_id, actor_id, action, note)
      values (new.request_id, auth.uid(),
              case when new.status = 'cancelled' then 'Cita cancelada' else 'Proveedor no se presentó' end,
              'La solicitud sigue aprobada: puede elegir un nuevo cupo.');
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_appointments_sync_request on public.appointments;
create trigger trg_appointments_sync_request after update of status on public.appointments
  for each row execute function public.sync_request_on_appointment();

-- Corrige solicitudes que ya quedaron con una cita cancelada.
update public.appointment_requests r
   set status = 'approved', appointment_id = null
  from public.appointments a
 where a.id = r.appointment_id
   and r.status = 'scheduled'
   and a.status in ('cancelled', 'no_show');

notify pgrst, 'reload schema';
