import { NextResponse, type NextRequest } from "next/server";
import { ALERTS_PATH } from "@/lib/alert-urls";
import { createSupabaseAdmin } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function page(request: NextRequest, state: string): Response {
  return NextResponse.redirect(new URL(`${ALERTS_PATH}?estado=${state}`, request.url));
}

export async function GET(request: NextRequest): Promise<Response> {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  if (!UUID.test(token)) return page(request, "invalido");

  const { data, error } = await createSupabaseAdmin()
    .from("price_alerts")
    .update({ unsubscribed_at: new Date().toISOString() })
    .eq("unsubscribe_token", token)
    .select("id")
    .maybeSingle();

  if (error) return page(request, "error");
  return page(request, data ? "baja" : "invalido");
}
