import type { Locale } from "@/i18n/config";
import { SITE_URL } from "@/i18n/metadata";

export const ALERTS_PATH = "/alertas";

export function confirmAlertUrl(token: string, locale: Locale): string {
  return `${SITE_URL}/api/alerts/confirm?token=${encodeURIComponent(token)}&locale=${locale}`;
}

export function unsubscribeAlertUrl(token: string): string {
  return `${SITE_URL}/api/alerts/unsubscribe?token=${encodeURIComponent(token)}`;
}
