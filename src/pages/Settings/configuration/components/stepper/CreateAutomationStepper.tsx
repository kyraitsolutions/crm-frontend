import React from "react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";
import { useAutomationStore } from "../../store/automation.store";
import ChooseActionsStep from "./ChooseactionsStep";
import ReviewStep from "./ReviewStep";
import SelectTriggerStep from "./SelecttriggerStep";
import SetConditionStep from "./SetconditionStep";
import StepperHeader from "./StepperHeader";

// Create / edit an automation: Trigger → Conditions → Actions → Review (save as draft or publish).
// A dialog now (focus kept inside, Esc closes), in the Kyra colours for light and dark.

const toast = new ToastMessageService();

const CreateAutomationStepper: React.FC = () => {
  const accountId = useAuthStore((s) => s.accountId);
  const { currentStep, draft, setCurrentStep, updateDraft, saveAutomation, setIsCreating, isSaving, editingId } = useAutomationStore();
  const isEditing = Boolean(editingId);

  const next = () => setCurrentStep(currentStep + 1);
  const back = () => setCurrentStep(currentStep - 1);

  const save = async ({ name, status }: { name: string; status: "published" | "draft" }) => {
    try {
      await saveAutomation(String(accountId), { name, status });
      toast.success(isEditing ? `${name} saved` : status === "published" ? `${name} published` : `${name} saved as a draft`);
    } catch (error) {
      toast.apiError((error as ApiError)?.message || "Couldn't save the automation. Try again.");
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && setIsCreating(false)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] hide-scrollbar sm:max-w-2xl [&_[data-slot=dialog-description]]:text-[var(--ky-text-secondary)]">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit automation" : "Create automation"}</DialogTitle>
          <DialogDescription>When something happens, check the conditions, then run the actions.</DialogDescription>
        </DialogHeader>

        <div className="mt-2">
          <StepperHeader currentStep={currentStep} onStepClick={setCurrentStep} />
          {currentStep === 1 && (
            <SelectTriggerStep
              selectedTrigger={draft.trigger}
              // Conditions belong to a trigger: a new trigger starts with none.
              onSelect={(trigger) => updateDraft(trigger === draft.trigger ? { trigger } : { trigger, conditions: [] })}
              onNext={next}
            />
          )}
          {currentStep === 2 && <SetConditionStep trigger={draft.trigger} conditions={draft.conditions} onChange={(conditions) => updateDraft({ conditions })} onBack={back} onNext={next} />}
          {currentStep === 3 && <ChooseActionsStep trigger={draft.trigger} actions={draft.actions} onChange={(actions) => updateDraft({ actions })} onBack={back} onNext={next} />}
          {currentStep === 4 && <ReviewStep draft={draft} onBack={back} onSave={save} loading={isSaving} isEditing={isEditing} />}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CreateAutomationStepper;
