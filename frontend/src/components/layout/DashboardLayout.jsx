import { useState, useEffect } from "react";
import { Outlet, NavLink, Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Modal,
  Button,
  PushNotificationPrompt,
  AddToHomeScreenPrompt,
} from "../ui";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Wallet,
  ArrowDownToLine,
  User,
  ShieldCheck,
  Settings,
  LogOut,
  X,
  ChevronDown,
  Tag,
  Users,
  BarChart3,
  RefreshCw,
  Server,
  MessageCircle,
  Bell,
  Video,
  Copy,
  Check,
  TrendingUp,
  Gift,
} from "lucide-react";
import { useAuthStore } from "../../stores";
import { useLogout } from "../../hooks";
import { adminApi } from "../../api";
import { formatCurrency } from "../../utils/formatters";
import {
  isPushSupported,
  getNotificationPermissionState,
  subscribeUserToPush,
} from "../../utils/pushNotifications";
import toast from "react-hot-toast";

const agentNavItems = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard", end: true },
  { to: "/orders", icon: ShoppingCart, label: "Orders" },
  { to: "/pricing", icon: Tag, label: "My Pricing" },
  { to: "/wallet", icon: Wallet, label: "Wallet" },
  { to: "/withdrawals", icon: ArrowDownToLine, label: "Withdrawals" },
  { to: "/sub-agents", icon: Users, label: "Sub-Agents" },
  { to: "/customers", icon: User, label: "Customers" },
  { to: "/profile", icon: User, label: "Profile" },
  { to: "/settings", icon: Settings, label: "Settings" },
];

const adminNavItems = [
  { to: "/admin", icon: LayoutDashboard, label: "Overview", end: true },
  { to: "/admin/orders", icon: ShoppingCart, label: "Orders" },
  { to: "/admin/bundles", icon: Package, label: "Bundles" },
  { to: "/admin/promotions", icon: Gift, label: "Promotions" },
  { to: "/admin/users", icon: Users, label: "Users and Wallets" },
  { to: "/admin/customers", icon: User, label: "Customers" },
  { to: "/admin/withdrawals", icon: ArrowDownToLine, label: "Withdrawals" },
  { to: "/admin/profit", icon: TrendingUp, label: "Profit Analysis" },
  { to: "/admin/reports", icon: BarChart3, label: "Reports" },
  { to: "/admin/analytics", icon: BarChart3, label: "Analytics" },
  { to: "/admin/sms", icon: MessageCircle, label: "SMS Broadcasts" },
  { to: "/admin/push", icon: Bell, label: "Push Notices" },
  { to: "/admin/events", icon: Video, label: "Events" },
  { to: "/admin/system", icon: Server, label: "System" },
];

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [showWhatsAppPopup, setShowWhatsAppPopup] = useState(() => {
    const admin = useAuthStore.getState().isAdmin();
    if (!admin && !sessionStorage.getItem("dataguy_wa_seen")) {
      sessionStorage.setItem("dataguy_wa_seen", "1");
      return true;
    }
    return false;
  });
  const [copiedLink, setCopiedLink] = useState(false);
  const { user, isAdmin } = useAuthStore();
  const location = useLocation();
  const logout = useLogout();
  const adminMode = isAdmin();
  const [prevPath, setPrevPath] = useState(location.pathname);

  if (prevPath !== location.pathname) {
    setPrevPath(location.pathname);
    if (sidebarOpen) setSidebarOpen(false);
  }

  useEffect(() => {
    if (isPushSupported() && getNotificationPermissionState() === "granted") {
      subscribeUserToPush(null, user?.role || "agent").catch((err) => {
        console.warn("Silent push subscription update failed:", err);
      });
    }
  }, [user]);

  const {
    data: hubnetBalanceData,
    isLoading: hubnetBalanceLoading,
    refetch: refetchHubnetBalance,
  } = useQuery({
    queryKey: ["admin", "hubnet-balance"],
    queryFn: () => adminApi.getHubnetBalance(),
    enabled: adminMode,
    refetchInterval: 60000,
    retry: 2,
    retryDelay: 3000,
  });

  const {
    data: bossuBalanceData,
    isLoading: bossuBalanceLoading,
    refetch: refetchBossuBalance,
  } = useQuery({
    queryKey: ["admin", "bossu-balance"],
    queryFn: () => adminApi.getBossuBalance(),
    enabled: adminMode,
    refetchInterval: 60000,
    retry: 2,
    retryDelay: 3000,
  });

  const {
    data: totalWalletBalanceData,
    isLoading: totalWalletBalanceLoading,
    refetch: refetchTotalWalletBalance,
  } = useQuery({
    queryKey: ["admin", "total-wallet-balance"],
    queryFn: () => adminApi.getTotalWalletBalance(),
    enabled: adminMode,
    refetchInterval: 60000,
    retry: 2,
    retryDelay: 3000,
  });

  const hubnetBalance = hubnetBalanceData?.balance || "0.00";
  const bossuBalance = bossuBalanceData?.balance || "0.00";
  const totalWalletBalance = totalWalletBalanceData?.totalBalance || "0.00";

  const navItems = adminMode ? adminNavItems : agentNavItems;
  const activeNavItem =
    navItems.find((item) =>
      item.end
        ? location.pathname === item.to
        : location.pathname.startsWith(item.to),
    ) || navItems[0];
  const storeCode = user?.paymentLinkCode || user?.referralCode || "";
  const storeUrl = storeCode
    ? `${window.location.origin}/buy/${storeCode}`
    : "";

  const handleCopyStoreLink = () => {
    if (!storeUrl) return;
    navigator.clipboard.writeText(storeUrl);
    setCopiedLink(true);
    toast.success("Store link copied.");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const sidebarContent = (
    <div className="flex flex-col gap-3.5 h-full">
      {/* Card 1: Lusion Floating White Navigation Card */}
      <div className="bg-white rounded-[18px] p-5 lusion-shadow flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between pb-4 mb-3 border-b border-[#E4E6EF]">
          <Link
            to={adminMode ? "/admin" : "/dashboard"}
            className="flex flex-col"
          >
            <span className="font-display text-[17px] font-medium tracking-[0.08em] text-black">
              DATAGUY
            </span>
            <span className="font-mono text-[10px] tracking-[0.08em] text-[#686E7E] uppercase mt-0.5">
              {adminMode ? "Admin Console" : "Agent Portal"}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-full text-[#686E7E] hover:bg-[#F0F1FA] hover:text-black"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-[10px] text-[13.5px] transition-all duration-200 ${
                  isActive
                    ? "bg-[#F0F1FA] text-black font-medium"
                    : "text-[#686E7E] hover:bg-[#F8F9FD] hover:text-black hover:translate-x-0.5 font-normal"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1A2FFB] shrink-0" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {!adminMode && (
          <div className="pt-3 mt-3 border-t border-[#E4E6EF]">
            <a
              href="https://whatsapp.com/channel/0029Vb7gnkoKbYMFemxIZF2w"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between px-3 py-2.5 rounded-[10px] text-xs font-medium text-[#15803D] bg-[#ECFDF5] hover:bg-[#D1FAE5] transition-colors"
            >
              <span className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4" />
                WhatsApp Channel
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" />
            </a>
          </div>
        )}
      </div>

      {/* Card 2: Obsidian Utility Card (Hubnet Balance for Admin / Store Link for Agent) */}
      {adminMode ? (
        <div className="bg-black text-white rounded-[18px] p-5 card-hover-lift">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-[10px] tracking-[0.08em] text-[#9BA0AE] uppercase">
              Hubnet Wallet
            </span>
            <button
              type="button"
              onClick={() => refetchHubnetBalance()}
              className="p-1 rounded-full text-[#9BA0AE] hover:text-white transition-colors cursor-pointer"
              title="Refresh Hubnet balance"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  hubnetBalanceLoading ? "animate-spin" : ""
                }`}
              />
            </button>
          </div>
          <div className="font-display text-2xl font-normal tracking-tight tabular-nums">
            {hubnetBalanceLoading ? "..." : formatCurrency(hubnetBalance)}
          </div>
          <p className="font-mono text-[10px] text-[#9BA0AE] mt-1.5">
            Synced live with Hubnet
          </p>
        </div>
      ) : storeCode ? (
        <div className="bg-black text-white rounded-[18px] p-5 card-hover-lift">
          <span className="font-mono text-[10px] tracking-[0.08em] text-[#9BA0AE] uppercase block mb-1.5">
            Your Store Link
          </span>
          <p className="font-mono text-xs text-white/90 truncate mb-3">
            dataguy.shop/buy/{storeCode}
          </p>
          <button
            type="button"
            onClick={handleCopyStoreLink}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-black text-[11px] font-medium uppercase tracking-[0.05em] hover:bg-[#1A2FFB] hover:text-white transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedLink ? "Copied" : "Copy Link"}
          </button>
        </div>
      ) : null}

      {/* Card 3: Compact Profile Card */}
      <div className="bg-white rounded-[16px] p-3.5 lusion-shadow flex items-center justify-between gap-2">
        <Link to="/profile" className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center shrink-0">
            {adminMode ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <User className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-medium text-black truncate">
              {user?.name || "Account"}
            </div>
            <div className="text-[11px] text-[#686E7E] capitalize truncate">
              {user?.role?.replace("_", " ") || "Member"}
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => logout()}
          className="p-2 rounded-full text-[#686E7E] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors cursor-pointer shrink-0"
          title="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F0F1FA] text-black">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Desktop fixed floating sidebar & mobile slide-over */}
      <aside
        className={`fixed top-0 left-0 z-50 h-screen w-[276px] p-4 lg:p-5 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.1,1)] lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-[276px] min-h-screen flex flex-col">
        {/* Minimal floating top bar */}
        <header className="sticky top-0 z-30 bg-[#F0F1FA]/90 backdrop-blur-md">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-xs font-medium uppercase tracking-[0.06em] text-black lusion-shadow"
              >
                <span>Menu</span>
                <span className="flex items-center gap-1">
                  <span className="w-1 h-1 rounded-full bg-black" />
                  <span className="w-1 h-1 rounded-full bg-black" />
                </span>
              </button>
              <Link
                to={adminMode ? "/admin" : "/dashboard"}
                className="lg:hidden font-display text-base font-medium tracking-[0.08em] text-black"
              >
                DATAGUY
              </Link>
              <span className="hidden lg:inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.09em] text-[#686E7E]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1A2FFB]" />
                <span>({activeNavItem?.label || "Portal"})</span>
              </span>
            </div>

            {/* Right Telemetry (Admin live balances) + Account Dropdown */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              {adminMode && (
                <div className="hidden md:flex items-center gap-2.5">
                  <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white lusion-shadow">
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686E7E]">
                      Agent Wallets
                    </span>
                    <span className="font-mono text-xs font-medium text-black tabular-nums">
                      {totalWalletBalanceLoading
                        ? "..."
                        : formatCurrency(totalWalletBalance)}
                    </span>
                    <button
                      type="button"
                      onClick={() => refetchTotalWalletBalance()}
                      className="text-[#686E7E] hover:text-black cursor-pointer"
                      title="Refresh agent wallets"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${
                          totalWalletBalanceLoading ? "animate-spin" : ""
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white lusion-shadow">
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686E7E]">
                      Hubnet
                    </span>
                    <span className="font-mono text-xs font-medium text-black tabular-nums">
                      {hubnetBalanceLoading
                        ? "..."
                        : formatCurrency(hubnetBalance)}
                    </span>
                    <button
                      type="button"
                      onClick={() => refetchHubnetBalance()}
                      className="text-[#686E7E] hover:text-black cursor-pointer"
                      title="Refresh Hubnet balance"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${
                          hubnetBalanceLoading ? "animate-spin" : ""
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white lusion-shadow">
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686E7E]">
                      Bossu
                    </span>
                    <span className="font-mono text-xs font-medium text-black tabular-nums">
                      {bossuBalanceLoading
                        ? "..."
                        : formatCurrency(bossuBalance)}
                    </span>
                    <button
                      type="button"
                      onClick={() => refetchBossuBalance()}
                      className="text-[#686E7E] hover:text-black cursor-pointer"
                      title="Refresh Bossu balance"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${
                          bossuBalanceLoading ? "animate-spin" : ""
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}

              {/* Account Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white lusion-shadow hover:bg-[#E4E6EF]/60 transition-colors cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-full bg-black text-white flex items-center justify-center shrink-0">
                    {adminMode ? (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    ) : (
                      <User className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <span className="hidden sm:inline text-xs font-medium text-black max-w-[120px] truncate">
                    {user?.name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#686E7E]" />
                </button>

                {userMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setUserMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-[14px] lusion-shadow p-1.5 z-50 animate-fade-in-up">
                      <Link
                        to="/profile"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-sm text-[#181A20] hover:bg-[#F0F1FA]"
                      >
                        <User className="w-4 h-4 text-[#686E7E]" />
                        Profile
                      </Link>
                      <Link
                        to="/settings"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-sm text-[#181A20] hover:bg-[#F0F1FA]"
                      >
                        <Settings className="w-4 h-4 text-[#686E7E]" />
                        Settings
                      </Link>
                      <div className="my-1 border-t border-[#E4E6EF]" />
                      <button
                        type="button"
                        onClick={() => logout()}
                        className="flex items-center gap-2.5 w-full px-3 py-2 rounded-[10px] text-sm text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 pb-10 pt-2 max-w-[1320px] w-full">
          {(adminMode
            ? location.pathname === "/admin"
            : location.pathname === "/dashboard") && (
            <AddToHomeScreenPrompt
              storageKey={adminMode ? "admin_portal" : "agent_portal"}
              startPath={adminMode ? "/admin" : "/dashboard"}
              appName={
                adminMode
                  ? "DataGuy Admin"
                  : user?.shopName
                  ? `${user.shopName} Portal`
                  : "DataGuy Portal"
              }
              shortName={adminMode ? "DG Admin" : "DataGuy"}
              title={
                adminMode
                  ? "Add Admin Portal to your Home Screen"
                  : "Add your Agent Dashboard to Home Screen"
              }
              description={
                adminMode
                  ? "Open the admin portal directly in one tap and receive live notifications."
                  : "Open your dashboard directly in one tap and get order and payout alerts."
              }
              className="mb-5"
            />
          )}
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {/* WhatsApp Channel Modal */}
      <Modal
        isOpen={showWhatsAppPopup}
        onClose={() => setShowWhatsAppPopup(false)}
        title="Join our WhatsApp channel"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#686E7E] leading-relaxed">
            Get price updates, network status notices, and platform announcements directly in our official WhatsApp channel.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <Button
              variant="secondary"
              onClick={() => setShowWhatsAppPopup(false)}
              className="w-full sm:flex-1"
            >
              Maybe later
            </Button>
            <a
              href="https://whatsapp.com/channel/0029Vb7gnkoKbYMFemxIZF2w"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setShowWhatsAppPopup(false)}
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 h-11 min-h-11 px-5 rounded-full text-sm font-medium bg-black text-white hover:bg-[#1A2FFB] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Join channel
            </a>
          </div>
        </div>
      </Modal>

      <PushNotificationPrompt
        title="Enable commission alerts"
        description="Get instant browser notifications when you earn commissions or your payouts complete."
        role={user?.role || "agent"}
      />
    </div>
  );
}
