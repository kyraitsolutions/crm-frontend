import { CalendarClock, FileText, MessageCircle, Send, ShieldOff, UsersRound } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  KyraButton,
  KyraDateTimeField,
  KyraPhoneField,
  KyraSelectField,
  kyraInputClass,
  parseLocalDateTime,
  toLocalDateTime,
} from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { FEATURE } from "@/constants/subscription.constant";
import { WHATSAPP_MARKETING_PATHS } from "@/constants/routes/whatsapp-marketing.path";
import { WHATSAPP_PATHS } from "@/constants/routes/whatsapp.path";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";
import { whatsappBroadcastService } from "@/pages/WhatsappMarketing/services/whatsapp-broadcast.service";
import { useWhatsAppMarketingStore } from "@/pages/WhatsappMarketing/store/whatsapp-marketing.store";
import { validatePhone } from "@/utils/phone.utils";

type WhatsAppBroadcastDialogProps = {
  open: boolean;
  accountId: string;
  contactIds: string[];
  selectAllMatching: boolean;
  audienceFilters: Record<string, string>;
  selectedCount: number;
  onClose: () => void;
};

export function WhatsAppBroadcastDialog({
  open,
  accountId,
  contactIds,
  selectAllMatching,
  audienceFilters,
  selectedCount,
  onClose,
}: WhatsAppBroadcastDialogProps) {
  const navigate = useNavigate();
  const id = useId();
  const toast = new ToastMessageService();
  const { templates, context, fetchTemplates, fetchContext } =
    useWhatsAppMarketingStore();
  const [preview, setPreview] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [excludeOptedOut, setExcludeOptedOut] = useState(true);
  const [form, setForm] = useState({
    name: "",
    templateId: "",
    scheduledAt: "",
    testName: "",
    testPhone: "",
  });

  const selectedTemplate = useMemo(
    () => templates.find((item) => String(item.id || item._id) === form.templateId),
    [templates, form.templateId],
  );

  const contactIdKey = contactIds.join(",");
  const filterKey = JSON.stringify(audienceFilters);
  const audience = useMemo(() => {
    if (selectAllMatching) {
      return {
        mode: Object.keys(audienceFilters).length ? ("filters" as const) : ("all" as const),
        filters: audienceFilters,
      };
    }
    return { mode: "contacts" as const, contactIds, filters: {} };
  }, [selectAllMatching, filterKey, contactIdKey]);

  useEffect(() => {
    if (open && accountId) {
      void fetchTemplates(accountId);
      void fetchContext(accountId);
    }
  }, [open, accountId, fetchTemplates, fetchContext]);

  useEffect(() => {
    if (!open || !accountId) return;
    void whatsappBroadcastService
      .previewAudience(accountId, { audience, excludeOptedOut })
      .then((res) => setPreview(res.data?.doc))
      .catch(() => undefined);
  }, [open, accountId, selectAllMatching, contactIdKey, filterKey, excludeOptedOut]);

  const launch = async () => {
    if (!form.templateId) {
      toast.error("Select an approved marketing template");
      return;
    }
    if (scheduleEnabled && !form.scheduledAt) {
      toast.error("Choose a schedule date and time");
      return;
    }
    try {
      setSaving(true);
      const created = await whatsappBroadcastService.createCampaign(accountId, {
        name: form.name || selectedTemplate?.name || "WhatsApp campaign",
        templateId: form.templateId,
        audience,
        excludeOptedOut,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
      const campaign = created.data?.doc;
      if (scheduleEnabled) {
        await whatsappBroadcastService.schedule(accountId, campaign.id, {
          scheduledAt: new Date(form.scheduledAt).toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        });
        toast.success("Campaign scheduled");
      } else {
        await whatsappBroadcastService.sendNow(accountId, campaign.id);
        toast.success("Campaign queued for sending");
      }
      onClose();
      navigate(WHATSAPP_MARKETING_PATHS.campaign(accountId, campaign.id));
    } catch (error: any) {
      toast.error(error?.message || "Could not launch campaign");
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    if (!form.templateId) {
      toast.error("Select a template first");
      return;
    }
    const phoneProblem = validatePhone(form.testPhone, { required: true, label: "WhatsApp number" });
    if (phoneProblem) {
      toast.error(phoneProblem);
      return;
    }
    try {
      setTesting(true);
      await whatsappBroadcastService.test(accountId, {
        templateId: form.templateId,
        name: form.testName,
        // Same shape as before: country code + number, no "+".
        phone: form.testPhone.replace(/\D/g, ""),
      });
      toast.success("Test message sent");
    } catch (error: any) {
      toast.error(error?.message || "Test send failed");
    } finally {
      setTesting(false);
    }
  };

  const quality = String(context?.qualityRating || "UNKNOWN");
  const qualityClass =
    quality === "HIGH"
      ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]"
      : quality === "MEDIUM"
        ? "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]"
        : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]";

  const stats: { label: string; value: React.ReactNode }[] = [
    {
      label: "Quality rating",
      value: <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", qualityClass)}>{quality}</span>,
    },
    { label: "Messaging tier", value: context?.messagingLimitLabel || "—" },
    { label: "Quota left today", value: context?.remainingQuota ?? "—" },
    { label: "Selected", value: preview?.selected ?? selectedCount },
    { label: "Will receive it", value: preview?.finalAudience ?? preview?.eligible ?? "—" },
  ];

  const templateOptions = templates.map((template) => ({
    value: String(template.id || template._id),
    label: `${template.name} (${template.language})`,
  }));

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90vh] w-full max-w-[calc(100%-2rem)] overflow-y-auto border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0 text-[var(--ky-text)] sm:max-w-2xl">
        <FeatureGate feature={FEATURE.WHATSAPP_MESSAGING} loaderClassName="h-32 w-full!">
          <div className="space-y-6 p-6">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <MessageCircle className="size-5 text-[var(--ky-brand-solid)]" aria-hidden />
                WhatsApp these contacts
              </DialogTitle>
              <DialogDescription className="text-[var(--ky-text-secondary)]">
                Pick an approved marketing template. Send it now or schedule it.
              </DialogDescription>
            </DialogHeader>

            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-4 sm:grid-cols-5">
              {stats.map((item) => (
                <div key={item.label} className="min-w-0">
                  <dt className="truncate text-xs text-[var(--ky-text-secondary)]">{item.label}</dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums">{item.value}</dd>
                </div>
              ))}
            </dl>

            <div className="space-y-2">
              <label htmlFor={`${id}-name`} className="text-sm font-medium">
                Campaign name
              </label>
              <input
                id={`${id}-name`}
                className={kyraInputClass}
                value={form.name}
                maxLength={120}
                placeholder={selectedTemplate?.name || "WhatsApp campaign"}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <KyraSelectField
                id={`${id}-template`}
                label="Marketing template"
                placeholder="Pick an approved template"
                searchable={templateOptions.length > 6}
                options={templateOptions}
                value={form.templateId}
                onValueChange={(templateId) => setForm({ ...form, templateId })}
              />
              {!templates.length && (
                <p className="flex items-center gap-2 text-xs text-[var(--ky-text-secondary)]">
                  <FileText className="size-3.5" aria-hidden />
                  No approved marketing templates yet.
                  <Link className="font-medium text-[var(--ky-brand-solid)] hover:underline" to={WHATSAPP_PATHS.getTemplates(accountId)}>
                    Create one
                  </Link>
                </p>
              )}
              {templates.length > 0 && (
                <Link className="inline-block text-xs font-medium text-[var(--ky-brand-solid)] hover:underline" to={WHATSAPP_PATHS.getTemplates(accountId)}>
                  Manage templates
                </Link>
              )}
              {selectedTemplate?.components?.[0]?.text && (
                <p className="whitespace-pre-line rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-3 text-sm">
                  {selectedTemplate.components[0].text}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <ToggleRow
                id={`${id}-schedule`}
                icon={<CalendarClock className="size-4" aria-hidden />}
                title="Schedule it"
                hint="Pick a time up to two months from today."
                checked={scheduleEnabled}
                onChange={setScheduleEnabled}
              />
              {scheduleEnabled && (
                <KyraDateTimeField
                  label="Send at"
                  value={parseLocalDateTime(form.scheduledAt)}
                  min={new Date()}
                  onChange={(date) => setForm({ ...form, scheduledAt: toLocalDateTime(date) })}
                />
              )}
              <ToggleRow
                id={`${id}-optout`}
                icon={<ShieldOff className="size-4" aria-hidden />}
                title="Skip people who opted out"
                hint="They asked not to get marketing messages."
                checked={excludeOptedOut}
                onChange={setExcludeOptedOut}
              />
            </div>

            <fieldset className="space-y-3 rounded-xl border border-[var(--ky-border)] p-4">
              <legend className="px-1 text-sm font-medium">Send a test first</legend>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1.6fr_auto] md:items-start">
                <input
                  aria-label="Name for the test"
                  className={kyraInputClass}
                  placeholder="Name"
                  value={form.testName}
                  onChange={(e) => setForm({ ...form, testName: e.target.value })}
                />
                <KyraPhoneField
                  id={`${id}-test-phone`}
                  ariaLabel="WhatsApp number for the test"
                  placeholder="WhatsApp number"
                  value={form.testPhone}
                  onChange={(testPhone) => setForm((prev) => ({ ...prev, testPhone }))}
                  validationLabel="WhatsApp number"
                />
                <KyraButton variant="secondary" loading={testing} loadingText="Sending" onClick={() => void sendTest()}>
                  <Send className="size-4" aria-hidden />
                  Send test
                </KyraButton>
              </div>
            </fieldset>
          </div>

          <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-6 py-4">
            <p className="flex items-center gap-2 text-sm text-[var(--ky-text-secondary)]">
              <UsersRound className="size-4" aria-hidden />
              {Number(preview?.finalAudience ?? preview?.eligible ?? selectedCount).toLocaleString()} will get it
            </p>
            <div className="flex items-center gap-2">
              <KyraButton variant="ghost" onClick={onClose}>
                Cancel
              </KyraButton>
              <KyraButton
                disabled={!form.templateId}
                loading={saving}
                loadingText={scheduleEnabled ? "Scheduling" : "Sending"}
                onClick={() => void launch()}
              >
                {scheduleEnabled ? <CalendarClock className="size-4" aria-hidden /> : <Send className="size-4" aria-hidden />}
                {scheduleEnabled ? "Schedule" : "Send now"}
              </KyraButton>
            </div>
          </div>
        </FeatureGate>
      </DialogContent>
    </Dialog>
  );
}

function ToggleRow({
  id,
  icon,
  title,
  hint,
  checked,
  onChange,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  hint: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-[var(--ky-border)] p-4">
      <div className="flex gap-3">
        <span className="mt-0.5 text-[var(--ky-text-secondary)]">{icon}</span>
        <div>
          <label htmlFor={id} className="text-sm font-medium">
            {title}
          </label>
          <p className="text-xs text-[var(--ky-text-secondary)]">{hint}</p>
        </div>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
