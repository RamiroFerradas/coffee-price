"use client";

import { useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/types";
import type { StoreId } from "@/lib/types";

type Status = "idle" | "sending" | "sent" | "invalid" | "unavailable" | "error";

const FIELD_CLASS =
  "w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-foreground transition-colors duration-200 placeholder:text-muted hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function AlertForm({
  locale,
  roasters,
  form,
  note,
}: {
  locale: Locale;
  roasters: [StoreId, string][];
  /** Only plain strings cross the server boundary; the dictionary holds functions. */
  form: Dictionary["alerts"]["form"];
  note: string;
}) {
  const [status, setStatus] = useState<Status>("idle");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const target = String(form.get("target") ?? "").trim();
    const store = String(form.get("store") ?? "");

    if (!email.includes("@")) {
      setStatus("invalid");
      return;
    }
    setStatus("sending");

    try {
      const response = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, target, store: store || null, locale }),
      });
      if (response.ok) {
        setStatus("sent");
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (body.error === "invalid_email" || body.error === "invalid_target") {
        setStatus("invalid");
      } else if (body.error === "email_not_configured") {
        setStatus("unavailable");
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }

  const message =
    status === "sent"
      ? form.success
      : status === "invalid"
        ? `${form.invalidEmail} ${form.invalidTarget}`
        : status === "unavailable"
          ? form.notConfigured
          : status === "error"
            ? form.error
            : null;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
        {form.email}
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder={form.emailPlaceholder}
          className={FIELD_CLASS}
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
        {form.roaster}
        <select name="store" defaultValue="" className={FIELD_CLASS}>
          <option value="">{form.anyRoaster}</option>
          {roasters.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
        {form.target}
        <input
          type="text"
          name="target"
          required
          inputMode="numeric"
          placeholder="45000"
          aria-describedby="alert-target-hint"
          className={`${FIELD_CLASS} font-mono tabular-nums`}
        />
        <span id="alert-target-hint" className="text-xs font-normal text-muted">
          {form.targetHint}
        </span>
      </label>

      <button
        type="submit"
        disabled={status === "sending"}
        className="mt-1 rounded-full border border-accent bg-accent px-5 py-2.5 text-sm font-semibold text-background transition-colors duration-200 hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status === "sending" ? form.sending : form.submit}
      </button>

      {message !== null && (
        <p
          role="status"
          aria-live="polite"
          className={`text-sm ${status === "sent" ? "text-accent" : "text-muted"}`}
        >
          {message}
        </p>
      )}

      <p className="text-xs leading-relaxed text-muted">{note}</p>
    </form>
  );
}
