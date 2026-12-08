import clsx from "clsx";
import { formatHumanApiError } from "../../lib/backendApi";
import { Button } from "./Button";

/** Banniere d'erreur sobre et actionnable avec bouton Retry optionnel (TR-134). */
export function ErrorNotice({
  error,
  title = "Unable to load data",
  message,
  onRetry,
  retryLabel = "Retry",
  compact = false,
  className,
}: {
  error?: unknown;
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
  className?: string;
}) {
  const resolvedMessage = message ?? formatHumanApiError(error);

  return (
    <div
      role="alert"
      className={clsx(
        "flex flex-col gap-3 rounded-lg border border-rose-500/25 bg-rose-500/10 sm:flex-row sm:items-center sm:justify-between",
        compact ? "px-3.5 py-2.5" : "p-4",
        className,
      )}
    >
      <div className="min-w-0">
        {!compact && <p className="text-sm font-medium text-rose-200">{title}</p>}
        <p className={clsx("text-xs leading-relaxed text-rose-200/90", !compact && "mt-0.5")}>
          {resolvedMessage}
        </p>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onRetry}
          className="shrink-0 self-start sm:self-center"
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
