import { Button } from "@/components/ui/button";
import { Phone, X } from "lucide-react";
import { useState } from "react";
import { callService } from "../services/call.service";
import { useAuthStore } from "@/stores";
import { KyraPhoneField } from "@/components/kyra";
import { validatePhone } from "@/utils/phone.utils";

const MakeCall = () => {
  const { accountId } = useAuthStore((store) => store);
  const [openCallPopup, setOpenCallPopup] = useState(false);
  const [error, setError] = useState("");
  const [_, setLoading] = useState(false);
  const [form, setForm] = useState({
    customerPhone: "",
    guestId: "1223",
    hotelName: "Stay xp",
  });

  const makeCall = async () => {
    // E.164 ("+919876543210"): what Twilio dials.
    const problem = validatePhone(form.customerPhone, { required: true, label: "number to call" });
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setLoading(true);
    try {
      await callService.makeCall(
        String(accountId),
        form.customerPhone,
      );
    } catch (error) {
      console.error("error", error);
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="relative inline-block">
      <Button
        onClick={() => setOpenCallPopup((p) => !p)}
        className="border border-primary text-primary bg-primary/20 rounded-2xl hover:text-white duration-200 transition-all"
      >
        <Phone className="mr-0 h-4 w-4 rotate-270" />
        CALL
      </Button>

      {openCallPopup && (
        <div className="absolute left-0 top-12 z-50 w-80 rounded-lg border border-primary bg-white">
          {/* Header */}
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-1 text-sm font-semibold">
              Make a call
            </div>

            <button onClick={() => setOpenCallPopup(false)}>
              <X className="h-4 w-4 text-primary" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4">
            <KyraPhoneField
              id="make-call-phone"
              ariaLabel="Number to call"
              value={form.customerPhone}
              onChange={(customerPhone) => {
                setForm((prev) => ({ ...prev, customerPhone }));
                setError("");
              }}
              placeholder="Number"
              autoFocus
              error={error || undefined}
              validationLabel="number to call"
              inputClassName="h-9 rounded"
              triggerClassName="h-9 rounded"
            />
            <div className="flex items-center justify-between pb-4 mt-4">
              <Button onClick={makeCall} className="rounded-2xl">
                CALL
              </Button>

              <button className="text-sm text-blue-600">Advanced</button>
            </div>

            <hr />
          </div>
        </div>
      )}
    </div>
  );
};

export default MakeCall;
