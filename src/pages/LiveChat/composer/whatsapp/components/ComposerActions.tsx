import type { TTemplate } from "@/pages/Channels/whatsapp/types/templates";
import AttachmentPopup, {
  type AttachmentType,
} from "./composerActions/AttachmentPopu";
import TemplatePopup from "./composerActions/TemplatePopup";
import { TemplateVariablePopup } from "./composerActions/TemplateVariablePopup";
import type { TemplateParam } from "../utils/templateParams";

interface ComposerActionsProps {
  showAttachmentMenu: boolean;
  showTemplateMenu: boolean;
  isRecording: boolean;
  inputRef?: React.RefObject<HTMLInputElement>;

  showVariableMapping: boolean;
  selectedTemplate: TTemplate | null;
  templateVariables: TemplateParam[];
  templateVariableValues: Record<string, string>;

  onCloseAttachment: () => void;
  onTemplateSelected: (template: any) => void;
  onCloseTemplate: () => void;

  onVariableChange: (variable: string, value: string) => void;
  onCloseVariableMapping: () => void;
  onSendTemplate: () => void;

  onAttachmentSelected: (file: File, type: AttachmentType) => void;
  onVoiceRecorded?: (blob: Blob) => void;
}

const ComposerActions = ({
  showAttachmentMenu,
  showTemplateMenu,

  showVariableMapping,
  selectedTemplate,
  templateVariables,
  templateVariableValues,

  onCloseAttachment,
  onTemplateSelected,
  onCloseTemplate,

  onAttachmentSelected,

  onVariableChange,
  onCloseVariableMapping,
  onSendTemplate,

  // onVoiceRecorded,
}: ComposerActionsProps) => {
  return (
    <>
      <AttachmentPopup
        open={showAttachmentMenu}
        onFileSelected={onAttachmentSelected}
        onClose={onCloseAttachment}
      />

      <TemplatePopup
        open={showTemplateMenu}
        onClose={onCloseTemplate}
        onSelect={onTemplateSelected}
      />

      <TemplateVariablePopup
        values={templateVariableValues}
        open={showVariableMapping}
        template={selectedTemplate}
        variables={templateVariables}
        onChange={onVariableChange}
        onClose={onCloseVariableMapping}
        onSend={onSendTemplate}
      />
    </>
  );
};

export default ComposerActions;
