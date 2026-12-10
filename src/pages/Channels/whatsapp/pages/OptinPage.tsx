import { Skeleton } from "@/components/ui/skeleton";
import { whatsappBroadcastService } from "@/pages/WhatsappMarketing/services/whatsapp-broadcast.service";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { CheckSquare, Loader2, Save } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import CampaignOptout from "../components/optin/CampaignOptout";
import OptCard from "../components/optin/OptCard";
import { WA_PRIMARY, WhatsAppPageHeader } from "../settings/WhatsAppPageHeader";

type Rule = { keywords: string[]; autoReply: boolean; message: string };
type OptSettings = { skipOptedOutCampaigns: boolean; optOut: Rule; optIn: Rule };

const DEFAULTS: OptSettings = {
  skipOptedOutCampaigns: true,
  optOut: { keywords: ["Stop"], autoReply: false, message: "You have been opted out of future messages." },
  optIn: { keywords: ["Allow"], autoReply: false, message: "Thanks, you have been opted in to future messages." },
};

/** Trim, drop empties and repeats (case-insensitive) before saving. */
export const cleanKeywords = (keywords: string[]) => {
  const seen = new Set<string>();
  return keywords
    .map((k) => k.trim())
    .filter((k) => {
      const key = k.toLowerCase();
      if (!k || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

const toast = new ToastMessageService();

const OptinPage = () => {
  const { accountId } = useAuthStore();
  const [settings, setSettings] = useState<OptSettings>(DEFAULTS);
  const saved = useRef<string>(JSON.stringify(DEFAULTS));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!accountId) return;
    setLoading(true);
    whatsappBroadcastService
      .getOptIn(String(accountId))
      .then((response) => {
        const doc = response.data?.doc;
        if (!doc) return;
        const next: OptSettings = {
          skipOptedOutCampaigns: doc.skipOptedOutCampaigns !== false,
          optOut: { keywords: doc.optOut?.keywords?.length ? doc.optOut.keywords : DEFAULTS.optOut.keywords, autoReply: Boolean(doc.optOut?.autoReply), message: doc.optOut?.message || DEFAULTS.optOut.message },
          optIn: { keywords: doc.optIn?.keywords?.length ? doc.optIn.keywords : DEFAULTS.optIn.keywords, autoReply: Boolean(doc.optIn?.autoReply), message: doc.optIn?.message || DEFAULTS.optIn.message },
        };
        saved.current = JSON.stringify(next);
        setSettings(next);
      })
      .catch(() => toast.error("Couldn't load opt-in settings. Showing defaults."))
      .finally(() => setLoading(false));
  }, [accountId]);

  const dirty = useMemo(() => JSON.stringify(settings) !== saved.current, [settings]);
  const clash = useMemo(() => {
    const out = new Set(cleanKeywords(settings.optOut.keywords).map((k) => k.toLowerCase()));
    return cleanKeywords(settings.optIn.keywords).find((k) => out.has(k.toLowerCase()));
  }, [settings]);

  const update = (key: "optOut" | "optIn", patch: Partial<Rule>) => setSettings((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));

  const save = async () => {
    if (!accountId) return;
    const payload: OptSettings = {
      ...settings,
      optOut: { ...settings.optOut, keywords: cleanKeywords(settings.optOut.keywords) },
      optIn: { ...settings.optIn, keywords: cleanKeywords(settings.optIn.keywords) },
    };
    if (!payload.optOut.keywords.length || !payload.optIn.keywords.length) {
      toast.error("Add at least one opt-out and one opt-in keyword.");
      return;
    }
    if ((payload.optOut.autoReply && !payload.optOut.message.trim()) || (payload.optIn.autoReply && !payload.optIn.message.trim())) {
      toast.error("Write a reply message, or turn the reply off.");
      return;
    }
    setSaving(true);
    try {
      await whatsappBroadcastService.updateOptIn(String(accountId), payload);
      saved.current = JSON.stringify(payload);
      setSettings(payload);
      toast.success("Opt-in settings saved");
    } catch (error) {
      toast.error((error as { message?: string })?.message || "Couldn't save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl">
      <WhatsAppPageHeader
        icon={CheckSquare}
        title="Opt-in & opt-out"
        description="Customers send a keyword to stop or allow your messages. Opted-out contacts are skipped in campaigns."
        actions={
          <button type="button" onClick={() => void save()} disabled={!dirty || saving || loading || Boolean(clash)} className={WA_PRIMARY}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
            {saving ? "Saving…" : "Save changes"}
          </button>
        }
      />

      {loading ? (
        <div className="space-y-5" aria-busy="true">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : (
        <div className="space-y-5">
          {clash && (
            <p role="alert" className="rounded-xl border border-[var(--ky-border)] bg-[var(--ky-warning-bg)] px-4 py-3 text-sm text-[var(--ky-warning)]">
              “{clash}” is both an opt-out and an opt-in keyword. Use it in one list only.
            </p>
          )}
          <CampaignOptout
            title="Skip opted-out contacts in campaigns"
            description="Campaigns and API sends won't go to contacts who opted out."
            enabled={settings.skipOptedOutCampaigns}
            onChange={(value) => setSettings((prev) => ({ ...prev, skipOptedOutCampaigns: value }))}
          />
          <OptCard
            title="Opt-out keywords"
            description="When a customer sends exactly one of these, they're opted out of your messages."
            responseTitle="Opt-out reply"
            responseDescription="Confirms to the customer that they won't get more messages."
            keywords={settings.optOut.keywords}
            message={settings.optOut.message}
            autoResponseEnabled={settings.optOut.autoReply}
            onToggle={(autoReply) => update("optOut", { autoReply })}
            onKeywordsChange={(keywords) => update("optOut", { keywords })}
            onMessageChange={(message) => update("optOut", { message })}
          />
          <OptCard
            title="Opt-in keywords"
            description="When a customer sends exactly one of these, they're opted back in."
            responseTitle="Opt-in reply"
            responseDescription="Thanks the customer for allowing your messages."
            keywords={settings.optIn.keywords}
            message={settings.optIn.message}
            autoResponseEnabled={settings.optIn.autoReply}
            onToggle={(autoReply) => update("optIn", { autoReply })}
            onKeywordsChange={(keywords) => update("optIn", { keywords })}
            onMessageChange={(message) => update("optIn", { message })}
          />
        </div>
      )}
    </div>
  );
};

export default OptinPage;
