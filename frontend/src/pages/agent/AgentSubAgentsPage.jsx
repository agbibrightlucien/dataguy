import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, RefreshCw } from "lucide-react";
import { Card, Button, Badge, EmptyState, Reveal } from "../../components/ui";
import { agentApi } from "../../api";
import { formatCurrency, formatDate } from "../../utils/formatters";

export default function AgentSubAgentsPage() {
  const [searchQuery, setSearchQuery] = useState("");

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["mySubAgents"],
    queryFn: () => agentApi.getSubAgents(),
  });

  const subAgents = data?.data?.subAgents || [];
  const total = data?.data?.total || 0;

  const filteredSubAgents = searchQuery
    ? subAgents.filter(
        (sa) =>
          sa.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          sa.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          sa.phone?.includes(searchQuery)
      )
    : subAgents;

  const getStatusCount = (sa, status) =>
    sa.orderStats?.find((s) => s.status === status)?.count || 0;

  return (
    <div className="space-y-6">
      <div className="animate-fade-in-up flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-[36px] font-normal text-black leading-tight">
            My sub-agents
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Track resellers registered under your invite link and commissions earned.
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

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Reveal as={Card} className="p-5 space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
            Total sub-agents
          </p>
          <p className="font-display text-3xl font-normal text-black tabular-nums">
            {total}
          </p>
        </Reveal>
        <Reveal as={Card} delay={60} className="p-5 space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
            Sub-agent orders
          </p>
          <p className="font-display text-3xl font-normal text-black tabular-nums">
            {subAgents.reduce((sum, sa) => sum + (sa.totalOrders || 0), 0)}
          </p>
        </Reveal>
        <Reveal as={Card} delay={120} className="p-5 space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
            Gross revenue
          </p>
          <p className="font-display text-3xl font-normal text-black tabular-nums">
            {formatCurrency(
              subAgents.reduce(
                (sum, sa) => sum + parseFloat(sa.totalRevenue || 0),
                0
              )
            )}
          </p>
        </Reveal>
        <Reveal as={Card} delay={180} className="p-5 space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
            Your overrides
          </p>
          <p className="font-display text-3xl font-normal text-[#15803D] tabular-nums">
            {formatCurrency(
              subAgents.reduce(
                (sum, sa) => sum + parseFloat(sa.totalParentCommission || 0),
                0
              )
            )}
          </p>
        </Reveal>
      </div>

      {/* Search + Aligned Table */}
      <Reveal as={Card} delay={120} className="p-6 space-y-5">
        <div className="relative max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#686E7E]" />
          <input
            type="text"
            placeholder="Search sub-agent by name, email, or phone"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-11 pl-11 pr-4 rounded-[12px] bg-[#F0F1FA] text-sm text-black placeholder:text-[#9BA0AE] focus:outline-none focus:bg-white focus:ring-1 focus:ring-black"
          />
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-sm text-[#686E7E]">
            Loading sub-agents...
          </div>
        ) : filteredSubAgents.length === 0 ? (
          <EmptyState
            icon="empty"
            title={searchQuery ? "No matches found" : "No sub-agents yet"}
            description={
              searchQuery
                ? "Try searching with a different name or phone number."
                : "Share your sub-agent invite link from the dashboard to grow your network."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="lusion-table">
              <thead>
                <tr>
                  <th className="text-left">Sub-Agent</th>
                  <th className="text-left">Phone</th>
                  <th className="text-left">Joined</th>
                  <th className="text-right">Orders</th>
                  <th className="text-right">Revenue</th>
                  <th className="text-right">Balance</th>
                  <th className="text-right">Your Commission</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubAgents.map((sa) => (
                  <tr key={sa.id}>
                    <td>
                      <div className="font-medium text-black">{sa.name}</div>
                      <div className="text-xs text-[#686E7E]">{sa.email}</div>
                    </td>
                    <td className="font-mono text-xs text-[#181A20] whitespace-nowrap">
                      {sa.phone}
                    </td>
                    <td className="font-mono text-xs text-[#686E7E] whitespace-nowrap">
                      {formatDate(sa.registeredAt)}
                    </td>
                    <td className="text-right font-mono text-xs text-black tabular-nums">
                      {sa.totalOrders} ({getStatusCount(sa, "completed")} done)
                    </td>
                    <td className="text-right font-mono text-xs text-black tabular-nums whitespace-nowrap">
                      {formatCurrency(sa.totalRevenue)}
                    </td>
                    <td className="text-right font-mono text-xs text-[#686E7E] tabular-nums whitespace-nowrap">
                      {formatCurrency(sa.walletBalance)}
                    </td>
                    <td className="text-right font-mono text-xs font-medium text-[#15803D] tabular-nums whitespace-nowrap">
                      {formatCurrency(sa.totalParentCommission)}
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
