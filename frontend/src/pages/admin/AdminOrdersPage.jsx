import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  Eye,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Filter,
  Send,
  Loader2,
  Check,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  RotateCcw,
} from "lucide-react";
import toast from "react-hot-toast";
import { Card, Badge, Button, Modal, EmptyState, SkeletonTable, Reveal } from "../../components/ui";
import { adminApi, paymentsApi } from "../../api";
import { formatCurrency, formatDateTime } from "../../utils/formatters";
import { NETWORKS } from "../../utils/constants";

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

  // Hubnet refunds query (admin only - loaded when Refunds tab is open)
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
      toast.success("Hubnet refunds refreshed!");
    } catch (err) {
      toast.error(
        err.message ||
          err.response?.data?.message ||
          "Failed to refresh Hubnet refunds",
      );
    } finally {
      setIsRefreshingRefunds(false);
    }
  };

  // Mutation for admin MTN number verification (lookup bar & per-order quick verify)
  const verifyMtnMutation = useMutation({
    mutationFn: ({ number, refresh = false }) =>
      adminApi.verifyMtnNumber(number, { refresh }),
    retry: false,
    onMutate: ({ number }) => {
      setVerifyingPhone(String(number).replace(/\D/g, ""));
    },
    onSuccess: (res, variables) => {
      if (variables.fromLookupBar) {
        setMtnLookupResult(res);
      }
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
        toast.success(`${res.number} is Verified on MTN!`);
      } else {
        toast(`${res.number} status: ${res.status}`, { icon: "⚠️" });
      }
    },
    onError: (error) => {
      toast.error(
        error.message ||
          error.response?.data?.message ||
          "Failed to verify MTN number",
      );
    },
    onSettled: () => {
      setVerifyingPhone(null);
    },
  });

  const handleMtnLookupSubmit = (e, refresh = false) => {
    e?.preventDefault();
    const cleaned = mtnLookupPhone.trim();
    if (!cleaned) {
      toast.error("Please enter an MTN phone number to verify");
      return;
    }
    verifyMtnMutation.mutate({
      number: cleaned,
      refresh,
      fromLookupBar: true,
    });
  };

  // Mutation for fulfilling orders
  const fulfillMutation = useMutation({
    mutationFn: (orderId) => adminApi.fulfillOrder(orderId),
    retry: false,
    onSuccess: (data) => {
      if (data?.order?.status === "completed") {
        toast.success(
          "Order was already delivered on Hubnet and has been marked completed!",
        );
      } else {
        toast.success(
          "Order sent to delivery provider! Awaiting delivery confirmation.",
        );
      }
      // Invalidate orders query to refresh the list
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      setShowOrderModal(false);
    },
    onError: (error) => {
      const errorMessage =
        error.message ||
        error.response?.data?.message ||
        "Failed to fulfill order";
      const lower = errorMessage.toLowerCase();

      // Provide user-friendly error messages
      let displayMessage = errorMessage;
      if (lower.includes("insufficient") || lower.includes("low balance")) {
        displayMessage =
          "Hubnet balance is insufficient. Please top up your Hubnet wallet and try again.";
      } else if (lower.includes("invalid network")) {
        displayMessage =
          "Invalid network. This bundle's network is not supported by Hubnet.";
      } else if (
        lower.includes("invalid volume") ||
        lower.includes("invalid data volume")
      ) {
        displayMessage =
          "Invalid data volume. Please check the bundle configuration.";
      } else if (
        lower.includes("hubnet_api_key") ||
        lower.includes("authentication failed")
      ) {
        displayMessage =
          "Hubnet API key is missing or invalid. Please check server configuration.";
      } else if (lower.includes("rate limit")) {
        displayMessage =
          "Hubnet rate limit reached. Please wait a minute and try again.";
      } else if (lower.includes("duplicate")) {
        displayMessage =
          "Duplicate Hubnet reference. Use 'Check Live Hubnet Status' to verify this order before retrying.";
      } else if (
        lower.includes("timeout") ||
        lower.includes("timed out") ||
        lower.includes("econnrefused") ||
        lower.includes("network error") ||
        lower.includes("cannot reach")
      ) {
        displayMessage =
          "Could not connect to Hubnet. Please check live status before retrying.";
      }

      toast.error(displayMessage, { duration: 5000 });
    },
  });

  // Mutation for checking live Hubnet transaction status & syncing stuck orders
  const checkHubnetStatusMutation = useMutation({
    mutationFn: (orderId) =>
      adminApi.checkHubnetOrderStatus(orderId, { live: true, sync: true }),
    retry: false,
    onSuccess: (res) => {
      setHubnetLiveResult(res);
      const updatedOrder = res?.order;
      const liveStatus = res?.liveStatus;

      if (updatedOrder && selectedOrder && updatedOrder.status !== selectedOrder.status) {
        setSelectedOrder((prev) => ({
          ...prev,
          status: updatedOrder.status,
          completedAt: updatedOrder.completedAt ?? prev.completedAt,
          providerOrderId: updatedOrder.hubnetOrderId ?? prev.providerOrderId,
        }));
        setStatusUpdateValue(updatedOrder.status);
        queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
        toast.success(`Synced from Hubnet: order is now ${updatedOrder.status}.`);
      } else if (res?.liveError) {
        toast.error(`Hubnet status check failed: ${res.liveError}`);
      } else if (liveStatus?.notFound) {
        toast("Transaction not found on Hubnet.", { icon: "⚠️" });
      } else {
        const label =
          liveStatus?.rawStatus || liveStatus?.normalizedStatus || "checked";
        toast(`Hubnet live status: ${label}`, { icon: "ℹ️" });
      }
    },
    onError: (error) => {
      toast.error(
        error.message ||
          error.response?.data?.message ||
          "Failed to check Hubnet status",
      );
    },
  });

  // Mutation for marking orders as completed
  const completeMutation = useMutation({
    mutationFn: (orderId) => adminApi.markOrderCompleted(orderId),
    onSuccess: () => {
      toast.success("Order marked as completed!");
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      setShowOrderModal(false);
    },
    onError: (error) => {
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Failed to mark order as completed";
      toast.error(errorMessage, { duration: 5000 });
    },
  });

  // Mutation for updating order status to any status
  const updateStatusMutation = useMutation({
    mutationFn: ({ orderId, status }) => adminApi.updateOrderStatus(orderId, status),
    onSuccess: (data) => {
      toast.success("Order status updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      if (data?.data?.order) {
        setSelectedOrder(data.data.order);
        setStatusUpdateValue(data.data.order.status);
      } else if (data?.order) {
        setSelectedOrder(data.order);
        setStatusUpdateValue(data.order.status);
      }
    },
    onError: (error) => {
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Failed to update order status";
      toast.error(errorMessage, { duration: 5000 });
    },
  });

  // Mutation for force-verifying payment (for Moolre stuck pending orders)
  const forceVerifyMutation = useMutation({
    mutationFn: (orderId) => paymentsApi.forceVerify(orderId),
    onSuccess: (data) => {
      const result = data?.data;
      if (result?.confirmed) {
        toast.success("Payment verified! Order confirmed and sent to Hubnet.");
      } else if (result?.reason === "Payment not completed") {
        toast("Payment not yet detected by Moolre. Try again in a minute.", { icon: "⏳" });
      } else {
        toast.success(result?.reason || "Verification check complete.");
      }
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Verification failed.");
    },
  });

  // API client returns response.data directly: { success, orders, pagination }
  const orders = data?.orders || [];
  const pagination = data?.pagination || {
    page: 1,
    totalPages: 1,
    total: 0,
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="w-4 h-4 text-action-500" />;
      case "failed":
        return <XCircle className="w-4 h-4 text-red-500" />;
      case "pending":
        return <Clock className="w-4 h-4 text-amber-500" />;
      case "payment_confirmed":
        return <CheckCircle className="w-4 h-4 text-action-500" />;
      case "processing":
        return <AlertCircle className="w-4 h-4 text-brand-500" />;
      default:
        return <Clock className="w-4 h-4 text-slate-400" />;
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "completed":
        return <Badge variant="success">Completed</Badge>;
      case "failed":
        return <Badge variant="danger">Failed</Badge>;
      case "pending":
        return <Badge variant="warning">Pending</Badge>;
      case "payment_confirmed":
        return <Badge variant="success">Payment Confirmed</Badge>;
      case "processing":
        return <Badge variant="primary">Processing</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getNetworkBadge = (network) => {
    switch (network) {
      case "MTN":
        return (
          <span className="px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-800 rounded">
            MTN
          </span>
        );
      case "TELECEL":
        return (
          <span className="px-2 py-1 text-xs font-medium bg-red-100 text-red-800 rounded">
            Telecel
          </span>
        );
      case "AT":
        return (
          <span className="px-2 py-1 text-xs font-medium bg-indigo-100 text-indigo-800 rounded">
            AT iSHARE
          </span>
        );
      case "AIRTELTIGO":
        return (
          <span className="px-2 py-1 text-xs font-medium bg-indigo-100 text-indigo-800 rounded">
            AT Big Time
          </span>
        );
      default:
        return (
          <span className="px-2 py-1 text-xs font-medium bg-slate-100 text-slate-800 rounded">
            {network}
          </span>
        );
    }
  };

  const renderMtnBadge = (order, { allowQuickCheck = true } = {}) => {
    if (order?.bundle?.network !== "MTN") return null;

    const status = order.mtnVerificationStatus;
    const cleanPhone = String(order.customerPhone || "").replace(/\D/g, "");
    const isThisChecking = verifyingPhone === cleanPhone;

    if (status === "verified") {
      return (
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200"
          title="Verified MTN eTopup number"
        >
          <ShieldCheck className="w-3 h-3" />
          Verified
        </span>
      );
    }

    if (status === "unverified") {
      return (
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded-md bg-amber-50 text-amber-700 border border-amber-200"
          title="Unverified MTN number — delivery may take longer"
        >
          <ShieldAlert className="w-3 h-3" />
          Unverified
        </span>
      );
    }

    if (status === "invalid") {
      return (
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded-md bg-red-50 text-red-700 border border-red-200"
          title="Invalid MTN number"
        >
          <XCircle className="w-3 h-3" />
          Invalid
        </span>
      );
    }

    if (status === "queued") {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            verifyMtnMutation.mutate({ number: order.customerPhone, refresh: true });
          }}
          disabled={isThisChecking}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded-md bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200 transition-colors"
          title="Verification queued by Hubnet — click to re-check"
        >
          {isThisChecking ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Clock className="w-3 h-3" />
          )}
          Queued
        </button>
      );
    }

    if (!allowQuickCheck) return null;

    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          verifyMtnMutation.mutate({ number: order.customerPhone });
        }}
        disabled={isThisChecking}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded-md bg-slate-50 text-slate-500 border border-slate-200 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-colors"
        title="Click to check MTN verification status with Hubnet"
      >
        {isThisChecking ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : (
          <ShieldCheck className="w-3 h-3" />
        )}
        Verify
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
      (item.matchedOrder?.id && item.matchedOrder.id.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="animate-fade-in-up flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">All Orders</h1>
          <p className="text-slate-600 mt-1">
            View and manage orders, check MTN verification, and track Hubnet refunds
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <ShoppingCart className="w-4 h-4" />
          {pagination.total} total orders
        </div>
      </div>

      {/* Tabs: Orders | Hubnet Refunds (Admin only) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("orders")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "orders"
              ? "bg-brand-600 text-white shadow-sm"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <ShoppingCart className="w-4 h-4" />
          Orders
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("refunds")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "refunds"
              ? "bg-brand-600 text-white shadow-sm"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <RotateCcw className="w-4 h-4" />
          Hubnet Refunds
          {refundSummary.needsAttentionCount > 0 && (
            <span className="px-1.5 py-0.5 text-[11px] rounded-full bg-amber-500 text-white font-bold">
              {refundSummary.needsAttentionCount}
            </span>
          )}
        </button>
      </div>

      {activeTab === "orders" ? (
      <>
      {/* Admin MTN Number Verification Tool */}
      <Card className="p-4 animate-fade-in-up">
        <form
          onSubmit={(e) => handleMtnLookupSubmit(e, false)}
          className="flex flex-col md:flex-row md:items-center gap-3"
        >
          <div className="flex items-center gap-2 shrink-0">
            <ShieldCheck className="w-4 h-4 text-brand-600" />
            <span className="text-sm font-semibold text-slate-800">
              MTN Number Verification
            </span>
          </div>
          <div className="flex-1 flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                value={mtnLookupPhone}
                onChange={(e) => setMtnLookupPhone(e.target.value)}
                placeholder="Type any MTN number (e.g., 0241234567)"
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                className="h-10 px-4"
                disabled={verifyMtnMutation.isPending}
              >
                {verifyMtnMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    Checking...
                  </>
                ) : (
                  "Check Number"
                )}
              </Button>
              {mtnLookupResult && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 px-3"
                  onClick={(e) => handleMtnLookupSubmit(e, true)}
                  disabled={verifyMtnMutation.isPending}
                  title="Force fresh live check from Hubnet"
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
        </form>

        {mtnLookupResult && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-mono font-semibold text-slate-900">
                {mtnLookupResult.number}
              </span>
              {mtnLookupResult.status === "verified" ? (
                <Badge variant="success">Verified</Badge>
              ) : mtnLookupResult.status === "unverified" ? (
                <Badge variant="warning">Unverified</Badge>
              ) : mtnLookupResult.status === "invalid" ? (
                <Badge variant="danger">Invalid</Badge>
              ) : (
                <Badge>{mtnLookupResult.status}</Badge>
              )}
            </div>
            <span className="text-xs text-slate-500">
              {mtnLookupResult.verified
                ? "Verified MTN eTopup beneficiary"
                : mtnLookupResult.status === "queued"
                  ? "Queued by Hubnet — auto-resolves in ~2 minutes"
                  : "Not verified — deliveries to this number may take longer"}
            </span>
          </div>
        )}
      </Card>

      {/* Filters */}
      <Card className="p-4 animate-fade-in-up animation-delay-150">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <span className="text-sm text-slate-600">Filters:</span>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="payment_confirmed">Payment Confirmed</option>
            <option value="processing">Processing</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
          <select
            value={networkFilter}
            onChange={(e) => {
              setNetworkFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          >
            <option value="">All Networks</option>
            {NETWORKS.map((network) => (
              <option key={network.value} value={network.value}>
                {network.label}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Orders Table */}
      <Reveal>
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-6">
            <SkeletonTable rows={5} columns={8} />
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            icon="empty"
            title="No orders found"
            description="There are no orders matching your current filters."
          />
        ) : (
          <>
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-brand-50/40 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">Order</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">Bundle</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">Recipient</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">Seller</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">Amount</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">Status</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">Date</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-slate-50 hover:bg-brand-50/50"
                  >
                    <td className="px-6 py-4">
                      <p className="font-mono text-sm text-slate-900">
                        #{order.id.slice(-8)}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {getNetworkBadge(order.bundle?.network)}
                        <span className="text-sm text-slate-900">
                          {order.bundle?.volume}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <p className="text-sm text-slate-900">
                          {order.customerPhone}
                        </p>
                        {renderMtnBadge(order)}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm text-slate-900">
                        {order.seller?.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {order.seller?.phone}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-medium text-slate-900">
                        {formatCurrency(order.pricePaid)}
                      </span>
                    </td>
                    <td className="px-6 py-4">{getStatusBadge(order.status)}</td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-slate-500">
                        {formatDateTime(order.createdAt)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Fulfill button - show for payment_confirmed and failed orders */}
                        {(order.status === "payment_confirmed" ||
                          order.status === "failed") && (
                          <Button
                            variant={
                              order.status === "failed" ? "danger" : "primary"
                            }
                            size="sm"
                            onClick={() => fulfillMutation.mutate(order.id)}
                            disabled={fulfillMutation.isPending}
                            title={
                              order.status === "failed"
                                ? "Retry Order - Send data to customer"
                                : "Fulfill Order - Send data to customer"
                            }
                          >
                            {fulfillMutation.isPending ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Send className="w-4 h-4" />
                            )}
                          </Button>
                        )}
                        {/* Mark as Completed button - show for non-completed and non-pending orders */}
                        {order.status !== "completed" && order.status !== "pending" && (
                          <Button
                            variant="success"
                            size="sm"
                            onClick={() => completeMutation.mutate(order.id)}
                            disabled={completeMutation.isPending}
                            title="Mark as Completed - Confirm delivery"
                          >
                            {completeMutation.isPending ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Check className="w-4 h-4" />
                            )}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenOrderModal(order)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <div className="lg:hidden divide-y divide-slate-100">
            {orders.map((order) => (
              <div key={order.id} className="p-4">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="min-w-0">
                    <p className="font-mono text-xs px-2 py-1 rounded-lg bg-slate-100 inline-block text-slate-700">
                      #{order.id.slice(-8)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">{formatDateTime(order.createdAt)}</p>
                  </div>
                  {getStatusBadge(order.status)}
                </div>
                <div className="flex items-center gap-2 mb-2">
                  {getNetworkBadge(order.bundle?.network)}
                  <span className="text-sm text-slate-900">{order.bundle?.volume}</span>
                  <span className="ml-auto font-medium text-slate-900">{formatCurrency(order.pricePaid)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                  <div className="bg-slate-50 rounded-lg p-2">
                    <p className="text-xs text-slate-500">Recipient</p>
                    <p className="font-medium text-slate-900 truncate">{order.customerPhone}</p>
                    {order.bundle?.network === "MTN" && (
                      <div className="mt-1">{renderMtnBadge(order)}</div>
                    )}
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2">
                    <p className="text-xs text-slate-500">Seller</p>
                    <p className="font-medium text-slate-900 truncate">{order.seller?.name}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {(order.status === "payment_confirmed" || order.status === "failed") && (
                    <Button
                      variant={order.status === "failed" ? "danger" : "primary"}
                      size="sm"
                      className="flex-1"
                      onClick={() => fulfillMutation.mutate(order.id)}
                      disabled={fulfillMutation.isPending}
                    >
                      {fulfillMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <Send className="w-4 h-4 mr-1" />
                          {order.status === "failed" ? "Retry" : "Fulfill"}
                        </>
                      )}
                    </Button>
                  )}
                  {order.status !== "completed" && order.status !== "pending" && (
                    <Button
                      variant="success"
                      size="sm"
                      className="flex-1"
                      onClick={() => completeMutation.mutate(order.id)}
                      disabled={completeMutation.isPending}
                    >
                      {completeMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <Check className="w-4 h-4 mr-1" />
                          Complete
                        </>
                      )}
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={() => handleOpenOrderModal(order)}>
                    <Eye className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          </>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between">
            <p className="text-sm text-slate-500">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage((p) => Math.min(pagination.totalPages, p + 1))
                }
                disabled={page === pagination.totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
      </Reveal>
      </>
      ) : (
        /* Hubnet Refunds View (Admin Only) */
        <div className="space-y-6">
          {/* Summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Recent Refunds
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {refundSummary.totalCount}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">Last 200 on Hubnet</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Refunded
              </p>
              <p className="text-2xl font-bold text-action-700 mt-1">
                {formatCurrency(refundSummary.totalAmount)}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">Returned to wallet</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Matched Orders
              </p>
              <p className="text-2xl font-bold text-brand-700 mt-1">
                {refundSummary.matchedCount}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">Linked to local DB</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Needs Attention
              </p>
              <p className="text-2xl font-bold text-amber-600 mt-1">
                {refundSummary.needsAttentionCount}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Still marked processing/completed
              </p>
            </Card>
          </div>

          {/* Search & Refresh bar */}
          <Card className="p-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={refundSearch}
                  onChange={(e) => setRefundSearch(e.target.value)}
                  placeholder="Search refunds by phone, reference, details, or order ID..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-10 px-4 shrink-0"
                onClick={handleRefreshRefunds}
                disabled={isRefreshingRefunds || refundsLoading}
              >
                <RefreshCw
                  className={`w-4 h-4 mr-2 ${isRefreshingRefunds ? "animate-spin" : ""}`}
                />
                Refresh from Hubnet
              </Button>
            </div>
          </Card>

          {/* Refunds Table / Cards */}
          <Card className="overflow-hidden">
            {refundsLoading ? (
              <div className="p-6">
                <SkeletonTable rows={5} columns={6} />
              </div>
            ) : refundsError ? (
              <EmptyState
                icon="error"
                title="Could not load Hubnet refunds"
                description={
                  refundsError.message ||
                  "Failed to fetch refunds from Hubnet API."
                }
                action={handleRefreshRefunds}
                actionLabel="Try Again"
              />
            ) : filteredRefunds.length === 0 ? (
              <EmptyState
                icon="empty"
                title="No refunds found"
                description={
                  refundSearch
                    ? "No Hubnet refunds match your search."
                    : "No recent refunded top-ups were returned by Hubnet."
                }
              />
            ) : (
              <>
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-brand-50/40 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">
                          Date
                        </th>
                        <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">
                          Phone / Ref
                        </th>
                        <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">
                          Volume
                        </th>
                        <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">
                          Amount
                        </th>
                        <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs">
                          Details & Status
                        </th>
                        <th className="px-6 py-4 font-semibold uppercase tracking-wider text-xs text-right">
                          Local Order
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredRefunds.map((refund) => (
                        <tr
                          key={refund.id}
                          className="hover:bg-brand-50/40 transition-colors"
                        >
                          <td className="px-6 py-4 whitespace-nowrap text-slate-500">
                            {refund.date
                              ? formatDateTime(refund.date)
                              : "—"}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <p className="font-medium text-slate-900">
                              {refund.phone || "—"}
                            </p>
                            {refund.reference && (
                              <p className="font-mono text-xs text-slate-500">
                                {refund.reference}
                              </p>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-slate-700">
                            {refund.volume ?? "—"}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap font-semibold text-action-700">
                            {formatCurrency(refund.amount)}
                          </td>
                          <td className="px-6 py-4 max-w-xs">
                            <Badge variant="warning" className="mb-1">
                              {refund.status}
                            </Badge>
                            {refund.details && (
                              <p className="text-xs text-slate-600 line-clamp-2">
                                {refund.details}
                              </p>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right">
                            {refund.matchedOrder ? (
                              <div className="inline-flex items-center gap-2">
                                {getStatusBadge(refund.matchedOrder.status)}
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    handleOpenOrderModal(refund.matchedOrder)
                                  }
                                >
                                  <Eye className="w-3.5 h-3.5 mr-1" />#
                                  {refund.matchedOrder.id.slice(-6)}
                                </Button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">
                                Unmatched
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile card list */}
                <div className="lg:hidden divide-y divide-slate-100">
                  {filteredRefunds.map((refund) => (
                    <div key={refund.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {refund.phone || refund.reference || "Refund"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {refund.date ? formatDateTime(refund.date) : "—"}
                          </p>
                        </div>
                        <span className="font-bold text-action-700">
                          {formatCurrency(refund.amount)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Badge variant="warning">{refund.status}</Badge>
                        {refund.volume && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {refund.volume}
                          </span>
                        )}
                        {refund.reference && (
                          <span className="font-mono text-slate-500">
                            {refund.reference}
                          </span>
                        )}
                      </div>
                      {refund.details && (
                        <p className="text-xs text-slate-600">
                          {refund.details}
                        </p>
                      )}
                      {refund.matchedOrder && (
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                          {getStatusBadge(refund.matchedOrder.status)}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleOpenOrderModal(refund.matchedOrder)
                            }
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            Order #{refund.matchedOrder.id.slice(-6)}
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {/* Order Details Modal */}
      <Modal
        isOpen={showOrderModal}
        onClose={() => setShowOrderModal(false)}
        title="Order Details"
      >
        {selectedOrder && (
          <div className="space-y-6">
            {/* Order Status Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getStatusIcon(selectedOrder.status)}
                <div>
                  <p className="font-mono text-lg font-bold text-slate-900">
                    #{selectedOrder.id.slice(-8)}
                  </p>
                  <p className="text-sm text-slate-500">
                    {formatDateTime(selectedOrder.createdAt)}
                  </p>
                </div>
              </div>
              {getStatusBadge(selectedOrder.status)}
            </div>

            {/* Bundle Info */}
            <div className="p-4 bg-slate-50 rounded-xl">
              <p className="text-sm text-slate-500 mb-2">Bundle</p>
              <div className="flex items-center gap-2">
                {getNetworkBadge(selectedOrder.bundle?.network)}
                <span className="text-lg font-semibold text-slate-900">
                  {selectedOrder.bundle?.volume}
                </span>
              </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-500">Recipient</p>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <p className="font-medium text-slate-900">
                    {selectedOrder.customerPhone}
                  </p>
                  {renderMtnBadge(selectedOrder)}
                </div>
              </div>
              <div>
                <p className="text-sm text-slate-500">Amount</p>
                <p className="font-medium text-slate-900">
                  {formatCurrency(selectedOrder.pricePaid)}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Seller</p>
                <p className="font-medium text-slate-900">
                  {selectedOrder.seller?.name}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Payment via</p>
                <p className="font-medium text-slate-900 capitalize">
                  {selectedOrder.paymentProvider || "paystack"}
                </p>
              </div>
            </div>

            {/* Transaction Reference */}
            {selectedOrder.paymentReference && (
              <div>
                <p className="text-sm text-slate-500">Payment Reference</p>
                <p className="font-mono text-sm text-slate-900">
                  {selectedOrder.paymentReference}
                </p>
              </div>
            )}

            {/* Provider / Hubnet Reference */}
            {(selectedOrder.providerOrderId || selectedOrder.hubnetOrderId) && (
              <div>
                <p className="text-sm text-slate-500">
                  {selectedOrder.deliveryProvider === "bossu"
                    ? "Bossu Reference"
                    : "Hubnet Reference"}
                </p>
                <p className="font-mono text-sm text-slate-900">
                  {selectedOrder.providerOrderId || selectedOrder.hubnetOrderId}
                </p>
              </div>
            )}

            {/* Live Hubnet Status Check & Sync */}
            {(selectedOrder.deliveryProvider === "hubnet" ||
              !selectedOrder.deliveryProvider) &&
              selectedOrder.status !== "pending" &&
              selectedOrder.status !== "cancelled" && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <Button
                    variant="outline"
                    className="w-full border-slate-300 text-slate-700 hover:bg-slate-50"
                    onClick={() =>
                      checkHubnetStatusMutation.mutate(selectedOrder.id)
                    }
                    disabled={checkHubnetStatusMutation.isPending}
                  >
                    {checkHubnetStatusMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Checking Live Hubnet Status...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Check Live Hubnet Status & Sync
                      </>
                    )}
                  </Button>

                  {hubnetLiveResult && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-700">
                          Hubnet Live Status
                        </span>
                        <span className="font-mono text-slate-600">
                          {hubnetLiveResult.order?.hubnetReference}
                        </span>
                      </div>
                      {hubnetLiveResult.liveError ? (
                        <p className="text-red-600">
                          Error: {hubnetLiveResult.liveError}
                        </p>
                      ) : hubnetLiveResult.liveStatus?.notFound ? (
                        <p className="text-amber-700">
                          Transaction not found on Hubnet.
                        </p>
                      ) : (
                        <>
                          <p className="text-slate-700">
                            Status:{" "}
                            <span className="font-semibold capitalize">
                              {hubnetLiveResult.liveStatus?.rawStatus ||
                                hubnetLiveResult.liveStatus?.normalizedStatus ||
                                "Unknown"}
                            </span>
                          </p>
                          {hubnetLiveResult.liveStatus?.trackingId && (
                            <p className="text-slate-600 font-mono">
                              Tracking ID:{" "}
                              {hubnetLiveResult.liveStatus.trackingId}
                            </p>
                          )}
                          {hubnetLiveResult.liveStatus?.message && (
                            <p className="text-slate-600">
                              {hubnetLiveResult.liveStatus.message}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

            {/* Error Message */}
            {selectedOrder.status === "failed" &&
              selectedOrder.errorMessage && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
                  <p className="text-sm font-medium text-red-800">
                    Error Message
                  </p>
                  <p className="text-sm text-red-600 mt-1">
                    {selectedOrder.errorMessage}
                  </p>
                </div>
              )}

            {/* Force Verify Button - for pending Moolre orders */}
            {selectedOrder.status === "pending" && (
              <div className="pt-4 border-t border-slate-200">
                <p className="text-xs text-slate-500 mb-2">
                  If the customer has already paid, click below to check Moolre's status and confirm the order.
                </p>
                <Button
                  variant="outline"
                  className="w-full border-brand-300 text-brand-700 hover:bg-brand-50"
                  onClick={() => forceVerifyMutation.mutate(selectedOrder.id)}
                  disabled={forceVerifyMutation.isPending}
                >
                  {forceVerifyMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Checking Payment...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Force Verify Payment
                    </>
                  )}
                </Button>
              </div>
            )}

            {/* Fulfill Order Button - only for payment_confirmed status */}
            {selectedOrder.status === "payment_confirmed" && (
              <div className="pt-4 border-t border-slate-200">
                <Button
                  variant="primary"
                  className="shimmer-sweep w-full"
                  onClick={() => fulfillMutation.mutate(selectedOrder.id)}
                  disabled={fulfillMutation.isPending}
                >
                  {fulfillMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Sending Data...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Fulfill Order - Send Data
                    </>
                  )}
                </Button>
                {fulfillMutation.isError && (
                  <p className="text-sm text-red-600 mt-2">
                    Error:{" "}
                    {fulfillMutation.error?.message ||
                      "Failed to fulfill order"}
                  </p>
                )}
              </div>
            )}

            {/* Mark as Completed Button - available for any non-completed, non-pending order */}
            {selectedOrder.status !== "completed" && selectedOrder.status !== "pending" && (
              <div className="pt-4 border-t border-slate-200">
                <Button
                  variant="success"
                  className="w-full text-white"
                  onClick={() => completeMutation.mutate(selectedOrder.id)}
                  disabled={completeMutation.isPending}
                >
                  {completeMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Marking as Completed...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Mark as Completed (Manual Confirm)
                    </>
                  )}
                </Button>
              </div>
            )}

            {/* Status Override Control */}
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Admin Status Override
              </label>
              <div className="flex gap-2">
                <select
                  value={statusUpdateValue}
                  onChange={(e) => setStatusUpdateValue(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 bg-white"
                >
                  <option value="pending">Pending</option>
                  <option value="payment_confirmed">Payment Confirmed</option>
                  <option value="processing">Processing</option>
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <Button
                  variant="primary"
                  onClick={() => updateStatusMutation.mutate({ orderId: selectedOrder.id, status: statusUpdateValue })}
                  disabled={updateStatusMutation.isPending || statusUpdateValue === selectedOrder.status}
                >
                  {updateStatusMutation.isPending ? "Saving..." : "Update Status"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
