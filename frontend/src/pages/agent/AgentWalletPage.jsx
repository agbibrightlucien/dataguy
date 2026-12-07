import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";
import {
  Card,
  Button,
  Badge,
  EmptyState,
  Reveal,
  LusionPill,
  MaskedHeading,
  BarcodeGraphic,
} from "../../components/ui";
import { useNavigate } from "react-router-dom";
import { walletApi } from "../../api";
import { formatCurrency, formatDate } from "../../utils/formatters";
import { useCountUp } from "../../hooks";

const TRANSACTION_TYPES = {
  commission: { label: "Sale profit" },
  withdrawal: { label: "Withdrawal" },
  refund: { label: "Refund" },
  adjustment: { label: "Adjustment" },
};

export default function AgentWalletPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState("");
  const limit = 10;

  const { data: walletData, isLoading: walletLoading } = useQuery({
    queryKey: ["wallet"],
    queryFn: walletApi.getBalance,
  });

  const {
    data: transactionsData,
    isLoading: transactionsLoading,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["walletTransactions", page, typeFilter],
    queryFn: () =>
      walletApi.getTransactions({
        page,
        limit,
        type: typeFilter || undefined,
      }),
  });

  const { data: summaryData } = useQuery({
    queryKey: ["walletSummary"],
    queryFn: walletApi.getSummary,
  });

  const wallet = walletData?.data?.wallet || { balance: 0, pendingBalance: 0 };
  const transactions = transactionsData?.data?.transactions || [];
  const paginationData = transactionsData?.data?.pagination || {};
  const pagination = {
    total: paginationData.total || 0,
    pages: paginationData.totalPages || paginationData.pages || 1,
  };
  const summary = summaryData?.data?.summary || {
    totalEarned: 0,
    totalWithdrawn: 0,
    thisMonth: 0,
  };

  const animatedBalance = useCountUp(wallet.balance, {
    start: !walletLoading,
    duration: 1000,
  });

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#686E7E] mb-1.5">
            (AGENT WALLET)
          </p>
          <MaskedHeading
            as="h1"
            lines={["Wallet"]}
            className="font-display text-3xl sm:text-[38px] font-normal text-black leading-tight tracking-[-0.03em]"
          />
          <p className="text-sm text-[#686E7E] mt-1">
            Review your available balance, commission credits, and payout history.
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
          <LusionPill to="/withdrawals" variant="dark" className="py-2.5 px-5">
            Request Payout
          </LusionPill>
        </div>
      </div>

      {/* Obsidian Available Balance Card + Hairline Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Reveal as={Card} className="lg:col-span-6 p-7 sm:p-8 bg-black text-white card-hover-lift">
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9BA0AE] mb-3">
            (AVAILABLE BALANCE)
          </p>
          <p className="font-condensed text-5xl sm:text-[62px] font-normal text-white tabular-nums leading-none mb-6">
            {walletLoading ? "..." : formatCurrency(animatedBalance)}
          </p>

          <div className="border-t border-[#2B2E3A]">
            <div className="flex justify-between py-3 border-b border-[#2B2E3A] text-xs">
              <span className="font-mono uppercase tracking-[0.06em] text-[#9BA0AE]">
                Pending balance
              </span>
              <span className="font-mono text-white tabular-nums">
                {formatCurrency(wallet.pendingBalance || 0)}
              </span>
            </div>
            <div className="flex justify-between py-3 border-b border-[#2B2E3A] text-xs">
              <span className="font-mono uppercase tracking-[0.06em] text-[#9BA0AE]">
                Total earned
              </span>
              <span className="font-mono text-white tabular-nums">
                {formatCurrency(summary.totalEarned || 0)}
              </span>
            </div>
            <div className="flex justify-between py-3 text-xs">
              <span className="font-mono uppercase tracking-[0.06em] text-[#9BA0AE]">
                Earned this month
              </span>
              <span className="font-mono text-white tabular-nums">
                {formatCurrency(summary.thisMonth || 0)}
              </span>
            </div>
          </div>
        </Reveal>

        <Reveal as={Card} delay={80} className="lg:col-span-6 p-7 sm:p-8 flex flex-col justify-between gap-6 card-hover-lift">
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#686E7E]">
              (AUTOMATIC PAYOUTS)
            </p>
            <h2 className="font-display text-2xl font-normal text-black">
              Withdraw profits anytime.
            </h2>
            <p className="text-sm text-[#686E7E] leading-relaxed">
              Your profit margin is credited automatically when a customer completes an order on your store link. Request a Mobile Money withdrawal whenever you are ready.
            </p>
          </div>
          <div className="space-y-5">
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => navigate("/withdrawals")}>
                Go to withdrawals
              </Button>
              <Button
                variant="secondary"
                onClick={() => navigate("/pricing")}
              >
                Adjust bundle prices
              </Button>
            </div>
            <div className="pt-4 border-t border-[#E4E6EF] flex items-center justify-between gap-3">
              <BarcodeGraphic code="DG-WALLET-MOMO" className="text-black" />
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#686E7E]">
                INSTANT MOMO SETTLEMENT
              </span>
            </div>
          </div>
        </Reveal>
      </div>

      {/* Wallet Ledger Table */}
      <Reveal as={Card} delay={120} className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <h2 className="font-display text-xl font-normal text-black">
            Recent wallet activity
          </h2>
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { label: "All", value: "" },
              ...Object.entries(TRANSACTION_TYPES).map(([k, v]) => ({
                label: v.label,
                value: k,
              })),
            ].map((item) => (
              <button
                key={item.value || "all"}
                type="button"
                onClick={() => {
                  setTypeFilter(item.value);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  typeFilter === item.value
                    ? "bg-black text-white"
                    : "bg-[#F0F1FA] text-[#181A20] hover:bg-[#E4E6EF]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {walletLoading || transactionsLoading ? (
          <div className="py-10 text-center text-sm text-[#686E7E]">
            Loading wallet activity...
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon="empty"
            title="No wallet activity yet"
            description="Commissions and withdrawals will show up here once you make sales."
            action={() => navigate("/pricing")}
            actionLabel="Check pricing"
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="lusion-table">
                <thead>
                  <tr>
                    <th className="text-left">Reference</th>
                    <th className="text-left">Type</th>
                    <th className="text-left">Description</th>
                    <th className="text-center">Status</th>
                    <th className="text-right">Amount</th>
                    <th className="text-right">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => {
                    const typeInfo =
                      TRANSACTION_TYPES[tx.type] ||
                      TRANSACTION_TYPES.adjustment;
                    const isCredit =
                      tx.type === "commission" || tx.type === "refund";
                    return (
                      <tr key={tx.id}>
                        <td className="font-mono text-xs font-medium text-black">
                          {tx.id?.slice(0, 8)}
                        </td>
                        <td className="font-medium text-black">
                          {typeInfo.label}
                        </td>
                        <td className="text-[#686E7E]">
                          {tx.description || typeInfo.label}
                        </td>
                        <td className="text-center">
                          <Badge
                            variant={
                              tx.status === "completed" ? "success" : "warning"
                            }
                            size="sm"
                          >
                            {tx.status}
                          </Badge>
                        </td>
                        <td
                          className={`text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                            isCredit ? "text-[#15803D]" : "text-black"
                          }`}
                        >
                          {isCredit ? "+ " : "- "}
                          {formatCurrency(Math.abs(tx.amount))}
                        </td>
                        <td className="text-right font-mono text-xs text-[#686E7E] whitespace-nowrap">
                          {formatDate(tx.createdAt)}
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
    </div>
  );
}
