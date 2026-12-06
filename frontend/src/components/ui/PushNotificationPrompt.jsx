import { useState, useEffect } from "react";
import { Bell, ShieldAlert } from "lucide-react";
import { Modal, Button } from "./index";
import {
  isPushSupported,
  getNotificationPermissionState,
  subscribeUserToPush,
} from "../../utils/pushNotifications";
import toast from "react-hot-toast";

export default function PushNotificationPrompt({
  title = "Get Order Updates",
  description = "Turn on browser notifications for instant updates on orders, payouts, and account notices.",
  role = "customer",
  phone = null,
  triggerDelayMs = 2500,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    if (!isPushSupported() || getNotificationPermissionState() !== "default") {
      return;
    }

    const hasPrompted = sessionStorage.getItem("push_prompted");
    if (hasPrompted) return;

    const timer = setTimeout(() => {
      setIsOpen(true);
      sessionStorage.setItem("push_prompted", "true");
    }, triggerDelayMs);

    return () => clearTimeout(timer);
  }, [triggerDelayMs]);

  const handleSubscribe = async () => {
    setIsPending(true);
    try {
      if (getNotificationPermissionState() === "denied") {
        throw new Error(
          "Notifications are blocked in your browser settings. Open site settings in your address bar and set Notifications to Allow."
        );
      }
      await subscribeUserToPush(phone, role);
      toast.success("Notifications enabled");
      setIsOpen(false);
    } catch (error) {
      console.error("Subscription failed:", error);
      if (error.message && error.message.includes("permission denied")) {
        toast.error(
          "Permission denied. Open site settings in your address bar and set Notifications to Allow."
        );
      } else {
        toast.error(error.message || "Failed to enable notifications.");
      }
    } finally {
      setIsPending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
      title="Enable Alerts"
      size="sm"
    >
      <div className="space-y-5 text-center py-2">
        <div className="mx-auto w-12 h-12 rounded-full bg-black text-white flex items-center justify-center">
          <Bell className="w-5 h-5" />
        </div>

        <div className="space-y-1.5">
          <h3 className="text-lg font-medium text-black">{title}</h3>
          <p className="text-sm text-[#686E7E] leading-relaxed">{description}</p>
        </div>

        <div className="p-3.5 bg-[#F0F1FA] rounded-xl text-left flex gap-2.5 text-xs text-[#686E7E]">
          <ShieldAlert className="w-4 h-4 shrink-0 text-black mt-0.5" />
          <p>
            You can mute notifications anytime in your browser settings. We only send order and payout updates.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
          <Button
            variant="outline"
            onClick={() => setIsOpen(false)}
            className="w-full sm:flex-1 order-2 sm:order-1"
            disabled={isPending}
          >
            Not now
          </Button>
          <Button
            variant="primary"
            onClick={handleSubscribe}
            className="w-full sm:flex-1 order-1 sm:order-2"
            disabled={isPending}
          >
            {isPending ? "Enabling..." : "Enable Alerts"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
