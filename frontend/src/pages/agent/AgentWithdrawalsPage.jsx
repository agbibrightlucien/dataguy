import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Plus,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";
import {
  Card,
  Button,
  Input,
  Badge,
  Modal,
  EmptyState,
  Reveal,
} from "../../components/ui";
import { withdrawalsApi, walletApi } from "../../api";
import { formatCurrency, formatDate } from "../../utils/formatters";
import { MOBILE_MONEY_NETWORKS } from "../../utils/constants";
import { getErrorMessage } from "../../utils/helpers";
import { useCountUp } from "../../hooks";
import toast from "react-hot-toast";

const WITHDRAWAL_STATUSES = {
  pending: { label: "Pending", variant: "warning" },
  processing: { label: "Processing", variant: "warning" },
  completed: { label: "Paid", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
  failed: { label: "Failed", variant: "danger" },
};

const momoWithdrawalSchema = z.object({
  amount: z
    .string()
    .min(1, "Amount is required")
    .refine((val) => parseFloat(val) >= 10, "Minimum withdrawal is GHS 10"),
  mobileNetwork: z.string().min(1, "Network is required"),
  accountNumber: z
    .string()
    .regex(/^0[235]\d{8}$/, "Enter a valid Ghana phone number"),
  accountName: z.string().min(2, "Account name must be verified"),
});

export default function AgentWithdrawalsPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifiedName, setVerifiedName] = useState("");

  const limit = 10;
  const queryClient = useQueryClient();

  const { data: walletData } = useQuery({
    queryKey: ["wallet"],
    queryFn: walletApi.getBalance,
  });

  const balance = walletData?.data?.wallet?.balance || 0;
  const disableWithdrawals = walletData?.data?.disableWithdrawals || false;
  const withdrawalFlatFee = parseFloat(walletData?.data?.withdrawalFlatFee || 0.5);
  const withdrawalFeePercentage = parseFloat(
    walletData?.data?.withdrawalFeePercentage || 2.0
  );

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["myWithdrawals", page, statusFilter],
    queryFn: () =>
      withdrawalsApi.getMyWithdrawals({
        page,
        limit,
        status: statusFilter || undefined,
      }),
  });

  const withdrawals = data?.data || [];
  const paginationData = data?.pagination || {};
  const pagination = {
    total: paginationData.total || 0,
    pages: paginationData.totalPages || paginationData.pages || 1,
  };

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(momoWithdrawalSchema),
    defaultValues: {
      amount: "",
      accountNumber: "",
      accountName: "",
      mobileNetwork: "MTN",
    },
  });

  const animatedBalance = useCountUp(balance, { start: true, duration: 1000 });
  const amountVal = watch("amount");
  const inputAmt = parseFloat(amountVal || "0");
  const calculatedFee =
    isNaN(inputAmt) || inputAmt <= 0
      ? 0
      : Math.max(withdrawalFlatFee, inputAmt * (withdrawalFeePercentage / 100));
  const netPayout = Math.max(0, inputAmt - calculatedFee);

  const withdrawMutation = useMutation({
    mutationFn: (formData) =>
      withdrawalsApi.create({
        amount: parseFloat(formData.amount),
        accountNumber: formData.accountNumber,
        accountName: formData.accountName,
        mobileNetwork: formData.mobileNetwork,
      }),
    onSuccess: () => {
      toast.success("Withdrawal processed.");
      setShowWithdrawModal(false);
      reset();
      setVerifiedName("");
      queryClient.invalidateQueries({ queryKey: ["myWithdrawals"] });
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(
          error,
          "Unable to process withdrawal request. Check your details and try again."
        )
      );
    },
  });

  const verifyAccountName = async () => {
    const { accountNumber, mobileNetwork } = getValues();
    if (!accountNumber || !mobileNetwork) {
      toast.error("Enter network and phone number first.");
      return;
    }
    if (!/^0[235]\d{8}$/.test(accountNumber)) {
      toast.error("Valid 10-digit Ghana phone number required.");
      return;
    }

    try {
      setIsVerifying(true);
      setVerifiedName("");
      setValue("accountName", "");
      const res = await withdrawalsApi.verifyAccount({
        accountNumber,
        mobileNetwork,
      });
      if (res.data?.accountName) {
        setVerifiedName(res.data.accountName);
        setValue("accountName", res.data.accountName, { shouldValidate: true });
        toast.success("Account name verified.");
      } else {
        toast.error("Could not verify account name.");
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to verify account name."));
    } finally {
      setIsVerifying(false);
    }
  };

  const onSubmit = (formData) => {
    if (parseFloat(formData.amount) > balance) {
      toast.error("Insufficient wallet balance for this withdrawal.");
      return;
    }
    withdrawMutation.mutate(formData);
  };

  return (
    <div className="space-y-6">
      <div className="animate-fade-in-up flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-[36px] font-normal text-black leading-tight">
            Withdrawals
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Request Mobile Money payouts and track past transfers.
          </p>
        </div>
        <div className="flex items-center gap-3">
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
          <Button
            onClick={() => setShowWithdrawModal(true)}
            disabled={disableWithdrawals}
          >
            <Plus className="w-4 h-4" />
            Request payout
          </Button>
        </div>
      </div>

      {disableWithdrawals && (
        <div className="p-4 rounded-[16px] bg-[#FEF3C7] text-[#B45309] flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <span className="font-medium block mb-0.5">
              Withdrawals temporarily paused
            </span>
            Payouts are currently disabled due to network maintenance. Try again later.
          </div>
        </div>
      )}

      {/* Obsidian Balance Banner */}
      <Reveal
        as={Card}
        className="p-7 sm:p-8 bg-black text-white flex flex-col sm:flex-row sm:items-center justify-between gap-6"
      >
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA0AE] mb-2">
            Available for payout
          </p>
          <p className="font-display text-4xl sm:text-5xl font-normal text-white tabular-nums leading-none">
            {formatCurrency(animatedBalance)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowWithdrawModal(true)}
          disabled={disableWithdrawals}
          className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-white text-black text-xs font-medium uppercase tracking-[0.06em] hover:bg-[#1A2FFB] hover:text-white transition-colors disabled:opacity-45 cursor-pointer"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          Withdraw funds
        </button>
      </Reveal>

      {/* Withdrawals Table */}
      <Reveal as={Card} delay={100} className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <h2 className="font-display text-xl font-normal text-black">
            Payout history
          </h2>
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { label: "All", value: "" },
              ...Object.entries(WITHDRAWAL_STATUSES).map(([k, v]) => ({
                label: v.label,
                value: k,
              })),
            ].map((item) => (
              <button
                key={item.value || "all"}
                type="button"
                onClick={() => {
                  setStatusFilter(item.value);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === item.value
                    ? "bg-black text-white"
                    : "bg-[#F0F1FA] text-[#181A20] hover:bg-[#E4E6EF]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-sm text-[#686E7E]">
            Loading withdrawals...
          </div>
        ) : withdrawals.length === 0 ? (
          <EmptyState
            icon="empty"
            title="No withdrawals yet"
            description="Request your first Mobile Money payout whenever you have earnings ready."
            action={
              disableWithdrawals ? undefined : () => setShowWithdrawModal(true)
            }
            actionLabel="Request payout"
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="lusion-table">
                <thead>
                  <tr>
                    <th className="text-left">Network</th>
                    <th className="text-left">Account Number</th>
                    <th className="text-left">Account Name</th>
                    <th className="text-center">Status</th>
                    <th className="text-right">Amount</th>
                    <th className="text-right">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawals.map((w) => {
                    const meta =
                      WITHDRAWAL_STATUSES[w.status] ||
                      WITHDRAWAL_STATUSES.pending;
                    return (
                      <tr
                        key={w.id}
                        onClick={() => setSelectedWithdrawal(w)}
                        className="cursor-pointer"
                      >
                        <td className="font-medium text-black">
                          {w.mobileNetwork}
                        </td>
                        <td className="font-mono text-xs text-black">
                          {w.accountNumber}
                        </td>
                        <td className="text-[#181A20]">{w.accountName}</td>
                        <td className="text-center">
                          <Badge variant={meta.variant} size="sm">
                            {meta.label}
                          </Badge>
                        </td>
                        <td className="text-right font-mono text-xs font-medium text-black tabular-nums">
                          {formatCurrency(w.amount)}
                        </td>
                        <td className="text-right font-mono text-xs text-[#686E7E] whitespace-nowrap">
                          {formatDate(w.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pagination.pages > 1 && (
              <div className="flex items-center justify-between pt-5 mt-2">
                <p className="font-mono text-xs text-[#686E7E]">
                  Page {page} of {pagination.pages}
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

      {/* Request Withdrawal Modal */}
      <Modal
        isOpen={showWithdrawModal}
        onClose={() => {
          setShowWithdrawModal(false);
          reset();
          setVerifiedName("");
        }}
        title="Request payout"
        description="Verify your Mobile Money account to receive an instant transfer."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1.5">
              Mobile Money network
            </label>
            <select
              {...register("mobileNetwork")}
              onChange={(e) => {
                register("mobileNetwork").onChange(e);
                setVerifiedName("");
                setValue("accountName", "");
              }}
              className="w-full h-12 px-4 rounded-[14px] bg-[#F0F1FA] text-sm text-black focus:outline-none focus:bg-white focus:ring-1 focus:ring-black"
            >
              {MOBILE_MONEY_NETWORKS.map((network) => (
                <option key={network} value={network}>
                  {network}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1.5">
              Phone number
            </label>
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  {...register("accountNumber")}
                  placeholder="0241234567"
                  className="font-mono"
                  onChange={(e) => {
                    register("accountNumber").onChange(e);
                    setVerifiedName("");
                    setValue("accountName", "");
                  }}
                  error={errors.accountNumber?.message}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={isVerifying || !!verifiedName}
                onClick={verifyAccountName}
                className="h-12 shrink-0"
              >
                {isVerifying ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  "Verify"
                )}
              </Button>
            </div>
          </div>

          {verifiedName && (
            <div className="p-3.5 rounded-[14px] bg-[#ECFDF5] text-[#15803D] flex items-center gap-2.5 text-sm">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] block">
                  Verified name
                </span>
                <span className="font-medium text-black">{verifiedName}</span>
              </div>
            </div>
          )}

          {verifiedName && (
            <div className="space-y-3">
              <Input
                label="Amount (GHS)"
                type="number"
                step="0.01"
                placeholder="Enter amount"
                className="font-mono"
                helperText={`Available: ${formatCurrency(balance)}`}
                error={errors.amount?.message}
                {...register("amount")}
              />

              {inputAmt > 0 && (
                <div className="border-t border-[#E4E6EF] pt-2 text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[#686E7E]">Gross amount</span>
                    <span className="font-mono text-black tabular-nums">
                      {formatCurrency(inputAmt)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#686E7E]">Network fee</span>
                    <span className="font-mono text-[#B45309] tabular-nums">
                      -{formatCurrency(calculatedFee)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E4E6EF] text-sm font-medium">
                    <span className="text-black">Net payout</span>
                    <span className="font-mono text-[#15803D] tabular-nums">
                      {formatCurrency(netPayout)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex gap-3 pt-3">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setShowWithdrawModal(false);
                reset();
                setVerifiedName("");
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={withdrawMutation.isPending || !verifiedName}
              isLoading={withdrawMutation.isPending}
            >
              Confirm payout
            </Button>
          </div>
        </form>
      </Modal>

      {/* Withdrawal Details Modal */}
      <Modal
        isOpen={!!selectedWithdrawal}
        onClose={() => setSelectedWithdrawal(null)}
        title="Payout details"
      >
        {selectedWithdrawal && (
          <div className="space-y-4">
            <div className="border-t border-[#E4E6EF]">
              {[
                ["Gross amount", formatCurrency(selectedWithdrawal.amount)],
                ["Network fee", formatCurrency(selectedWithdrawal.fee || 0)],
                [
                  "Net payout",
                  formatCurrency(
                    parseFloat(selectedWithdrawal.amount) -
                      parseFloat(selectedWithdrawal.fee || 0)
                  ),
                ],
                ["Network", selectedWithdrawal.mobileNetwork],
                ["Account number", selectedWithdrawal.accountNumber],
                ["Account name", selectedWithdrawal.accountName],
                ["Date", formatDate(selectedWithdrawal.createdAt, true)],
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

            {selectedWithdrawal.adminNote && (
              <div className="p-3.5 rounded-[12px] bg-[#FEF2F2] text-xs text-[#DC2626]">
                {selectedWithdrawal.adminNote}
              </div>
            )}

            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setSelectedWithdrawal(null)}
            >
              Close
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
