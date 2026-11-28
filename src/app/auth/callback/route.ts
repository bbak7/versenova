import { NextResponse } from "next/server";
import { createClient } from "../../../../supabase/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const emailType = requestUrl.searchParams.get("type");
  const requestedNext = requestUrl.searchParams.get("next") ?? "/admin";
  const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/admin";

  const supabase = await createClient();
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, requestUrl.origin));
    return NextResponse.redirect(new URL("/admin?auth=callback-error&reason=invalid-link", requestUrl.origin));
  }

  if (tokenHash && (emailType === "recovery" || emailType === "invite")) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: emailType });
    if (!error) return NextResponse.redirect(new URL(next, requestUrl.origin));
    return NextResponse.redirect(new URL("/admin?auth=callback-error&reason=invalid-link", requestUrl.origin));
  }

  return NextResponse.redirect(new URL("/admin?auth=callback-error&reason=missing-token", requestUrl.origin));
}
