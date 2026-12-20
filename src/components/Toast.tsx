import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import type { Notice } from "../types";

interface ToastProps {
  notice: Notice | null;
  onDismiss: () => void;
}

export function Toast({ notice, onDismiss }: ToastProps) {
  if (!notice) return null;
  const Icon = notice.tone === "error" ? CircleAlert : notice.tone === "success" ? CircleCheck : Info;
  return (
    <div
      className={`toast toast-${notice.tone}`}
      role={notice.tone === "error" ? "alert" : "status"}
      aria-live={notice.tone === "error" ? "assertive" : "polite"}
    >
      <span className="toast-icon" aria-hidden="true">
        <Icon size={20} />
      </span>
      <p>{notice.message}</p>
      <button type="button" className="toast-close" onClick={onDismiss} aria-label="Fermer la notification">
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

