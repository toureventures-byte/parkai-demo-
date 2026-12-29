import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, X } from "lucide-react";
import {
  fetchIntercomCallAudioBlobUrl,
  fetchIntercomCallDetail,
} from "../../lib/backendApi";
import {
  DIRECTION_LABELS,
  LANGUAGE_LABELS,
  formatDurationClock,
  formatFacilityTimestamp,
  formatMotifLabel,
  formatNumberUS,
  formatParcsProvider,
  formatPhoneDisplay,
  getDecisionMeta,
  type IntercomCallDetail,
} from "../../lib/intercomTypes";
import { useAuth } from "../../context/AuthContext";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { ErrorNotice } from "../ui/ErrorNotice";
import { useDialogAccessibility } from "./useDialogAccessibility";

const PLAYBACK_RATES = [1, 1.25, 1.5] as const;

/** Lecteur audio securise consommant un Blob URL authentifie (sans URL publique ni token en query). */
function CallAudioPlayer({
  facilityId,
  callId,
  hasRecording,
  fallbackDurationSeconds,
}: {
  facilityId: string;
  callId: string;
  hasRecording: boolean;
  fallbackDurationSeconds: number;
}) {
  const { activeOrgId } = useAuth();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(fallbackDurationSeconds);
  const [rateIndex, setRateIndex] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);

  const revokeCurrentBlob = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(fallbackDurationSeconds);
    setAudioError(false);

    if (!hasRecording) {
      revokeCurrentBlob();
      setBlobUrl(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    void fetchIntercomCallAudioBlobUrl(facilityId, callId, activeOrgId ?? undefined)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        revokeCurrentBlob();
        blobUrlRef.current = url;
        setBlobUrl(url);
      })
      .catch(() => {
        if (cancelled) return;
        revokeCurrentBlob();
        setBlobUrl(null);
        setAudioError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      revokeCurrentBlob();
    };
  }, [facilityId, callId, hasRecording, activeOrgId, fallbackDurationSeconds, reloadTick, revokeCurrentBlob]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = PLAYBACK_RATES[rateIndex];
    }
  }, [rateIndex, blobUrl]);

  if (!hasRecording) {
    return (
      <div className="rounded-lg border border-white/[0.08] bg-navy-900/70 px-4 py-3 text-xs text-slate-400">
        No audio recording is available for this call.
      </div>
    );
  }

  if (loading) {
    return (
      <div
        aria-label="Loading audio recording"
        className="h-[74px] animate-pulse rounded-lg border border-white/[0.08] bg-navy-900 p-3.5"
      />
    );
  }

  if (audioError || !blobUrl) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/25 bg-rose-500/10 px-4 py-3">
        <p className="text-xs text-rose-200">Recording could not be loaded.</p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setReloadTick((t) => t + 1)}
        >
          Reload audio
        </Button>
      </div>
    );
  }

  const maxDuration = duration > 0 ? duration : Math.max(fallbackDurationSeconds, 1);
  const currentRate = PLAYBACK_RATES[rateIndex];

  const togglePlayback = () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      void el.play().then(() => setIsPlaying(true)).catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setAudioError(true);
      });
    }
  };

  return (
    <div className="rounded-lg border border-white/10 bg-navy-900 p-3.5">
      <audio
        ref={audioRef}
        src={blobUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const metaDuration = e.currentTarget.duration;
          if (Number.isFinite(metaDuration) && metaDuration > 0) {
            setDuration(metaDuration);
          }
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
        onError={() => setAudioError(true)}
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={togglePlayback}
          aria-label={isPlaying ? "Pause recording" : "Play recording"}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg bg-electric-200 text-ink transition-colors hover:bg-electric-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>

        <input
          type="range"
          min={0}
          max={maxDuration}
          step={0.1}
          value={Math.min(currentTime, maxDuration)}
          aria-label="Audio position"
          onChange={(e) => {
            const nextTime = Number(e.target.value);
            setCurrentTime(nextTime);
            if (audioRef.current) {
              audioRef.current.currentTime = nextTime;
            }
          }}
          className="h-2 min-w-[120px] flex-1 cursor-pointer accent-electric-400"
        />

        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
          <span className="text-xs text-slate-300 tabular-nums whitespace-nowrap">
            {formatDurationClock(currentTime)} / {formatDurationClock(maxDuration)}
          </span>
          <button
            type="button"
            onClick={() => setRateIndex((idx) => (idx + 1) % PLAYBACK_RATES.length)}
            aria-label={`Playback speed ${currentRate}x`}
            className="min-h-[36px] rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-slate-200 tabular-nums transition-colors hover:bg-white/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400"
          >
            {currentRate}x
          </button>
        </div>
      </div>
    </div>
  );
}

/** Tiroir lateral affichant les details d'un appel, le lecteur audio Blob et la transcription echappee. */
export function CallDetailDrawer({
  facilityId,
  facilityTimezone,
  callId,
  onClose,
}: {
  facilityId: string;
  facilityTimezone: string;
  callId: string | null;
  onClose: () => void;
}) {
  const { activeOrgId } = useAuth();
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const [detail, setDetail] = useState<IntercomCallDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useDialogAccessibility(Boolean(callId), drawerRef, onClose);

  useEffect(() => {
    if (!callId) {
      setDetail(null);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void fetchIntercomCallDetail(facilityId, callId, activeOrgId ?? undefined)
      .then((res) => {
        if (cancelled) return;
        setDetail(res);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [facilityId, callId, activeOrgId, reloadTick]);

  if (!callId) return null;

  const decisionMeta = detail ? getDecisionMeta(detail.decision) : null;

  return (
    <div className="fixed inset-0 z-40 !mt-0 flex justify-end">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
      />

      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="call-detail-drawer-title"
        tabIndex={-1}
        className="relative z-50 flex h-full w-full flex-col bg-navy-800 shadow-2xl focus:outline-none md:w-[440px] md:border-l md:border-white/10 lg:w-[512px]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div className="min-w-0">
            <h2
              id="call-detail-drawer-title"
              className="text-base font-semibold text-white tabular-nums"
            >
              {detail
                ? formatFacilityTimestamp(detail.started_at, facilityTimezone)
                : "Call details"}
            </h2>
            {decisionMeta && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge tone={decisionMeta.tone} dot>
                  {decisionMeta.label}
                </Badge>
                {detail?.parcs_reference_id && (
                  <span className="text-xs text-slate-400 tabular-nums">
                    Ref #{detail.parcs_reference_id}
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close call details"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {loading ? (
            <div className="space-y-5 animate-pulse" aria-label="Loading call details">
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="h-14 rounded-lg bg-white/[0.05]" />
                ))}
              </div>
              <div className="h-[74px] rounded-lg bg-white/[0.05]" />
              <div className="space-y-2.5">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="h-10 rounded bg-white/[0.05]" />
                ))}
              </div>
            </div>
          ) : error ? (
            <ErrorNotice
              error={error}
              title="Unable to load call details"
              onRetry={() => setReloadTick((t) => t + 1)}
            />
          ) : detail ? (
            <>
              <section aria-label="Call summary">
                <dl className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
                  <div className="rounded-lg border border-white/[0.06] bg-navy-900/60 px-3.5 py-2.5">
                    <dt className="text-[11px] font-medium text-slate-400">Lane</dt>
                    <dd className="mt-0.5 truncate text-sm font-medium text-white">
                      {detail.lane_name || "Unknown lane"}
                      {detail.direction ? ` - ${DIRECTION_LABELS[detail.direction]}` : ""}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-white/[0.06] bg-navy-900/60 px-3.5 py-2.5">
                    <dt className="text-[11px] font-medium text-slate-400">Caller</dt>
                    <dd className="mt-0.5 text-sm font-medium text-white tabular-nums whitespace-nowrap">
                      {formatPhoneDisplay(detail.caller_number)}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-white/[0.06] bg-navy-900/60 px-3.5 py-2.5">
                    <dt className="text-[11px] font-medium text-slate-400">Language</dt>
                    <dd className="mt-0.5 text-sm font-medium text-white">
                      {LANGUAGE_LABELS[detail.language] ?? "English"}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-white/[0.06] bg-navy-900/60 px-3.5 py-2.5">
                    <dt className="text-[11px] font-medium text-slate-400">Reason</dt>
                    <dd className="mt-0.5 text-sm font-medium text-white">
                      {formatMotifLabel(detail.motif)}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-white/[0.06] bg-navy-900/60 px-3.5 py-2.5">
                    <dt className="text-[11px] font-medium text-slate-400">Hardware</dt>
                    <dd className="mt-0.5 text-sm font-medium text-white tabular-nums">
                      {formatParcsProvider(detail.parcs_provider)}
                      {detail.parcs_latency_ms !== null
                        ? ` (${formatNumberUS(detail.parcs_latency_ms)} ms)`
                        : ""}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-white/[0.06] bg-navy-900/60 px-3.5 py-2.5">
                    <dt className="text-[11px] font-medium text-slate-400">Reference</dt>
                    <dd className="mt-0.5 truncate text-sm font-medium text-white tabular-nums">
                      {detail.parcs_reference_id || "-"}
                    </dd>
                  </div>
                </dl>
              </section>

              <section aria-labelledby="call-recording-heading">
                <h3
                  id="call-recording-heading"
                  className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400"
                >
                  Call recording
                </h3>
                <CallAudioPlayer
                  facilityId={facilityId}
                  callId={detail.id}
                  hasRecording={detail.has_recording}
                  fallbackDurationSeconds={detail.duration_seconds}
                />
              </section>

              <section aria-labelledby="call-transcript-heading">
                <h3
                  id="call-transcript-heading"
                  className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400"
                >
                  Transcript
                </h3>

                {detail.transcript_turns && detail.transcript_turns.length > 0 ? (
                  <ol className="space-y-3">
                    {detail.transcript_turns.map((turn, idx) => {
                      const upperSpeaker = turn.speaker.toUpperCase();
                      const isVoiceAi = upperSpeaker === "VOICE_AI" || upperSpeaker === "AI";
                      return (
                        <li
                          key={idx}
                          className={
                            isVoiceAi
                              ? "border-l-2 border-electric-500/40 pl-3"
                              : "border-l-2 border-white/15 pl-3"
                          }
                        >
                          <p className="text-[11px] font-medium text-slate-400">
                            {isVoiceAi ? "Voice AI" : "Caller"}
                          </p>
                          <p className="mt-0.5 max-w-prose break-words text-sm leading-relaxed text-slate-200">
                            {turn.text}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                ) : detail.transcript && detail.transcript.trim().length > 0 ? (
                  <p className="max-w-prose whitespace-pre-wrap break-words rounded-lg border border-white/[0.06] bg-navy-900/50 p-3.5 text-sm leading-relaxed text-slate-200">
                    {detail.transcript}
                  </p>
                ) : (
                  <div className="rounded-lg border border-white/[0.08] bg-navy-900/70 px-4 py-3 text-xs text-slate-400">
                    No speech was captured during this call.
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
