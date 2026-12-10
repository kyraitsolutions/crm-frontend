// import React from "react";
// import { ChevronDown, Plus, Trash2, Pencil, GripVertical } from "lucide-react";
// import { useTemplateStore } from "../../store/template-builder.store";
// import type { ButtonStrategy, ButtonType } from "../../types/template.type";

// const BUTTON_STRATEGIES: ButtonStrategy[] = [
//   "No Buttons",
//   "Quick Replies",
//   "Call To Action",
//   "Mixed Actions",
//   "Flow",
// ];
// const BUTTON_TYPES: ButtonType[] = [
//   "URL Button",
//   "Phone Button",
//   "Quick Reply",
// ];
// const HEADER_TYPES = ["Text", "Image", "Video", "Document"] as const;

// // ── Reusable Variable Row ──────────────────────────────────────
// interface VarRowProps {
//   index: number;
//   id: string;
//   name: string;
//   exampleValue: string;
//   onUpdate: (id: string, field: "name" | "exampleValue", value: string) => void;
//   onRemove: (id: string) => void;
// }
// const VariableRow: React.FC<VarRowProps> = ({
//   index,
//   id,
//   name,
//   exampleValue,
//   onUpdate,
//   onRemove,
// }) => (
//   <div className="grid grid-cols-[32px_1fr_1fr_40px] gap-2 items-center text-sm py-1.5 border-b border-[var(--ky-border)] last:border-0">
//     <span className="text-[var(--ky-text-secondary)] text-center">{index}</span>
//     <input
//       value={name}
//       onChange={(e) => onUpdate(id, "name", e.target.value)}
//       placeholder="variable_name"
//       className="border border-[var(--ky-border)] rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[var(--ky-ring)]"
//     />
//     <input
//       value={exampleValue}
//       onChange={(e) => onUpdate(id, "exampleValue", e.target.value)}
//       placeholder="Example value"
//       className="border border-[var(--ky-border)] rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[var(--ky-ring)]"
//     />
//     <div className="flex gap-1 justify-center">
//       <button
//         onClick={() => onRemove(id)}
//         className="text-[var(--ky-text-secondary)] hover:text-red-500 transition-colors"
//       >
//         <Trash2 size={13} />
//       </button>
//     </div>
//   </div>
// );

// // ── Header for variable section ────────────────────────────────
// const VarSectionHeader: React.FC<{ count: number }> = ({ count }) => (
//   <div className="grid grid-cols-[32px_1fr_1fr_40px] gap-2 items-center text-xs font-medium text-[var(--ky-text-secondary)] border-b border-[var(--ky-border)] pb-1.5 mt-2">
//     <span className="text-center">#</span>
//     <span>Variable Name</span>
//     <span>Example Value</span>
//     <span>Actions</span>
//   </div>
// );

// // ── Button Row ─────────────────────────────────────────────────
// interface ButtonRowProps {
//   id: string;
//   type: ButtonType;
//   label: string;
//   value: string;
//   onUpdate: (id: string, field: string, value: string) => void;
//   onRemove: (id: string) => void;
// }
// const ButtonRow: React.FC<ButtonRowProps> = ({
//   id,
//   type,
//   label,
//   value,
//   onUpdate,
//   onRemove,
// }) => (
//   <div className="flex items-center gap-2 py-2 border-b border-[var(--ky-border)] last:border-0">
//     <GripVertical
//       size={14}
//       className="text-[var(--ky-text-secondary)] cursor-grab flex-shrink-0"
//     />
//     <select
//       value={type}
//       onChange={(e) => onUpdate(id, "type", e.target.value)}
//       className="border border-[var(--ky-border)] rounded px-2 py-1.5 text-xs bg-[var(--ky-bg-surface)] focus:outline-none focus:ring-1 focus:ring-[var(--ky-ring)]"
//     >
//       {BUTTON_TYPES.map((t) => (
//         <option key={t} value={t}>
//           {t}
//         </option>
//       ))}
//     </select>
//     <input
//       value={label}
//       onChange={(e) => onUpdate(id, "label", e.target.value)}
//       placeholder="Button label"
//       className="flex-1 border border-[var(--ky-border)] rounded px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-[var(--ky-ring)]"
//     />
//     <input
//       value={value}
//       onChange={(e) => onUpdate(id, "value", e.target.value)}
//       placeholder={
//         type === "URL Button"
//           ? "https://..."
//           : type === "Phone Button"
//             ? "+91..."
//             : "PAYLOAD"
//       }
//       className="flex-1 border border-[var(--ky-border)] rounded px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-[var(--ky-ring)]"
//     />
//     <div className="flex gap-1 flex-shrink-0">
//       <button className="text-[var(--ky-text-secondary)] hover:text-[var(--ky-primary-text)] transition-colors">
//         <Pencil size={13} />
//       </button>
//       <button
//         onClick={() => onRemove(id)}
//         className="text-[var(--ky-text-secondary)] hover:text-red-500 transition-colors"
//       >
//         <Trash2 size={13} />
//       </button>
//     </div>
//   </div>
// );

// // ── Main Component ─────────────────────────────────────────────
// export const TemplateComposerPanel: React.FC = () => {
//   const {
//     headerType,
//     setHeaderType,
//     headerText,
//     setHeaderText,
//     headerVariables,
//     addHeaderVariable,
//     updateHeaderVariable,
//     removeHeaderVariable,

//     bodyText,
//     setBodyText,
//     bodyVariables,
//     addBodyVariable,
//     updateBodyVariable,
//     removeBodyVariable,

//     footerText,
//     setFooterText,

//     buttonStrategy,
//     setButtonStrategy,
//     buttons,
//     addButton,
//     updateButton,
//     removeButton,
//   } = useTemplateStore();

//   const bodyMaxLen = 1024;
//   const headerMaxLen = 60;
//   const footerMaxLen = 60;

//   return (
//     <div className="flex flex-col gap-5">
//       {/* ── Header ─────────────────────────────────────── */}
//       <section className="border border-[var(--ky-border)] rounded-2xl p-4">
//         <div className="flex items-center justify-between mb-3">
//           <div>
//             <span className="font-semibold text-sm text-[var(--ky-text)]">Header</span>
//             <span className="ml-2 text-xs text-[var(--ky-text-secondary)]">(Optional)</span>
//           </div>
//           <button
//             onClick={addHeaderVariable}
//             className="flex items-center gap-1.5 text-xs text-[var(--ky-primary-text)] font-medium border border-[var(--ky-primary-subtle-border)] rounded-lg px-2.5 py-1.5 hover:bg-[var(--ky-primary-subtle)] transition-colors"
//           >
//             <Pencil size={12} /> Add Variable
//           </button>
//         </div>

//         <div className="flex gap-2 mb-2">
//           <div className="relative">
//             <select
//               value={headerType}
//               onChange={(e) => setHeaderType(e.target.value as any)}
//               className="border border-[var(--ky-border)] rounded-lg px-3 py-2 text-sm bg-[var(--ky-bg-surface)] appearance-none pr-7 focus:outline-none focus:ring-2 focus:ring-[var(--ky-ring)]"
//             >
//               {HEADER_TYPES.map((t) => (
//                 <option key={t} value={t}>
//                   {t}
//                 </option>
//               ))}
//             </select>
//             <ChevronDown
//               size={13}
//               className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ky-text-secondary)] pointer-events-none"
//             />
//           </div>
//           {headerType === "Text" && (
//             <div className="relative flex-1">
//               <textarea
//                 value={headerText}
//                 onChange={(e) => setHeaderText(e.target.value)}
//                 maxLength={headerMaxLen}
//                 rows={2}
//                 className="w-full border border-[var(--ky-border)] rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--ky-ring)]"
//               />
//               <span className="absolute right-2 bottom-2 text-xs text-[var(--ky-text-secondary)]">
//                 {headerText.length}/{headerMaxLen}
//               </span>
//             </div>
//           )}
//         </div>

//         <p className="text-xs text-[var(--ky-primary-text)] flex items-center gap-1 mb-2">
//           <span>ℹ️</span> Text headers support 1 variable only.
//         </p>

//         {headerVariables.length > 0 && (
//           <div>
//             <p className="text-xs font-semibold text-[var(--ky-primary-text)] mb-1">
//               Manage Variables ({headerVariables.length})
//             </p>
//             <VarSectionHeader count={headerVariables.length} />
//             {headerVariables.map((v, i) => (
//               <VariableRow
//                 key={v.id}
//                 index={i + 1}
//                 id={v.id}
//                 name={v.name}
//                 exampleValue={v.exampleValue}
//                 onUpdate={updateHeaderVariable}
//                 onRemove={removeHeaderVariable}
//               />
//             ))}
//           </div>
//         )}
//       </section>

//       {/* ── Body ───────────────────────────────────────── */}
//       <section className="border border-[var(--ky-border)] rounded-2xl p-4">
//         <div className="flex items-center justify-between mb-3">
//           <span className="font-semibold text-sm text-[var(--ky-text)]">Body</span>
//           <button
//             onClick={addBodyVariable}
//             className="flex items-center gap-1.5 text-xs text-[var(--ky-primary-text)] font-medium border border-[var(--ky-primary-subtle-border)] rounded-lg px-2.5 py-1.5 hover:bg-[var(--ky-primary-subtle)] transition-colors"
//           >
//             <Pencil size={12} /> Add Variable
//           </button>
//         </div>

//         <div className="relative mb-2">
//           <textarea
//             value={bodyText}
//             onChange={(e) => setBodyText(e.target.value)}
//             maxLength={bodyMaxLen}
//             rows={5}
//             className="w-full border border-[var(--ky-border)] rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--ky-ring)]"
//             placeholder="Enter your message body. Use {{1}}, {{2}} for variables."
//           />
//           <span className="absolute right-2 bottom-2 text-xs text-[var(--ky-text-secondary)]">
//             {bodyText.length}/{bodyMaxLen}
//           </span>
//         </div>

//         {bodyVariables.length > 0 && (
//           <div>
//             <p className="text-xs font-semibold text-[var(--ky-primary-text)] mb-1">
//               Manage Variables ({bodyVariables.length})
//             </p>
//             <VarSectionHeader count={bodyVariables.length} />
//             {bodyVariables.map((v, i) => (
//               <VariableRow
//                 key={v.id}
//                 index={i + 1}
//                 id={v.id}
//                 name={v.name}
//                 exampleValue={v.exampleValue}
//                 onUpdate={updateBodyVariable}
//                 onRemove={removeBodyVariable}
//               />
//             ))}
//           </div>
//         )}
//       </section>

//       {/* ── Footer ─────────────────────────────────────── */}
//       <section className="border border-[var(--ky-border)] rounded-2xl p-4">
//         <div className="flex items-center justify-between mb-3">
//           <div>
//             <span className="font-semibold text-sm text-[var(--ky-text)]">Footer</span>
//             <span className="ml-2 text-xs text-[var(--ky-text-secondary)]">(Optional)</span>
//           </div>
//         </div>
//         <div className="relative">
//           <input
//             type="text"
//             value={footerText}
//             onChange={(e) => setFooterText(e.target.value)}
//             maxLength={footerMaxLen}
//             className="w-full border border-[var(--ky-border)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ky-ring)]"
//             placeholder="Footer text (optional)"
//           />
//           <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--ky-text-secondary)]">
//             {footerText.length}/{footerMaxLen}
//           </span>
//         </div>
//       </section>

//       {/* ── Buttons ────────────────────────────────────── */}
//       <section className="border border-[var(--ky-border)] rounded-2xl p-4">
//         <div className="flex items-center justify-between mb-1">
//           <div>
//             <span className="font-semibold text-sm text-[var(--ky-text)]">Buttons</span>
//             <span className="ml-2 text-xs text-[var(--ky-text-secondary)]">(Optional)</span>
//           </div>
//           <button className="text-xs text-[var(--ky-primary-text)] underline">
//             Button Guidelines ↗
//           </button>
//         </div>
//         <p className="text-xs text-[var(--ky-text-secondary)] mb-3">
//           Add buttons to encourage action. Maximum 10 buttons allowed.
//         </p>

//         {/* Strategy Selector */}
//         <div className="flex flex-wrap gap-1.5 mb-4">
//           {BUTTON_STRATEGIES.map((s) => (
//             <button
//               key={s}
//               onClick={() => setButtonStrategy(s)}
//               className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
//                 buttonStrategy === s
//                   ? "bg-[var(--ky-brand-solid)] text-white border-[var(--ky-brand-solid)]"
//                   : "bg-[var(--ky-bg-surface)] text-[var(--ky-text-secondary)] border-[var(--ky-border)] hover:border-[var(--ky-primary-subtle-border)] hover:text-[var(--ky-primary-text)]"
//               }`}
//             >
//               {s}
//             </button>
//           ))}
//         </div>

//         {/* Button Rows */}
//         {buttons.length > 0 && (
//           <div className="mb-3">
//             {buttons.map((btn) => (
//               <ButtonRow
//                 key={btn.id}
//                 id={btn.id}
//                 type={btn.type}
//                 label={btn.label}
//                 value={btn.value}
//                 onUpdate={updateButton}
//                 onRemove={removeButton}
//               />
//             ))}
//           </div>
//         )}

//         {buttonStrategy !== "No Buttons" && buttons.length < 10 && (
//           <button
//             onClick={addButton}
//             className="flex items-center gap-1.5 text-sm text-[var(--ky-primary-text)] font-medium hover:text-[var(--ky-primary-text)]"
//           >
//             <Plus size={14} /> Add Button
//           </button>
//         )}
//       </section>
//     </div>
//   );
// };

import { useFormContext, type FieldErrors } from "react-hook-form";
import { ToastMessageService } from "@/services";
import type { TemplateForm } from "../../validations/template.schema";
import { isAuthenticationTemplate } from "../../utils/template/auth.utils";
import { AuthenticationEditor } from "./content/authentication/AuthenticationEditor";
import { BodyEditor } from "./content/BodyEditor";
import { ButtonsEditor } from "./content/ButtonEditor";
import { CarouselEditor } from "./content/carousel/CarouselEditor";
import { FooterEditor } from "./content/FooterEditor";
import { HeaderEditor } from "./content/header/HeaderEditor";
import { VariableTypeSelector } from "./content/VariableTypeSelector";
import { FooterActions } from "./shared/FooterActions";
import { TemplateDetailsPanel } from "./TemplateDetailsPanel";

interface ITemplateComposerPanelProps {
  onDiscard: () => void;
  // onSubmit: () => void;
  // onSubmit: SubmitHandler<TemplateForm>;
  onSubmit: (data: TemplateForm) => void | Promise<void>;
  isSubmitting?: boolean;
}

/** First message in a nested react-hook-form error tree (buttons[i].phoneNumber, …). */
const firstErrorMessage = (errors: unknown): string | undefined => {
  if (!errors || typeof errors !== "object") return undefined;
  const { message } = errors as { message?: unknown };
  if (typeof message === "string" && message) return message;
  for (const [key, value] of Object.entries(errors)) {
    if (key === "ref") continue; // a DOM element, not an error
    const found = firstErrorMessage(value);
    if (found) return found;
  }
  return undefined;
};

/** A blocked submit says why (it used to do nothing visible). */
const showFirstError = (errors: FieldErrors<TemplateForm>) => {
  new ToastMessageService().error(firstErrorMessage(errors) ?? "Check the template for errors.");
};

export const TemplateComposerPanel = ({
  onSubmit,
  isSubmitting,
  onDiscard,
}: ITemplateComposerPanelProps) => {
  const { handleSubmit, watch } = useFormContext<TemplateForm>();
  const templateType = watch("templateType");
  const category = watch("category");
  const isCarousel = templateType === "CAROUSEL";
  const isAuth = isAuthenticationTemplate({ category, templateType });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSubmit(onSubmit, showFirstError)();
      }}
      className="space-y-4"
    >
      <TemplateDetailsPanel />
      {isAuth ? (
        <AuthenticationEditor />
      ) : (
        <>
          <VariableTypeSelector />
          {!isCarousel && <HeaderEditor />}
          <BodyEditor />
          {isCarousel ? (
            <CarouselEditor />
          ) : (
            <>
              <FooterEditor />
              <ButtonsEditor />
            </>
          )}
        </>
      )}

      <FooterActions
        onDiscard={onDiscard}
        nextLabel="Submit for Review"
        submit
        isSubmitting={isSubmitting}
      />
    </form>
  );
};

// <div className="space-y-4">
//   <TemplateDetailsPanel />
//   <VariableTypeSelector />
//   <HeaderEditor />
//   <BodyEditor />
//   <FooterEditor />
//   <ButtonsEditor />
//   <FooterActions
//     onDiscard={onDiscard}
//     onNext={onSubmit}
//     nextLabel="Submit for Review"
//     isSubmitting={isSubmitting}
//   />
// </div>
