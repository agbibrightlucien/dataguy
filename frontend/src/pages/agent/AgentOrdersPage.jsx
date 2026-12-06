import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  Eye,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  Card,
  Button,
  Badge,
  Modal,
  EmptyState,
  SkeletonTable,
  Reveal,
  CarrierLogo,
} from "../../components/ui";
import { useNavigate } from "react-router-dom";
import { ordersApi } from "../../api";
import { formatCurrency, formatDateTime } from "../../utils/formatters";
import { NETWORKS, ORDER_STATUSES } from "../../utils/constants";

const getStatusVariant = (status) => {
  if (status === "completed") return "success";
  if (status === "failed" || status === "cancelled") return "danger";
  return "warning";
};

export default function AgentOrdersPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [networkFilter, setNetworkFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const limit = 10;

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["myOrders", page, statusFilter, networkFilter],
    queryFn: () =>
      ordersApi.getMyOrders({
        page,
        limit,
        status: statusFilter || undefined,
        network: networkFilter || undefined,
      }),
  });

  const orders = data?.data?.orders || [];
  const paginationData = data?.data?.pagination || {};
  const pagination = {
    total: paginationData.total || 0,
    pages: paginationData.totalPages || paginationData.pages || 1,
  };

  const filteredOrders = searchQuery
    ? orders.filter(
        (order) =>
          order.customerPhone?.includes(searchQuery) ||
          order.id?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : orders;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="animate-fade-in-up flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-[36px] font-normal text-black leading-tight">
            My orders
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Track customer orders, MTN verification status, and profit earned per order.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw
            className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      {/* Filter Bar */}
      <Reveal as={Card} className="p-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#686E7E]" />
            <input
              type="text"
              placeholder="Search by order ID or phone number"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 pl-11 pr-4 rounded-[12px] bg-[#F0F1FA] text-sm text-black placeholder:text-[#9BA0AE] focus:outline-none focus:bg-white focus:ring-1 focus:ring-black"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { label: "All networks", value: "" },
                ...NETWORKS.map((n) => ({ label: n.label, value: n.value })),
              ].map((net) => {
                const active = networkFilter === net.value;
                return (
                  <button
                    key={net.value || "all"}
                    type="button"
                    onClick={() => {
                      setNetworkFilter(net.value);
                      setPage(1);
                    }}
                    className={`px-3.5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-black text-white"
                        : "bg-[#F0F1FA] text-[#181A20] hover:bg-[#E4E6EF]"
                    }`}
                  >
                    {net.label}
                  </button>
                );
              })}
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
              {Object.entries(ORDER_STATUSES).map(([key, value]) => (
                <option key={key} value={key}>
                  {value.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Reveal>

      {/* Aligned Orders Table */}
      <Reveal as={Card} delay={80} className="p-6">
        {isLoading ? (
          <SkeletonTable rows={6} columns={8} />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            icon="empty"
            title="No orders found"
            description="No customer orders match your current filters."
            action={() => navigate("/dashboard")}
            actionLabel="Go to dashboard"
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
                    <th className="text-center">MTN Check</th>
                    <th className="text-center">Status</th>
                    <th className="text-right">Sold For</th>
                    <th className="text-right">Profit</th>
                    <th className="text-right">Date</th>
                    <th className="text-right">View</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="font-mono text-xs font-medium text-black">
                        {order.id.slice(0, 8)}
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
                      <td className="text-center">
                        {order.bundle?.network === "MTN" &&
                        order.mtnVerificationStatus === "verified" ? (
                          <Badge variant="success" size="sm">
                            Verified
                          </Badge>
                        ) : order.bundle?.network === "MTN" &&
                          order.mtnVerificationStatus === "unverified" ? (
                          <Badge variant="warning" size="sm">
                            Unverified
                          </Badge>
                        ) : (
                          <span className="font-mono text-[11px] text-[#9BA0AE]">
                            {order.bundle?.network === "MTN"
                              ? "Unknown"
                              : "Not MTN"}
                          </span>
                        )}
                      </td>
                      <td className="text-center">
                        <Badge
                          variant={getStatusVariant(order.status)}
                          size="sm"
                        >
                          {ORDER_STATUSES[order.status]?.label || order.status}
                        </Badge>
                      </td>
                      <td className="text-right font-mono text-xs text-[#181A20] tabular-nums whitespace-nowrap">
                        {formatCurrency(order.pricePaid)}
                      </td>
                      <td className="text-right font-mono text-xs font-medium text-[#15803D] tabular-nums whitespace-nowrap">
                        {formatCurrency(order.commissionAmount || 0)}
                      </td>
                      <td className="text-right font-mono text-xs text-[#686E7E] whitespace-nowrap">
                        {formatDateTime(order.createdAt)}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#686E7E] hover:bg-[#F0F1FA] hover:text-black transition-colors cursor-pointer"
                          title="View order details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.pages > 1 && (
              <div className="flex items-center justify-between pt-5 mt-2">
                <p className="font-mono text-xs text-[#686E7E]">
                  Page {page} of {pagination.pages} ({pagination.total} orders)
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
                      setPage((p) => Math.min(pagination.pages, p + 1))
                    }
                    disabled={page === pagination.pages}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Reveal>

      {/* Order Details Modal */}
      <Modal
        isOpen={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title="Order details"
      >
        {selectedOrder && (
          <div className="space-y-4">
            <div className="border-t border-[#E4E6EF]">
              {[
                ["Order ID", selectedOrder.id, true],
                ["Recipient", selectedOrder.customerPhone, true],
                [
                  "Bundle",
                  `${selectedOrder.bundle?.network || ""} ${
                    selectedOrder.bundle?.volume || ""
                  }`,
                  false,
                ],
                ["Amount paid", formatCurrency(selectedOrder.pricePaid), true],
                [
                  "Your profit",
                  formatCurrency(selectedOrder.commissionAmount || 0),
                  true,
                ],
                ["Date", formatDateTime(selectedOrder.createdAt), true],
                ...(selectedOrder.hubnetOrderId
                  ? [["Hubnet ref", selectedOrder.hubnetOrderId, true]]
                  : []),
              ].map(([label, val, mono]) => (
                <div
                  key={label}
                  className="flex items-center justify-between py-2.5 border-b border-[#E4E6EF] gap-4 text-sm"
                >
                  <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                    {label}
                  </span>
                  <span
                    className={`text-black text-right break-all ${
                      mono ? "font-mono text-xs" : ""
                    }`}
                  >
                    {val}
                  </span>
                </div>
              ))}
            </div>

            {selectedOrder.failureReason && (
              <div className="p-3.5 rounded-[12px] bg-[#FEF2F2] text-xs text-[#DC2626]">
                <span className="font-medium block mb-0.5">Failure reason</span>
                {selectedOrder.failureReason}
              </div>
            )}

            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setSelectedOrder(null)}
            >
              Close
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
