import { KyraCombobox } from "@/components/kyra/kyra-combobox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { WHATSAPP_PATHS } from "@/constants/routes/whatsapp.path";
import { Link } from "react-router-dom";
import type {
  AutoReplyConfig,
  AutoReplyType,
  LiveChatTemplateOption,
} from "../../types/live-chat.type";

type Props = {
  open: boolean;
  title: string;
  description: string;
  saving?: boolean;
  value: AutoReplyConfig;
  templates: LiveChatTemplateOption[];
  onChange: (value: AutoReplyConfig) => void;
  onClose: () => void;
  onSave: () => void;
};

const AutoReplyConfigureDialog = ({
  open,
  title,
  description,
  saving,
  value,
  templates,
  onChange,
  onClose,
  onSave,
}: Props) => {
  const selected = templates.find(
    (item) => item.id === value.templateId || item.name === value.templateName,
  );

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div className="space-y-3">
            <Label>Message type</Label>
            <RadioGroup
              value={value.type}
              onValueChange={(type) =>
                onChange({ ...value, type: type as AutoReplyType })
              }
              className="flex gap-6"
            >
              <label className="flex items-center gap-2 text-sm">
                <RadioGroupItem value="text" />
                Text
              </label>
              <label className="flex items-center gap-2 text-sm">
                <RadioGroupItem value="template" />
                Template
              </label>
            </RadioGroup>
          </div>

          {value.type === "text" ? (
            <div className="space-y-2">
              <Label>Message</Label>
              <Textarea
                value={value.text || ""}
                maxLength={1024}
                rows={5}
                className="rounded-xl resize-none"
                onChange={(event) =>
                  onChange({ ...value, text: event.target.value })
                }
                placeholder="Enter the first-query reply"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Approved template</Label>
              {templates.length ? (
                <KyraCombobox value={selected?.id || ""} onValueChange={(templateId) => {
                    const template = templates.find((item) => item.id === templateId);
                    onChange({
                      ...value,
                      templateId,
                      templateName: template?.name || "",
                      language: template?.language || "en",
                    });
                  }} options={templates.map((template) => ({ value: String(template.id), label: `${template.name} (${template.language})` }))} aria-label="Template" placeholder="Select a template" />
              ) : (
                <p className="text-sm text-[var(--ky-text-secondary)]">
                  No approved templates yet.{" "}
                  <Link
                    className="text-[var(--ky-primary-text)] underline"
                    to={WHATSAPP_PATHS.createTemplates()}
                  >
                    Create a template
                  </Link>
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="rounded-xl bg-[var(--ky-brand-solid)] hover:bg-[var(--ky-primary-hover)]"
            disabled={saving}
            onClick={onSave}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AutoReplyConfigureDialog;
