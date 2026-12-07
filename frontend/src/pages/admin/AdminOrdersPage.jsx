import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  Send,
  Loader2,
  Check,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Card,
  Badge,
  Button,
  Modal,
  EmptyState,
  SkeletonTable,
  Reveal,
  CarrierLogo,
} from "../../components/ui";
import { adminApi, paymentsApi } from "../../api";
import { formatCurrency, formatDateTime } from "../../utils/formatters";
import { NETWORKS } from "../../utils/constants";

const getStatusBadge = (status) => {
  switch (status) {
    case "completed":
      return (
        <Badge variant="success" size="sm">
          Delivered
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="danger" size="sm">
          Failed
        </Badge>
      );
    case "cancelled":
      return (
        <Badge variant="secondary" size="sm">
          Cancelled
        </Badge>
      );
    case "payment_confirmed":
      return (
        <Badge variant="success" size="sm">
          Paid
        </Badge>
      );
    case "processing":
      return (
        <Badge variant="warning" size="sm">
          Processing
        </Badge>
      );
    default:
      return (
        <Badge variant="warning" size="sm">
          {status || "Pending"}
        </Badge>
      );
  }
};

export default function AdminOrdersPage() {
  const [activeTab, setActiveTab] = useState("orders");
  const [statusFilter, setStatusFilter] = useState("");
  const [networkFilter, setNetworkFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [statusUpdateValue, setStatusUpdateValue] = useState("");
  const [hubnetLiveResult, setHubnetLiveResult] = useState(null);
  const [mtnLookupPhone, setMtnLookupPhone] = useState("");
  const [mtnLookupResult, setMtnLookupResult] = useState(null);
  const [verifyingPhone, setVerifyingPhone] = useState(null);
  const [refundSearch, setRefundSearch] = useState("");
  const [isRefreshingRefunds, setIsRefreshingRefunds] = useState(false);
  const queryClient = useQueryClient();

  const handleOpenOrderModal = (order) => {
    setSelectedOrder(order);
    setStatusUpdateValue(order.status);
    setHubnetLiveResult(null);
    setShowOrderModal(true);
  };

  const { data, isLoading } = useQuery({
    queryKey: [
      "admin",
      "orders",
      { status: statusFilter, network: networkFilter, page },
    ],
    queryFn: () =>
      adminApi.getAllOrders({
        status: statusFilter || undefined,
        network: networkFilter || undefined,
        page,
        limit: 20,
      }),
  });

  const {
    data: refundsData,
    isLoading: refundsLoading,
    error: refundsError,
  } = useQuery({
    queryKey: ["admin", "hubnet-refunds"],
    queryFn: () => adminApi.getHubnetRefunds(),
    enabled: activeTab === "refunds",
    staleTime: 2 * 60 * 1000,
  });

  const handleRefreshRefunds = async () => {
    setIsRefreshingRefunds(true);
    try {
      const fresh = await adminApi.getHubnetRefunds({ refresh: true });
      queryClient.setQueryData(["admin", "hubnet-refunds"], fresh);
      toast.success("Hubnet refunds refreshed.");
    } catch (err) {
      toast.error(
        err.message ||
          err.response?.data?.message ||
          "Failed to refresh Hubnet refunds."
      );
    } finally {
      setIsRefreshingRefunds(false);
    }
  };

  const verifyMtnMutation = useMutation({
    mutationFn: ({ number, refresh = false }) =>
      adminApi.verifyMtnNumber(number, { refresh }),
    retry: false,
    onMutate: ({ number }) => {
      setVerifyingPhone(String(number).replace(/\D/g, ""));
    },
    onSuccess: (res, variables) => {
      if (variables.fromLookupBar) setMtnLookupResult(res);
      if (
        selectedOrder &&
        selectedOrder.customerPhone &&
        String(selectedOrder.customerPhone).replace(/\D/g, "") ===
          String(res.number).replace(/\D/g, "")
      ) {
        setSelectedOrder((prev) => ({
          ...prev,
          mtnVerificationStatus: res.status,
          mtnVerifiedAt: res.checkedAt,
        }));
      }
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      if (res.verified) {
        toast.success(`${res.number} is verified on MTN.`);
      } else {
        toast(`${res.number} status: ${res.status}`);
      }
    },
    onError: (error) => {
      toast.error(
        error.message ||
          error.response?.data?.message ||
          "Failed to verify MTN number."
      );
    },
    onSettled: () => setVerifyingPhone(null),
  });

  const handleMtnLookupSubmit = (e, refresh = false) => {
    e?.preventDefault();
    const cleaned = mtnLookupPhone.trim();
    if (!cleaned) {
      toast.error("Enter an MTN phone number to verify.");
      return;
    }
    verifyMtnMutation.mutate({
      number: cleaned,
      refresh,
      fromLookupBar: true,
    });
  };

  const fulfillMutation = useMutation({
    mutationFn: (orderId) => adminApi.fulfillOrder(orderId),
    retry: false,
    onSuccess: (res) => {
      if (res?.order?.status === "completed") {
        toast.success(
          "Order was already delivered on Hubnet and has been marked completed."
        );
      } else {
        toast.success(
          "Order sent to delivery provider. Awaiting confirmation."
        );
      }
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      setShowOrderModal(false);
    },
    onError: (error) => {
      const errorMessage =
        error.message ||
        error.response?.data?.message ||
        "Failed to fulfill order.";
      const lower = errorMessage.toLowerCase();
      let displayMessage = errorMessage;
      if (lower.includes("insufficient") || lower.includes("low balance")) {
        displayMessage =
          "Hubnet balance is insufficient. Top up your Hubnet wallet and try again.";
      } else if (lower.includes("duplicate")) {
        displayMessage =
          "Duplicate Hubnet reference. Check live Hubnet status before retrying.";
      } else if (lower.includes("timeout") || lower.includes("network error")) {
        displayMessage =
          "Could not reach Hubnet. Check live status before retrying.";
      }
      toast.error(displayMessage, { duration: 5000 });
    },
  });

  const checkHubnetStatusMutation = useMutation({
    mutationFn: (orderId) =>
      adminApi.checkHubnetOrderStatus(orderId, { live: true, sync: true }),
    retry: false,
    onSuccess: (res) => {
      setHubnetLiveResult(res);
      const updatedOrder = res?.order;
      const liveStatus = res?.liveStatus;

      if (
        updatedOrder &&
        selectedOrder &&
        updatedOrder.status !== selectedOrder.status
      ) {
        setSelectedOrder((prev) => ({
          ...prev,
          status: updatedOrder.status,
          completedAt: updatedOrder.completedAt ?? prev.completedAt,
          providerOrderId: updatedOrder.hubnetOrderId ?? null,
          providerResponse: updatedOrder.hubnetData
            ? JSON.stringify(updatedOrder.hubnetData)
            : prev.providerResponse,
        }));
        setStatusUpdateValue(updatedOrder.status);
        queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
        if (liveStatus?.notFound && updatedOrder.status === "failed") {
          toast.error(
            "Order was not found on Hubnet. Marked as failed so you can retry fulfillment.",
            { duration: 5000 }
          );
        } else {
          toast.success(`Synced from Hubnet: order is now ${updatedOrder.status}.`);
        }
      } else if (res?.liveError) {
        toast.error(`Hubnet check failed: ${res.liveError}`);
      } else if (liveStatus?.notFound) {
        toast("Transaction not found on Hubnet.");
      } else {
        toast(
          `Hubnet live status: ${
            liveStatus?.rawStatus || liveStatus?.normalizedStatus || "checked"
          }`
        );
      }
    },
    onError: (error) => {
      toast.error(
        error.message ||
          error.response?.data?.message ||
          "Failed to check Hubnet status."
      );
    },
  });

  const completeMutation = useMutation({
    mutationFn: (orderId) => adminApi.markOrderCompleted(orderId),
    onSuccess: () => {
      toast.success("Order marked as completed.");
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      setShowOrderModal(false);
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to mark order as completed."
      );
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ orderId, status }) =>
      adminApi.updateOrderStatus(orderId, status),
    onSuccess: (res) => {
      toast.success("Order status updated.");
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      const updated = res?.data?.order || res?.order;
      if (updated) {
        setSelectedOrder(updated);
        setStatusUpdateValue(updated.status);
      }
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to update order status."
      );
    },
  });

  const forceVerifyMutation = useMutation({
    mutationFn: (orderId) => paymentsApi.forceVerify(orderId),
    onSuccess: (res) => {
      const result = res?.data;
      if (result?.confirmed) {
        toast.success("Payment verified. Order sent to Hubnet.");
      } else if (result?.reason === "Payment not completed") {
        toast("Payment not yet confirmed by Moolre. Try again shortly.");
      } else {
        toast.success(result?.reason || "Verification complete.");
      }
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Verification failed.");
    },
  });

  const orders = data?.orders || [];
  const pagination = data?.pagination || {
    page: 1,
    totalPages: 1,
    total: 0,
  };

  const renderMtnCell = (order) => {
    if (order?.bundle?.network !== "MTN") {
      return (
        <span className="font-mono text-[11px] text-[#9BA0AE]">Not MTN</span>
      );
    }

    const status = order.mtnVerificationStatus;
    const cleanPhone = String(order.customerPhone || "").replace(/\D/g, "");
    const isChecking = verifyingPhone === cleanPhone;

    if (status === "verified") {
      return (
        <Badge variant="success" size="sm">
          Verified
        </Badge>
      );
    }
    if (status === "unverified") {
      return (
        <Badge variant="warning" size="sm">
          Unverified
        </Badge>
      );
    }
    if (status === "invalid") {
      return (
        <Badge variant="danger" size="sm">
          Invalid
        </Badge>
      );
    }

    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          verifyMtnMutation.mutate({
            number: order.customerPhone,
            refresh: status === "queued",
          });
        }}
        disabled={isChecking}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F0F1FA] hover:bg-black hover:text-white font-mono text-[10px] uppercase tracking-[0.04em] text-[#181A20] transition-colors cursor-pointer"
      >
        {isChecking && <Loader2 className="w-3 h-3 animate-spin" />}
        {status === "queued" ? "Queued" : "Check"}
      </button>
    );
  };

  const refunds = refundsData?.refunds || [];
  const refundSummary = refundsData?.summary || {
    totalCount: 0,
    totalAmount: 0,
    matchedCount: 0,
    needsAttentionCount: 0,
  };
  const filteredRefunds = refunds.filter((item) => {
    if (!refundSearch.trim()) return true;
    const q = refundSearch.trim().toLowerCase();
    return (
      (item.phone && item.phone.toLowerCase().includes(q)) ||
      (item.reference && item.reference.toLowerCase().includes(q)) ||
      (item.details && item.details.toLowerCase().includes(q)) ||
      (item.status && item.status.toLowerCase().includes(q)) ||
      (item.matchedOrder?.id &&
        item.matchedOrder.id.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="animate-fade-in-up flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-[36px] font-normal text-black leading-tight">
            {activeTab === "orders"
              ? "Orders and verification"
              : "Hubnet refunds"}
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            {activeTab === "orders"
              ? "Check any MTN number via Hubnet, inspect order statuses, and manage delivery."
              : "Admin-only record of all bundles refunded back to your Hubnet wallet."}
          </p>
        </div>

        <span className="font-mono text-xs text-[#686E7E]">
          {pagination.total} total orders
        </span>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setActiveTab("orders")}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-medium uppercase tracking-[0.05em] transition-colors cursor-pointer ${
            activeTab === "orders"
              ? "bg-black text-white"
              : "bg-white text-black lusion-shadow hover:bg-[#E4E6EF]"
          }`}
        >
          {activeTab === "orders" && (
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
          )}
          All Orders ({pagination.total})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("refunds")}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-medium uppercase tracking-[0.05em] transition-colors cursor-pointer ${
            activeTab === "refunds"
              ? "bg-black text-white"
              : "bg-white text-black lusion-shadow hover:bg-[#E4E6EF]"
          }`}
        >
          {activeTab === "refunds" && (
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
          )}
          Hubnet Refunds
          {refundSummary.needsAttentionCount > 0 && (
            <span className="px-2 py-0.5 text-[10px] font-mono rounded-full bg-[#FEF3C7] text-[#B45309]">
              {refundSummary.needsAttentionCount}
            </span>
          )}
        </button>
      </div>

      {activeTab === "orders" ? (
        <>
          {/* Calm Monochrome MTN Number Check Card (Zero Blue Borders!) */}
          <Card className="p-5 sm:p-6">
            <form
              onSubmit={(e) => handleMtnLookupSubmit(e, false)}
              className="flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div>
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#686E7E]">
                  MTN number check
                </p>
                <p className="text-sm font-medium text-black mt-0.5">
                  Check if any MTN number is verified before or after an order.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative sm:w-72">
                  <input
                    type="tel"
                    value={mtnLookupPhone}
                    onChange={(e) => setMtnLookupPhone(e.target.value)}
                    placeholder="024 819 4420"
                    className="w-full h-11 pl-4 pr-24 rounded-[12px] bg-[#F0F1FA] font-mono text-sm text-black placeholder:text-[#9BA0AE] focus:outline-none focus:bg-white focus:ring-1 focus:ring-black"
                  />
                  {mtnLookupResult && (
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                      <Badge
                        variant={
                          mtnLookupResult.status === "verified"
                            ? "success"
                            : mtnLookupResult.status === "unverified"
                            ? "warning"
                            : "danger"
                        }
                        size="sm"
                      >
                        {mtnLookupResult.status}
                      </Badge>
                    </div>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={verifyMtnMutation.isPending}
                  isLoading={verifyMtnMutation.isPending}
                  className="h-11 shrink-0"
                >
                  Verify number
                </Button>

                {mtnLookupResult && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="h-11 w-11 shrink-0"
                    onClick={(e) => handleMtnLookupSubmit(e, true)}
                    disabled={verifyMtnMutation.isPending}
                    title="Force live re-check from Hubnet"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </form>

            {mtnLookupResult && (
              <div className="mt-4 pt-3.5 border-t border-[#E4E6EF] flex flex-wrap items-center justify-between gap-2 text-xs text-[#686E7E]">
                <span className="font-mono text-black">
                  Result for {mtnLookupResult.number}
                </span>
                <span>
                  {mtnLookupResult.verified
                    ? "Verified MTN eTopup beneficiary. Normal delivery speed applies."
                    : mtnLookupResult.status === "queued"
                    ? "Queued by Hubnet. Usually resolves in about 2 minutes."
                    : "Not verified. Deliveries to this number take longer than usual."}
                </span>
              </div>
            )}
          </Card>

          {/* Filters */}
          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { label: "All", value: "" },
                  ...NETWORKS.map((n) => ({ label: n.label, value: n.value })),
                ].map((net) => (
                  <button
                    key={net.value || "all"}
                    type="button"
                    onClick={() => {
                      setNetworkFilter(net.value);
                      setPage(1);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      networkFilter === net.value
                        ? "bg-black text-white"
                        : "bg-[#F0F1FA] text-[#181A20] hover:bg-[#E4E6EF]"
                    }`}
                  >
                    {net.label}
                  </button>
                ))}
              </div>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 px-3.5 rounded-full bg-[#F0F1FA] text-xs font-medium text-black focus:outline-none"
              >
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="payment_confirmed">Paid</option>
                <option value="processing">Processing</option>
                <option value="completed">Delivered</option>
                <option value="failed">Failed</option>
              </select>
            </div>
          </Card>

          {/* Strict Pixel-Aligned Orders Table */}
          <Reveal as={Card} className="p-6">
            {isLoading ? (
              <SkeletonTable rows={6} columns={9} />
            ) : orders.length === 0 ? (
              <EmptyState
                icon="empty"
                title="No orders found"
                description="No orders match your current filters."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="lusion-table">
                    <thead>
                      <tr>
                        <th className="text-left">Order ID</th>
                        <th className="text-left">Network</th>
                        <th className="text-left">Recipient</th>
                        <th className="text-left">Bundle</th>
                        <th className="text-left">Agent</th>
                        <th className="text-center">MTN Check</th>
                        <th className="text-center">Status</th>
                        <th className="text-right">Amount</th>
                        <th className="text-right">Date</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.id}>
                          <td className="font-mono text-xs font-medium text-black whitespace-nowrap">
                            #{order.id.slice(-8)}
                          </td>
                          <td>
                            <CarrierLogo
                              network={order.bundle?.network}
                              size="sm"
                            />
                          </td>
                          <td className="font-mono text-xs text-black whitespace-nowrap">
                            {order.customerPhone}
                          </td>
                          <td className="text-[#181A20] whitespace-nowrap">
                            {order.bundle?.volume}
                          </td>
                          <td className="text-[#181A20] whitespace-nowrap">
                            {order.seller?.name || "Direct"}
                          </td>
                          <td className="text-center">
                            {renderMtnCell(order)}
                          </td>
                          <td className="text-center">
                            {getStatusBadge(order.status)}
                          </td>
                          <td className="text-right font-mono text-xs font-medium text-black tabular-nums whitespace-nowrap">
                            {formatCurrency(order.pricePaid)}
                          </td>
                          <td className="text-right font-mono text-xs text-[#686E7E] whitespace-nowrap">
                            {formatDateTime(order.createdAt)}
                          </td>
                          <td className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {(order.status === "payment_confirmed" ||
                                order.status === "failed") && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    fulfillMutation.mutate(order.id)
                                  }
                                  disabled={fulfillMutation.isPending}
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-black text-white hover:bg-[#1A2FFB] transition-colors cursor-pointer"
                                  title={
                                    order.status === "failed"
                                      ? "Retry order"
                                      : "Fulfill order"
                                  }
                                >
                                  <Send className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {order.status !== "completed" &&
                                order.status !== "pending" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      completeMutation.mutate(order.id)
                                    }
                                    disabled={completeMutation.isPending}
                                    className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#ECFDF5] text-[#15803D] hover:bg-[#15803D] hover:text-white transition-colors cursor-pointer"
                                    title="Mark as completed"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              <button
                                type="button"
                                onClick={() => handleOpenOrderModal(order)}
                                className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#686E7E] hover:bg-[#F0F1FA] hover:text-black transition-colors cursor-pointer"
                                title="Inspect order"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between pt-5 mt-2">
                    <p className="font-mono text-xs text-[#686E7E]">
                      Page {pagination.page} of {pagination.totalPages}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={page === 1}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setPage((p) =>
                            Math.min(pagination.totalPages, p + 1)
                          )
                        }
                        disabled={page === pagination.totalPages}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </Reveal>
        </>
      ) : (
        /* Hubnet Refunds View */
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                Recent Refunds
              </p>
              <p className="font-display text-3xl font-normal text-black tabular-nums">
                {refundSummary.totalCount}
              </p>
              <p className="text-xs text-[#686E7E]">Last 200 on Hubnet</p>
            </Card>

            <Card className="p-5 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                Total Refunded
              </p>
              <p className="font-display text-3xl font-normal text-black tabular-nums">
                {formatCurrency(refundSummary.totalAmount)}
              </p>
              <p className="text-xs text-[#686E7E]">Returned to Hubnet wallet</p>
            </Card>

            <Card className="p-5 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                Matched Orders
              </p>
              <p className="font-display text-3xl font-normal text-black tabular-nums">
                {refundSummary.matchedCount}
              </p>
              <p className="text-xs text-[#686E7E]">Linked in local database</p>
            </Card>

            <Card className="p-5 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                Needs Attention
              </p>
              <p className="font-display text-3xl font-normal text-[#B45309] tabular-nums">
                {refundSummary.needsAttentionCount}
              </p>
              <p className="text-xs text-[#686E7E]">
                Still marked processing or completed
              </p>
            </Card>
          </div>

          <Card className="p-6 space-y-5">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#686E7E] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={refundSearch}
                  onChange={(e) => setRefundSearch(e.target.value)}
                  placeholder="Search refunds by phone, reference, or order ID"
                  className="w-full h-11 pl-11 pr-4 rounded-[12px] bg-[#F0F1FA] text-sm text-black placeholder:text-[#9BA0AE] focus:outline-none focus:bg-white focus:ring-1 focus:ring-black"
                />
              </div>
              <Button
                variant="primary"
                onClick={handleRefreshRefunds}
                disabled={isRefreshingRefunds || refundsLoading}
                isLoading={isRefreshingRefunds}
              >
                <RefreshCw className="w-4 h-4" />
                Refresh from Hubnet
              </Button>
            </div>

            {refundsLoading ? (
              <SkeletonTable rows={5} columns={6} />
            ) : refundsError ? (
              <EmptyState
                icon="error"
                title="Could not load Hubnet refunds"
                description={
                  refundsError.message || "Failed to fetch refunds from Hubnet."
                }
                action={handleRefreshRefunds}
                actionLabel="Try again"
              />
            ) : filteredRefunds.length === 0 ? (
              <EmptyState
                icon="empty"
                title="No refunds found"
                description={
                  refundSearch
                    ? "No Hubnet refunds match your search."
                    : "No recent refunded orders were returned by Hubnet."
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="lusion-table">
                  <thead>
                    <tr>
                      <th className="text-left">Refund Ref</th>
                      <th className="text-left">Phone</th>
                      <th className="text-left">Volume</th>
                      <th className="text-left">Details</th>
                      <th className="text-right">Amount</th>
                      <th className="text-right">Refunded At</th>
                      <th className="text-right">Local Order</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRefunds.map((refund) => (
                      <tr key={refund.id}>
                        <td className="font-mono text-xs font-medium text-black whitespace-nowrap">
                          {refund.reference || refund.id}
                        </td>
                        <td className="font-mono text-xs text-black whitespace-nowrap">
                          {refund.phone || "-"}
                        </td>
                        <td className="text-[#181A20] whitespace-nowrap">
                          {refund.volume ?? "-"}
                        </td>
                        <td className="text-xs text-[#686E7E] max-w-xs">
                          <div className="mb-1">
                            <Badge variant="warning" size="sm">
                              {refund.status}
                            </Badge>
                          </div>
                          {refund.details && (
                            <p className="line-clamp-2">{refund.details}</p>
                          )}
                        </td>
                        <td className="text-right font-mono text-xs font-medium text-black tabular-nums whitespace-nowrap">
                          {formatCurrency(refund.amount)}
                        </td>
                        <td className="text-right font-mono text-xs text-[#686E7E] whitespace-nowrap">
                          {refund.date ? formatDateTime(refund.date) : "-"}
                        </td>
                        <td className="text-right whitespace-nowrap">
                          {refund.matchedOrder ? (
                            <div className="inline-flex items-center gap-2">
                              {getStatusBadge(refund.matchedOrder.status)}
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenOrderModal(refund.matchedOrder)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F0F1FA] hover:bg-black hover:text-white font-mono text-[11px] text-black transition-colors cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />#
                                {refund.matchedOrder.id.slice(-6)}
                              </button>
                            </div>
                          ) : (
                            <span className="font-mono text-[11px] text-[#9BA0AE]">
                              Unmatched
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Order Details Modal (Preserves ALL admin controls) */}
      <Modal
        isOpen={showOrderModal}
        onClose={() => setShowOrderModal(false)}
        title="Order details"
      >
        {selectedOrder && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-base font-medium text-black">
                  #{selectedOrder.id.slice(-8)}
                </p>
                <p className="text-xs text-[#686E7E]">
                  {formatDateTime(selectedOrder.createdAt)}
                </p>
              </div>
              {getStatusBadge(selectedOrder.status)}
            </div>

            <div className="border-t border-[#E4E6EF]">
              {[
                [
                  "Bundle",
                  `${selectedOrder.bundle?.network || ""} ${
                    selectedOrder.bundle?.volume || ""
                  }`,
                ],
                ["Recipient", selectedOrder.customerPhone],
                ["Amount", formatCurrency(selectedOrder.pricePaid)],
                ["Seller", selectedOrder.seller?.name || "Direct"],
                ["Payment via", selectedOrder.paymentProvider || "paystack"],
                ...(selectedOrder.paymentReference
                  ? [["Payment ref", selectedOrder.paymentReference]]
                  : []),
                ...(selectedOrder.providerOrderId || selectedOrder.hubnetOrderId
                  ? [
                      [
                        selectedOrder.deliveryProvider === "bossu"
                          ? "Bossu ref"
                          : "Hubnet ref",
                        selectedOrder.providerOrderId ||
                          selectedOrder.hubnetOrderId,
                      ],
                    ]
                  : []),
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-center justify-between py-2.5 border-b border-[#E4E6EF] gap-4 text-sm"
                >
                  <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                    {k}
                  </span>
                  <span className="font-mono text-xs text-black text-right break-all">
                    {v}
                  </span>
                </div>
              ))}
              {selectedOrder.bundle?.network === "MTN" && (
                <div className="flex items-center justify-between py-2.5 border-b border-[#E4E6EF] text-sm">
                  <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                    MTN check
                  </span>
                  {renderMtnCell(selectedOrder)}
                </div>
              )}
            </div>

            {/* Live Hubnet Sync */}
            {(selectedOrder.deliveryProvider === "hubnet" ||
              !selectedOrder.deliveryProvider) &&
              selectedOrder.status !== "pending" &&
              selectedOrder.status !== "cancelled" && (
                <div className="space-y-3">
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={() =>
                      checkHubnetStatusMutation.mutate(selectedOrder.id)
                    }
                    isLoading={checkHubnetStatusMutation.isPending}
                  >
                    <RefreshCw className="w-4 h-4" />
                    Check live Hubnet status and sync
                  </Button>

                  {hubnetLiveResult && (
                    <div className="p-3.5 rounded-[12px] bg-[#F0F1FA] text-xs space-y-1">
                      <div className="flex justify-between font-mono text-black">
                        <span>Hubnet live status</span>
                        <span>{hubnetLiveResult.order?.hubnetReference}</span>
                      </div>
                      {hubnetLiveResult.liveError ? (
                        <p className="text-[#DC2626]">
                          Error: {hubnetLiveResult.liveError}
                        </p>
                      ) : hubnetLiveResult.liveStatus?.notFound ? (
                        <p className="text-[#B45309]">
                          Transaction not found on Hubnet.
                        </p>
                      ) : (
                        <p className="text-[#181A20]">
                          Status:{" "}
                          <span className="font-medium capitalize">
                            {hubnetLiveResult.liveStatus?.rawStatus ||
                              hubnetLiveResult.liveStatus?.normalizedStatus ||
                              "Unknown"}
                          </span>
                          {hubnetLiveResult.liveStatus?.message
                            ? `, ${hubnetLiveResult.liveStatus.message}`
                            : ""}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

            {selectedOrder.status === "failed" && (() => {
              let failureDetails = selectedOrder.errorMessage || null;
              if (!failureDetails && selectedOrder.providerResponse) {
                try {
                  const parsed =
                    typeof selectedOrder.providerResponse === "string"
                      ? JSON.parse(selectedOrder.providerResponse)
                      : selectedOrder.providerResponse;
                  failureDetails =
                    parsed?.error || parsed?.message || parsed?.hubnetStatus || null;
                } catch {
                  // Ignore non-JSON providerResponse
                }
              }
              return failureDetails ? (
                <div className="p-3.5 rounded-[12px] bg-[#FEF2F2] text-xs text-[#DC2626]">
                  <span className="font-medium block mb-0.5">Failure reason</span>
                  {failureDetails}
                </div>
              ) : null;
            })()}

            {selectedOrder.status === "pending" && (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => forceVerifyMutation.mutate(selectedOrder.id)}
                isLoading={forceVerifyMutation.isPending}
              >
                <Check className="w-4 h-4" />
                Force verify payment
              </Button>
            )}

            {(selectedOrder.status === "payment_confirmed" ||
              selectedOrder.status === "failed") && (
              <Button
                variant="primary"
                className="w-full"
                onClick={() => fulfillMutation.mutate(selectedOrder.id)}
                isLoading={fulfillMutation.isPending}
              >
                <Send className="w-4 h-4" />
                {selectedOrder.status === "failed"
                  ? "Retry fulfillment on Hubnet"
                  : "Fulfill order now"}
              </Button>
            )}

            {selectedOrder.status !== "completed" &&
              selectedOrder.status !== "pending" && (
                <Button
                  variant="success"
                  className="w-full"
                  onClick={() => completeMutation.mutate(selectedOrder.id)}
                  isLoading={completeMutation.isPending}
                >
                  <Check className="w-4 h-4" />
                  Mark as completed
                </Button>
              )}

            {/* Admin Status Override */}
            <div className="pt-3 border-t border-[#E4E6EF] space-y-2">
              <label className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                Admin status override
              </label>
              <div className="flex gap-2">
                <select
                  value={statusUpdateValue}
                  onChange={(e) => setStatusUpdateValue(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-[12px] bg-[#F0F1FA] text-sm text-black focus:outline-none"
                >
                  <option value="pending">Pending</option>
                  <option value="payment_confirmed">Paid</option>
                  <option value="processing">Processing</option>
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <Button
                  onClick={() =>
                    updateStatusMutation.mutate({
                      orderId: selectedOrder.id,
                      status: statusUpdateValue,
                    })
                  }
                  disabled={
                    updateStatusMutation.isPending ||
                    statusUpdateValue === selectedOrder.status
                  }
                  isLoading={updateStatusMutation.isPending}
                >
                  Update
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
