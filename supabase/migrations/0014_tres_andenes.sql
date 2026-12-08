-- =============================================================================
-- 0014 · Agenda con 3 espacios por horario
-- Desactiva el 4.° andén (el de mayor orden). No se borra: su historial queda
-- intacto y puede reactivarse desde Configuración → Andenes.
-- Si ese andén tiene citas futuras vigentes, NO se desactiva y se avisa.
-- Se puede ejecutar más de una vez.
-- =============================================================================
do $$
declare
  v_dock   public.docks;
  v_active int;
  v_future int;
begin
  select count(*) into v_active from public.docks where is_active;
  if v_active <= 3 then
    raise notice 'Ya hay % andén(es) activo(s); no se cambia nada.', v_active;
    return;
  end if;

  -- Desactiva los andenes sobrantes, empezando por el último.
  for v_dock in
    select * from public.docks where is_active order by sort_order desc, code desc limit v_active - 3
  loop
    select count(*) into v_future
    from public.appointments a
    where a.dock_id = v_dock.id
      and a.slot_date >= (now() at time zone 'America/Lima')::date
      and a.status in ('scheduled', 'arrived', 'unloading');

    if v_future > 0 then
      raise notice 'El andén % (%) tiene % cita(s) futura(s); reprográmelas y vuelva a ejecutar.', v_dock.code, v_dock.name, v_future;
    else
      update public.docks set is_active = false where id = v_dock.id;
      raise notice 'Andén % (%) desactivado.', v_dock.code, v_dock.name;
    end if;
  end loop;
end $$;

select code, name, is_active from public.docks order by sort_order, code;
