import type { SupabaseServerClient } from "@/shared/lib/supabase/server";
import type { RegisterInput } from "../domain/schemas";
import type { AuthGateway, ProfileWriter } from "../application/ports";

export class SupabaseAuthGateway implements AuthGateway, ProfileWriter {
  constructor(private readonly sb: SupabaseServerClient) {}

  async signIn(email: string, password: string) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    // Defensa adicional: nunca abrir sesión con un correo sin confirmar.
    if (!data.user?.email_confirmed_at) {
      await this.sb.auth.signOut();
      return { error: "Email not confirmed" };
    }
    return {};
  }

  async signUp(input: RegisterInput, redirectTo: string) {
    const { data, error } = await this.sb.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: redirectTo,
        data: {
          ruc: input.ruc,
          business_name: input.businessName,
          trade_name: input.tradeName,
          address: input.address,
          full_name: input.fullName,
          position: input.position,
          phone: input.phone,
        },
      },
    });
    return { error: error?.message, hasSession: !!data.session };
  }

  async signOut() {
    await this.sb.auth.signOut();
  }

  async sendRecoveryCode(email: string) {
    const { error } = await this.sb.auth.resetPasswordForEmail(email);
    return { error: error?.message };
  }

  async verifyRecoveryCode(email: string, code: string) {
    const { error } = await this.sb.auth.verifyOtp({ email, token: code, type: "recovery" });
    return { error: error?.message };
  }

  async updatePassword(password: string) {
    const { error } = await this.sb.auth.updateUser({ password });
    return { error: error?.message };
  }

  async updateMyProfile(input: { fullName: string; phone?: string; position?: string }) {
    const { error } = await this.sb.rpc("update_my_profile", {
      p_full_name: input.fullName,
      p_phone: input.phone ?? "",
      p_position: input.position ?? "",
    });
    return { error: error?.message };
  }

  async setMyAvatar(url: string | null) {
    const { error } = await this.sb.rpc("set_my_avatar", { p_url: url });
    return { error: error?.message };
  }
}
