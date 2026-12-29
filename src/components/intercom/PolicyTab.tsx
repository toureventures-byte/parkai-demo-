import { useEffect, useMemo, useState, type FormEvent } from "react";
import clsx from "clsx";
import { ApiError, updateIntercomPolicy } from "../../lib/backendApi";
import {
  INTERCOM_LANGUAGES,
  formatNumberUS,
  isValidE164,
  type IntercomLanguage,
  type IntercomPolicy,
  type IntercomPolicyUpdate,
} from "../../lib/intercomTypes";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { ErrorNotice } from "../ui/ErrorNotice";

interface PolicyFormState {
  is_enabled: boolean;
  default_language: IntercomLanguage;
  allow_spanish: boolean;
  allow_lost_ticket: boolean;
  allow_validation_issue: boolean;
  allow_insufficient_funds: boolean;
  daily_auto_open_cap: string;
  transfer_phone_number: string;
  parcs_timeout_ms: string;
}

interface PolicyFieldErrors {
  transfer_phone_number?: string;
  daily_auto_open_cap?: string;
  parcs_timeout_ms?: string;
}

function toFormState(policy: IntercomPolicy | null): PolicyFormState {
  return {
    is_enabled: policy?.is_enabled ?? false,
    default_language: policy?.default_language ?? "EN",
    allow_spanish: policy?.allow_spanish ?? true,
    allow_lost_ticket: policy?.allow_lost_ticket ?? true,
    allow_validation_issue: policy?.allow_validation_issue ?? true,
    allow_insufficient_funds: policy?.allow_insufficient_funds ?? true,
    daily_auto_open_cap: String(policy?.daily_auto_open_cap ?? 25),
    transfer_phone_number: policy?.transfer_phone_number ?? "",
    parcs_timeout_ms: String(policy?.parcs_timeout_ms ?? 2500),
  };
}

function PolicySwitchRow({
  id,
  title,
  description,
  checked,
  disabled,
  onToggle,
}: {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p id={id} className="text-sm font-medium text-white">
          {title}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={onToggle}
        className={clsx(
          "relative mt-0.5 after:absolute after:-inset-2.5 after:content-[''] inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-md border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400 disabled:cursor-not-allowed disabled:opacity-50",
          checked
            ? "border-electric-400/50 bg-electric-500/30"
            : "border-white/15 bg-navy-700",
        )}
      >
        <span
          className={clsx(
            "inline-block h-4 w-4 rounded-sm bg-white transition-transform duration-150",
            checked ? "translate-x-5" : "translate-x-1",
          )}
        />
      </button>
    </div>
  );
}

/** Formulaire de regles Voice AI par propriete : transfert, langues, motifs autorises et plafond. */
export function PolicyTab({
  facilityId,
  facilityTimezone,
  policy,
  loading,
  error,
  onRetry,
  onPolicySaved,
}: {
  facilityId: string;
  facilityTimezone: string;
  policy: IntercomPolicy | null;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onPolicySaved: (updated: IntercomPolicy) => void;
}) {
  const { canEditIntercom, activeOrgId } = useAuth();
  const [form, setForm] = useState<PolicyFormState>(() => toFormState(policy));
  const [fieldErrors, setFieldErrors] = useState<PolicyFieldErrors>({});
  const [saveError, setSaveError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setForm(toFormState(policy));
    setFieldErrors({});
    setSaveError(null);
    setSavedBanner(false);
  }, [policy, facilityId]);

  const initialSnapshot = useMemo(() => toFormState(policy), [policy]);

  const isDirty = useMemo(() => {
    if (!policy) return false;
    return (
      form.is_enabled !== initialSnapshot.is_enabled ||
      form.default_language !== initialSnapshot.default_language ||
      form.allow_spanish !== initialSnapshot.allow_spanish ||
      form.allow_lost_ticket !== initialSnapshot.allow_lost_ticket ||
      form.allow_validation_issue !== initialSnapshot.allow_validation_issue ||
      form.allow_insufficient_funds !== initialSnapshot.allow_insufficient_funds ||
      form.daily_auto_open_cap.trim() !== initialSnapshot.daily_auto_open_cap ||
      form.transfer_phone_number.trim() !== initialSnapshot.transfer_phone_number ||
      form.parcs_timeout_ms.trim() !== initialSnapshot.parcs_timeout_ms
    );
  }, [form, initialSnapshot, policy]);

  if (loading && !policy) {
    return (
      <div className="max-w-3xl space-y-5 animate-pulse" aria-label="Loading policy settings">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-40 rounded-xl border border-white/[0.06] bg-navy-800/60 p-5"
          />
        ))}
      </div>
    );
  }

  if (error && !policy) {
    return (
      <div className="max-w-3xl">
        <ErrorNotice error={error} title="Unable to load policy settings" onRetry={onRetry} />
      </div>
    );
  }

  const validatePhoneField = (phone: string, enabled: boolean): string | undefined => {
    const trimmed = phone.trim();
    if (enabled && !trimmed) {
      return "Transfer number is required when automated answering is enabled.";
    }
    if (trimmed && !isValidE164(trimmed)) {
      return "Enter a valid E.164 phone number, e.g. +13055550100.";
    }
    return undefined;
  };

  const validateAll = (): PolicyFieldErrors => {
    const errors: PolicyFieldErrors = {};
    const phoneErr = validatePhoneField(form.transfer_phone_number, form.is_enabled);
    if (phoneErr) errors.transfer_phone_number = phoneErr;

    const cap = Number(form.daily_auto_open_cap);
    if (!Number.isInteger(cap) || cap < 0) {
      errors.daily_auto_open_cap = "Daily auto-open cap must be a whole number (0 or higher).";
    }

    const timeout = Number(form.parcs_timeout_ms);
    if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 5000) {
      errors.parcs_timeout_ms = "Gate hardware timeout must be between 1,000 and 5,000 ms.";
    }

    return errors;
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEditIntercom || saving) return;

    const errors = validateAll();
    setFieldErrors(errors);
    setSaveError(null);
    setSavedBanner(false);
    if (Object.keys(errors).length > 0) return;

    const payload: IntercomPolicyUpdate = {
      is_enabled: form.is_enabled,
      default_language: form.default_language,
      allow_spanish: form.allow_spanish,
      allow_lost_ticket: form.allow_lost_ticket,
      allow_validation_issue: form.allow_validation_issue,
      allow_insufficient_funds: form.allow_insufficient_funds,
      daily_auto_open_cap: Number(form.daily_auto_open_cap),
      transfer_phone_number: form.transfer_phone_number.trim(),
      parcs_timeout_ms: Number(form.parcs_timeout_ms),
    };

    setSaving(true);
    try {
      const updated = await updateIntercomPolicy(facilityId, payload, activeOrgId ?? undefined);
      onPolicySaved(updated);
      setForm(toFormState(updated));
      setSavedBanner(true);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 422 || err.status === 400)) {
        if (/transfer/i.test(err.detail)) {
          setFieldErrors({
            transfer_phone_number: "Enter a valid E.164 phone number, e.g. +13055550100.",
          });
        } else if (/timeout/i.test(err.detail)) {
          setFieldErrors({
            parcs_timeout_ms: "Gate hardware timeout must be between 1,000 and 5,000 ms.",
          });
        } else if (/cap/i.test(err.detail)) {
          setFieldErrors({
            daily_auto_open_cap: "Daily auto-open cap must be 0 or higher.",
          });
        } else {
          setSaveError(err);
        }
      } else {
        setSaveError(err);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setForm(toFormState(policy));
    setFieldErrors({});
    setSaveError(null);
    setSavedBanner(false);
  };

  const opensToday = policy?.opens_today ?? 0;
  const currentCapNum = Math.max(0, Number(form.daily_auto_open_cap) || 0);
  const usagePct =
    currentCapNum > 0
      ? Math.min(100, Math.round((opensToday / currentCapNum) * 100))
      : opensToday > 0
      ? 100
      : 0;
  const usageTone =
    usagePct >= 100 ? "bg-rose-400" : usagePct >= 80 ? "bg-amber-400" : "bg-electric-400";

  return (
    <form onSubmit={handleSave} noValidate className="max-w-3xl space-y-5">
      {saveError ? <ErrorNotice error={saveError} title="Unable to save policy" compact /> : null}

      {savedBanner && !isDirty && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-200"
        >
          Policy changes saved for this property.
        </div>
      )}

      {/* 1. Service & Human Transfer */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Service &amp; human transfer</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Control automated call answering and where escalations ring.
          </p>
        </div>

        <PolicySwitchRow
          id="policy-enable-label"
          title="Enable automated Voice AI answering"
          description="When paused, inbound lane calls forward immediately to your fallback transfer line."
          checked={form.is_enabled}
          disabled={!canEditIntercom}
          onToggle={() => {
            const nextEnabled = !form.is_enabled;
            setForm((cur) => ({ ...cur, is_enabled: nextEnabled }));
            const phoneErr = validatePhoneField(form.transfer_phone_number, nextEnabled);
            setFieldErrors((f) => ({ ...f, transfer_phone_number: phoneErr }));
            setSavedBanner(false);
          }}
        />

        <div>
          <label
            htmlFor="policy-transfer-phone"
            className="block text-xs font-medium text-slate-300"
          >
            Fallback transfer number
          </label>
          <input
            id="policy-transfer-phone"
            type="tel"
            disabled={!canEditIntercom}
            value={form.transfer_phone_number}
            onChange={(e) => {
              const nextPhone = e.target.value;
              setForm((cur) => ({ ...cur, transfer_phone_number: nextPhone }));
              setFieldErrors((f) => ({
                ...f,
                transfer_phone_number: validatePhoneField(nextPhone, form.is_enabled),
              }));
              setSavedBanner(false);
            }}
            aria-describedby={
              fieldErrors.transfer_phone_number
                ? "policy-transfer-error"
                : "policy-transfer-help"
            }
            placeholder="+13055550100"
            className="mt-1.5 min-h-[40px] w-full max-w-sm rounded-md border border-white/10 bg-navy-900 px-3 text-sm text-white tabular-nums placeholder:text-slate-500 focus:border-electric-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />
          {fieldErrors.transfer_phone_number ? (
            <p id="policy-transfer-error" className="mt-1.5 text-xs text-rose-300">
              {fieldErrors.transfer_phone_number}
            </p>
          ) : (
            <p id="policy-transfer-help" className="mt-1.5 text-xs text-slate-400">
              Calls ring your transfer line for up to 25 seconds when human help is needed or when
              the daily cap is reached.
            </p>
          )}
        </div>
      </Card>

      {/* 2. Languages & Recording Notice */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Languages &amp; recording notice</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Configure caller greeting language and bilingual support.
          </p>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-300">
            Default greeting language
          </span>
          <div
            role="radiogroup"
            aria-label="Default greeting language"
            className="mt-1.5 grid max-w-xs grid-cols-2 gap-1 rounded-md border border-white/10 bg-navy-900 p-1"
          >
            {INTERCOM_LANGUAGES.map((lang) => {
              const selected = form.default_language === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={!canEditIntercom}
                  onClick={() => {
                    setForm((cur) => ({ ...cur, default_language: lang }));
                    setSavedBanner(false);
                  }}
                  className={clsx(
                    "min-h-[38px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400 disabled:cursor-not-allowed disabled:opacity-60",
                    selected
                      ? "bg-electric-200 text-ink"
                      : "text-slate-300 hover:bg-white/[0.05] hover:text-white",
                  )}
                >
                  {lang === "EN" ? "English" : "Spanish"}
                </button>
              );
            })}
          </div>
        </div>

        <PolicySwitchRow
          id="policy-spanish-label"
          title="Allow Spanish (bilingual EN/ES)"
          description="Automatically switch to Spanish when the caller speaks or requests Spanish."
          checked={form.allow_spanish}
          disabled={!canEditIntercom}
          onToggle={() => {
            setForm((cur) => ({ ...cur, allow_spanish: !cur.allow_spanish }));
            setSavedBanner(false);
          }}
        />

        <p className="rounded-lg border border-white/[0.06] bg-navy-900/60 px-3.5 py-2.5 text-xs text-slate-400">
          Callers must be told at the start that the call is transcribed or recorded. Rules vary by state: check your greeting and lane signs.
        </p>
      </Card>

      {/* 3. Automated Gate-Open Reasons */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Automated gate-open reasons</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Select which verified driver issues can trigger an automated gate opening.
          </p>
        </div>

        <div className="space-y-4 divide-y divide-white/[0.06]">
          <PolicySwitchRow
            id="policy-lost-ticket-label"
            title="Lost ticket"
            description="Open the gate automatically when a driver has lost their ticket."
            checked={form.allow_lost_ticket}
            disabled={!canEditIntercom}
            onToggle={() => {
              setForm((cur) => ({ ...cur, allow_lost_ticket: !cur.allow_lost_ticket }));
              setSavedBanner(false);
            }}
          />

          <div className="pt-4">
            <PolicySwitchRow
              id="policy-validation-label"
              title="Validation issue"
              description="Open the gate automatically when a validation code fails to scan."
              checked={form.allow_validation_issue}
              disabled={!canEditIntercom}
              onToggle={() => {
                setForm((cur) => ({
                  ...cur,
                  allow_validation_issue: !cur.allow_validation_issue,
                }));
                setSavedBanner(false);
              }}
            />
          </div>

          <div className="pt-4">
            <PolicySwitchRow
              id="policy-funds-label"
              title="Insufficient funds"
              description="Open the gate automatically when a card or balance check blocks exit."
              checked={form.allow_insufficient_funds}
              disabled={!canEditIntercom}
              onToggle={() => {
                setForm((cur) => ({
                  ...cur,
                  allow_insufficient_funds: !cur.allow_insufficient_funds,
                }));
                setSavedBanner(false);
              }}
            />
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Human requests and unrecognized issues always transfer to your team.
        </p>
      </Card>

      {/* 4. Daily Safety Cap & Response Timeout */}
      <Card className="space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Daily safety cap &amp; response timeout
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Protect daily gate openings and fallback timing when hardware is slow.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="policy-daily-cap" className="block text-xs font-medium text-slate-300">
              Daily auto-open cap
            </label>
            <input
              id="policy-daily-cap"
              type="number"
              min={0}
              step={1}
              disabled={!canEditIntercom}
              value={form.daily_auto_open_cap}
              onChange={(e) => {
                setForm((cur) => ({ ...cur, daily_auto_open_cap: e.target.value }));
                setFieldErrors((f) => ({ ...f, daily_auto_open_cap: undefined }));
                setSavedBanner(false);
              }}
              aria-describedby={
                fieldErrors.daily_auto_open_cap ? "policy-cap-error" : "policy-cap-help"
              }
              className="mt-1.5 min-h-[40px] w-full rounded-md border border-white/10 bg-navy-900 px-3 text-sm text-white tabular-nums focus:border-electric-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
            {fieldErrors.daily_auto_open_cap && (
              <p id="policy-cap-error" className="mt-1.5 text-xs text-rose-300">
                {fieldErrors.daily_auto_open_cap}
              </p>
            )}
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-sm bg-navy-700">
              <div
                className={clsx("h-full transition-[width] duration-150", usageTone)}
                style={{ width: `${usagePct}%` }}
              />
            </div>
            <p id="policy-cap-help" className="mt-1.5 text-xs text-slate-400 tabular-nums">
              {formatNumberUS(opensToday)} used today - resets 00:00{" "}
              {policy?.timezone || facilityTimezone}
            </p>
          </div>

          <div>
            <label htmlFor="policy-timeout-ms" className="block text-xs font-medium text-slate-300">
              Gate hardware timeout (ms)
            </label>
            <input
              id="policy-timeout-ms"
              type="number"
              min={1000}
              max={5000}
              step={100}
              disabled={!canEditIntercom}
              value={form.parcs_timeout_ms}
              onChange={(e) => {
                setForm((cur) => ({ ...cur, parcs_timeout_ms: e.target.value }));
                setFieldErrors((f) => ({ ...f, parcs_timeout_ms: undefined }));
                setSavedBanner(false);
              }}
              aria-describedby={
                fieldErrors.parcs_timeout_ms ? "policy-timeout-error" : "policy-timeout-help"
              }
              className="mt-1.5 min-h-[40px] w-full rounded-md border border-white/10 bg-navy-900 px-3 text-sm text-white tabular-nums focus:border-electric-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
            {fieldErrors.parcs_timeout_ms ? (
              <p id="policy-timeout-error" className="mt-1.5 text-xs text-rose-300">
                {fieldErrors.parcs_timeout_ms}
              </p>
            ) : (
              <p id="policy-timeout-help" className="mt-1.5 text-xs text-slate-400">
                If the gate hardware does not respond in time, the caller is transferred
                immediately.
              </p>
            )}
          </div>
        </div>
      </Card>

      {isDirty && canEditIntercom && (
        <div className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-electric-400/25 bg-navy-800/95 px-4 py-3 shadow-card backdrop-blur-md md:bottom-4">
          <p className="text-xs font-medium text-slate-200">You have unsaved policy changes</p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={handleDiscard} disabled={saving}>
              Discard
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              {saving ? "Saving..." : "Save policy"}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
