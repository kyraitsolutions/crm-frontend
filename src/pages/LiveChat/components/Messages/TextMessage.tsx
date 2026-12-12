import { Reply } from "lucide-react";
import type { TMessage } from "../../types/message.type";

type TTextMessageProps = {
  message: TMessage;
};

const truncateText = (text: string, limit = 80) => {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit)}...`;
};

const TextMessage = ({ message }: TTextMessageProps) => {
  const msg = message?.type === "text" ? message : null;
  const repliedContext = message?.context?.message;
  // const isIncoming = message.from === "user";

  return (
    <div
      // className={`p-3 space-y-2 rounded-2xl text-sm leading-relaxed max-w-100 w-full text-slate-900 border border-primary/20  ${
      //   isIncoming
      //     ? "bg-white border border-gray-200 rounded-tl-sm"
      //     : "bg-white/60 rounded-tr-sm"
      // }`}
      className="space-y-1.5"
    >
      {/* Quoted message, WhatsApp style: a tinted panel with a green bar. */}
      {repliedContext && (
        <div className="rounded-md border-l-4 border-[var(--ky-chat-quote)] bg-[var(--ky-chat-card)] px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ky-chat-quote)]">
            <Reply size={11} aria-hidden />
            <span>Replying to</span>
          </div>
          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[var(--ky-chat-meta)]">{truncateText(repliedContext)}</p>
        </div>
      )}

      {/* MAIN MESSAGE */}
      <pre className="w-full font-sans text-sm leading-[1.45] whitespace-pre-wrap [overflow-wrap:anywhere]" style={{ color: "inherit", background: "transparent" }}>
        {msg?.body?.text}
      </pre>
    </div>
  );
};

export default TextMessage;

// import { TMessage } from "@/types/message.type";
// import { Bot, Reply, User } from "lucide-react";

// type TTextMessageProps = {
//   message: TMessage;
//   wrapperClass: string;
//   commonClass: string;
//   theme?: {
//     backgroundColor?: string;
//     color?: string;
//   };
//   isBot?: boolean;
// };

// const truncateText = (text: string, limit = 100) => {
//   if (text.length <= limit) return text;
//   return `${text.slice(0, limit)}...`;
// };

// const TextMessage = ({
//   wrapperClass,
//   commonClass,
//   message,
//   theme,
//   isBot,
// }: TTextMessageProps) => {
//   const msg = message?.type === "text" ? message : null;

//   const repliedContext = message?.context?.message;

//   return (
//     <div className={wrapperClass}>
//       {/* BOT AVATAR */}
//       {isBot && (
//         <div className="size-5 rounded-full flex items-center justify-center shrink-0 shadow-md bg-linear-to-br from-slate-500 to-indigo-800">
//           <Bot size={12} color="#fff" />
//         </div>
//       )}

//       <div
//         className={`${commonClass} space-y-2`}
//         style={{
//           backgroundColor: theme?.backgroundColor,
//           color: theme?.color,
//         }}
//       >
//         {/* REPLY CONTEXT */}
//         {repliedContext && (
//           <div className="rounded-2xl border border-black/10  px-3 py-2 text-xs">
//             <div className="flex items-center gap-1 opacity-60 mb-1">
//               <Reply size={12} />
//               <span>Replying to</span>
//             </div>

//             <p className="line-clamp-2 break-all">
//               {truncateText(repliedContext || "", 120)}
//             </p>
//           </div>
//         )}

//         {/* MAIN MESSAGE */}
//         <p className={`wrap-break-word`}>{msg?.body?.text}</p>
//       </div>

//       {/* USER AVATAR */}
//       {!isBot && (
//         <div
//           className="size-5 rounded-full flex items-center justify-center shrink-0 shadow-md"
//           style={{
//             backgroundColor: theme?.backgroundColor,
//           }}
//         >
//           <User size={12} color={theme?.color} />
//         </div>
//       )}
//     </div>
//   );
// };

// export default TextMessage;

// // import { TMessage } from "@/types/message.type";
// // import { Bot, User } from "lucide-react";

// // type TTextMessageProps = {
// //   message: TMessage;
// //   wrapperClass: string;
// //   commonClass: string;
// //   theme?: {
// //     backgroundColor?: string;
// //     color?: string;
// //   };
// //   isBot?: boolean;
// // };

// // const TextMessage = ({
// //   wrapperClass,
// //   commonClass,
// //   message,
// //   theme,
// //   isBot,
// // }: TTextMessageProps) => {
// //   const msg = message?.type === "text" ? message : null;
// //   return (
// //     <div className={wrapperClass}>
// //       {isBot && (
// //         <div className="size-5 rounded-full flex items-center justify-center shrink-0 shadow-md bg-linear-to-br from-slate-500 to-indigo-800">
// //           <Bot size={12} color="#fff" />
// //         </div>
// //       )}

// //       <div>
// //         {message?.context && <p>{message.context?.message}</p>}
// //         <p
// //           className={`${commonClass} wrap-break-word`}
// //           style={{
// //             backgroundColor: theme?.backgroundColor,
// //             color: theme?.color,
// //           }}
// //         >
// //           {msg?.body?.text}
// //         </p>
// //       </div>

// //       {!isBot && (
// //         <div
// //           className="size-8 rounded-full flex items-center justify-center shrink-0 shadow-md"
// //           style={{
// //             backgroundColor: theme?.backgroundColor,
// //           }}
// //         >
// //           <User className="size-4" color={theme?.color} />
// //         </div>
// //       )}
// //     </div>
// //   );
// // };

// // export default TextMessage;
