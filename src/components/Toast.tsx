import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { Toaster as Sonner, toast } from "sonner";

/** Sonner のラッパー。左の色帯なし・角丸 8px・1px 枠・16px アイコン。
 *  toast は公開しない(toast.loading の読み込み中アイコンが Sonner 既定の角丸 6px になるため)。通知は notify で出す */
export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      containerAriaLabel="通知"
      icons={{ success: <CircleCheck />, error: <CircleAlert />, info: <Info /> }}
      toastOptions={{ unstyled: true, classNames: { toast: "if-toast", actionButton: "if-toast__action" } }}
    />
  );
}

/** 「元に戻す」付きの完了通知 */
export function notify(message: string, opts: { undo?: () => void; error?: boolean } = {}) {
  const action = opts.undo ? { label: "元に戻す", onClick: opts.undo } : undefined;
  return opts.error ? toast.error(message, { action }) : toast.success(message, { action });
}

