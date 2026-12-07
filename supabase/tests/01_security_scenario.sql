-- Escenario de seguridad: RLS, reservas, doble reserva, estados. Ejecutar tras shim + migración + seed.
\set ON_ERROR_STOP 0
-- Usuarios
insert into auth.users (id, email, raw_user_meta_data) values
 ('aaaaaaaa-0000-4000-8000-000000000001','a@acme.com','{"ruc":"20111111111","business_name":"acme sac","full_name":"Ana A","role":"admin"}'),
 ('bbbbbbbb-0000-4000-8000-000000000002','b@beta.com','{"ruc":"20222222222","business_name":"beta sa","full_name":"Beto B"}'),
 ('cccccccc-0000-4000-8000-000000000003','c@acme.com','{"ruc":"20111111111","business_name":"impostor","full_name":"Carlos C"}'),
 ('dddddddd-0000-4000-8000-000000000004','admin@dc.com','{"full_name":"Admin"}');
update profiles set role='admin' where email='admin@dc.com';
select email, role, status, (select business_name from companies c where c.id=company_id) company from profiles order by email;

create temp table ctx as
select (select id from docks where code='E2') dock,
       (select id from time_slots where start_time='08:00') slot,
       (select d::date from generate_series(current_date+3, current_date+10, '1 day') d where extract(isodow from d) between 1 and 5 limit 1) dt;
grant select on ctx to authenticated;

-- ===== Proveedor A reserva
set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
select 'A books' t, book_appointment(dock, slot, dt, 'abc-123', 'Juan Perez', '', 10, 'ABARROTES', '',
  '[{"full_name":"Estiba Uno"}]',
  format('[{"doc_type":"invoice","doc_number":"F001-1","file_path":"%s/x/1.pdf","file_name":"1.pdf","file_size":10},{"doc_type":"guide","doc_number":"T001-1","file_path":"%s/x/2.pdf","file_name":"2.pdf","file_size":10}]', my_company_id(), my_company_id())::jsonb) is not null as ok from ctx;
select 'A sees' t, state, appointment_id is not null has_id from get_availability((select dt from ctx),(select dt from ctx)) g, ctx where g.dock_id=ctx.dock and g.time_slot_id=ctx.slot;
select 'A appointments' t, count(*) from appointments;
-- A intenta escalar privilegios
update profiles set role='admin' where id=auth.uid();
select 'A role after update attempt' t, role from profiles where id=auth.uid();
-- A sin documentos
select 'A no docs' t, book_appointment(dock, (select id from time_slots where start_time='10:00'), dt, 'abc-123', 'Juan Perez', '', 10, 'X', '', '[{"full_name":"E"}]', '[]') from ctx;
-- A usa ruta de otra empresa
select 'A foreign path' t, book_appointment(dock, (select id from time_slots where start_time='10:00'), dt, 'abc-123', 'Juan Perez', '', 10, 'X', '', '[{"full_name":"E"}]',
 '[{"doc_type":"invoice","doc_number":"F1","file_path":"otra/1.pdf","file_name":"a","file_size":1},{"doc_type":"guide","doc_number":"G1","file_path":"otra/2.pdf","file_name":"b","file_size":1}]') from ctx;
-- A reserva en el pasado
select 'A past' t, book_appointment(dock, slot, current_date - 1, 'abc-123', 'Juan Perez', '', 10, 'X', '', '[]', '[]') from ctx;
reset role;

-- ===== Proveedor B
set role authenticated; set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';
select 'B sees' t, state, appointment_id from get_availability((select dt from ctx),(select dt from ctx)) g, ctx where g.dock_id=ctx.dock and g.time_slot_id=ctx.slot;
select 'B appointments (expect 0)' t, count(*) from appointments;
select 'B documents (expect 0)' t, count(*) from appointment_documents;
select 'B companies (expect 1)' t, count(*) from companies;
select 'B profiles (expect 1)' t, count(*) from profiles;
select 'B double booking' t, book_appointment(dock, slot, dt, 'xyz-999', 'Pedro', '', 5, 'X', '', '[{"full_name":"E"}]',
 format('[{"doc_type":"invoice","doc_number":"F1","file_path":"%s/1.pdf","file_name":"a","file_size":1},{"doc_type":"guide","doc_number":"G1","file_path":"%s/2.pdf","file_name":"b","file_size":1}]', my_company_id(), my_company_id())::jsonb) from ctx;
select 'B forces company_id (ignored)' t, (select company_id from appointments where id = book_appointment(dock, (select id from time_slots where start_time='12:00'), dt, 'xyz-999', 'Pedro', '', 5, 'X', '', '[{"full_name":"E"}]',
 format('[{"doc_type":"invoice","doc_number":"F2","file_path":"%s/3.pdf","file_name":"a","file_size":1},{"doc_type":"guide","doc_number":"G2","file_path":"%s/4.pdf","file_name":"b","file_size":1}]', my_company_id(), my_company_id())::jsonb,
 (select id from companies where ruc='20111111111'))) = my_company_id() as own_company from ctx;
insert into storage.objects (bucket_id, name, owner_id) select 'appointment-docs', (select id from companies where ruc='20111111111')::text || '/hack.pdf', auth.uid()::text;
select 'B change status' t, change_appointment_status((select id from appointments limit 1), 'arrived');
reset role;

-- ===== Usuario C pendiente
set role authenticated; set request.jwt.claim.sub = 'cccccccc-0000-4000-8000-000000000003';
select 'C pending books' t, book_appointment(dock, (select id from time_slots where start_time='14:00'), dt, 'abc-123', 'Juan', '', 1, 'X', '', '[]', '[]') from ctx;
reset role;

-- ===== Admin
set role authenticated; set request.jwt.claim.sub = 'dddddddd-0000-4000-8000-000000000004';
select 'Admin sees appointments' t, count(*) from appointments;
select 'Admin sees' t, state, appointment_id is not null from get_availability((select dt from ctx),(select dt from ctx)) g, ctx where g.dock_id=ctx.dock and g.time_slot_id=ctx.slot;
select 'Admin arrived' t, change_appointment_status((select a.id from appointments a join companies c on c.id=a.company_id where c.ruc='20111111111'), 'arrived', null);
select 'Admin invalid back' t, change_appointment_status((select a.id from appointments a join companies c on c.id=a.company_id where c.ruc='20111111111'), 'scheduled', null);
insert into slot_blocks (block_date, reason) select dt, 'Inventario' from ctx;
select 'Admin blocked count' t, count(*) filter (where state='blocked') blocked, count(*) filter (where state in ('taken','mine')) used from get_availability((select dt from ctx),(select dt from ctx));
select 'history' t, a.code, h.from_status, h.to_status from appointment_status_history h join appointments a on a.id=h.appointment_id order by h.id;
reset role;
