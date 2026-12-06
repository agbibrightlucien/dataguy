import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Send,
  Users,
  UserCheck,
  Bell,
  ListFilter,
  Globe,
} from "lucide-react";
import { Card, Button, Input, Badge, Reveal } from "../../components/ui";
import { adminApi } from "../../api";
import toast from "react-hot-toast";

export default function AdminPushPage() {
  const [target, setTarget] = useState("all_agents");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("");
  const [orderStatus, setOrderStatus] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data: pushStatsRes, refetch: refetchStats } = useQuery({
    queryKey: ["admin", "push-stats"],
    queryFn: () => adminApi.getPushStats(),
  });
  const pushStats = pushStatsRes?.data;

  const sendPushMutation = useMutation({
    mutationFn: (data) => adminApi.sendPushNotification(data),
    onSuccess: (res) => {
      const stats = res?.data || {};
      const total = stats.total ?? 0;
      const sent = stats.successCount ?? 0;
      const failed = stats.failedCount ?? 0;

      if (total === 0) {
        toast("No subscribed devices matched this target.");
      } else if (sent === 0) {
        toast.error(
          `Delivery failed for all ${total} device(s). Check server VAPID keys.`,
        );
      } else if (failed > 0) {
        toast.success(
          `Sent to ${sent} of ${total} browser(s) (${failed} expired or failed).`,
        );
      } else {
        toast.success(`Push notification sent to ${sent} browser(s).`);
      }

      refetchStats();
      setTitle("");
      setBody("");
      setUrl("");
    },
    onError: (err) => {
      toast.error(err.message || "Failed to broadcast push notification.");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error("Notification title cannot be empty.");
      return;
    }
    if (!body.trim()) {
      toast.error("Notification body cannot be empty.");
      return;
    }
    if (target === "order_status" && !orderStatus) {
      toast.error("Please select an order status.");
      return;
    }

    sendPushMutation.mutate({
      target,
      title: title.trim(),
      body: body.trim(),
      url: url.trim() || undefined,
      orderStatus: target === "order_status" ? orderStatus : undefined,
      startDate: target === "order_status" && startDate ? startDate : undefined,
      endDate: target === "order_status" && endDate ? endDate : undefined,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
            Communications
          </p>
          <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-1">
            Push Notifications
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Send web push alerts to subscribed customer and agent devices.
          </p>
        </div>

        {pushStats && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={pushStats.vapidConfigured ? "success" : "danger"}>
              {pushStats.vapidConfigured ? "VAPID Ready" : "VAPID Missing"}
            </Badge>
            <span className="px-3 py-1 rounded-full bg-white lusion-shadow text-xs font-mono text-black">
              {pushStats.total} devices ({pushStats.agents} agents,{" "}
              {pushStats.customers} customers)
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Reveal className="md:col-span-2">
          <Card className="p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-3">
                  Select Recipients
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                  {[
                    { id: "all_agents", label: "All Agents", icon: Users },
                    {
                      id: "active_agents",
                      label: "Active Agents",
                      icon: UserCheck,
                    },
                    { id: "all_customers", label: "All Customers", icon: Users },
                    { id: "both", label: "Everyone", icon: Globe },
                    {
                      id: "order_status",
                      label: "By Status",
                      icon: ListFilter,
                    },
                  ].map((option) => {
                    const Icon = option.icon;
                    const isActive = target === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setTarget(option.id)}
                        className={`flex flex-col items-center justify-center p-3.5 rounded-[14px] transition-all cursor-pointer ${
                          isActive
                            ? "bg-black text-white"
                            : "bg-[#F0F1FA] text-[#2B2E3A] hover:bg-[#E4E6EF]"
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 mb-2 ${
                            isActive ? "text-white" : "text-[#686E7E]"
                          }`}
                        />
                        <span className="text-[11px] font-medium text-center leading-tight">
                          {option.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {target === "order_status" && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                      Order Status
                    </label>
                    <select
                      value={orderStatus}
                      onChange={(e) => setOrderStatus(e.target.value)}
                      className="w-full h-11 rounded-[12px] bg-[#F0F1FA] px-3.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black/15"
                      required
                    >
                      <option value="" disabled>
                        Select a status
                      </option>
                      <option value="pending">Pending</option>
                      <option value="processing">Processing</option>
                      <option value="completed">Completed</option>
                      <option value="failed">Failed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Start Date (Optional)"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                    <Input
                      label="End Date (Optional)"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Notification Title"
                  placeholder="Example: System Update"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
                <Input
                  label="Click URL (Optional)"
                  placeholder="Example: /dashboard or /orders"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="body"
                  className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5"
                >
                  Notification Body
                </label>
                <textarea
                  id="body"
                  className="w-full h-28 rounded-[12px] bg-[#F0F1FA] p-3.5 text-sm text-black placeholder:text-[#686E7E] focus:outline-none focus:ring-2 focus:ring-black/15 resize-none"
                  placeholder="Write your push notification text..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  required
                />
              </div>

              <div className="flex justify-end pt-3 border-t border-[#E4E6EF]">
                <Button
                  type="submit"
                  disabled={sendPushMutation.isPending}
                  className="w-full sm:w-auto"
                >
                  {sendPushMutation.isPending ? (
                    <>
                      <div className="w-4 h-4 mr-2 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Broadcasting...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Send Push Alert
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="p-6 bg-black text-white">
            <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#A0A5B5] mb-4 flex items-center gap-2">
              <Bell className="w-4 h-4 text-white" />
              Push Notes
            </h3>
            <ul className="text-sm text-[#D6D9E4] space-y-4 leading-relaxed">
              <li>
                <span className="text-xs font-mono uppercase text-white block mb-0.5">
                  Deliverability
                </span>
                Push alerts appear in the device notification tray even when the tab is closed.
              </li>
              <li>
                <span className="text-xs font-mono uppercase text-white block mb-0.5">
                  iPhone Support
                </span>
                iOS Safari users must tap Share then Add to Home Screen, then enable alerts inside the installed app.
              </li>
              <li>
                <span className="text-xs font-mono uppercase text-white block mb-0.5">
                  Cleanup
                </span>
                Expired or revoked device subscriptions are removed automatically on failed delivery.
              </li>
            </ul>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
