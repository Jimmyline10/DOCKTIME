-- =============================================================================
-- DockTime · 0004 · Permisos para el rol de servidor (service_role)
-- En proyectos nuevos de Supabase las tablas no se exponen automáticamente a la API.
-- service_role solo se usa desde el servidor (crear usuarios internos y la API de
-- integración con ProviControl). Nunca llega al navegador.
-- =============================================================================
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;

notify pgrst, 'reload schema';
