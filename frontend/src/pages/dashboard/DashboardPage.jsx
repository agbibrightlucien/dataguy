import { Link } from "react-router-dom";
import {
  Copy,
  ExternalLink,
  Package,
  Phone,
  Tag,
  ChevronRight,
  Users,
} from "lucide-react";
import {
  Card,
  Badge,
  Reveal,
  LusionPill,
  CarrierLogo,
  ActivePromoNotice,
  MaskedHeading,
  PerforatedTicketCard,
} from "../../components/ui";
import { useAuthStore } from "../../stores";
import { useOrders, useOrderStats, useWallet, useCountUp } from "../../hooks";
import { formatCurrency, formatDate } from "../../utils/formatters";
import { ORDER_STATUSES } from "../../utils/constants";
import toast from "react-hot-toast";

function AnimatedNumber({ value, isLoading }) {
  const animated = useCountUp(Number(value) || 0, {
    start: !isLoading,
    duration: 900,
  });
  return Math.round(animated).toLocaleString();
}

function AnimatedCurrency({ value, isLoading }) {
  const animated = useCountUp(Number(value) || 0, {
    start: !isLoading,
    duration: 900,
  });
  return formatCurrency(animated);
}

const getStatusVariant = (status) => {
  if (status === "completed") return "success";
  if (status === "failed" || status === "cancelled") return "danger";
  return "warning";
};

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { data: ordersData, isLoading } = useOrders({ limit: 6 });
  const { data: statsData, isLoading: statsLoading } = useOrderStats();
  const { balance: walletBalance } = useWallet();

  const orders = ordersData?.orders || [];
  const stats = statsData?.stats || {
    totalOrders: 0,
    completedOrders: 0,
    pendingOrders: 0,
    totalRevenue: 0,
  };

  const paymentLink = user?.paymentLinkCode
    ? `${window.location.origin}/buy/${user.paymentLinkCode}`
    : null;

  const subAgentRegistrationLink =
    user?.paymentLinkCode && user?.role === "agent"
      ? `${window.location.origin}/register/${user.paymentLinkCode}`
      : null;

  const copyPaymentLink = () => {
    if (paymentLink) {
      navigator.clipboard.writeText(paymentLink);
      toast.success("Store link copied.");
    }
  };

  const copySubAgentLink = () => {
    if (subAgentRegistrationLink) {
      navigator.clipboard.writeText(subAgentRegistrationLink);
      toast.success("Sub-agent invite link copied.");
    }
  };

  const firstName = user?.name?.split(" ")[0] || "there";

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#686E7E] mb-1.5">
            ({user?.role === "sub_agent" ? "SUB-AGENT PORTAL" : "AGENT PORTAL"})
          </p>
          <MaskedHeading
            as="h1"
            lines={[
              stats.totalOrders === 0
                ? `Welcome, ${firstName}.`
                : `Good to see you, ${firstName}.`,
            ]}
            className="font-display text-3xl sm:text-[38px] font-normal text-black leading-tight tracking-[-0.03em]"
          />
          <p className="text-sm text-[#686E7E] mt-1">
            {stats.totalOrders === 0
              ? "Share your store link and set your prices to record your first sale."
              : "Summary of your storefront sales, wallet balance, and recent orders."}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <LusionPill to="/pricing" variant="white" className="py-2.5 px-5">
            Set Prices
          </LusionPill>
          <LusionPill to="/withdrawals" variant="dark" className="py-2.5 px-5">
            Withdraw Funds
          </LusionPill>
        </div>
      </div>

      {/* Active Admin Promotion Notice */}
      <ActivePromoNotice />

      {/* Onboarding Guide for New Sellers */}
      {!statsLoading && stats.totalOrders === 0 && (
        <Reveal as={Card} className="p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E4E6EF]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                Quick setup
              </p>
              <h2 className="font-display text-xl font-normal text-black mt-0.5">
                Start taking orders in three steps
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-[16px] bg-[#F0F1FA] space-y-3">
              <span className="font-mono text-xs text-[#686E7E]">01</span>
              <h3 className="font-medium text-black">Share your store link</h3>
              <p className="text-xs text-[#686E7E] leading-relaxed">
                Send your link to buyers on WhatsApp so they can pay with Mobile Money.
              </p>
              {paymentLink && (
                <button
                  type="button"
                  onClick={copyPaymentLink}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black text-white text-xs font-medium hover:bg-[#1A2FFB] transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy store link
                </button>
              )}
            </div>

            <div className="p-5 rounded-[16px] bg-[#F0F1FA] space-y-3">
              <span className="font-mono text-xs text-[#686E7E]">02</span>
              <h3 className="font-medium text-black">Set your selling prices</h3>
              <p className="text-xs text-[#686E7E] leading-relaxed">
                Add your profit margin on MTN, Telecel, and AT bundles.
              </p>
              <Link
                to="/pricing"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-black text-xs font-medium lusion-shadow hover:bg-[#1A2FFB] hover:text-white transition-colors"
              >
                <Tag className="w-3.5 h-3.5" />
                Open pricing
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="p-5 rounded-[16px] bg-[#F0F1FA] space-y-3">
              <span className="font-mono text-xs text-[#686E7E]">03</span>
              <h3 className="font-medium text-black">Earn and withdraw</h3>
              <p className="text-xs text-[#686E7E] leading-relaxed">
                Commissions credit automatically after each paid order. Withdraw anytime.
              </p>
            </div>
          </div>
        </Reveal>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Reveal as={Card} className="p-5 space-y-2.5 card-hover-lift">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#686E7E]">
              Wallet balance
            </p>
            <span className="font-mono text-[10px] text-[#9BA0AE]">(01)</span>
          </div>
          <p className="font-display text-3xl font-normal text-black tabular-nums leading-none">
            <AnimatedCurrency value={walletBalance || 0} isLoading={false} />
          </p>
          <Link
            to="/wallet"
            className="text-xs text-[#686E7E] hover:text-[#1A2FFB] inline-block pt-0.5 transition-colors"
          >
            Ready for withdrawal
          </Link>
        </Reveal>

        <Reveal as={Card} delay={60} className="p-5 space-y-2.5 card-hover-lift">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#686E7E]">
              Total orders
            </p>
            <span className="font-mono text-[10px] text-[#9BA0AE]">(02)</span>
          </div>
          <p className="font-display text-3xl font-normal text-black tabular-nums leading-none">
            <AnimatedNumber
              value={stats.totalOrders || 0}
              isLoading={statsLoading}
            />
          </p>
          <p className="text-xs text-[#686E7E]">
            {stats.completedOrders || 0} completed
          </p>
        </Reveal>

        <Reveal as={Card} delay={120} className="p-5 space-y-2.5 card-hover-lift">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#686E7E]">
              Total revenue
            </p>
            <span className="font-mono text-[10px] text-[#9BA0AE]">(03)</span>
          </div>
          <p className="font-display text-3xl font-normal text-black tabular-nums leading-none">
            <AnimatedCurrency
              value={stats.totalRevenue || 0}
              isLoading={statsLoading}
            />
          </p>
          <p className="text-xs text-[#686E7E]">Gross sales on your link</p>
        </Reveal>

        <Reveal as={Card} delay={180} className="p-5 space-y-2.5 card-hover-lift">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#686E7E]">
              Pending orders
            </p>
            <span className="font-mono text-[10px] text-[#9BA0AE]">(04)</span>
          </div>
          <p className="font-display text-3xl font-normal text-black tabular-nums leading-none">
            <AnimatedNumber
              value={stats.pendingOrders || 0}
              isLoading={statsLoading}
            />
          </p>
          <p className="text-xs text-[#686E7E]">Awaiting completion</p>
        </Reveal>
      </div>

      {/* Perforated Storefront Pass Ticket + Sub-Agent Invite Card */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {paymentLink && (
          <Reveal className={subAgentRegistrationLink ? "xl:col-span-8" : "xl:col-span-12"}>
            <PerforatedTicketCard
              eyebrow="LIVE STOREFRONT · SHARE ANYWHERE"
              titleLines={[
                (user?.shopName || user?.name || "YOUR").split(" ")[0].toUpperCase(),
                "DATA",
                "STORE",
              ]}
              accentWordIndex={1}
              specs={[
                {
                  label: "STORE LINK",
                  value: `/buy/${user?.paymentLinkCode || ""}`,
                },
                {
                  label: "USSD DIAL",
                  value: user?.agentCode ? `*203*138# (Code ${user.agentCode})` : "*203*138#",
                },
              ]}
              stubLabel={user?.agentCode ? "USSD AGENT CODE" : "STORE STATUS"}
              stubValue={user?.agentCode ? String(user.agentCode) : "LIVE"}
              stubSub="Share your link on WhatsApp so buyers pay directly via Mobile Money."
              notchBg="#F0F1FA"
              stubAction={
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={copyPaymentLink}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-white text-black text-xs font-medium hover:bg-[#1A2FFB] hover:text-white transition-colors cursor-pointer press-scale whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy Link
                  </button>
                  <a
                    href={paymentLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-full bg-white/15 text-white hover:bg-white hover:text-black transition-colors shrink-0"
                    title="Open store link"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              }
            />
          </Reveal>
        )}

        {subAgentRegistrationLink && (
          <Reveal
            as={Card}
            delay={80}
            className="xl:col-span-4 p-6 flex flex-col justify-between gap-5 card-hover-lift"
          >
            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#686E7E]">
                (GROW YOUR TEAM)
              </p>
              <h2 className="font-display text-2xl font-normal text-black leading-tight">
                Invite sub-agents
              </h2>
              <p className="text-xs text-[#686E7E] leading-relaxed">
                Share this link to onboard sub-agents under your store and earn automatically on their sales.
              </p>
              <div className="pt-2">
                <div className="px-3.5 py-2.5 rounded-[12px] bg-[#F0F1FA] font-mono text-[11px] text-black truncate">
                  {subAgentRegistrationLink}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E4E6EF]">
              {user?.agentCode && (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#686E7E]">
                  <Phone className="w-3.5 h-3.5" />
                  Code {user.agentCode}
                </span>
              )}
              <button
                type="button"
                onClick={copySubAgentLink}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-black text-white text-xs font-medium hover:bg-[#1A2FFB] transition-colors cursor-pointer press-scale ml-auto"
              >
                <Users className="w-3.5 h-3.5" />
                Copy Invite
              </button>
            </div>
          </Reveal>
        )}
      </div>

      {/* Recent Orders Fixed-Aligned Table */}
      <Reveal as={Card} className="p-6 sm:p-7">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="font-display text-xl font-normal text-black">
            Recent orders
          </h2>
          <Link
            to="/orders"
            className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-black hover:text-[#1A2FFB] transition-colors"
          >
            View all orders
          </Link>
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-sm text-[#686E7E]">
            Loading recent orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 rounded-full bg-[#F0F1FA] flex items-center justify-center mx-auto mb-3">
              <Package className="w-5 h-5 text-[#686E7E]" />
            </div>
            <p className="font-display text-lg text-black">No orders yet</p>
            <p className="text-sm text-[#686E7E] mt-1 max-w-sm mx-auto">
              Share your store link with customers to start receiving orders here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="lusion-table">
              <thead>
                <tr>
                  <th className="text-left">Order ID</th>
                  <th className="text-left">Network</th>
                  <th className="text-left">Recipient</th>
                  <th className="text-left">Bundle</th>
                  <th className="text-center">Status</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Date</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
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
                    <td className="font-mono text-xs text-[#181A20]">
                      {order.customerPhone}
                    </td>
                    <td className="text-[#181A20]">
                      {order.bundle?.volume || "Data bundle"}
                    </td>
                    <td className="text-center">
                      <Badge
                        variant={getStatusVariant(order.status)}
                        size="sm"
                      >
                        {ORDER_STATUSES[order.status]?.label || order.status}
                      </Badge>
                    </td>
                    <td className="text-right font-mono font-medium text-black tabular-nums">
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
    </div>
  );
}
