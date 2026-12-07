-- Datos iniciales de operación (ejecutar después de 0001_init.sql)
insert into public.settings (id) values (1) on conflict (id) do nothing;

insert into public.docks (code, name, description, sort_order) values
  ('E1', 'Espacio 1', 'Andén principal', 1),
  ('E2', 'Espacio 2', 'Andén principal', 2),
  ('E3', 'Espacio 3', 'Andén secundario', 3),
  ('E4', 'Espacio 4', 'Andén secundario', 4)
on conflict (code) do nothing;

insert into public.time_slots (start_time, end_time) values
  ('06:00', '08:00'), ('08:00', '10:00'), ('10:00', '12:00'),
  ('12:00', '14:00'), ('14:00', '16:00'), ('16:00', '18:00')
on conflict do nothing;

insert into public.categories (name) values
  ('ABARROTES'), ('BEBIDAS'), ('LIMPIEZA'), ('CUIDADO PERSONAL'), ('PERECIBLES'),
  ('CONGELADOS'), ('BAZAR'), ('ELECTRO'), ('TEXTIL')
on conflict (name) do nothing;

-- Promover al administrador (reemplace el correo por el suyo, luego de registrarse):
-- update public.profiles set role = 'admin', status = 'active' where email = 'tu-correo@dominio.com';
