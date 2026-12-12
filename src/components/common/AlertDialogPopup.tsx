"use client";

import { Button } from "@/components/ui/button";
import { useAlertStore } from "@/stores/alert.store";
import { AlertTriangle, CheckCircle, Info, XCircle } from "lucide-react";
import React, { useEffect } from "react";

const toneMap = {
  warning: "bg-amber-100 text-amber-600",
  success: "bg-green-100 text-green-600",
  error: "bg-red-100 text-red-600",
  info: "bg-blue-100 text-blue-600",
} as const;

const iconMap = {
  warning: AlertTriangle,
  success: CheckCircle,
  error: XCircle,
  info: Info,
} as const;

export const AlertDialog: React.FC = () => {
  const {
    isOpen,
    title,
    message,
    confirmText,
    cancelText,
    type,
    autoClose,
    onConfirm,
    onCancel,
    closeAlert,
  } = useAlertStore();

  const Icon = iconMap[type ?? "info"];

  // Disable background scroll
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "auto";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [isOpen]);

  // Auto close if enabled
  useEffect(() => {
    if (isOpen && autoClose) {
      const timer = setTimeout(closeAlert, 3000);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoClose, closeAlert]);

  // if (!isOpen && !animate) return null; // Keep mounted during exit animation

  // const textColorClass = {
  //   success: "text-green-600",
  //   warning: "text-yellow-600",
  //   error: "text-red-600",
  //   info: "text-blue-600",
  // }[type ?? "info"];

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-center justify-center p-4 transition-all duration-300 ${isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      aria-hidden={!isOpen}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-xs"
        onClick={closeAlert}
      />

      {/* Modal */}
      {/* role="alertdialog" also lets the dark-mode styles reach it. */}
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="kyra-alert-title"
        aria-describedby="kyra-alert-message"
        className={`relative w-full max-w-md rounded-xl bg-white p-6 shadow-2xl transform transition-all duration-300 ${isOpen ? "scale-100 opacity-100" : "scale-90 opacity-0"
          }`}
      >
        {/* Icon */}
        <div className="flex justify-center mb-4">
          <div className={`rounded-full p-3 ${toneMap[type ?? "info"]}`}>
            <Icon className="size-6" />
          </div>
        </div>

        <h2 id="kyra-alert-title" className="mb-2 text-center text-lg font-semibold text-gray-900">{title}</h2>

        <p id="kyra-alert-message" className="mb-6 text-center text-sm text-gray-500">{message}</p>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <Button
            className="actions-btn px-4! rounded-xl!"
            onClick={() => {
              onCancel?.();
              closeAlert();
            }}
          >
            {cancelText}
          </Button>

          <Button
            className="rounded-xl"
            onClick={() => {
              onConfirm?.();
              closeAlert();
            }}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </div>
    // <div
    //   className={`fixed inset-0 flex justify-center z-50 transition-all duration-300 ease-in-out ${
    //     isOpen && animate ? "translate-y-0" : "-translate-y-full"
    //   }
    //     ${textColorClass}`}
    // >
    //   <div className="bg-black w-full h-full">
    //     <div
    //       className={`h-fit bg-white rounded-md shadow-xl w-[350px] md:max-w-md md:w-full p-4 md:p-6 text-center border
    //  `}
    //     >
    //       <div className={`flex justify-center mb-3  `}>
    //         <Icon className="w-10 h-10" />
    //       </div>
    //       <h2 className={`text-xl font-semibold mb-2 `}>{title}</h2>
    //       <p className="text-gray-600 mb-6">{message}</p>

    //       <div className="flex justify-end items-center gap-4">
    //         <Button
    //           variant="destructive"
    //           onClick={() => {
    //             onConfirm?.();
    //             closeAlert();
    //           }}
    //           className="rounded-md shadow-2xl"
    //         >
    //           {confirmText}
    //         </Button>
    //         <Button
    //           variant="outline"
    //           onClick={() => {
    //             onCancel?.();
    //             closeAlert();
    //           }}
    //           className="rounded-md shadow-2xl"
    //         >
    //           {cancelText}
    //         </Button>
    //       </div>
    //     </div>
    //   </div>
    // </div>
  );
};
