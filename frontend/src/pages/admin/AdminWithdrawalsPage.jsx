import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Card,
  Badge,
  Button,
  Modal,
  EmptyState,
  SkeletonTable,
  Reveal,
} from "../../components/ui";
import { adminApi } from "../../api";
import { formatCurrency, formatDate } from "../../utils/formatters";
import { getErrorMessage } from "../../utils/helpers";

export default function AdminWithdrawalsPage() {
  const [statusFilter, setStatusFilter] = useState("pending");
  const [page, setPage] = useState(1);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [actionType, setActionType] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [useManualMode, setUseManualMode] = useState(true);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "withdrawals", { status: statusFilter, page }],
    queryFn: () =>
      adminApi.getAllWithdrawals({
        status: statusFilter || undefined,
        page,
        limit: 20,
      }),
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, manual }) => adminApi.approveWithdrawal(id, manual),
    onSuccess: (_, variables) => {
      toast.success(
        variables.manual
          ? "Withdrawal approved for manual payout."
          : "Withdrawal approved and transfer started."
      );
      queryClient.invalidateQueries({ queryKey: ["admin", "withdrawals"] });
      setShowModal(false);
      setSelectedWithdrawal(null);
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(error, "Unable to approve withdrawal. Try again.")
      );
    },
  });

  const completeMutation = useMutation({
    mutationFn: (id) => adminApi.completeWithdrawal(id),
    onSuccess: () => {
      toast.success("Withdrawal marked as paid.");
      queryClient.invalidateQueries({ queryKey: ["admin", "withdrawals"] });
      setShowModal(false);
      setSelectedWithdrawal(null);
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(error, "Unable to mark withdrawal complete.")
      );
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }) => adminApi.rejectWithdrawal(id, reason),
    onSuccess: () => {
      toast.success("Withdrawal rejected and funds returned.");
      queryClient.invalidateQueries({ queryKey: ["admin", "withdrawals"] });
      setShowModal(false);
      setSelectedWithdrawal(null);
      setRejectionReason("");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Unable to reject withdrawal."));
    },
  });

  const withdrawals = data?.data || [];
  const pagination = data?.pagination || {
    page: 1,
    totalPages: 1,
    total: 0,
  };

  const getStatusBadge = (status) => {
    if (status === "completed")
      return (
        <Badge variant="success" size="sm">
          Paid
        </Badge>
      );
    if (status === "rejected" || status === "failed")
      return (
        <Badge variant="danger" size="sm">
          Rejected
        </Badge>
      );
    if (status === "processing")
      return (
        <Badge variant="warning" size="sm">
          Processing
        </Badge>
      );
    return (
      <Badge variant="warning" size="sm">
        Pending
      </Badge>
    );
  };

  const openAction = (withdrawal, type) => {
    setSelectedWithdrawal(withdrawal);
    setActionType(type);
    setRejectionReason("");
    setShowModal(true);
  };

  const confirmAction = () => {
    if (!selectedWithdrawal) return;
    if (actionType === "approve") {
      approveMutation.mutate({
        id: selectedWithdrawal.id,
        manual: useManualMode,
      });
    } else if (actionType === "reject") {
      rejectMutation.mutate({
        id: selectedWithdrawal.id,
        reason: rejectionReason,
      });
    } else if (actionType === "complete") {
      completeMutation.mutate(selectedWithdrawal.id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="animate-fade-in-up flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-[36px] font-normal text-black leading-tight">
            Withdrawals
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Approve pending Mobile Money payout requests or mark manual transfers paid.
          </p>
        </div>
        <span className="font-mono text-xs text-[#686E7E]">
          {pagination.total} total requests
        </span>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { label: "Pending", value: "pending" },
          { label: "Processing", value: "processing" },
          { label: "Paid", value: "completed" },
          { label: "Rejected", value: "rejected" },
          { label: "All", value: "" },
        ].map((item) => (
          <button
            key={item.value || "all"}
            type="button"
            onClick={() => {
              setStatusFilter(item.value);
              setPage(1);
            }}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              statusFilter === item.value
                ? "bg-black text-white"
                : "bg-white text-black lusion-shadow hover:bg-[#E4E6EF]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Pixel-Aligned Withdrawals Table */}
      <Reveal as={Card} className="p-6">
        {isLoading ? (
          <SkeletonTable rows={5} columns={7} />
        ) : withdrawals.length === 0 ? (
          <EmptyState
            icon="empty"
            title="No withdrawals found"
            description="No payout requests match this status filter."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="lusion-table">
                <thead>
                  <tr>
                    <th className="text-left">Agent</th>
                    <th className="text-left">MoMo Account</th>
                    <th className="text-right">Requested</th>
                    <th className="text-right">Fee</th>
                    <th className="text-right">Net Payout</th>
                    <th className="text-center">Status</th>
                    <th className="text-right">Date</th>
                    <th className="text-right">Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawals.map((w) => {
                    const net =
                      parseFloat(w.amount || 0) - parseFloat(w.fee || 0);
                    return (
                      <tr key={w.id}>
                        <td>
                          <div className="font-medium text-black">
                            {w.user?.name}
                          </div>
                          <div className="font-mono text-[11px] text-[#686E7E]">
                            {w.user?.phone}
                          </div>
                        </td>
                        <td>
                          <div className="text-[#181A20]">{w.accountName}</div>
                          <div className="font-mono text-[11px] text-[#686E7E]">
                            {w.provider || w.mobileNetwork} {w.accountNumber}
                          </div>
                        </td>
                        <td className="text-right font-mono text-xs text-[#686E7E] tabular-nums whitespace-nowrap">
                          {formatCurrency(w.amount)}
                        </td>
                        <td className="text-right font-mono text-xs text-[#686E7E] tabular-nums whitespace-nowrap">
                          {formatCurrency(w.fee || 0)}
                        </td>
                        <td className="text-right font-mono text-xs font-medium text-black tabular-nums whitespace-nowrap">
                          {formatCurrency(net)}
                        </td>
                        <td className="text-center">
                          {getStatusBadge(w.status)}
                        </td>
                        <td className="text-right font-mono text-xs text-[#686E7E] whitespace-nowrap">
                          {formatDate(w.createdAt)}
                        </td>
                        <td className="text-right whitespace-nowrap">
                          {w.status === "pending" ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openAction(w, "reject")}
                                className="px-3.5 py-1.5 rounded-full bg-[#F0F1FA] text-xs font-medium text-black hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors cursor-pointer"
                              >
                                Decline
                              </button>
                              <button
                                type="button"
                                onClick={() => openAction(w, "approve")}
                                className="px-3.5 py-1.5 rounded-full bg-black text-xs font-medium text-white hover:bg-[#1A2FFB] transition-colors cursor-pointer"
                              >
                                Approve
                              </button>
                            </div>
                          ) : w.status === "processing" ? (
                            <button
                              type="button"
                              onClick={() => openAction(w, "complete")}
                              className="px-3.5 py-1.5 rounded-full bg-[#15803D] text-xs font-medium text-white hover:bg-[#166534] transition-colors cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          ) : (
                            <span className="font-mono text-[11px] text-[#9BA0AE]">
                              Done
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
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
                      setPage((p) => Math.min(pagination.totalPages, p + 1))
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

      {/* Action Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setSelectedWithdrawal(null);
          setRejectionReason("");
        }}
        title={
          actionType === "approve"
            ? "Approve withdrawal"
            : actionType === "complete"
            ? "Mark payout paid"
            : "Decline withdrawal"
        }
      >
        {selectedWithdrawal && (
          <div className="space-y-5">
            <div className="border-t border-[#E4E6EF]">
              {[
                ["Agent", selectedWithdrawal.user?.name],
                ["Requested", formatCurrency(selectedWithdrawal.amount)],
                ["Fee", formatCurrency(selectedWithdrawal.fee || 0)],
                [
                  "Net payout",
                  formatCurrency(
                    parseFloat(selectedWithdrawal.amount) -
                      parseFloat(selectedWithdrawal.fee || 0)
                  ),
                ],
                ["Account", selectedWithdrawal.accountNumber],
                ["Account name", selectedWithdrawal.accountName],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex justify-between py-2.5 border-b border-[#E4E6EF] text-sm"
                >
                  <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                    {k}
                  </span>
                  <span className="font-mono text-xs text-black">{v}</span>
                </div>
              ))}
            </div>

            {actionType === "approve" && (
              <label className="flex items-start gap-3 p-4 rounded-[14px] bg-[#F0F1FA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={useManualMode}
                  onChange={(e) => setUseManualMode(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-black"
                />
                <span className="text-xs text-[#181A20] leading-relaxed">
                  <strong className="font-medium block">
                    Manual transfer mode
                  </strong>
                  Send the Mobile Money transfer manually, then mark the withdrawal as paid.
                </span>
              </label>
            )}

            {actionType === "complete" && (
              <p className="text-sm text-[#686E7E]">
                Confirm that you have transferred the net payout to this Mobile Money account.
              </p>
            )}

            {actionType === "reject" && (
              <div>
                <label className="block text-[13px] font-medium text-[#181A20] mb-1.5">
                  Reason for declining
                </label>
                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Enter reason (the amount will be refunded to the agent wallet)"
                  className="w-full h-24 p-3.5 rounded-[14px] bg-[#F0F1FA] text-sm text-black placeholder:text-[#9BA0AE] focus:outline-none focus:bg-white focus:ring-1 focus:ring-black resize-none"
                />
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setShowModal(false);
                  setSelectedWithdrawal(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant={actionType === "reject" ? "danger" : "primary"}
                className="flex-1"
                onClick={confirmAction}
                disabled={
                  (actionType === "reject" && !rejectionReason.trim()) ||
                  approveMutation.isPending ||
                  rejectMutation.isPending ||
                  completeMutation.isPending
                }
                isLoading={
                  approveMutation.isPending ||
                  rejectMutation.isPending ||
                  completeMutation.isPending
                }
              >
                {actionType === "approve"
                  ? "Approve payout"
                  : actionType === "complete"
                  ? "Mark paid"
                  : "Decline payout"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
