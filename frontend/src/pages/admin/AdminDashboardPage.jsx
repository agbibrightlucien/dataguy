import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Card,
  Badge,
  EmptyState,
  SkeletonTable,
  Reveal,
  LusionPill,
  CarrierLogo,
  MaskedHeading,
} from "../../components/ui";
import { useCountUp } from "../../hooks";
import { adminApi } from "../../api";
import { formatCurrency, formatDate } from "../../utils/formatters";

function StatValue({ value, isLoading, format }) {
  const numeric = Number(value) || 0;
  const animated = useCountUp(numeric, { start: !isLoading, duration: 950 });
  return (
    <span className="tabular-nums">
      {isLoading
        ? "..."
        : format
        ? format(animated)
        : Math.round(animated).toLocaleString()}
    </span>
  );
}

const getStatusVariant = (status) => {
  if (status === "completed") return "success";
  if (status === "failed" || status === "cancelled" || status === "rejected") {
    return "danger";
  }
  return "warning";
};

export default function AdminDashboardPage() {
  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ["admin", "statistics"],
    queryFn: () => adminApi.getStatistics(),
  });

  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ["admin", "orders", { limit: 6 }],
    queryFn: () => adminApi.getAllOrders({ limit: 6 }),
  });

  const { data: withdrawalsData, isLoading: withdrawalsLoading } = useQuery({
    queryKey: ["admin", "withdrawals", { status: "pending", limit: 5 }],
    queryFn: () =>
      adminApi.getAllWithdrawals({ status: "pending", limit: 5 }),
  });

  const stats = statsData?.data?.overview || {};
  const recentOrders = ordersData?.orders || [];
  const pendingWithdrawals = withdrawalsData?.data || [];

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#686E7E] mb-1.5">
            (ADMIN CONSOLE)
          </p>
          <MaskedHeading
            as="h1"
            lines={["Platform overview"]}
            className="font-display text-3xl sm:text-[38px] font-normal text-black leading-tight tracking-[-0.03em]"
          />
          <p className="text-sm text-[#686E7E] mt-1">
            Live summary of revenue, fulfillment health, and pending payouts.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <LusionPill to="/admin/promotions" variant="soft" className="py-2.5 px-5">
            Promotions
          </LusionPill>
          <LusionPill to="/admin/withdrawals" variant="white" className="py-2.5 px-5">
            Review Payouts
          </LusionPill>
          <LusionPill to="/admin/orders" variant="dark" className="py-2.5 px-5">
            Manage Orders
          </LusionPill>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Reveal as={Card} className="p-5 space-y-2.5 card-hover-lift">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#686E7E]">
              Revenue (This Month)
            </p>
            <span className="font-mono text-[10px] text-[#9BA0AE]">(01)</span>
          </div>
          <p className="font-display text-3xl font-normal text-black leading-none">
            <StatValue
              value={stats.thisMonthRevenue}
              isLoading={statsLoading}
              format={formatCurrency}
            />
          </p>
          <p className="text-xs text-[#686E7E]">
            Today: {formatCurrency(stats.todayRevenue || 0)}
          </p>
        </Reveal>

        <Reveal as={Card} delay={60} className="p-5 space-y-2.5 card-hover-lift">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#686E7E]">
              Platform Profit (Month)
            </p>
            <span className="font-mono text-[10px] text-[#9BA0AE]">(02)</span>
          </div>
          <p className="font-display text-3xl font-normal text-black leading-none">
            <StatValue
              value={stats.thisMonthProfit}
              isLoading={statsLoading}
              format={formatCurrency}
            />
          </p>
          <p className="text-xs text-[#686E7E]">
            Lifetime: {formatCurrency(stats.platformProfit || 0)}
          </p>
        </Reveal>

        <Reveal as={Card} delay={120} className="p-5 space-y-2.5 card-hover-lift">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#686E7E]">
              Total Orders
            </p>
            <span className="font-mono text-[10px] text-[#9BA0AE]">(03)</span>
          </div>
          <p className="font-display text-3xl font-normal text-black leading-none">
            <StatValue value={stats.totalOrders} isLoading={statsLoading} />
          </p>
          <p className="text-xs text-[#686E7E]">
            {stats.completedOrders || 0} completed, {stats.pendingOrders || 0}{" "}
            pending
          </p>
        </Reveal>

        <Reveal as={Card} delay={180} className="p-5 space-y-2.5 card-hover-lift">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#686E7E]">
              Pending Withdrawals
            </p>
            <span className="font-mono text-[10px] text-[#9BA0AE]">(04)</span>
          </div>
          <p className="font-display text-3xl font-normal text-black leading-none">
            <StatValue
              value={stats.pendingWithdrawals}
              isLoading={statsLoading}
            />
          </p>
          <p className="text-xs text-[#686E7E]">
            {formatCurrency(stats.pendingWithdrawalAmount || 0)} waiting
          </p>
        </Reveal>
      </div>

      {/* Secondary Metrics Hairline Strip */}
      <Reveal as={Card} className="p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
              Success Rate
            </span>
            <p className="font-display text-2xl font-normal text-[#15803D]">
              <StatValue
                value={stats.successRate}
                isLoading={statsLoading}
                format={(v) => `${v.toFixed(1)}%`}
              />
            </p>
          </div>
          <div className="space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
              Orders Today
            </span>
            <p className="font-display text-2xl font-normal text-black">
              <StatValue value={stats.todayOrders} isLoading={statsLoading} />
            </p>
          </div>
          <div className="space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
              Registered Users
            </span>
            <p className="font-display text-2xl font-normal text-black">
              <StatValue value={stats.totalUsers} isLoading={statsLoading} />
            </p>
            <p className="text-xs text-[#686E7E]">
              {stats.agentCount || 0} agents, {stats.subAgentCount || 0} sub-agents
            </p>
          </div>
          <div className="space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
              Failed Orders
            </span>
            <p className="font-display text-2xl font-normal text-[#DC2626]">
              <StatValue value={stats.failedOrders} isLoading={statsLoading} />
            </p>
          </div>
        </div>
      </Reveal>

      {/* Latest Orders Table */}
      <Reveal as={Card} className="p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="font-display text-xl font-normal text-black">
            Latest orders across all agents
          </h2>
          <Link
            to="/admin/orders"
            className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-black hover:text-[#1A2FFB]"
          >
            View all orders
          </Link>
        </div>

        {ordersLoading ? (
          <SkeletonTable rows={5} columns={6} />
        ) : recentOrders.length === 0 ? (
          <EmptyState
            icon="empty"
            title="No recent orders"
            description="New customer orders will appear here automatically."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="lusion-table">
              <thead>
                <tr>
                  <th className="text-left">Order ID</th>
                  <th className="text-left">Network</th>
                  <th className="text-left">Bundle</th>
                  <th className="text-left">Agent</th>
                  <th className="text-center">Status</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Date</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td className="font-mono text-xs font-medium text-black">
                      #{order.id.slice(-8)}
                    </td>
                    <td>
                      <CarrierLogo
                        network={order.bundle?.network}
                        size="sm"
                      />
                    </td>
                    <td className="text-[#181A20]">{order.bundle?.volume}</td>
                    <td className="text-[#181A20]">
                      {order.seller?.name || "Direct"}
                    </td>
                    <td className="text-center">
                      <Badge
                        variant={getStatusVariant(order.status)}
                        size="sm"
                      >
                        {order.status}
                      </Badge>
                    </td>
                    <td className="text-right font-mono text-xs font-medium text-black tabular-nums">
                      {formatCurrency(order.pricePaid)}
                    </td>
                    <td className="text-right font-mono text-xs text-[#686E7E] whitespace-nowrap">
                      {formatDate(order.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Reveal>

      {/* Pending Withdrawals Table */}
      <Reveal as={Card} delay={80} className="p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="font-display text-xl font-normal text-black">
            Pending withdrawal requests
          </h2>
          <Link
            to="/admin/withdrawals"
            className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-black hover:text-[#1A2FFB]"
          >
            Manage payouts
          </Link>
        </div>

        {withdrawalsLoading ? (
          <SkeletonTable rows={4} columns={5} />
        ) : pendingWithdrawals.length === 0 ? (
          <EmptyState
            icon="empty"
            title="No pending withdrawals"
            description="All payout requests have been handled."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="lusion-table">
              <thead>
                <tr>
                  <th className="text-left">Agent</th>
                  <th className="text-left">Account Name</th>
                  <th className="text-center">Status</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Requested</th>
                </tr>
              </thead>
              <tbody>
                {pendingWithdrawals.map((w) => (
                  <tr key={w.id}>
                    <td className="font-medium text-black">
                      {w.user?.name || "Agent"}
                    </td>
                    <td className="text-[#686E7E]">{w.accountName}</td>
                    <td className="text-center">
                      <Badge variant="warning" size="sm">
                        Pending
                      </Badge>
                    </td>
                    <td className="text-right font-mono text-xs font-medium text-black tabular-nums">
                      {formatCurrency(w.amount)}
                    </td>
                    <td className="text-right font-mono text-xs text-[#686E7E] whitespace-nowrap">
                      {formatDate(w.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Reveal>
    </div>
  );
}
