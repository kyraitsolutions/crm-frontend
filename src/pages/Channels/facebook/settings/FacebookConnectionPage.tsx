import { CheckCircle2, CircleDashed, ExternalLink, Link2, Link2Off, PlugZap, Unplug, Webhook, type LucideIcon } from "lucide-react";
import { useState, type ComponentType, type ReactNode } from "react";
import { FaInstagram } from "react-icons/fa";

import { KyraButton } from "@/components/kyra/kyra-button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { WA_CARD, WA_DANGER_SOFT, WhatsAppPageHeader } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useIntegrationStore } from "@/stores/integration.store";
import type { ApiError } from "@/types";

import { AdsConnectionCard } from "../ads/AdsConnectionCard";
import { FacebookPermissionsCard } from "./FacebookPermissionsCard";
import { metaService } from "../services/meta.service";
import { useActiveFacebookPage } from "../utils/pages";
import { formatDate, MUTED, PageAvatar, useCanManageFacebook } from "./facebook-ui";

// Settings › Facebook › Page & connection: which Pages Kyra works with and whether each sends
// leads, the Page being viewed (details, Instagram), and Disconnect. Before a Page is connected
// this entry is the connect page instead (FacebookPage.tsx).

const toast = new ToastMessageService();

function StatusRow({ ok, icon: Icon, label, detail }: { ok: boolean | null; icon: LucideIcon | ComponentType<{ className?: string }>; label: string; detail: string }) {
  const StateIcon = ok ? CheckCircle2 : CircleDashed;
  return (
    <li className="flex min-w-0 items-start gap-3 rounded-xl bg-[var(--ky-bg-surface-sunken)] p-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface)] text-[var(--ky-text-secondary)]" aria-hidden>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[var(--ky-text)]">{label}</p>
        <p className={cn("text-xs leading-5", MUTED)}>{detail}</p>
      </div>
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium",
          ok ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]" : ok === false ? "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
        )}
      >
        <StateIcon className="size-3" aria-hidden /> {ok ? "On" : ok === false ? "Off" : "—"}
      </span>
    </li>
  );
}

function Card({ id, title, children, className, action }: { id: string; title: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn(WA_CARD, "min-w-0 p-5", className)}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id={id} className="text-[15px] font-semibold text-[var(--ky-text)]">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className={MUTED}>{label}</dt>
      <dd className="min-w-0 break-words text-right text-[var(--ky-text)]">{children}</dd>
    </div>
  );
}

export default function FacebookConnectionPage() {
  const accountId = useAuthStore((state) => state.accountId);
  const integration = useIntegrationStore((state) => state.integration);
  const getIntegration = useIntegrationStore((state) => state.getIntegration);
  const { metaAccount, pages, activePage, activePageId } = useActiveFacebookPage();
  const canManage = useCanManageFacebook();
  const [switching, setSwitching] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  if (!metaAccount) return null;
  const instagram = activePage?.instagram || metaAccount.instagram;
  const webhookOn = activePage?.webhookSubscribed ?? metaAccount.webhookSubscribed;

  const view = async (pageId: string) => {
    if (!accountId) return;
    setSwitching(pageId);
    try {
      await metaService.setActivePage(String(accountId), pageId);
      await getIntegration("facebook", String(accountId));
      toast.success(`Showing ${pages.find((page) => page.id === pageId)?.name ?? "the Page"}`);
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't switch the Page. Try again.");
    } finally {
      setSwitching(null);
    }
  };

  const disconnect = async () => {
    if (!accountId || !integration?.id) return;
    setDisconnecting(true);
    try {
      await metaService.disconnect({ accountId: String(accountId), integrationId: String(integration.id) });
      setConfirmOpen(false);
      toast.success("Facebook disconnected");
      // The route guard sends the page back to "Connect Facebook" once the integration is gone.
      await getIntegration("facebook", String(accountId));
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't disconnect Facebook. Try again.");
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="w-full">
      <WhatsAppPageHeader eyebrow="Facebook" icon={Link2} title="Page & connection" description="The Facebook Pages Kyra works with, and whether each one sends its leads here." />

      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-3">
        <Card id="fb-status" title="Connection" className="lg:col-span-3">
          <ul className="mt-1 grid gap-3 md:grid-cols-3">
            <StatusRow
              ok={metaAccount.isConnected}
              icon={PlugZap}
              label="Facebook connected"
              detail={metaAccount.connectedAt ? `Since ${formatDate(metaAccount.connectedAt)}` : "Through Meta's official login"}
            />
            <StatusRow
              ok={Boolean(webhookOn)}
              icon={Webhook}
              label="New leads arrive in Kyra"
              detail={webhookOn ? "Lead Ads submissions reach Kyra within seconds." : "Reconnect Facebook so Meta sends this Page's leads to Kyra."}
            />
            <StatusRow ok={Boolean(instagram?.id)} icon={FaInstagram} label="Instagram" detail={instagram?.username ? `@${instagram.username}` : "No Instagram account on this Page"} />
          </ul>
        </Card>

        <Card id="fb-pages" title={pages.length === 1 ? "Connected page" : `Connected pages (${pages.length})`} className="lg:col-span-2">
          <ul className="divide-y divide-[var(--ky-border)]">
            {pages.map((page) => {
              const viewing = page.id === activePageId;
              return (
                <li key={page.id} className="flex flex-wrap items-center gap-3 py-3">
                  <PageAvatar src={page.picture} name={page.name} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-[var(--ky-text)]">
                      <span className="min-w-0 break-words">{page.name}</span>
                      {viewing && pages.length > 1 && (
                        <span className="shrink-0 rounded-md bg-[var(--ky-primary-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ky-primary-text)]">Viewing</span>
                      )}
                    </p>
                    <p className={cn("mt-0.5 flex flex-wrap gap-x-3 text-xs", MUTED)}>
                      {page.category && <span>{page.category}</span>}
                      <span className={page.webhookSubscribed ? "text-[var(--ky-success)]" : "text-[var(--ky-warning)]"}>
                        {page.webhookSubscribed ? "Receiving leads" : "Not receiving leads"}
                      </span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {page.link && (
                      <a
                        href={page.link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md text-[13px] text-[var(--ky-text-secondary)] outline-none hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                      >
                        Open <ExternalLink className="size-3.5" aria-hidden />
                        <span className="sr-only">{page.name} on Facebook (opens in a new tab)</span>
                      </a>
                    )}
                    {!viewing && canManage && (
                      <KyraButton variant="secondary" size="sm" loading={switching === page.id} loadingText="Switching…" disabled={Boolean(switching)} onClick={() => void view(page.id)}>
                        View this Page
                      </KyraButton>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {pages.length > 1 && <p className={cn("mt-2 text-xs", MUTED)}>Posts, lead forms, leads and insights show the Page you're viewing. Leads from every Page reach Kyra.</p>}
        </Card>

        <Card id="fb-instagram" title="Instagram" className="lg:col-span-1">
          {instagram?.id ? (
            <div className="flex items-center gap-3 py-2">
              {instagram.profilePictureUrl ? (
                <img src={instagram.profilePictureUrl} alt="" className="size-12 rounded-full object-cover ring-1 ring-[var(--ky-border)]" />
              ) : (
                <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" aria-hidden>
                  <FaInstagram className="size-5" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--ky-text)]">{instagram.name || instagram.username}</p>
                <p className={cn("text-xs", MUTED)}>{instagram.username ? `@${instagram.username}` : "Instagram professional account"}</p>
              </div>
            </div>
          ) : (
            <div className="py-1">
              <p className="flex items-center gap-2 text-sm text-[var(--ky-text)]">
                <Link2Off className={cn("size-4", MUTED)} aria-hidden /> Not linked to this Page
              </p>
              <ol className={cn("mt-3 list-decimal space-y-1.5 pl-5 text-xs leading-5", MUTED)}>
                <li>Switch the Instagram profile to a professional account.</li>
                <li>Link it to this Facebook Page in Meta Business settings.</li>
                <li>Reconnect Facebook here so Kyra picks it up.</li>
              </ol>
            </div>
          )}
        </Card>

        <FacebookPermissionsCard className="lg:col-span-3" />
        <AdsConnectionCard className="lg:col-span-3" />

        {activePage && (
          <Card id="fb-page-details" title="Page details" className="lg:col-span-3">
            <div className="mb-2 flex items-center gap-3">
              <PageAvatar src={activePage.picture} name={activePage.name} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--ky-text)]">{activePage.name}</p>
                <p className={cn("text-xs", MUTED)}>{activePage.category || "Facebook Page"}</p>
              </div>
            </div>
            <dl className="divide-y divide-[var(--ky-border)]">
              <Detail label="Page ID">
                <span className="font-mono text-[13px]">{activePage.id}</span>
              </Detail>
              <Detail label="Username">{activePage.username ? `@${activePage.username}` : "—"}</Detail>
              <Detail label="Link">
                {activePage.link ? (
                  <a href={activePage.link} target="_blank" rel="noreferrer" className="text-[var(--ky-primary-text)] underline-offset-2 hover:underline">
                    {activePage.link.replace(/^https?:\/\/(www\.)?/, "")}
                  </a>
                ) : (
                  "—"
                )}
              </Detail>
              {(activePage.about || activePage.description) && <Detail label="About">{activePage.about || activePage.description}</Detail>}
            </dl>
          </Card>
        )}

      </div>

      {canManage && (
        <section aria-labelledby="fb-disconnect" className={cn(WA_CARD, "mt-4 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between")}>
          <div>
            <h2 id="fb-disconnect" className="text-[15px] font-semibold text-[var(--ky-text)]">
              Disconnect Facebook
            </h2>
            <p className={cn("mt-0.5 text-sm", MUTED)}>Stops new Lead Ads leads, posts and insights from every Page. Leads already in Kyra stay.</p>
          </div>
          <button type="button" className={WA_DANGER_SOFT} onClick={() => setConfirmOpen(true)}>
            <Unplug className="size-4" aria-hidden /> Disconnect
          </button>
        </section>
      )}

      <Dialog open={confirmOpen} onOpenChange={(open) => !disconnecting && setConfirmOpen(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Disconnect Facebook?</DialogTitle>
            <DialogDescription>
              Kyra stops receiving leads from {pages.length === 1 ? pages[0].name : `all ${pages.length} Pages`}
              {instagram?.username ? ` and stops using @${instagram.username}` : ""}. Leads already in Kyra stay. You can connect again any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <KyraButton variant="secondary" onClick={() => setConfirmOpen(false)} disabled={disconnecting}>
              Cancel
            </KyraButton>
            <KyraButton variant="danger-solid" loading={disconnecting} loadingText="Disconnecting…" onClick={() => void disconnect()}>
              Disconnect
            </KyraButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
