import { useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import ButtonComponent from "~/components/common/forms/ButtonComponent";

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "info";
  isLoading?: boolean;
  confirmDisabled?: boolean;
}

const confirmButtonVariant: Record<string, "danger" | "primary"> = {
  danger: "danger",
  warning: "primary",
  info: "primary",
};

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant = "info",
  isLoading = false,
  confirmDisabled = false,
}: ConfirmDialogProps) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    (
      panel.current?.querySelector(
        "button:not(:disabled)",
      ) as HTMLElement | null
    )?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, [isOpen]);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            if (!isLoading) close.current();
          }
          if (event.key !== "Tab") return;
          const items = Array.from(
            panel.current?.querySelectorAll<HTMLElement>(
              'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
            ) ?? [],
          );
          const first = items[0];
          const last = items[items.length - 1];
          if (!first) {
            event.preventDefault();
            panel.current?.focus();
          } else if (
            event.shiftKey &&
            (document.activeElement === first ||
              document.activeElement === panel.current)
          ) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
        className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl bounce-in"
      >
        <h2
          id={titleId}
          className="text-xl font-bold font-display mb-4 text-gray-900"
        >
          {title}
        </h2>
        <p id={descriptionId} className="text-gray-600 mb-6">
          {message}
        </p>
        <div className="flex justify-end gap-3">
          <ButtonComponent
            variant="secondary"
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelLabel || t("common.cancel")}
          </ButtonComponent>
          <ButtonComponent
            variant={confirmButtonVariant[variant] ?? "primary"}
            onClick={onConfirm}
            disabled={confirmDisabled || isLoading}
            isLoading={isLoading}
          >
            {confirmLabel || t("common.confirm")}
          </ButtonComponent>
        </div>
      </div>
    </div>
  );
}
