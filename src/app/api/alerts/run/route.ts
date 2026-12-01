import type { NextRequest } from "next/server";
import { matchingAlerts, type PriceAlert } from "@/lib/alerts";
import { unsubscribeAlertUrl } from "@/lib/alert-urls";
import { presentedSecret, secretsMatch } from "@/lib/cron-secret";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { formatArs, formatGrams } from "@/lib/format";
import { defaultLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { createSupabaseAdmin } from "@/lib/supabase";
import type { Product } from "@/lib/types";

const COOLDOWN_DAYS = 7;

interface AlertRow extends PriceAlert {
  id: string;
  unsubscribe_token: string;
}

function json(body: unknown, status: number): Response {
  return Response.json(body, { status });
}

export async function POST(request: NextRequest): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) return json({ ok: false, error: "CRON_SECRET is not set on the server." }, 500);

  const presented = presentedSecret(request.headers);
  if (!presented || !secretsMatch(presented, secret)) {
    return json({ ok: false, error: "Unauthorized." }, 401);
  }
  if (!isEmailConfigured()) {
    return json({ ok: false, error: "email_not_configured" }, 503);
  }

  const supabase = createSupabaseAdmin();
  const cutoff = new Date(Date.now() - COOLDOWN_DAYS * 86_400_000).toISOString();

  const { data: alerts, error: alertsError } = await supabase
    .from("price_alerts")
    .select("id, email, store, target_price_per_kg, unsubscribe_token")
    .not("confirmed_at", "is", null)
    .is("unsubscribed_at", null)
    .or(`last_notified_at.is.null,last_notified_at.lt.${cutoff}`)
    // Keep one invocation inside the 60s synchronous budget.
    .limit(50);

  if (alertsError) return json({ ok: false, error: alertsError.message }, 500);

  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("*")
    .eq("in_stock", true)
    .not("price_per_kg", "is", null);

  if (productsError) return json({ ok: false, error: productsError.message }, 500);

  const rows = (alerts ?? []) as AlertRow[];
  const matches = matchingAlerts(rows, (products ?? []) as Product[]);
  const dict = getDictionary(defaultLocale).alerts;

  let sent = 0;
  const failures: string[] = [];

  for (const { alert, product } of matches) {
    const perKg = product.price_per_kg === null ? "" : formatArs(product.price_per_kg);
    const size = product.grams === null ? "" : ` (${formatGrams(product.grams)})`;
    try {
      await sendEmail({
        to: alert.email,
        subject: dict.notifySubject(product.name),
        text: `${dict.notifyBody(product.name, perKg, product.url)}\n\n${unsubscribeAlertUrl(alert.unsubscribe_token)}`,
        html:
          `<p>${dict.notifyBody(product.name, perKg, product.url)}</p>` +
          `<p>${product.roaster}${size} · <a href="${product.url}">${product.url}</a></p>` +
          `<p style="font-size:12px"><a href="${unsubscribeAlertUrl(alert.unsubscribe_token)}">${dict.unsubscribeLabel}</a></p>`,
      });
      const { error: updateError } = await supabase
        .from("price_alerts")
        .update({ last_notified_at: new Date().toISOString() })
        .eq("id", alert.id);
      if (updateError) failures.push(`${alert.id}: ${updateError.message}`);
      else sent += 1;
    } catch (error) {
      failures.push(`${alert.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return json({ ok: failures.length === 0, matched: matches.length, sent, failures }, 200);
}
