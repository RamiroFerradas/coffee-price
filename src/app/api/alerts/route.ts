import type { NextRequest } from "next/server";
import { isValidEmail, normalizeEmail, parseTargetPricePerKg } from "@/lib/alerts";
import { confirmAlertUrl } from "@/lib/alert-urls";
import { EmailNotConfiguredError, isEmailConfigured, sendEmail } from "@/lib/email";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { createSupabaseAdmin } from "@/lib/supabase";
import type { StoreId } from "@/lib/types";
import { STORES } from "@/scrapers/stores";

function json(body: unknown, status: number): Response {
  return Response.json(body, { status });
}

interface SubscribeBody {
  email?: unknown;
  store?: unknown;
  target?: unknown;
  locale?: unknown;
}

interface AlertRow {
  confirm_token: string;
  confirmed_at: string | null;
  unsubscribed_at: string | null;
}

function parseStore(raw: unknown): StoreId | null | undefined {
  if (raw === null || raw === undefined || raw === "") return null;
  const value = String(raw);
  // The store list is closed; an unknown id would silently match nothing.
  return STORES.some((store) => store.id === value) ? (value as StoreId) : undefined;
}

export async function POST(request: NextRequest): Promise<Response> {
  if (!isEmailConfigured()) {
    // No provider, no subscription: storing an address we cannot confirm or
    // honour would be a promise this deployment cannot keep.
    return json({ ok: false, error: "email_not_configured" }, 503);
  }

  let body: SubscribeBody;
  try {
    body = (await request.json()) as SubscribeBody;
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const email = normalizeEmail(String(body.email ?? ""));
  if (!isValidEmail(email)) return json({ ok: false, error: "invalid_email" }, 400);

  const store = parseStore(body.store);
  if (store === undefined) return json({ ok: false, error: "unknown_store" }, 400);

  const target = parseTargetPricePerKg(
    typeof body.target === "number" ? body.target : String(body.target ?? ""),
  );
  if (target === null) return json({ ok: false, error: "invalid_target" }, 400);

  const locale: Locale = isLocale(String(body.locale ?? ""))
    ? (String(body.locale) as Locale)
    : "es";
  const dict = getDictionary(locale).alerts;
  const supabase = createSupabaseAdmin();

  // The unique index is on `lower(email)` and `coalesce(store, '')`, which
  // PostgREST cannot address with `onConflict`, so the row is looked up first.
  const existingQuery = supabase
    .from("price_alerts")
    .select("confirm_token, confirmed_at, unsubscribed_at")
    .eq("email", email)
    .eq("target_price_per_kg", target);
  const { data: existing, error: lookupError } = await (store === null
    ? existingQuery.is("store", null)
    : existingQuery.eq("store", store)
  ).maybeSingle<AlertRow>();

  if (lookupError) return json({ ok: false, error: lookupError.message }, 500);

  if (existing?.confirmed_at && !existing.unsubscribed_at) {
    return json({ ok: true, alreadyConfirmed: true }, 200);
  }

  let token = existing?.confirm_token;
  if (!token) {
    const { data: inserted, error: insertError } = await supabase
      .from("price_alerts")
      .insert({ email, store, target_price_per_kg: target })
      .select("confirm_token")
      .single<AlertRow>();
    if (insertError) return json({ ok: false, error: insertError.message }, 500);
    token = inserted.confirm_token;
  } else if (existing?.unsubscribed_at) {
    // Coming back after an unsubscribe: the address asked again, so re-confirm.
    await supabase
      .from("price_alerts")
      .update({ unsubscribed_at: null, confirmed_at: null })
      .eq("confirm_token", token);
  }

  const url = confirmAlertUrl(token, locale);
  try {
    await sendEmail({
      to: email,
      subject: dict.confirmSubject,
      text: dict.confirmBody(url, target),
      html: `<p>${dict.confirmBody(url, target)}</p><p><a href="${url}">${url}</a></p>`,
    });
  } catch (sendError) {
    if (sendError instanceof EmailNotConfiguredError) {
      return json({ ok: false, error: "email_not_configured" }, 503);
    }
    return json(
      { ok: false, error: sendError instanceof Error ? sendError.message : "send_failed" },
      502,
    );
  }

  return json({ ok: true }, 200);
}
