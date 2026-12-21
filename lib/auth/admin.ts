import { createServerAuthClient, getSupabaseConfig } from "@/lib/db/clients";

export class UnauthorizedEditorError extends Error {
  constructor(message = "Editor authentication required") {
    super(message);
    this.name = "UnauthorizedEditorError";
  }
}

export function getAllowedEditorEmails(): string[] {
  const raw = process.env.EDITOR_EMAILS ?? "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedEditorEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const allowed = getAllowedEditorEmails();
  return allowed.length > 0 && allowed.includes(normalized);
}

export async function getAuthenticatedEditor(): Promise<{ email: string } | null> {
  if (!getSupabaseConfig()) return null;
  try {
    const supabase = await createServerAuthClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user?.email) return null;
    if (!isAllowedEditorEmail(data.user.email)) return null;
    return { email: data.user.email.toLowerCase() };
  } catch {
    return null;
  }
}

export async function requireEditor(): Promise<{ email: string }> {
  const editor = await getAuthenticatedEditor();
  if (!editor) {
    throw new UnauthorizedEditorError("Access refused: signed-in email is not an allow-listed editor.");
  }
  return editor;
}
