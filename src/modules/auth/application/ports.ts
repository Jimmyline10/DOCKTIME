import type { RegisterInput, } from "../domain/schemas";
import type { SessionUser } from "../domain/user";

export type AuthOutcome = { error?: string };

/** Puerto de autenticación (DIP): la aplicación no conoce a Supabase. */
export interface AuthGateway {
  signIn(email: string, password: string): Promise<AuthOutcome>;
  signUp(input: RegisterInput, redirectTo: string): Promise<AuthOutcome & { hasSession: boolean }>;
  signOut(): Promise<void>;
  sendRecoveryCode(email: string): Promise<AuthOutcome>;
  verifyRecoveryCode(email: string, code: string): Promise<AuthOutcome>;
  updatePassword(password: string): Promise<AuthOutcome>;
}

export interface SessionReader {
  currentUser(): Promise<SessionUser | null>;
}

export interface ProfileWriter {
  updateMyProfile(input: { fullName: string; phone?: string; position?: string }): Promise<AuthOutcome>;
  setMyAvatar(url: string | null): Promise<AuthOutcome>;
}
