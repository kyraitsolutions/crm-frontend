import { KyraCombobox } from "@/components/kyra/kyra-combobox";
import { Input } from "@/components/ui/input";
import { LANGUAGES } from "@/constants";
import React from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import type { TemplateForm } from "../../validations/template.schema";
// import type { TemplateForm } from "../../types/template.type";
// import { CategoryGuidelines } from "./CategoryGuidelines";
// import { VariablesLibrary } from "./VariablesLibrary";

export const TemplateDetailsPanel: React.FC = () => {
  // const {
  //   // templateName,
  //   // setTemplateName,
  //   // language,
  //   // setLanguage,
  //   // suggestedVariables,
  //   insertVariableToBody,
  // } = useTemplateStore();

  const {
    control,
    formState: { errors },
  } = useFormContext<TemplateForm>();

  const templateName = useWatch({ control, name: "templateName" });
  // const language = useWatch({ control, name: "language" });

  // const handleInsert = (varName: string) => {
  //   insertVariableToBody(varName, getBodyCursorPos());
  // };

  return (
    <div className="flex flex-col gap-5">
      {/* Name and language side by side (equal halves), stacked on narrow screens. */}
      <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
        {/* Template Name */}
        <div>
          <label className="block text-sm font-medium text-[var(--ky-text)] mb-1">
            Template Name
          </label>
          <div className="relative">
            {/* <Input
              className="input-field pr-14"
              {...register("templateName")}
              type="text"
              value={templateName}
              onChange={handleNameChange}
              maxLength={512}
              placeholder="e.g. order_confirmation"
            /> */}
            <Controller
              name="templateName"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  className="input-field pr-14"
                  maxLength={512}
                  placeholder="e.g. order_confirmation"
                  onChange={(e) => {
                    field.onChange(
                      e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""),
                    );
                  }}
                />
              )}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--ky-text-secondary)] pointer-events-none">
              {templateName.length}/512
            </span>

            <p className="mt-1 text-xs text-red-500">
              {errors?.templateName?.message}
            </p>
          </div>
          <p className="text-[11px] text-[var(--ky-text-secondary)] mt-1">
            Use lowercase letters and underscores only. e.g. order_confirmation
          </p>
        </div>

        {/* Language */}
        <div>
          <label className="block text-sm  w-full font-medium text-[var(--ky-text)] mb-1">
            Language
          </label>
          <Controller
            control={control}
            name="language"
            render={({ field }) => (
              <KyraCombobox value={field.value} onValueChange={field.onChange} options={LANGUAGES.map((l) => ({ value: String(l.value), label: String(l.label) }))} aria-label="Language" />
            )}
          />
          {/* <Select
            value={language}
            onValueChange={(val) => setLanguage(val as string)}
          >
            <SelectTrigger className="input-field w-full rounded-xl!">
              <SelectValue placeholder="Select language" />
            </SelectTrigger>
            <SelectContent className="rounded-xl!">
              {LANGUAGES.map((l) => (
                <SelectItem key={l.value} value={l.value}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select> */}
          <p className="text-xs text-[var(--ky-text-secondary)] mt-1">
            Select the language for your template.
          </p>
        </div>
      </div>

      {/* Variables Library */}
      {/* <VariablesLibrary
        suggestedVariables={suggestedVariables}
        onInsert={handleInsert}
      /> */}
    </div>
  );
};

// import React from "react";
// import { Plus } from "lucide-react";
// import { useTemplateStore } from "../../store/template-builder.store";
// import type {
//   TemplateCategory,
//   TemplateLanguage,
// } from "../../types/template.type";

// const CATEGORIES: TemplateCategory[] = [
//   "Marketing",
//   "Utility",
//   "Authentication",
// ];
// const LANGUAGES: TemplateLanguage[] = [
//   "English (US)",
//   "Hindi",
//   "Spanish",
//   "French",
// ];
// const TYPES = ["Marketing", "Utility", "Authentication"] as const;

// const UTILITY_COMPONENTS = {
//   allowed: [
//     "Header",
//     "Body",
//     "Footer",
//     "Quick Reply Buttons",
//     "URL Button",
//     "Phone Number Button",
//   ],
//   disallowed: ["Copy Code Button", "OTP Button"],
// };

// export const TemplateDetailsPanel: React.FC = () => {
//   const {
//     templateName,
//     setTemplateName,
//     category,
//     setCategory,
//     language,
//     setLanguage,
//     templateType,
//     setTemplateType,
//     suggestedVariables,
//     insertVariableToBody,
//   } = useTemplateStore();

//   const [varTab, setVarTab] = React.useState<"Suggested" | "Custom">(
//     "Suggested",
//   );
//   const [customVarInput, setCustomVarInput] = React.useState("");
//   const [customVars, setCustomVars] = React.useState<string[]>([]);

//   const handleAddCustomVar = () => {
//     if (!customVarInput.trim()) return;
//     const formatted = customVarInput.trim().toLowerCase().replace(/\s+/g, "_");
//     setCustomVars((prev) => [...prev, formatted]);
//     setCustomVarInput("");
//   };

//   return (
//     <div className="flex flex-col gap-5">
//       {/* Template Name */}
//       <div>
//         <label className="block text-sm font-medium text-[var(--ky-text)] mb-1">
//           Template Name
//         </label>
//         <div className="relative">
//           <input
//             type="text"
//             value={templateName}
//             onChange={(e) =>
//               setTemplateName(e.target.value.toLowerCase().replace(/\s+/g, "_"))
//             }
//             maxLength={512}
//             className="w-full border border-[var(--ky-border)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ky-ring)] focus:border-transparent"
//           />
//           <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--ky-text-secondary)]">
//             {templateName.length}/512
//           </span>
//         </div>
//         <p className="text-xs text-[var(--ky-text-secondary)] mt-1">
//           Use lowercase letters and underscores only.
//         </p>
//       </div>

//       {/* Category */}
//       <div>
//         <label className="block text-sm font-medium text-[var(--ky-text)] mb-1">
//           Category
//         </label>
//         <div className="relative">
//           <select
//             value={category}
//             onChange={(e) => setCategory(e.target.value as TemplateCategory)}
//             className="w-full border border-[var(--ky-border)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ky-ring)] bg-[var(--ky-bg-surface)] appearance-none"
//           >
//             {CATEGORIES.map((c) => (
//               <option key={c} value={c}>
//                 {c}
//               </option>
//             ))}
//           </select>
//         </div>
//         <p className="text-xs text-[var(--ky-text-secondary)] mt-1">
//           Choose the category that best fits your message.
//         </p>

//         {/* Category Guidelines */}
//         <div className="mt-2 rounded-lg border border-[var(--ky-primary-subtle-border)] bg-[var(--ky-primary-subtle)] p-3">
//           <div className="flex items-center gap-2 mb-1">
//             <span className="text-[var(--ky-primary-text)]">ℹ️</span>
//             <span className="text-sm font-medium text-[var(--ky-primary-text)]">
//               Category Guidelines
//             </span>
//           </div>
//           <p className="text-xs text-[var(--ky-primary-text)] mb-1">
//             Utility templates are for order updates, account alerts,
//             transactions and more.
//           </p>
//           <button className="text-xs text-[var(--ky-primary-text)] underline font-medium">
//             View Details ↗
//           </button>
//         </div>
//       </div>

//       {/* Language */}
//       <div>
//         <label className="block text-sm font-medium text-[var(--ky-text)] mb-1">
//           Language
//         </label>
//         <select
//           value={language}
//           onChange={(e) => setLanguage(e.target.value as TemplateLanguage)}
//           className="w-full border border-[var(--ky-border)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ky-ring)] bg-[var(--ky-bg-surface)] appearance-none"
//         >
//           {LANGUAGES.map((l) => (
//             <option key={l} value={l}>
//               {l}
//             </option>
//           ))}
//         </select>
//         <p className="text-xs text-[var(--ky-text-secondary)] mt-1">
//           Select the language for your template.
//         </p>
//       </div>

//       {/* Template Type */}
//       {/* <div>
//         <label className="block text-sm font-medium text-[var(--ky-text)] mb-2">
//           Template Type
//         </label>
//         <div className="flex rounded-lg border border-[var(--ky-border)] overflow-hidden">
//           {TYPES.map((t) => (
//             <button
//               key={t}
//               onClick={() => setTemplateType(t)}
//               className={`flex-1 py-2 text-sm font-medium transition-colors ${
//                 templateType === t
//                   ? "bg-[var(--ky-brand-solid)] text-white"
//                   : "bg-[var(--ky-bg-surface)] text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)]"
//               }`}
//             >
//               {t}
//             </button>
//           ))}
//         </div>

//         <div className="mt-3">
//           <p className="text-xs font-medium text-[var(--ky-text-secondary)] mb-2">
//             Allowed Components in Utility
//           </p>
//           <div className="grid grid-cols-2 gap-x-3 gap-y-1">
//             {UTILITY_COMPONENTS.allowed.map((c) => (
//               <div
//                 key={c}
//                 className="flex items-center gap-1.5 text-xs text-[var(--ky-text)]"
//               >
//                 <span className="text-green-500">✓</span> {c}
//               </div>
//             ))}
//             {UTILITY_COMPONENTS.disallowed.map((c) => (
//               <div
//                 key={c}
//                 className="flex items-center gap-1.5 text-xs text-[var(--ky-text-secondary)]"
//               >
//                 <span className="text-red-400">✗</span> {c}
//               </div>
//             ))}
//           </div>
//           <button className="text-xs text-[var(--ky-primary-text)] underline mt-2">
//             Learn about categories ↗
//           </button>
//         </div>
//       </div> */}

//       {/* Variables Library */}
//       <div>
//         <h3 className="text-sm font-semibold text-[var(--ky-text)] mb-0.5">
//           Variables Library
//         </h3>
//         <p className="text-xs text-[var(--ky-text-secondary)] mb-2">
//           Use variables to personalize your message.
//         </p>

//         {/* Tabs */}
//         <div className="flex border-b border-[var(--ky-border)] mb-3">
//           {(["Suggested", "Custom"] as const).map((tab) => (
//             <button
//               key={tab}
//               onClick={() => setVarTab(tab)}
//               className={`pb-2 px-3 text-sm font-medium transition-colors ${
//                 varTab === tab
//                   ? "border-b-2 border-[var(--ky-brand-solid)] text-[var(--ky-primary-text)]"
//                   : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]"
//               }`}
//             >
//               {tab}
//             </button>
//           ))}
//         </div>

//         {varTab === "Suggested" ? (
//           <div className="flex flex-wrap gap-2">
//             {suggestedVariables.map((v) => (
//               <button
//                 key={v}
//                 onClick={() => insertVariableToBody(v)}
//                 className="px-2.5 py-1 rounded-full border border-[var(--ky-border)] text-xs text-[var(--ky-text)] hover:border-[var(--ky-brand-solid)] hover:text-[var(--ky-primary-text)] hover:bg-[var(--ky-primary-subtle)] transition-colors"
//               >
//                 {v.startsWith("order_") ||
//                 v.startsWith("tracking_") ||
//                 v.startsWith("appointment_") ||
//                 v === "order_id" ||
//                 v === "order_date"
//                   ? `+ ${v}`
//                   : v}
//               </button>
//             ))}
//           </div>
//         ) : (
//           <div>
//             <div className="flex gap-2 mb-2">
//               <input
//                 type="text"
//                 value={customVarInput}
//                 onChange={(e) => setCustomVarInput(e.target.value)}
//                 onKeyDown={(e) => e.key === "Enter" && handleAddCustomVar()}
//                 placeholder="Enter variable name"
//                 className="flex-1 border border-[var(--ky-border)] rounded px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--ky-ring)]"
//               />
//               <button
//                 onClick={handleAddCustomVar}
//                 className="px-3 py-1.5 bg-[var(--ky-brand-solid)] text-white rounded text-xs hover:bg-[var(--ky-primary-hover)]"
//               >
//                 Add
//               </button>
//             </div>
//             <div className="flex flex-wrap gap-2">
//               {customVars.map((v) => (
//                 <button
//                   key={v}
//                   onClick={() => insertVariableToBody(v)}
//                   className="px-2.5 py-1 rounded-full border border-[var(--ky-primary-subtle-border)] text-xs text-[var(--ky-primary-text)] hover:bg-[var(--ky-primary-subtle)]"
//                 >
//                   + {v}
//                 </button>
//               ))}
//             </div>
//           </div>
//         )}

//         <button className="mt-3 flex items-center gap-1.5 text-sm text-[var(--ky-primary-text)] font-medium hover:text-[var(--ky-primary-text)]">
//           <Plus size={14} />
//           Add Custom Variable
//         </button>
//       </div>
//     </div>
//   );
// };
