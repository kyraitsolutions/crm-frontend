import { Skeleton } from "@/components/ui/skeleton";
import { WHATSAPP_PATHS } from "@/constants/routes/whatsapp.path";
import useDebounce from "@/hooks/useDebounce";
import { useAuthStore } from "@/stores";
import { Layers, Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Topbar from "../components/sidebar/Topbar";
// import Explore from "../components/template-builder/Explore";
import TemplateTable from "../components/template-builder/TemplateTable";
import { useTemplateListStore } from "../store/template-list.store";
import { WA_PRIMARY, WhatsAppPageHeader } from "../settings/WhatsAppPageHeader";
import TemplateJourneyModal from "../components/template-builder/ui/TemplateViewer";
import type { TemplateJourney } from "../types/templates/template.type";

const TemplatesPage = () => {
  const navigate = useNavigate();
  const { accountId } = useAuthStore((state) => state);
  const [selectedTemplate, setSelectedTemplate] =
    useState<TemplateJourney | null>(null);
  const [active, setActive] = useState<
    "explore" | "all" | "draft" | "pending" | "approved" | "action-required"
  >("all");
  const [searchInputValue, setSearchInputValue] = useState("");

  const { fetchTemplates, filters, setStatus, loading, setSearch } =
    useTemplateListStore((state) => state);

  const debounceSearch = useDebounce(searchInputValue, 400);

  const getTemplates = async () => {
    try {
      await fetchTemplates(String(accountId));
    } catch (error) {
      console.log(error);
    }
  };

  const handleTabChange = (tab: typeof active) => {
    setActive(tab);

    switch (tab) {
      // case "explore":
      case "all":
        setStatus(undefined);
        break;

      case "draft":
        setStatus("DRAFT");
        break;

      case "pending":
        setStatus("PENDING");
        break;

      case "approved":
        setStatus("APPROVED");
        break;

      case "action-required":
        setStatus("REJECTED");
        break;

      default:
        setStatus(undefined);
    }
  };

  const renderStep = (status: string) => {
    switch (status) {
      // case "explore":
      //   return <Explore />;
      case "action-required":
        return (
          <TemplateTable
            selectedTemplate={selectedTemplate}
            setSelectedTemplate={setSelectedTemplate}
            type={"rejected"}
          />
        );
      default:
        return (
          <TemplateTable
            selectedTemplate={selectedTemplate}
            setSelectedTemplate={setSelectedTemplate}
            type={status}
          />
        );
    }
  };

  useEffect(() => {
    setSearch(debounceSearch);
  }, [debounceSearch]);

  useEffect(() => {
    if (!accountId || active === "explore") return;
    getTemplates();
  }, [filters, accountId, active]);

  return (
    <div className="mx-auto max-w-7xl">
      <WhatsAppPageHeader
        icon={Layers}
        title="Templates"
        description="Pre-approved messages you can send any time, including to start a chat or run a campaign."
        actions={
          <button type="button" onClick={() => navigate(WHATSAPP_PATHS.createTemplates())} className={WA_PRIMARY}>
            <Plus className="size-4" aria-hidden /> Create template
          </button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <Topbar active={active} onChange={handleTabChange} />
        <label className="relative block w-full shrink-0 lg:w-72">
          <span className="sr-only">Search templates</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
          <input
            type="search"
            placeholder="Search by name"
            value={searchInputValue}
            onChange={(e) => setSearchInputValue(e.target.value)}
            className="h-9 w-full rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] pl-9 pr-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
          />
        </label>
      </div>

      {selectedTemplate && (
        <TemplateJourneyModal
          template={selectedTemplate}
          onClose={() => setSelectedTemplate(null)}
        />
      )}

      {loading ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading templates">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-12 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="pb-6">{renderStep(active)}</div>
      )}
    </div>
  );
};

export default TemplatesPage;
