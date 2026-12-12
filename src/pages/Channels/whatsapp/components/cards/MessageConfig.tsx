import { Switch } from "@/components/ui/switch";
import { Whatsapp } from "@/icons/icons";
import { Pencil } from "lucide-react";

interface OptCardProps {
  responseTitle: string;
  responseDescription: string;
  message: string;
  autoResponseEnabled: boolean;
  locked?: boolean;
  lockReason?: string;
  onToggle: (value: boolean) => void;
  onConfigure: () => void;
}

const MessageConfig = ({
  responseTitle,
  responseDescription,
  message,
  autoResponseEnabled,
  locked = false,
  lockReason,
  onToggle,
  onConfigure,
}: OptCardProps) => {
  return (
    <div
      className={`rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-4 ${
        locked ? "opacity-70" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[var(--ky-text)]">
            {responseTitle}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--ky-text-secondary)]">
            {responseDescription}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Switch
            checked={autoResponseEnabled && !locked}
            disabled={locked}
            onCheckedChange={onToggle}
          />
          <button
            type="button"
            onClick={onConfigure}
            disabled={locked}
            className="flex items-center gap-1.5 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Pencil size={14} />
            Configure
          </button>
        </div>
      </div>

      <div className="mt-5 flex justify-center">
        <div className="relative max-w-60 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] shadow-sm">
          <div className="absolute -top-2 -left-2">
            <Whatsapp h="18px" w="18px" />
          </div>
          <p className="px-4 py-3 whitespace-pre-wrap text-xs leading-relaxed text-[var(--ky-text)]">
            {message}
          </p>
        </div>
      </div>

      <p className="mt-3 text-center text-xs text-[var(--ky-text-secondary)]">
        {locked ? (
          lockReason
        ) : (
          <>
            Auto response is{" "}
            <span className="font-medium text-[var(--ky-text)]">
              {autoResponseEnabled ? "enabled" : "disabled"}
            </span>
          </>
        )}
      </p>
    </div>
  );
};

export default MessageConfig;
