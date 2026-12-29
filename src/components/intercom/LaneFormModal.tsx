import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import clsx from "clsx";
import { ApiError, createIntercomLane, updateIntercomLane } from "../../lib/backendApi";
import {
  INTERCOM_DIRECTIONS,
  PARCS_PROVIDERS,
  isValidE164,
  type IntercomDirection,
  type IntercomLane,
  type ParcsProvider,
} from "../../lib/intercomTypes";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/Button";
import { ErrorNotice } from "../ui/ErrorNotice";
import { useDialogAccessibility } from "./useDialogAccessibility";

interface FieldErrors {
  name?: string;
  lane_code?: string;
  sip_did?: string;
  parcs_lane_id?: string;
}

const PROVIDER_OPTIONS: Array<{ value: ParcsProvider; label: string }> = [
  { value: "MOCK", label: "Simulation mode (Testing)" },
  { value: "FLASH", label: "Flash" },
  { value: "HUB_ZEAG", label: "HUB / ZEAG" },
  { value: "SKIDATA", label: "SKIDATA" },
];

/** Modale de creation ou modification d'une voie Intercom et de son routage SIP/PARCS. */
export function LaneFormModal({
  isOpen,
  facilityId,
  lane,
  onClose,
  onSaved,
}: {
  isOpen: boolean;
  facilityId: string;
  lane: IntercomLane | null;
  onClose: () => void;
  onSaved: (saved: IntercomLane) => void;
}) {
  const { activeOrgId } = useAuth();
  const modalRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();

  const [name, setName] = useState("");
  const [laneCode, setLaneCode] = useState("");
  const [direction, setDirection] = useState<IntercomDirection>("EXIT");
  const [sipDid, setSipDid] = useState("");
  const [sipExtension, setSipExtension] = useState("");
  const [parcsProvider, setParcsProvider] = useState<ParcsProvider>("MOCK");
  const [parcsLaneId, setParcsLaneId] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  useDialogAccessibility(isOpen, modalRef, onClose);

  useEffect(() => {
    if (!isOpen) return;
    setName(lane?.name ?? "");
    setLaneCode(lane?.lane_code ?? "");
    setDirection(lane?.direction ?? "EXIT");
    setSipDid(lane?.sip_did ?? "");
    setSipExtension(lane?.sip_extension ?? "");
    setParcsProvider(
      lane && PARCS_PROVIDERS.includes(lane.parcs_provider) ? lane.parcs_provider : "MOCK",
    );
    setParcsLaneId(lane?.parcs_lane_id ?? "");
    setIsActive(lane?.is_active ?? true);
    setFieldErrors({});
    setSubmitError(null);
    setSaving(false);
  }, [isOpen, lane]);

  if (!isOpen) return null;

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};
    if (!name.trim()) {
      errors.name = "Enter a lane name (for example, Exit Lane 2).";
    }
    const normalizedCode = laneCode.trim().toUpperCase();
    if (!normalizedCode) {
      errors.lane_code = "Enter a short unique lane code (for example, EXIT-02).";
    } else if (normalizedCode.length > 40) {
      errors.lane_code = "Lane code must be 40 characters or fewer.";
    }
    if (!isValidE164(sipDid)) {
      errors.sip_did = "Enter a valid E.164 phone number (for example, +13055550190).";
    }
    if (!parcsLaneId.trim()) {
      errors.parcs_lane_id = "Enter the controller lane ID used by your gate system.";
    }
    return errors;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const errors = validate();
    setFieldErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length > 0) return;

    const payload = {
      name: name.trim(),
      lane_code: laneCode.trim().toUpperCase(),
      direction,
      sip_did: sipDid.trim(),
      sip_extension: sipExtension.trim(),
      parcs_provider: parcsProvider,
      parcs_lane_id: parcsLaneId.trim(),
      is_active: isActive,
    };

    setSaving(true);
    try {
      const saved = lane
        ? await updateIntercomLane(facilityId, lane.id, payload, activeOrgId ?? undefined)
        : await createIntercomLane(facilityId, payload, activeOrgId ?? undefined);
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        if (/lane_code|code/i.test(err.detail)) {
          setFieldErrors({ lane_code: "This lane code is already used on this property." });
        } else {
          setFieldErrors({
            sip_did: "This SIP number and extension are already assigned to an active lane.",
          });
        }
      } else if (err instanceof ApiError && (err.status === 422 || err.status === 400)) {
        if (/sip_did/i.test(err.detail)) {
          setFieldErrors({
            sip_did: "Enter a valid E.164 phone number (for example, +13055550190).",
          });
        } else {
          setSubmitError(err);
        }
      } else {
        setSubmitError(err);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 !mt-0 flex items-center justify-center md:p-4">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
      />

      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative z-50 flex h-full w-full flex-col bg-navy-800 shadow-2xl focus:outline-none md:h-auto md:max-h-[90vh] md:max-w-lg md:rounded-xl md:border md:border-white/10"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <h2 id={titleId} className="text-base font-semibold text-white">
            {lane ? "Edit lane" : "Add lane"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lane form"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
            {submitError ? <ErrorNotice error={submitError} compact /> : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="lane-name-input" className="block text-xs font-medium text-slate-300">
                  Lane name
                </label>
                <input
                  id="lane-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) setFieldErrors((f) => ({ ...f, name: undefined }));
                  }}
                  aria-describedby={fieldErrors.name ? "lane-name-error" : undefined}
                  placeholder="Exit Lane 2"
                  className="mt-1.5 min-h-[40px] w-full rounded-md border border-white/10 bg-navy-900 px-3 text-sm text-white placeholder:text-slate-500 focus:border-electric-400 focus:outline-none"
                />
                {fieldErrors.name && (
                  <p id="lane-name-error" className="mt-1 text-xs text-rose-300">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="lane-code-input" className="block text-xs font-medium text-slate-300">
                  Lane code
                </label>
                <input
                  id="lane-code-input"
                  type="text"
                  value={laneCode}
                  onChange={(e) => {
                    setLaneCode(e.target.value.toUpperCase());
                    if (fieldErrors.lane_code) {
                      setFieldErrors((f) => ({ ...f, lane_code: undefined }));
                    }
                  }}
                  aria-describedby={fieldErrors.lane_code ? "lane-code-error" : undefined}
                  placeholder="EXIT-02"
                  className="mt-1.5 min-h-[40px] w-full rounded-md border border-white/10 bg-navy-900 px-3 text-sm uppercase text-white tabular-nums placeholder:text-slate-500 focus:border-electric-400 focus:outline-none"
                />
                {fieldErrors.lane_code && (
                  <p id="lane-code-error" className="mt-1 text-xs text-rose-300">
                    {fieldErrors.lane_code}
                  </p>
                )}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300">Direction</span>
              <div
                role="radiogroup"
                aria-label="Lane direction"
                className="mt-1.5 grid grid-cols-2 gap-1 rounded-md border border-white/10 bg-navy-900 p-1"
              >
                {INTERCOM_DIRECTIONS.map((dir) => {
                  const selected = direction === dir;
                  return (
                    <button
                      key={dir}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setDirection(dir)}
                      className={clsx(
                        "min-h-[38px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400",
                        selected
                          ? "bg-electric-200 text-ink"
                          : "text-slate-300 hover:bg-white/[0.05] hover:text-white",
                      )}
                    >
                      {dir === "EXIT" ? "Exit" : "Entry"}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="lane-sip-did" className="block text-xs font-medium text-slate-300">
                  SIP phone number
                </label>
                <input
                  id="lane-sip-did"
                  type="tel"
                  value={sipDid}
                  onChange={(e) => {
                    setSipDid(e.target.value);
                    if (fieldErrors.sip_did) {
                      setFieldErrors((f) => ({ ...f, sip_did: undefined }));
                    }
                  }}
                  aria-describedby={fieldErrors.sip_did ? "lane-sip-error" : "lane-sip-hint"}
                  placeholder="+13055550190"
                  className="mt-1.5 min-h-[40px] w-full rounded-md border border-white/10 bg-navy-900 px-3 text-sm text-white tabular-nums placeholder:text-slate-500 focus:border-electric-400 focus:outline-none"
                />
                {fieldErrors.sip_did ? (
                  <p id="lane-sip-error" className="mt-1 text-xs text-rose-300">
                    {fieldErrors.sip_did}
                  </p>
                ) : (
                  <p id="lane-sip-hint" className="mt-1 text-[11px] text-slate-400">
                    International E.164 format.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="lane-sip-ext" className="block text-xs font-medium text-slate-300">
                  SIP extension
                </label>
                <input
                  id="lane-sip-ext"
                  type="text"
                  value={sipExtension}
                  onChange={(e) => setSipExtension(e.target.value)}
                  placeholder="202"
                  className="mt-1.5 min-h-[40px] w-full rounded-md border border-white/10 bg-navy-900 px-3 text-sm text-white tabular-nums placeholder:text-slate-500 focus:border-electric-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="lane-provider" className="block text-xs font-medium text-slate-300">
                  Gate controller
                </label>
                <select
                  id="lane-provider"
                  value={parcsProvider}
                  onChange={(e) => setParcsProvider(e.target.value as ParcsProvider)}
                  className="mt-1.5 min-h-[40px] w-full rounded-md border border-white/10 bg-navy-900 px-3 text-sm text-white focus:border-electric-400 focus:outline-none"
                >
                  {PROVIDER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="lane-controller-id"
                  className="block text-xs font-medium text-slate-300"
                >
                  Controller lane ID
                </label>
                <input
                  id="lane-controller-id"
                  type="text"
                  value={parcsLaneId}
                  onChange={(e) => {
                    setParcsLaneId(e.target.value);
                    if (fieldErrors.parcs_lane_id) {
                      setFieldErrors((f) => ({ ...f, parcs_lane_id: undefined }));
                    }
                  }}
                  aria-describedby={fieldErrors.parcs_lane_id ? "lane-ctrl-error" : undefined}
                  placeholder="lane-exit-02"
                  className="mt-1.5 min-h-[40px] w-full rounded-md border border-white/10 bg-navy-900 px-3 text-sm text-white placeholder:text-slate-500 focus:border-electric-400 focus:outline-none"
                />
                {fieldErrors.parcs_lane_id && (
                  <p id="lane-ctrl-error" className="mt-1 text-xs text-rose-300">
                    {fieldErrors.parcs_lane_id}
                  </p>
                )}
              </div>
            </div>

            {parcsProvider === "MOCK" && (
              <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                Simulation mode tests the full call flow without opening a physical gate.
              </div>
            )}

            <div className="flex items-center justify-between gap-4 rounded-lg border border-white/[0.08] bg-navy-900/60 px-3.5 py-3">
              <div>
                <p id="lane-active-label" className="text-sm font-medium text-white">
                  Accept inbound calls on this lane
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Paused lanes reject automated openings safely.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isActive}
                aria-labelledby="lane-active-label"
                onClick={() => setIsActive((v) => !v)}
                className={clsx(
                  "relative inline-flex h-6 w-11 shrink-0 after:absolute after:-inset-2.5 after:content-[''] cursor-pointer items-center rounded-md border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400",
                  isActive
                    ? "border-electric-400/50 bg-electric-500/30"
                    : "border-white/15 bg-navy-700",
                )}
              >
                <span
                  className={clsx(
                    "inline-block h-4 w-4 rounded-sm bg-white transition-transform duration-150",
                    isActive ? "translate-x-5" : "translate-x-1",
                  )}
                />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] px-5 py-4">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Saving..." : "Save lane"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
