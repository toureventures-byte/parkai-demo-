import { useCallback, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useDialogAccessibility } from "../intercom/useDialogAccessibility";
import { Button } from "./Button";

export function ConfirmDialog({ title, detail, action = "Remove", onCancel, onConfirm }: {
  title: string; detail: string; action?: string; onCancel: () => void; onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(onCancel);
  latest.current = onCancel;
  useDialogAccessibility(true, box, useCallback(() => latest.current(), []));
  return (
    <div className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-black/60 p-4">
      <div ref={box} role="alertdialog" aria-modal="true" aria-label={title} tabIndex={-1} className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-xl border border-white/10 bg-navy-800 p-6 shadow-2xl focus:outline-none">
        <h2 className="break-words text-lg font-semibold text-white">{title}</h2>
        <p className="mt-2 text-sm text-slate-400">{detail}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={busy}>Keep</Button>
          <Button variant="danger" disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {action}
          </Button>
        </div>
      </div>
    </div>
  );
}
