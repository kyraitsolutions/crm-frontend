import { ClipboardList, Globe, ImagePlus, Loader2, MapPin, MessageCircle, Rocket, Search, Sparkles, Users, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { KyraButton } from "@/components/kyra/kyra-button";
import { KyraCheckbox } from "@/components/kyra/kyra-checkbox";
import { KyraCombobox } from "@/components/kyra/kyra-combobox";
import { kyraInputClass } from "@/components/kyra/kyra-field-styles";
import { KyraFieldLabel } from "@/components/kyra/kyra-field-label";
import { KyraRadioGroup } from "@/components/kyra/kyra-radio-group";
import { KyraSelectField } from "@/components/kyra/kyra-select";
import { KyraDateTimeField } from "@/components/kyra/date-time/kyra-date-time-field";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { WA_CARD } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import type { ApiError } from "@/types";

import { FacebookNotice, formatDate, MUTED, PageAvatar } from "../../settings/facebook-ui";
import { formatMoney } from "../ads-ui";
import { createAdApi, TYPE_LABEL, type TAdType, type TCreateOptions, type TDraft, type TInterest, type TLeadFormOption, type TPlace, type TPostOption } from "./create-ad.state";

// The five steps of Ads › Create ad. Each gets the draft and a patch function; the page keeps
// the draft, checks each step before Next, and saves.

const toast = new ToastMessageService();
type TStepProps = { draft: TDraft; patch: (next: Partial<TDraft>) => void; options: TCreateOptions; accountId: string };

export const CTA_LABEL: Record<string, string> = {
  SIGN_UP: "Sign up",
  APPLY_NOW: "Apply now",
  GET_QUOTE: "Get quote",
  LEARN_MORE: "Learn more",
  SUBSCRIBE: "Subscribe",
  BOOK_NOW: "Book now",
  CONTACT_US: "Contact us",
  DOWNLOAD: "Download",
  GET_OFFER: "Get offer",
  SHOP_NOW: "Shop now",
  WHATSAPP_MESSAGE: "Send WhatsApp message",
  MESSAGE_PAGE: "Send message",
};

const SPECIAL_OPTIONS = [
  { value: "NONE", label: "None of these" },
  { value: "HOUSING", label: "Housing" },
  { value: "EMPLOYMENT", label: "Jobs" },
  { value: "FINANCIAL_PRODUCTS_SERVICES", label: "Loans, credit or insurance" },
  { value: "ISSUES_ELECTIONS_POLITICS", label: "Politics or social issues" },
];

const TYPE_CARDS: { type: TAdType; icon: LucideIcon; description: string }[] = [
  { type: "lead", icon: ClipboardList, description: "People fill in a form inside Facebook or Instagram. Leads land in Kyra." },
  { type: "traffic", icon: Globe, description: "Send people to your website or a landing page." },
  { type: "messages", icon: MessageCircle, description: "People start a chat with you on WhatsApp or Messenger." },
  { type: "boost", icon: Rocket, description: "Show a post from your Page to more people." },
];

const AGES = Array.from({ length: 48 }, (_, i) => 18 + i).map((age) => ({ value: String(age), label: age === 65 ? "65+" : String(age) }));
const RADII = [
  { value: "0", label: "City only" },
  { value: "17", label: "+17 km" },
  { value: "25", label: "+25 km" },
  { value: "40", label: "+40 km" },
  { value: "80", label: "+80 km" },
];
const MAX_IMAGE = 5 * 1024 * 1024;

export function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className={cn(WA_CARD, "p-5 sm:p-6")}>
      <h2 className="text-[15px] font-semibold text-[var(--ky-text)]">{title}</h2>
      {description && <p className={cn("mt-1 text-[13px] leading-5", MUTED)}>{description}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function TextField({ id, label, value, onChange, placeholder, requirement, hint, multiline, max }: { id: string; label: string; value: string; onChange: (value: string) => void; placeholder?: string; requirement?: "required" | "optional"; hint?: string; multiline?: boolean; max?: number }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <KyraFieldLabel htmlFor={id} label={label} requirement={requirement} />
      {multiline ? (
        <textarea id={id} value={value} maxLength={max} rows={4} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className={cn(kyraInputClass, "h-auto min-h-[104px] resize-y py-2.5")} />
      ) : (
        <input id={id} value={value} maxLength={max} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className={kyraInputClass} />
      )}
      {hint && <p className={cn("text-xs leading-4", MUTED)}>{hint}</p>}
    </div>
  );
}

/** Text box that searches Meta as you type and lists what it finds under it. */
function SearchPicker<T>({ id, label, placeholder, search, render, onPick, disabled }: { id: string; label: string; placeholder: string; search: (q: string) => Promise<T[]>; render: (row: T) => { key: string; title: string; detail?: string | null }; onPick: (row: T) => void; disabled?: boolean }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<T[]>([]);
  const [busy, setBusy] = useState(false);
  const latest = useRef("");

  useEffect(() => {
    const term = q.trim();
    latest.current = term;
    if (term.length < 2) {
      setRows([]);
      return;
    }
    const timer = setTimeout(() => {
      setBusy(true);
      search(term)
        .then((found) => latest.current === term && setRows(found))
        .catch((err) => latest.current === term && toast.error((err as ApiError)?.message || "Search didn't work. Try again."))
        .finally(() => latest.current === term && setBusy(false));
    }, 350);
    return () => clearTimeout(timer);
  }, [q, search]);

  return (
    <div className="relative flex min-w-0 flex-col gap-1.5">
      <KyraFieldLabel htmlFor={id} label={label} />
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
        <input id={id} value={q} disabled={disabled} placeholder={placeholder} autoComplete="off" onChange={(event) => setQ(event.target.value)} className={cn(kyraInputClass, "pl-9")} />
        {busy && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-[var(--ky-text-secondary)]" aria-label="Searching" />}
      </div>
      {rows.length > 0 && (
        <ul role="listbox" aria-label={`${label} results`} className="absolute top-full z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-1 shadow-[var(--ky-shadow-md)]">
          {rows.map((row) => {
            const shown = render(row);
            return (
              <li key={shown.key}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => {
                    onPick(row);
                    setQ("");
                    setRows([]);
                  }}
                  className="flex w-full flex-col items-start rounded-lg px-3 py-2 text-left outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:bg-[var(--ky-bg-surface-sunken)]"
                >
                  <span className="text-sm text-[var(--ky-text)]">{shown.title}</span>
                  {shown.detail && <span className={cn("text-xs", MUTED)}>{shown.detail}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Chip({ children, onRemove, label }: { children: ReactNode; onRemove: () => void; label: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] py-1 pl-3 pr-1 text-[13px] text-[var(--ky-text)]">
      <span className="truncate">{children}</span>
      <button type="button" onClick={onRemove} aria-label={`Remove ${label}`} className="grid size-6 place-items-center rounded-full text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-border)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
        <X className="size-3.5" aria-hidden />
      </button>
    </span>
  );
}

/* ---------------------------------- Goal ---------------------------------- */

export function GoalStep({ draft, patch, options }: TStepProps) {
  const pageOptions = options.pages.map((page) => ({ value: page.id, label: page.name, leading: <PageAvatar src={page.picture} name={page.name} size="sm" />, hint: page.instagram ? `@${page.instagram.username}` : undefined }));
  return (
    <>
      <Section title="What should the ad do?" description="Kyra sets up the right Meta campaign for it. You can change the details in the next steps.">
        <div role="radiogroup" aria-label="Ad goal" className="grid gap-3 sm:grid-cols-2">
          {TYPE_CARDS.map(({ type, icon: Icon, description }) => {
            const selected = draft.type === type;
            return (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => patch({ type, callToAction: options.callToActions[type][0] ?? "" })}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-4 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--ky-ring)]",
                  selected ? "border-[var(--ky-primary)] bg-[color-mix(in_oklab,var(--ky-primary)_6%,var(--ky-bg-surface))]" : "border-[var(--ky-border)] hover:border-[var(--ky-border-strong)]",
                )}
              >
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", selected ? "bg-[var(--ky-primary)] text-[var(--ky-brand-on-solid)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]")} aria-hidden>
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-[var(--ky-text)]">{TYPE_LABEL[type]}</span>
                  <span className={cn("mt-0.5 block text-[13px] leading-5", MUTED)}>{description}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Section>
      <Section title="Campaign">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField id="ad-name" label="Campaign name" requirement="required" value={draft.name} max={200} placeholder="e.g. Diwali offer – leads" onChange={(name) => patch({ name })} hint="Only you see this, in Kyra and Ads Manager." />
          <KyraSelectField
            id="ad-page"
            label="Facebook Page"
            requirement="required"
            options={pageOptions}
            value={draft.pageId}
            onValueChange={(pageId) => patch({ pageId, leadFormId: "", postId: "" })}
            placeholder="Choose a Page"
            hint={options.pages.length ? "The ad runs in this Page's name." : "No Pages on this connection. Reconnect Facebook and tick your Page."}
          />
        </div>
        <KyraSelectField
          id="ad-special"
          label="Is the ad about any of these?"
          options={SPECIAL_OPTIONS}
          value={draft.specialCategory}
          onValueChange={(value) => patch({ specialCategory: value as TDraft["specialCategory"] })}
          hint="Meta requires this for housing, jobs, credit and politics, and then limits who you can target by age, gender and interests."
        />
      </Section>
    </>
  );
}

/* -------------------------------- Audience -------------------------------- */

export function AudienceStep({ draft, patch, options, accountId }: TStepProps) {
  const special = draft.specialCategory !== "NONE";
  const searchPlaces = useRef((q: string) => createAdApi.searchPlaces(accountId, q).then((doc) => doc.results)).current;
  const searchInterests = useRef((q: string) => createAdApi.searchInterests(accountId, q).then((doc) => doc.results)).current;
  const addPlace = (place: TPlace) => !draft.places.some((p) => p.key === place.key) && patch({ places: [...draft.places, place] });
  const addInterest = (interest: TInterest) => !draft.interests.some((i) => i.id === interest.id) && patch({ interests: [...draft.interests, interest] });
  const setRadius = (key: string, radius: string) => patch({ places: draft.places.map((p) => (p.key === key ? { ...p, radiusKm: Number(radius) || undefined } : p)) });
  const instagram = options.pages.find((page) => page.id === draft.pageId)?.instagram;

  return (
    <>
      <Section title="Where" description="Countries, states or cities. For a city you can include the area around it.">
        <SearchPicker<TPlace>
          id="ad-places"
          label="Add a place"
          placeholder="Search a country, state or city"
          search={searchPlaces}
          render={(place) => ({ key: place.key, title: place.name, detail: [place.type === "region" ? "State / region" : place.type === "city" ? "City" : "Country", place.detail].filter(Boolean).join(" · ") })}
          onPick={addPlace}
        />
        {draft.places.length > 0 ? (
          <ul className="space-y-2" aria-label="Chosen places">
            {draft.places.map((place) => (
              <li key={place.key} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--ky-border)] px-3 py-2">
                <MapPin className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-sm text-[var(--ky-text)]">
                  {place.name}
                  {place.detail && <span className={cn("ml-1.5 text-xs", MUTED)}>{place.detail}</span>}
                </span>
                {place.type === "city" && (
                  <KyraCombobox aria-label={`Area around ${place.name}`} options={RADII} value={String(place.radiusKm ?? 0)} onValueChange={(value) => setRadius(place.key, value)} className="h-9 w-32" />
                )}
                <KyraButton variant="ghost" size="icon-sm" aria-label={`Remove ${place.name}`} onClick={() => patch({ places: draft.places.filter((p) => p.key !== place.key) })}>
                  <X className="size-4" aria-hidden />
                </KyraButton>
              </li>
            ))}
          </ul>
        ) : (
          <p className={cn("text-[13px]", MUTED)}>No places yet. Add at least one.</p>
        )}
      </Section>

      <Section title="Who" description={special ? "Meta fixes age, gender and interests for this kind of ad, so everyone 18+ in these places can see it." : "Leave it broad and Meta finds the people most likely to respond."}>
        <div className="grid gap-5 sm:grid-cols-3">
          <KyraSelectField id="ad-age-min" label="Age from" options={AGES} value={String(draft.ageMin)} disabled={special} onValueChange={(v) => patch({ ageMin: Number(v) })} />
          <KyraSelectField id="ad-age-max" label="Age to" options={AGES} value={String(draft.ageMax)} disabled={special} onValueChange={(v) => patch({ ageMax: Number(v) })} />
          <div className="flex flex-col gap-1.5">
            <KyraFieldLabel label="Gender" />
            <div className={cn("flex h-11 items-center", special && "pointer-events-none opacity-50")}>
              <KyraRadioGroup
                label="Gender"
                value={draft.gender}
                onValueChange={(gender) => patch({ gender })}
                options={[
                  { value: "all", label: "All" },
                  { value: "1", label: "Men" },
                  { value: "2", label: "Women" },
                ]}
              />
            </div>
          </div>
        </div>
        {!special && (
          <>
            <SearchPicker<TInterest>
              id="ad-interests"
              label="Interests (optional)"
              placeholder="Search interests, e.g. Real estate, Yoga"
              search={searchInterests}
              render={(interest) => ({ key: interest.id, title: interest.name, detail: [interest.path, interest.audience ? `${interest.audience.toLocaleString()} people` : null].filter(Boolean).join(" · ") })}
              onPick={addInterest}
            />
            {draft.interests.length > 0 && (
              <div className="flex flex-wrap gap-2" aria-label="Chosen interests">
                {draft.interests.map((interest) => (
                  <Chip key={interest.id} label={interest.name} onRemove={() => patch({ interests: draft.interests.filter((i) => i.id !== interest.id) })}>
                    {interest.name}
                  </Chip>
                ))}
              </div>
            )}
            <div className="flex items-start justify-between gap-4 rounded-xl bg-[var(--ky-bg-surface-sunken)] p-4">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-[var(--ky-primary-text)]" aria-hidden />
                <div>
                  <p id="ad-advantage-label" className="text-sm font-medium text-[var(--ky-text)]">Let Meta widen the audience (Advantage+)</p>
                  <p className={cn("mt-0.5 text-[13px] leading-5", MUTED)}>Meta may also show the ad to people outside these choices when it expects better results. Usually lowers cost.</p>
                </div>
              </div>
              <Switch aria-labelledby="ad-advantage-label" checked={draft.advantage} onCheckedChange={(advantage) => patch({ advantage })} />
            </div>
          </>
        )}
      </Section>

      <Section title="Placements" description="Where the ad shows.">
        <KyraRadioGroup
          label="Placements"
          value={draft.placements}
          onValueChange={(placements) => patch({ placements })}
          options={[
            { value: "automatic", label: "Automatic (recommended)" },
            { value: "manual", label: "Choose" },
          ]}
        />
        {draft.placements === "manual" && (
          <div className="flex flex-wrap gap-6">
            {(["facebook", "instagram"] as const).map((platform) => (
              <KyraCheckbox
                key={platform}
                id={`ad-platform-${platform}`}
                checked={draft.platforms.includes(platform)}
                onCheckedChange={(on) => patch({ platforms: on ? [...draft.platforms, platform] : draft.platforms.filter((p) => p !== platform) })}
                label={platform === "facebook" ? "Facebook" : instagram ? `Instagram (@${instagram.username})` : "Instagram"}
              />
            ))}
          </div>
        )}
        {draft.placements === "manual" && draft.platforms.includes("instagram") && !instagram && (
          <FacebookNotice>This Page has no Instagram account linked, so Instagram shows the ad under the Page's name.</FacebookNotice>
        )}
      </Section>
    </>
  );
}

export function ReachCard({ reach, loading }: { reach: { lower: number | null; upper: number | null } | null; loading: boolean }) {
  const text = reach?.lower && reach?.upper ? `${compact(reach.lower)} – ${compact(reach.upper)}` : reach?.upper ? compact(reach.upper) : null;
  return (
    <div className={cn(WA_CARD, "flex items-center gap-3 p-4")} aria-live="polite">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" aria-hidden>
        <Users className="size-4" />
      </span>
      <div className="min-w-0">
        <p className={cn("text-xs", MUTED)}>Estimated audience</p>
        <p className="text-sm font-semibold text-[var(--ky-text)]">{loading ? "Checking…" : text ? `${text} people` : "Add a place to see it"}</p>
      </div>
    </div>
  );
}

const compact = (value: number) => new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(value);

/* ---------------------------- Budget & schedule --------------------------- */

export function BudgetStep({ draft, patch, options }: TStepProps) {
  const currency = options.adAccount.currency;
  const amount = Number(draft.amount);
  const days = draft.end ? Math.max(1, Math.ceil((draft.end.getTime() - (draft.start ?? new Date()).getTime()) / 86_400_000)) : null;
  const summary =
    Number.isFinite(amount) && amount > 0
      ? draft.budgetKind === "daily"
        ? `Up to ${formatMoney(amount, currency)} a day${days ? `, about ${formatMoney(amount * days, currency)} over ${days} days` : ", until you pause it"}.`
        : `Up to ${formatMoney(amount, currency)} in total${days ? `, spread over ${days} days` : ""}.`
      : null;

  return (
    <>
      <Section title="Budget" description="Meta never spends more than this. You can change it later from Campaigns.">
        <KyraRadioGroup
          label="Budget type"
          value={draft.budgetKind}
          onValueChange={(budgetKind) => patch({ budgetKind })}
          options={[
            { value: "daily", label: "Daily budget" },
            { value: "lifetime", label: "Total budget" },
          ]}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <KyraFieldLabel htmlFor="ad-amount" label={draft.budgetKind === "daily" ? `Amount per day (${currency ?? ""})` : `Total amount (${currency ?? ""})`} requirement="required" />
            <input id="ad-amount" inputMode="decimal" value={draft.amount} placeholder={options.minDailyBudget ? String(Math.max(options.minDailyBudget, 1)) : "500"} onChange={(event) => patch({ amount: event.target.value.replace(/[^\d.]/g, "") })} className={kyraInputClass} />
            <p className={cn("text-xs leading-4", MUTED)}>{options.minDailyBudget ? `Meta's smallest daily budget here is ${formatMoney(options.minDailyBudget, currency)}.` : "In the ad account's currency."}</p>
          </div>
        </div>
        {summary && <p className="rounded-xl bg-[var(--ky-bg-surface-sunken)] px-4 py-3 text-[13px] text-[var(--ky-text)]">{summary}</p>}
      </Section>
      <Section title="Schedule" description={`Times are in the ad account's time zone${options.adAccount.timezoneName ? ` (${options.adAccount.timezoneName})` : ""}.`}>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <KyraFieldLabel htmlFor="ad-start" label="Start" requirement="optional" />
            <KyraDateTimeField id="ad-start" label="Start" value={draft.start} min={new Date()} allowClear placeholder="As soon as it's published" onChange={(start) => patch({ start })} />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <KyraFieldLabel htmlFor="ad-end" label="End" requirement={draft.budgetKind === "lifetime" ? "required" : "optional"} />
            <KyraDateTimeField id="ad-end" label="End" value={draft.end} min={draft.start ?? new Date()} allowClear placeholder={draft.budgetKind === "lifetime" ? "Pick an end date" : "Keep running"} onChange={(end) => patch({ end })} />
          </div>
        </div>
      </Section>
    </>
  );
}

/* ----------------------------------- Ad ----------------------------------- */

export function AdStep({ draft, patch, options, accountId }: TStepProps) {
  const [forms, setForms] = useState<{ rows: TLeadFormOption[]; warning: string | null } | null>(null);
  const [posts, setPosts] = useState<{ rows: TPostOption[]; warning: string | null } | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!draft.pageId) return;
    if (draft.type === "lead") {
      setForms(null);
      createAdApi
        .leadForms(accountId, draft.pageId)
        .then((doc) => setForms({ rows: doc.forms, warning: doc.warning }))
        .catch((err) => setForms({ rows: [], warning: (err as ApiError)?.message || "Couldn't load the lead forms." }));
    }
    if (draft.type === "boost") {
      setPosts(null);
      createAdApi
        .posts(accountId, draft.pageId)
        .then((doc) => setPosts({ rows: doc.posts, warning: doc.warning }))
        .catch((err) => setPosts({ rows: [], warning: (err as ApiError)?.message || "Couldn't load the posts." }));
    }
  }, [accountId, draft.pageId, draft.type]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g)$/.test(file.type)) return toast.error("Choose a JPG or PNG picture.");
    if (file.size > MAX_IMAGE) return toast.error("The picture is over 5 MB. Choose a smaller one.");
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Couldn't read the picture."));
        reader.readAsDataURL(file);
      });
      const doc = await createAdApi.uploadImage(accountId, dataUrl, file.name);
      patch({ image: { hash: doc.hash, url: doc.url, preview: dataUrl } });
    } catch (err) {
      toast.error((err as ApiError)?.message || "Couldn't upload the picture. Try again.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  if (draft.type === "boost") {
    return (
      <Section title="Post to boost" description="Recent posts from the Page. The ad shows the post as it is, with its likes and comments.">
        {posts?.warning && <FacebookNotice>{posts.warning}</FacebookNotice>}
        {!posts ? (
          <p className={cn("flex items-center gap-2 text-sm", MUTED)}>
            <Loader2 className="size-4 animate-spin" aria-hidden /> Loading posts…
          </p>
        ) : posts.rows.length === 0 ? (
          <p className={cn("text-sm", MUTED)}>No published posts on this Page yet.</p>
        ) : (
          <div role="radiogroup" aria-label="Post to boost" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {posts.rows.map((post) => {
              const selected = draft.postId === post.id;
              return (
                <button
                  key={post.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => patch({ postId: post.id })}
                  className={cn("overflow-hidden rounded-xl border text-left outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ky-ring)]", selected ? "border-[var(--ky-primary)] ring-1 ring-[var(--ky-primary)]" : "border-[var(--ky-border)] hover:border-[var(--ky-border-strong)]")}
                >
                  {post.picture ? <img src={post.picture} alt="" className="h-32 w-full object-cover" /> : <div className="grid h-32 place-items-center bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">Text post</div>}
                  <div className="p-3">
                    <p className="line-clamp-2 text-[13px] text-[var(--ky-text)]">{post.message || "No text"}</p>
                    <p className={cn("mt-1 text-xs", MUTED)}>{formatDate(post.createdTime)}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Section>
    );
  }

  const ctaOptions = (draft.type ? options.callToActions[draft.type] : []).map((value) => ({ value, label: CTA_LABEL[value] ?? value }));
  return (
    <>
      <Section title="Picture" description="JPG or PNG, up to 5 MB. Square (1080 × 1080) works everywhere.">
        <div className="flex flex-wrap items-center gap-4">
          {draft.image ? (
            <img src={draft.image.preview} alt="Ad picture" className="size-24 rounded-xl border border-[var(--ky-border)] object-cover" />
          ) : (
            <span className="grid size-24 place-items-center rounded-xl border border-dashed border-[var(--ky-border-strong)] text-[var(--ky-text-secondary)]" aria-hidden>
              <ImagePlus className="size-6" />
            </span>
          )}
          <input ref={fileRef} type="file" accept="image/png,image/jpeg" className="sr-only" aria-label="Ad picture file" onChange={(event) => void pick(event.target.files?.[0])} />
          <KyraButton variant="secondary" size="sm" loading={uploading} loadingText="Uploading…" onClick={() => fileRef.current?.click()}>
            <ImagePlus className="size-4" aria-hidden /> {draft.image ? "Change picture" : "Upload picture"}
          </KyraButton>
        </div>
      </Section>
      <Section title="Text">
        <TextField id="ad-primary" label="Ad text" requirement="required" multiline max={2000} value={draft.primaryText} onChange={(primaryText) => patch({ primaryText })} placeholder="What you offer and why people should act now." hint="Shows above the picture. Keep the key line in the first 125 characters." />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField id="ad-headline" label="Headline" requirement="optional" max={255} value={draft.headline} onChange={(headline) => patch({ headline })} placeholder="e.g. 20% off this week" />
          <TextField id="ad-description" label="Description" requirement="optional" max={255} value={draft.description} onChange={(description) => patch({ description })} placeholder="A short line under the headline" />
        </div>
      </Section>
      <Section title={draft.type === "lead" ? "Form and button" : draft.type === "traffic" ? "Website and button" : "Chat"}>
        {draft.type === "lead" && (
          <>
            {forms?.warning && <FacebookNotice>{forms.warning}</FacebookNotice>}
            <KyraSelectField
              id="ad-form"
              label="Lead form"
              requirement="required"
              options={(forms?.rows ?? []).map((form) => ({ value: form.id, label: form.name, hint: form.status === "ACTIVE" ? `${form.leads} leads` : (form.status ?? undefined), disabled: form.status != null && form.status !== "ACTIVE" }))}
              value={draft.leadFormId}
              onValueChange={(leadFormId) => patch({ leadFormId })}
              placeholder={forms ? (forms.rows.length ? "Choose a form" : "No forms on this Page") : "Loading forms…"}
              hint="Leads from this form arrive in Kyra under Facebook › Lead forms."
            />
          </>
        )}
        {draft.type === "traffic" && <TextField id="ad-link" label="Website address" requirement="required" max={1000} value={draft.link} onChange={(link) => patch({ link })} placeholder="https://yourwebsite.com/offer" />}
        {draft.type === "messages" ? (
          <div className="flex flex-col gap-2">
            <KyraFieldLabel label="Chat on" />
            <KyraRadioGroup
              label="Chat on"
              value={draft.channel}
              onValueChange={(channel) => patch({ channel })}
              options={[
                { value: "whatsapp", label: "WhatsApp" },
                { value: "messenger", label: "Messenger" },
              ]}
            />
            <p className={cn("text-xs leading-4", MUTED)}>{draft.channel === "whatsapp" ? "Uses the WhatsApp number linked to the Page in Meta Business settings. Chats arrive in Kyra's inbox when that number is connected." : "Chats arrive in the Page's Messenger inbox."}</p>
          </div>
        ) : (
          <KyraSelectField id="ad-cta" label="Button" options={ctaOptions} value={draft.callToAction} onValueChange={(callToAction) => patch({ callToAction })} />
        )}
      </Section>
    </>
  );
}

/* ------------------------------- Live preview ------------------------------ */

export function AdPreview({ draft, options }: { draft: TDraft; options: TCreateOptions }) {
  const page = options.pages.find((row) => row.id === draft.pageId);
  const cta = draft.type === "messages" ? (draft.channel === "messenger" ? "Send message" : "Send WhatsApp message") : CTA_LABEL[draft.callToAction] ?? null;
  const host = (() => {
    try {
      return draft.link ? new URL(draft.link).hostname.replace(/^www\./, "") : null;
    } catch {
      return null;
    }
  })();
  return (
    <div className={cn(WA_CARD, "overflow-hidden")} aria-label="Ad preview">
      <p className={cn("border-b border-[var(--ky-border)] px-4 py-2.5 text-xs font-medium", MUTED)}>Preview · Facebook feed</p>
      <div className="flex items-center gap-2.5 px-4 pt-3">
        <PageAvatar src={page?.picture} name={page?.name ?? "Your Page"} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-[var(--ky-text)]">{page?.name ?? "Your Page"}</p>
          <p className={cn("text-[11px]", MUTED)}>Sponsored</p>
        </div>
      </div>
      {draft.type === "boost" ? (
        <p className={cn("px-4 py-6 text-[13px]", MUTED)}>{draft.postId ? "The chosen post shows here as it is on the Page." : "Choose a post to boost."}</p>
      ) : (
        <>
          <p className="whitespace-pre-line break-words px-4 py-3 text-[13px] leading-5 text-[var(--ky-text)]">{draft.primaryText || <span className={MUTED}>Your ad text shows here.</span>}</p>
          {draft.image ? (
            <img src={draft.image.preview} alt="" className="aspect-square w-full object-cover" />
          ) : (
            <div className="grid aspect-square w-full place-items-center bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">
              <ImagePlus className="size-8" aria-hidden />
            </div>
          )}
          <div className="flex items-center justify-between gap-3 bg-[var(--ky-bg-surface-sunken)] px-4 py-3">
            <div className="min-w-0">
              {host && <p className={cn("truncate text-[11px] uppercase", MUTED)}>{host}</p>}
              <p className="truncate text-[13px] font-semibold text-[var(--ky-text)]">{draft.headline || (draft.type === "lead" ? "Instant form" : "Headline")}</p>
              {draft.description && <p className={cn("truncate text-xs", MUTED)}>{draft.description}</p>}
            </div>
            {cta && <span className="shrink-0 rounded-md border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ky-text)]">{cta}</span>}
          </div>
        </>
      )}
    </div>
  );
}

/* --------------------------------- Review --------------------------------- */

export function ReviewStep({ draft, options, onEdit }: { draft: TDraft; options: TCreateOptions; onEdit: (step: "goal" | "audience" | "budget" | "ad") => void }) {
  const currency = options.adAccount.currency;
  const page = options.pages.find((row) => row.id === draft.pageId);
  const special = draft.specialCategory !== "NONE";
  const rows: { step: "goal" | "audience" | "budget" | "ad"; title: string; lines: string[] }[] = [
    { step: "goal", title: "Goal", lines: [draft.type ? TYPE_LABEL[draft.type] : "—", `“${draft.name}” on ${page?.name ?? "—"}`, ...(special ? [`Special category: ${SPECIAL_OPTIONS.find((o) => o.value === draft.specialCategory)?.label}`] : [])] },
    {
      step: "audience",
      title: "Audience",
      lines: [
        draft.places.map((p) => (p.radiusKm ? `${p.name} +${p.radiusKm} km` : p.name)).join(", ") || "—",
        special ? "Everyone 18+" : `Age ${draft.ageMin}–${draft.ageMax === 65 ? "65+" : draft.ageMax} · ${draft.gender === "all" ? "All genders" : draft.gender === "1" ? "Men" : "Women"}`,
        ...(!special && draft.interests.length ? [`Interests: ${draft.interests.map((i) => i.name).join(", ")}`] : []),
        draft.placements === "automatic" ? "Automatic placements" : `Only on ${draft.platforms.map((p) => (p === "facebook" ? "Facebook" : "Instagram")).join(" and ")}`,
      ],
    },
    {
      step: "budget",
      title: "Budget & schedule",
      lines: [
        `${formatMoney(Number(draft.amount), currency)} ${draft.budgetKind === "daily" ? "a day" : "in total"}`,
        `${draft.start ? `From ${formatDate(draft.start.toISOString(), true)}` : "Starts when published"}${draft.end ? ` · until ${formatDate(draft.end.toISOString(), true)}` : " · no end date"}`,
      ],
    },
    {
      step: "ad",
      title: "Ad",
      lines:
        draft.type === "boost"
          ? ["The chosen Page post"]
          : [draft.primaryText.slice(0, 120) + (draft.primaryText.length > 120 ? "…" : ""), draft.type === "traffic" ? draft.link : draft.type === "messages" ? (draft.channel === "whatsapp" ? "Opens a WhatsApp chat" : "Opens a Messenger chat") : "Opens the lead form"],
    },
  ];
  return (
    <Section title="Check and save" description="Kyra saves the campaign switched off. Publish when you're ready: Meta reviews new ads (usually within a day) before they run.">
      <dl className="divide-y divide-[var(--ky-border)]">
        {rows.map((row) => (
          <div key={row.step} className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <dt className={cn("text-xs font-medium", MUTED)}>{row.title}</dt>
              {row.lines.map((line, i) => (
                <dd key={i} className="mt-1 break-words text-sm text-[var(--ky-text)]">
                  {line}
                </dd>
              ))}
            </div>
            <KyraButton variant="link" size="sm" onClick={() => onEdit(row.step)} aria-label={`Edit ${row.title.toLowerCase()}`}>
              Edit
            </KyraButton>
          </div>
        ))}
      </dl>
    </Section>
  );
}

