import type { Config } from "@netlify/functions";
import { handleAlertsDaily } from "../../src/lib/netlify-cron";

// Scheduled function (30s limit): runs after the 14:00 UTC scrape so the
// notifications quote freshly collected prices.
export default async () =>
  handleAlertsDaily({
    URL: process.env.URL,
    DEPLOY_PRIME_URL: process.env.DEPLOY_PRIME_URL,
    CRON_SECRET: process.env.CRON_SECRET,
  });

export const config: Config = {
  schedule: "30 15 * * *",
};
