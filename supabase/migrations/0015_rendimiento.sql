-- =============================================================================
-- 0015 · Rendimiento de consultas
-- 1) Políticas RLS: las funciones de sesión (is_staff, is_admin, my_company_id,
--    auth.uid) se envuelven en (select ...) para que Postgres las calcule UNA vez
--    por consulta y no una vez por fila. Las reglas de acceso NO cambian.
-- 2) Índices que faltaban para búsquedas frecuentes.
-- Se puede ejecutar más de una vez.
-- =============================================================================

alter policy companies_select on public.companies
  using ((select public.is_staff()) or id = (select public.my_company_id()));

alter policy companies_update on public.companies
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

alter policy profiles_select on public.profiles
  using (id = (select auth.uid()) or (select public.is_staff()));

alter policy profiles_update on public.profiles
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

alter policy docks_write on public.docks
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

alter policy slots_write on public.time_slots
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

alter policy categories_write on public.categories
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

alter policy settings_write on public.settings
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

alter policy blocks_staff on public.slot_blocks
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

alter policy appointments_select on public.appointments
  using ((select public.is_staff()) or company_id = (select public.my_company_id()));

alter policy helpers_select on public.appointment_helpers
  using (exists ( select 1 from public.appointments a where a.id = appointment_id and ((select public.is_staff()) or a.company_id = (select public.my_company_id())) ));

alter policy documents_select on public.appointment_documents
  using (exists ( select 1 from public.appointments a where a.id = appointment_id and ((select public.is_staff()) or a.company_id = (select public.my_company_id())) ));

alter policy history_select on public.appointment_status_history
  using (exists ( select 1 from public.appointments a where a.id = appointment_id and ((select public.is_staff()) or a.company_id = (select public.my_company_id())) ));

alter policy requests_select on public.appointment_requests
  using ((select public.is_staff()) or company_id = (select public.my_company_id()));

alter policy requests_insert on public.appointment_requests
  with check (company_id = (select public.my_company_id()) and created_by = (select auth.uid()) and status = 'draft');

alter policy requests_update on public.appointment_requests
  using (public.can_edit_request(id))
  with check (company_id = (select public.my_company_id()));

alter policy rdocs_insert on public.request_documents
  with check (public.can_edit_request(request_id) and status = 'in_review' and uploaded_by = (select auth.uid()) and file_path like ((select public.my_company_id())::text || '/' || request_id::text || '/%'));

alter policy notif_select on public.notifications
  using (user_id = (select auth.uid()));

alter policy notif_update on public.notifications
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter policy push_own on public.push_subscriptions
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));


-- Índices --------------------------------------------------------------------
create index if not exists idx_appointments_request on public.appointments (request_id);
create index if not exists idx_appointments_status_date on public.appointments (status, slot_date);
create index if not exists idx_request_docs_file_path on public.request_documents (file_path);
create index if not exists idx_appointment_docs_file_path on public.appointment_documents (file_path);
create index if not exists idx_notifications_unread on public.notifications (user_id) where read_at is null;

analyze public.appointments, public.appointment_requests, public.request_documents, public.request_visitors, public.request_vehicles, public.notifications;
