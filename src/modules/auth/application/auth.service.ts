import { fail, ok, zodFieldErrors, type Result } from "@/shared/lib/result";
import { toUserMessage } from "@/shared/lib/errors";
import {
  changePasswordSchema,
  loginSchema,
  profileSchema,
  recoverRequestSchema,
  registerSchema,
  resetPasswordSchema,
} from "../domain/schemas";
import type { AuthGateway, ProfileWriter } from "./ports";

/** Casos de uso de identidad y acceso. */
export class AuthService {
  constructor(
    private readonly gateway: AuthGateway,
    private readonly profiles: ProfileWriter,
  ) {}

  async signIn(raw: unknown): Promise<Result> {
    const parsed = loginSchema.safeParse(raw);
    if (!parsed.success) return fail("Revise los datos ingresados", zodFieldErrors(parsed.error.issues));
    const { error } = await this.gateway.signIn(parsed.data.email, parsed.data.password);
    return error ? fail(toUserMessage(error)) : ok(undefined);
  }

  async register(raw: unknown, redirectTo: string): Promise<Result<{ needsConfirmation: boolean }>> {
    const parsed = registerSchema.safeParse(raw);
    if (!parsed.success) return fail("Revise los datos ingresados", zodFieldErrors(parsed.error.issues));
    const { error, hasSession } = await this.gateway.signUp(parsed.data, redirectTo);
    if (error) return fail(toUserMessage(error, "No se pudo completar el registro."));
    return ok({ needsConfirmation: !hasSession });
  }

  async requestRecovery(raw: unknown): Promise<Result> {
    const parsed = recoverRequestSchema.safeParse(raw);
    if (!parsed.success) return fail("Ingrese un correo válido", zodFieldErrors(parsed.error.issues));
    const { error } = await this.gateway.sendRecoveryCode(parsed.data.email);
    // No revelamos si el correo existe (evita enumeración de cuentas),
    // salvo por límites de frecuencia.
    if (error && /rate|seconds/i.test(error)) return fail(toUserMessage(error));
    return ok(undefined);
  }

  async resetPassword(raw: unknown): Promise<Result> {
    const parsed = resetPasswordSchema.safeParse(raw);
    if (!parsed.success) return fail("Revise los datos ingresados", zodFieldErrors(parsed.error.issues));
    const { email, code, password } = parsed.data;
    const verify = await this.gateway.verifyRecoveryCode(email, code);
    if (verify.error) return fail(toUserMessage(verify.error, "El código es inválido o ha expirado."));
    const update = await this.gateway.updatePassword(password);
    await this.gateway.signOut();
    if (update.error) return fail(toUserMessage(update.error, "No se pudo actualizar la contraseña."));
    return ok(undefined);
  }

  async changePassword(raw: unknown): Promise<Result> {
    const parsed = changePasswordSchema.safeParse(raw);
    if (!parsed.success) return fail("Revise los datos ingresados", zodFieldErrors(parsed.error.issues));
    const { error } = await this.gateway.updatePassword(parsed.data.password);
    return error ? fail(toUserMessage(error, "No se pudo actualizar la contraseña.")) : ok(undefined);
  }

  async updateProfile(raw: unknown): Promise<Result> {
    const parsed = profileSchema.safeParse(raw);
    if (!parsed.success) return fail("Revise los datos ingresados", zodFieldErrors(parsed.error.issues));
    const { error } = await this.profiles.updateMyProfile(parsed.data);
    return error ? fail(toUserMessage(error)) : ok(undefined);
  }

  async setAvatar(url: string | null): Promise<Result> {
    if (url !== null && (typeof url !== "string" || url.length > 500 || !/^https:\/\/.+\/storage\/v1\/object\/public\/avatars\//.test(url))) {
      return fail("La imagen no es válida.");
    }
    const { error } = await this.profiles.setMyAvatar(url);
    return error ? fail(toUserMessage(error, "No se pudo actualizar la foto de perfil.")) : ok(undefined);
  }

  signOut() {
    return this.gateway.signOut();
  }
}
