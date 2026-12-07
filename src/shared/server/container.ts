import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import { createSupabaseAdminClient } from "@/shared/lib/supabase/admin";
import { AuthService } from "@/modules/auth/application/auth.service";
import { SupabaseAuthGateway } from "@/modules/auth/infrastructure/supabase-auth.gateway";
import { SupabaseSessionReader } from "@/modules/auth/infrastructure/supabase-session.reader";
import { AppointmentService } from "@/modules/appointments/application/appointment.service";
import {
  SupabaseAppointmentRepository,
  SupabaseAvailabilityReader,
  SupabaseDocumentStorage,
  SupabaseSlotBlockWriter,
} from "@/modules/appointments/infrastructure/supabase-appointment.repository";
import { CatalogService } from "@/modules/catalog/application/catalog.service";
import { SupabaseCatalogRepository } from "@/modules/catalog/infrastructure/supabase-catalog.repository";
import { CompanyService } from "@/modules/companies/application/company.service";
import { SupabaseCompanyRepository } from "@/modules/companies/infrastructure/supabase-company.repository";
import { UserService } from "@/modules/users/application/user.service";
import {
  SupabaseUserProvisioner,
  SupabaseUserRepository,
} from "@/modules/users/infrastructure/supabase-user.repository";

/**
 * Composition Root: único lugar donde se conectan implementaciones concretas
 * con los casos de uso (Inversión de Dependencias). Se memoiza por request.
 */
export const getContainer = cache(async () => {
  const sb = await createSupabaseServerClient();

  const appointmentsRepo = new SupabaseAppointmentRepository(sb);
  const catalogRepo = new SupabaseCatalogRepository(sb);
  const authGateway = new SupabaseAuthGateway(sb);

  return {
    session: new SupabaseSessionReader(sb),
    auth: new AuthService(authGateway, authGateway),
    appointments: new AppointmentService(
      appointmentsRepo,
      appointmentsRepo,
      new SupabaseAvailabilityReader(sb),
      new SupabaseSlotBlockWriter(sb),
      new SupabaseDocumentStorage(sb),
    ),
    catalog: new CatalogService(catalogRepo, catalogRepo),
    companies: new CompanyService(new SupabaseCompanyRepository(sb)),
    users: new UserService(new SupabaseUserRepository(sb), new SupabaseUserProvisioner(createSupabaseAdminClient())),
  };
});

export type Container = Awaited<ReturnType<typeof getContainer>>;
