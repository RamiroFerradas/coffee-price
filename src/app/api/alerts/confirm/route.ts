import { NextResponse, type NextRequest } from "next/server";
import { ALERTS_PATH } from "@/lib/alert-urls";
import { isLocale, type Locale } from "@/i18n/config";
import { createSupabaseAdmin } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function page(request: NextRequest, locale: Locale, state: string): Response {
  return NextResponse.redirect(new URL(`${ALERTS_PATH}?estado=${state}`, request.url));
}

export async function GET(request: NextRequest): Promise<Response> {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const localeParam = request.nextUrl.searchParams.get("locale") ?? "";
  const locale: Locale = isLocale(localeParam) ? localeParam : "es";

  if (!UUID.test(token)) return page(request, locale, "invalido");

  const { data, error } = await createSupabaseAdmin()
    .from("price_alerts")
    .update({ confirmed_at: new Date().toISOString() })
    .eq("confirm_token", token)
    .select("id")
    .maybeSingle();

  if (error) return page(request, locale, "error");
  return page(request, locale, data ? "confirmado" : "invalido");
}
