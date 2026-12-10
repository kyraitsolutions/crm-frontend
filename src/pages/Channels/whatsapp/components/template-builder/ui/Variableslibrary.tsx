import React from "react";
import { SuggestedVariables } from "./SuggestedVariables";

// type VarTab = "Suggested" | "Custom";

interface VariablesLibraryProps {
  suggestedVariables: string[];
  onInsert: (varName: string) => void;
}

export const VariablesLibrary: React.FC<VariablesLibraryProps> = ({
  suggestedVariables,
  onInsert,
}) => {
  // const [activeTab, setActiveTab] = useState<VarTab>("Suggested");

  return (
    <div>
      <h3 className="text-sm font-semibold text-[var(--ky-text)] mb-0.5">
        Variables Library
      </h3>
      <p className="text-xs text-[var(--ky-text-secondary)] mb-2">
        Use variables to personalize your message.
      </p>

      {/* Tab bar */}
      {/* <div className="flex border-b border-[var(--ky-border)] mb-3">
        {(["Suggested", "Custom"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`pb-2 px-3 text-sm font-medium transition-colors ${
              activeTab === tab
                ? "border-b-2 border-[var(--ky-brand-solid)] text-[var(--ky-primary-text)]"
                : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div> */}

      {/* Tab content */}

      <SuggestedVariables variables={suggestedVariables} onInsert={onInsert} />
    </div>
  );
};
