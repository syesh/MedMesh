import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

/**
 * Confirmation dialog built on native <dialog> with autofocus on the safe Cancel action.
 */
export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    const handleClose = () => {
      dialog.returnValue = '';
      onCancel?.();
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onCancel]);

  const icon =
    variant === 'danger' ? (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
    ) : variant === 'success' ? (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
      </div>
    ) : (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600">
        <Info className="h-5 w-5" aria-hidden="true" />
      </div>
    );

  const confirmClasses =
    variant === 'danger'
      ? 'bg-rose-600 text-white hover:bg-rose-700'
      : variant === 'success'
        ? 'bg-teal-600 text-white hover:bg-teal-700'
        : 'bg-navy-900 text-white hover:bg-navy-800';

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} className="mm-dialog mm-dialog-sm">
      {open && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-start gap-4 p-6">
            {icon}
            <div className="min-w-0">
              <h1 id={titleId} className="text-base font-bold text-navy-900">
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{message}</p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-6 py-3.5">
            <button
              type="button"
              autoFocus
              onClick={() => dialogRef.current?.close()}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm?.();
                dialogRef.current?.close();
              }}
              className={`rounded-lg px-4 py-2 text-sm font-semibold shadow-sm transition ${confirmClasses}`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
