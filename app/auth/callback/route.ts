import { NextResponse } from "next/server";
import { isAllowedEditorEmail } from "@/lib/auth/admin";
import { createServerAuthClient, getSupabaseConfig } from "@/lib/db/clients";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") || "/admin";

  if (!getSupabaseConfig()) {
    return NextResponse.redirect(new URL("/admin/login?error=unconfigured", url.origin));
  }

  if (code) {
    const supabase = await createServerAuthClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      return NextResponse.redirect(new URL("/admin/login?error=auth_failed", url.origin));
    }
    if (!isAllowedEditorEmail(data.user.email)) {
      await supabase.auth.signOut();
      return NextResponse.redirect(new URL("/admin/login?error=not_editor", url.origin));
    }
  }

  const safeNext = next.startsWith("/") ? next : "/admin";
  return NextResponse.redirect(new URL(safeNext, url.origin));
}
