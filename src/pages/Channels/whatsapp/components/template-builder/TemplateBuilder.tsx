import React, { useState } from "react";
import { TemplateComposerPanel } from "./TemplateComposerPanel";
import { TemplatePreviewPanel } from "./TemplatePreviewPanel";
// import { TemplateHeader } from "./TemplateHeader";
import {
  TemplateStepIndicator,
  type WizardStepKey,
} from "./TemplateStepIndicator";
import { TemplateSetupStep } from "./TemplateSetupStep";
// import { useTemplateStore } from "../../store/template-builder.store";
import { mapTemplateToPayload } from "../../utils/template/mapper";
import { whatsappTemplateService } from "../../services/whatsapp-template.service";
import { useAuthStore } from "@/stores";
import { FormProvider } from "react-hook-form";
import { useTemplateForm } from "../../hooks/useTemplateForm";
import type { TemplateForm } from "../../validations/template.schema";
import { ArrowLeft, Layers } from "lucide-react";
import { WA_BUTTON, WhatsAppPageHeader } from "../../settings/WhatsAppPageHeader";
import { handleHistoryBack } from "@/utils/back.utils";
// import type { TemplateForm } from "../../types/template.type";
import { ToastMessageService } from "@/services";
import type { ApiError } from "@/types";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/constants";
// import { useTemplateStore } from "../../store/template-builder.store";

export const TemplateBuilder: React.FC = () => {
  const methods = useTemplateForm();
  const taostService = new ToastMessageService();
  const navigate = useNavigate();

  const [step, setStep] = useState<WizardStepKey>("setup");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const accountId = useAuthStore((state) => state.accountId);

  const handleSubmitTemplate = async (data: TemplateForm) => {
    setIsSubmitting(true);

    const payload = mapTemplateToPayload(data);

    try {
      setStep("review");
      const response = await whatsappTemplateService.create(
        String(accountId),
        payload,
      );

      if (response?.status === 201 || response.status === 200) {
        const message = response?.message || "Template created successfully";
        taostService.success(message);

        navigate(`${ROUTES.DASHBOARD}/settings/whatsapp/template-messages`);
      }
    } catch (err) {
      const error = err as ApiError;
      if (error)
        taostService.error(error.message || "Failed to create template");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStep = (step: string) => {
    switch (step) {
      case "setup":
        return <TemplateSetupStep onNext={() => setStep("edit")} />;

      case "edit":
      case "review":
        return (
          <TemplateComposerPanel
            onDiscard={() => setStep("setup")}
            onSubmit={handleSubmitTemplate}
            isSubmitting={isSubmitting}
          />
        );
      default:
        return null;
    }
  };
  return (
    <section className="w-full pb-5">
      <div className="">
        {/* <TemplateHeader /> */}

        {/* <TemplateHeader /> */}
        {/* Figma N7 "WhatsApp template builder": page header, then the form card (no grey band). */}
        <WhatsAppPageHeader
          icon={Layers}
          title="New template"
          description="Create a message template and submit it to WhatsApp for approval."
          actions={
            <button type="button" onClick={handleHistoryBack} className={WA_BUTTON}>
              <ArrowLeft className="size-4" aria-hidden /> Templates
            </button>
          }
        />
        <FormProvider {...methods}>
          <div className="rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]">
            <div className="border-b border-[var(--ky-border)] px-5 py-4">
              <TemplateStepIndicator currentStep={step} />
            </div>
          <div className="grid h-full items-start gap-5 p-5 lg:grid-cols-[1fr_380px] [&>*]:min-w-0">
            {renderStep(step)}

            <div className="flex flex-col space-y-4 lg:sticky lg:top-4">
              {/* <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-5 h-5 rounded-full bg-[var(--ky-text)] text-[var(--ky-bg-surface)] text-xs flex items-center justify-center font-bold">
                3
              </span>
              <h2 className="text-sm font-semibold text-[var(--ky-text)]">Preview</h2>
            </div>
          </div> */}
              <TemplatePreviewPanel />
            </div>
          </div>
          </div>
        </FormProvider>
      </div>
    </section>
  );
};
