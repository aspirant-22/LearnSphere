/**
 * @AUTHOR: Garima Mittal
 * @FILE: ToastBanner.jsx
 * @RESPONSIBILITY: Displays dismissible success, error, and info notification banners across workspace views.
 * @DEPENDENCIES: lucide-react
 */

import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

const TOAST_STYLES = {
  success: {
    container: "border-emerald-200 bg-emerald-50 text-emerald-800",
    icon: CheckCircle2,
  },
  error: {
    container: "border-red-200 bg-red-50 text-red-800",
    icon: AlertCircle,
  },
  info: {
    container: "border-brand-200 bg-brand-50 text-brand-800",
    icon: Info,
  },
};

export default function ToastBanner({ toast, onDismiss }) {
  if (!toast?.message) {
    return null;
  }

  const variant = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
  const IconComponent = variant.icon;

  return (
    <div
      role="status"
      className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${variant.container}`}
    >
      <div className="flex items-center gap-2.5">
        <IconComponent className="h-4 w-4 shrink-0" />
        <span>{toast.message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-0.5 opacity-70 transition-opacity hover:opacity-100"
          aria-label="Dismiss notification"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
