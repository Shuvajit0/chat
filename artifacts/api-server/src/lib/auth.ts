import { supabase } from "./supabase";

export interface AuthUser {
  id: string;
  email: string | null;
}

export async function verifyToken(token: string): Promise<AuthUser | null> {
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  return {
    id: data.user.id,
    email: data.user.email ?? null,
  };
}
