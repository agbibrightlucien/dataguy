import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Send,
  Users,
  UserCheck,
  MessageSquare,
  Phone,
  ListFilter,
} from "lucide-react";
import { Card, Button, Input, Reveal } from "../../components/ui";
import { adminApi } from "../../api";
import toast from "react-hot-toast";

export default function AdminSmsPage() {
  const [target, setTarget] = useState("all_customers");
  const [customNumber, setCustomNumber] = useState("");
  const [orderStatus, setOrderStatus] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [message, setMessage] = useState("");

  const sendSmsMutation = useMutation({
    mutationFn: (data) => adminApi.sendSMS(data),
    onSuccess: (res) => {
      toast.success(res.data?.message || "SMS dispatched successfully");
      setMessage("");
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to send SMS.");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!message.trim()) {
      toast.error("Message cannot be empty.");
      return;
    }
    if (target === "specific" && !customNumber.trim()) {
      toast.error("Please provide a specific phone number.");
      return;
    }
    if (target === "order_status" && !orderStatus) {
      toast.error("Please select an order status.");
      return;
    }

    sendSmsMutation.mutate({
      target,
      customNumber: target === "specific" ? customNumber : undefined,
      orderStatus: target === "order_status" ? orderStatus : undefined,
      startDate: target === "order_status" && startDate ? startDate : undefined,
      endDate: target === "order_status" && endDate ? endDate : undefined,
      message,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
          Communications
        </p>
        <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-1">
          SMS Broadcast
        </h1>
        <p className="text-sm text-[#686E7E] mt-1">
          Send SMS messages to customers, agents, or a specific phone number.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Reveal className="md:col-span-2">
          <Card className="p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-3">
                  Select Recipients
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {[
                    { id: "all_customers", label: "All Customers", icon: Users },
                    { id: "all_agents", label: "All Agents", icon: Users },
                    { id: "active_agents", label: "Active Agents", icon: UserCheck },
                    { id: "both", label: "Everyone", icon: MessageSquare },
                    { id: "specific", label: "Single Number", icon: Phone },
                    { id: "order_status", label: "By Status", icon: ListFilter },
                  ].map((option) => {
                    const Icon = option.icon;
                    const isActive = target === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setTarget(option.id)}
                        className={`flex flex-col items-center justify-center p-3.5 rounded-[14px] transition-all ${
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

              {target === "specific" && (
                <div>
                  <Input
                    label="Phone Number"
                    placeholder="Example: 0541234567"
                    value={customNumber}
                    onChange={(e) => setCustomNumber(e.target.value)}
                    required
                  />
                </div>
              )}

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
                  <p className="text-xs text-[#686E7E]">
                    If no dates are chosen, the SMS is sent to all orders matching that status.
                  </p>
                </div>
              )}

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label
                    htmlFor="message"
                    className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E]"
                  >
                    Message Content
                  </label>
                  <span
                    className={`text-xs font-mono ${
                      message.length > 160 ? "text-[#B45309]" : "text-[#686E7E]"
                    }`}
                  >
                    {message.length} chars{" "}
                    {message.length > 160 && "(Multiple SMS segments)"}
                  </span>
                </div>
                <textarea
                  id="message"
                  className="w-full h-32 rounded-[12px] bg-[#F0F1FA] p-3.5 text-sm text-black placeholder:text-[#686E7E] focus:outline-none focus:ring-2 focus:ring-black/15 resize-none"
                  placeholder="Write your SMS message..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                />
              </div>

              <div className="flex justify-end pt-3 border-t border-[#E4E6EF]">
                <Button
                  type="submit"
                  disabled={sendSmsMutation.isPending}
                  className="w-full sm:w-auto"
                >
                  {sendSmsMutation.isPending ? (
                    <>
                      <div className="w-4 h-4 mr-2 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Send SMS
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
              <MessageSquare className="w-4 h-4 text-white" />
              SMS Notes
            </h3>
            <ul className="text-sm text-[#D6D9E4] space-y-4 leading-relaxed">
              <li>
                <span className="text-xs font-mono uppercase text-white block mb-0.5">
                  Sender ID
                </span>
                Your registered Moolre Sender ID is applied automatically.
              </li>
              <li>
                <span className="text-xs font-mono uppercase text-white block mb-0.5">
                  Length Limit
                </span>
                One standard SMS holds 160 characters. Longer messages split into multiple segments.
              </li>
              <li>
                <span className="text-xs font-mono uppercase text-white block mb-0.5">
                  Recipients
                </span>
                Duplicate phone numbers are filtered out before dispatch.
              </li>
            </ul>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
