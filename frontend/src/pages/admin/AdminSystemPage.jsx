import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Database,
  HardDrive,
  Cpu,
  Trash2,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Activity,
  CreditCard,
} from "lucide-react";
import { Card, Button, Spinner, Reveal } from "../../components/ui";
import { adminApi } from "../../api";
import toast from "react-hot-toast";

export default function AdminSystemPage() {
  const queryClient = useQueryClient();
  const [cleanupConfig, setCleanupConfig] = useState({
    archiveOrdersDays: 30,
    cleanupTransactionsDays: 30,
    hardDeleteOrders: true,
    optimize: true,
    statusesToCleanup: ["failed", "cancelled"],
  });

  const {
    data: settingsData,
    isLoading: settingsLoading,
  } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () => adminApi.getSettings(),
  });

  const updateSettingsMutation = useMutation({
    mutationFn: (data) => adminApi.updateSettings(data),
    onSuccess: () => {
      toast.success("Settings updated successfully");
      queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to update settings");
    },
  });

  const {
    data: dbStats,
    isLoading: dbStatsLoading,
    refetch: refetchDbStats,
  } = useQuery({
    queryKey: ["admin", "database-stats"],
    queryFn: () => adminApi.getDatabaseStats(),
    refetchInterval: 30000,
  });

  const {
    data: memoryStats,
    isLoading: memoryStatsLoading,
    refetch: refetchMemoryStats,
  } = useQuery({
    queryKey: ["admin", "memory-stats"],
    queryFn: () => adminApi.getMemoryStats(),
    refetchInterval: 10000,
  });

  const cleanupMutation = useMutation({
    mutationFn: (data) => adminApi.runDatabaseCleanup(data),
    onSuccess: () => {
      toast.success("Database cleanup completed successfully");
      queryClient.invalidateQueries({ queryKey: ["admin", "database-stats"] });
      refetchDbStats();
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || "Failed to run database cleanup"
      );
    },
  });

  const optimizeMutation = useMutation({
    mutationFn: () => adminApi.optimizeDatabase(),
    onSuccess: () => {
      toast.success("Database optimization completed");
      queryClient.invalidateQueries({ queryKey: ["admin", "database-stats"] });
      refetchDbStats();
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || "Failed to optimize database"
      );
    },
  });

  const {
    data: cacheStatsData,
    isLoading: cacheStatsLoading,
    refetch: refetchCacheStats,
  } = useQuery({
    queryKey: ["admin", "cache-stats"],
    queryFn: () => adminApi.getCacheStats(),
    refetchInterval: 30000,
  });

  const clearCacheMutation = useMutation({
    mutationFn: () => adminApi.clearCache(),
    onSuccess: () => {
      toast.success("Cache cleared successfully");
      queryClient.invalidateQueries({ queryKey: ["admin", "cache-stats"] });
      refetchCacheStats();
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || "Failed to clear cache"
      );
    },
  });

  const handleCleanup = () => {
    if (
      !window.confirm(
        "Are you sure you want to run database cleanup? This action cannot be undone."
      )
    ) {
      return;
    }
    cleanupMutation.mutate(cleanupConfig);
  };

  const handleOptimize = () => {
    if (
      !window.confirm(
        "Are you sure you want to optimize the database? This may take a few minutes."
      )
    ) {
      return;
    }
    optimizeMutation.mutate();
  };

  const dbData = dbStats || {};
  const memoryData = memoryStats || {};
  const memoryStatus = memoryStats?.status || {};

  const fieldCls =
    "w-full h-11 rounded-[12px] bg-[#F0F1FA] px-3.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black/15";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
          Infrastructure
        </p>
        <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-1">
          System Management
        </h1>
        <p className="text-sm text-[#686E7E] mt-1">
          Configure payment gateways, fulfillment providers, memory, cache, and database health.
        </p>
      </div>

      {/* Settings Card */}
      <Reveal>
        <Card className="p-6">
          <div className="flex items-center gap-2.5 mb-6">
            <CreditCard className="w-4 h-4 text-black" />
            <h2 className="text-lg font-medium text-black">
              Payment and System Settings
            </h2>
          </div>

          {settingsLoading ? (
            <div className="flex justify-center py-6">
              <Spinner />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-2">
                  Active Payment Provider
                </label>
                <select
                  className={fieldCls}
                  value={settingsData?.data?.activePaymentProvider || "paystack"}
                  onChange={(e) =>
                    updateSettingsMutation.mutate({
                      activePaymentProvider: e.target.value,
                    })
                  }
                  disabled={updateSettingsMutation.isPending}
                >
                  <option value="paystack">Paystack</option>
                  <option value="moolre">Moolre API</option>
                </select>
                <p className="text-xs text-[#686E7E] mt-2">
                  Controls the payment gateway used for all new orders.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-2">
                  Active Delivery Provider
                </label>
                <select
                  className={fieldCls}
                  value={settingsData?.data?.activeDeliveryProvider || "hubnet"}
                  onChange={(e) =>
                    updateSettingsMutation.mutate({
                      activeDeliveryProvider: e.target.value,
                    })
                  }
                  disabled={updateSettingsMutation.isPending}
                >
                  <option value="hubnet">Hubnet</option>
                  <option value="bossu">Bossu Data Hub</option>
                </select>
                <p className="text-xs text-[#686E7E] mt-2">
                  Controls which provider fulfills customer bundle orders.
                </p>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-2">
                  USSD Access Policy
                </label>
                <select
                  className={fieldCls}
                  value={
                    settingsData?.data?.allowAllUssdAccess
                      ? "all"
                      : "customers_only"
                  }
                  onChange={(e) =>
                    updateSettingsMutation.mutate({
                      allowAllUssdAccess: e.target.value === "all",
                    })
                  }
                  disabled={updateSettingsMutation.isPending}
                >
                  <option value="customers_only">Customers Only (Default)</option>
                  <option value="all">All Numbers (Public)</option>
                </select>
                <p className="text-xs text-[#686E7E] mt-2">
                  Customers Only limits USSD menus to numbers with at least one completed order.
                </p>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-2">
                  Agent Withdrawals Policy
                </label>
                <select
                  className={fieldCls}
                  value={
                    settingsData?.data?.disableWithdrawals
                      ? "disabled"
                      : "enabled"
                  }
                  onChange={(e) =>
                    updateSettingsMutation.mutate({
                      disableWithdrawals: e.target.value === "disabled",
                    })
                  }
                  disabled={updateSettingsMutation.isPending}
                >
                  <option value="enabled">Allow Withdrawals (Default)</option>
                  <option value="disabled">Pause Withdrawals</option>
                </select>
                <p className="text-xs text-[#686E7E] mt-2">
                  Controls whether agents and sub-agents can submit new payout requests.
                </p>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-2">
                  Hubnet Deposit Fee (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  className={fieldCls}
                  value={settingsData?.data?.hubnetDepositFeePercentage ?? 3.0}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (!isNaN(val)) {
                      updateSettingsMutation.mutate({
                        hubnetDepositFeePercentage: val,
                      });
                    }
                  }}
                  disabled={updateSettingsMutation.isPending}
                />
                <p className="text-xs text-[#686E7E] mt-2">
                  Percentage applied when calculating real wholesale cost for supplier wallet deposits (default 3.0%).
                </p>
              </div>

              <div className="pt-2 border-t border-[#E4E6EF]">
                <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-black mb-3">
                  Moolre Service Fees
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#686E7E] mb-1.5">
                      Flat Fee (GHS)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      className={fieldCls}
                      value={settingsData?.data?.moolreFlatFee || 0}
                      onChange={(e) =>
                        updateSettingsMutation.mutate({
                          moolreFlatFee: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#686E7E] mb-1.5">
                      Percentage (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      className={fieldCls}
                      value={settingsData?.data?.moolreFeePercentage || 0}
                      onChange={(e) =>
                        updateSettingsMutation.mutate({
                          moolreFeePercentage: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E4E6EF]">
                <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-black mb-3">
                  Paystack Service Fees
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#686E7E] mb-1.5">
                      Flat Fee (GHS)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      className={fieldCls}
                      value={settingsData?.data?.paystackFlatFee || 0}
                      onChange={(e) =>
                        updateSettingsMutation.mutate({
                          paystackFlatFee: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#686E7E] mb-1.5">
                      Percentage (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      className={fieldCls}
                      value={settingsData?.data?.paystackFeePercentage || 0}
                      onChange={(e) =>
                        updateSettingsMutation.mutate({
                          paystackFeePercentage: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="md:col-span-2 pt-2 border-t border-[#E4E6EF]">
                <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-black mb-3">
                  Withdrawal Network Charges (Payouts)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#686E7E] mb-1.5">
                      Flat Fee (GHS)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      className={fieldCls}
                      value={settingsData?.data?.withdrawalFlatFee ?? 0.5}
                      onChange={(e) =>
                        updateSettingsMutation.mutate({
                          withdrawalFlatFee: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#686E7E] mb-1.5">
                      Percentage (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      className={fieldCls}
                      value={settingsData?.data?.withdrawalFeePercentage ?? 2.0}
                      onChange={(e) =>
                        updateSettingsMutation.mutate({
                          withdrawalFeePercentage: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </Card>
      </Reveal>

      {/* Memory Statistics */}
      <Reveal>
        <Card className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <Cpu className="w-4 h-4 text-black" />
              <h2 className="text-lg font-medium text-black">Memory Usage</h2>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetchMemoryStats()}
              disabled={memoryStatsLoading}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 mr-1.5 ${
                  memoryStatsLoading ? "animate-spin" : ""
                }`}
              />
              Refresh
            </Button>
          </div>

          {memoryStatsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Spinner />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 bg-[#F0F1FA] rounded-2xl">
                <div className="text-[11px] font-mono uppercase text-[#686E7E] mb-1">
                  Process RSS
                </div>
                <div className="text-xl font-mono font-medium text-black">
                  {memoryData.formatted?.rss || "N/A"}
                </div>
              </div>
              <div className="p-4 bg-[#F0F1FA] rounded-2xl">
                <div className="text-[11px] font-mono uppercase text-[#686E7E] mb-1">
                  Heap Used
                </div>
                <div className="text-xl font-mono font-medium text-black">
                  {memoryData.formatted?.heapUsed || "N/A"}
                </div>
              </div>
              <div className="p-4 bg-[#F0F1FA] rounded-2xl">
                <div className="text-[11px] font-mono uppercase text-[#686E7E] mb-1">
                  Heap Total
                </div>
                <div className="text-xl font-mono font-medium text-black">
                  {memoryData.formatted?.heapTotal || "N/A"}
                </div>
              </div>
              <div className="p-4 bg-[#F0F1FA] rounded-2xl flex flex-col justify-between">
                <div>
                  <div className="text-[11px] font-mono uppercase text-[#686E7E] mb-1">
                    System Usage
                  </div>
                  <div className="text-xl font-mono font-medium text-black mb-2">
                    {memoryData.formatted?.systemUsagePercent || "N/A"}
                  </div>
                </div>
                <div>
                  <div className="w-full bg-[#E4E6EF] rounded-full h-1.5 mb-2">
                    <div
                      className={`h-1.5 rounded-full transition-all duration-500 ${
                        memoryStatus.isHigh?.system
                          ? "bg-[#C62828]"
                          : "bg-black"
                      }`}
                      style={{
                        width: `${parseFloat(
                          memoryData.formatted?.systemUsagePercent || "0"
                        )}%`,
                      }}
                    />
                  </div>
                  {memoryStatus.isHigh?.system && (
                    <div className="mt-1 flex items-center gap-1 text-[#C62828] text-xs font-medium">
                      <AlertTriangle className="w-3 h-3" />
                      High usage alert
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {memoryStatus.warnings && (
            <div className="mt-4 p-3.5 bg-[#FFF7E6] rounded-xl">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#B45309] mt-0.5 shrink-0" />
                <div className="text-xs text-[#92400E] space-y-1">
                  {memoryStatus.warnings.process && (
                    <div>{memoryStatus.warnings.process}</div>
                  )}
                  {memoryStatus.warnings.system && (
                    <div>{memoryStatus.warnings.system}</div>
                  )}
                </div>
              </div>
            </div>
          )}
        </Card>
      </Reveal>

      {/* Database Statistics */}
      <Reveal>
        <Card className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <Database className="w-4 h-4 text-black" />
              <h2 className="text-lg font-medium text-black">
                Database Statistics
              </h2>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetchDbStats()}
              disabled={dbStatsLoading}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 mr-1.5 ${
                  dbStatsLoading ? "animate-spin" : ""
                }`}
              />
              Refresh
            </Button>
          </div>

          {dbStatsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Spinner />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-black text-white rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <HardDrive className="w-4 h-4 text-[#A0A5B5]" />
                  <span className="text-xs font-mono uppercase tracking-[0.08em] text-[#A0A5B5]">
                    Total Database Size
                  </span>
                </div>
                <span className="text-lg font-mono font-medium">
                  {dbData.database?.database_size || "N/A"}
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {[
                  { label: "Users", val: dbData.rowCounts?.users },
                  { label: "Orders", val: dbData.rowCounts?.orders },
                  {
                    label: "Transactions",
                    val: dbData.rowCounts?.walletTransactions,
                  },
                  { label: "Withdrawals", val: dbData.rowCounts?.withdrawals },
                  { label: "Bundles", val: dbData.rowCounts?.dataBundles },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-3.5 bg-[#F0F1FA] rounded-2xl text-center"
                  >
                    <div className="text-[11px] font-mono uppercase text-[#686E7E] mb-1">
                      {item.label}
                    </div>
                    <div className="text-lg font-mono font-medium text-black">
                      {item.val?.toLocaleString() || 0}
                    </div>
                  </div>
                ))}
              </div>

              {dbData.tables && dbData.tables.length > 0 && (
                <div className="pt-2">
                  <h3 className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#686E7E] mb-2.5">
                    Table Sizes
                  </h3>
                  <div className="divide-y divide-[#E4E6EF] border-t border-b border-[#E4E6EF]">
                    {dbData.tables.map((table, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between py-2.5 text-sm"
                      >
                        <span className="text-[#2B2E3A] font-mono text-xs">
                          {table.tablename}
                        </span>
                        <span className="text-black font-mono text-xs font-medium">
                          {table.size}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      </Reveal>

      {/* Cache Management */}
      <Reveal>
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <Activity className="w-4 h-4 text-black" />
              <h2 className="text-lg font-medium text-black">
                Cache Management
              </h2>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetchCacheStats()}
              disabled={cacheStatsLoading}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 mr-1.5 ${
                  cacheStatsLoading ? "animate-spin" : ""
                }`}
              />
              Refresh
            </Button>
          </div>
          <p className="text-sm text-[#686E7E] mb-5">
            Monitor and clear application cache entries.
          </p>

          {cacheStatsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Spinner />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
                <div className="p-3.5 bg-[#F0F1FA] rounded-2xl text-center">
                  <div className="text-[11px] font-mono uppercase text-[#686E7E] mb-1">
                    Total Entries
                  </div>
                  <div className="text-lg font-mono font-medium text-black">
                    {cacheStatsData?.total || 0}
                  </div>
                </div>
                <div className="p-3.5 bg-[#F0F1FA] rounded-2xl text-center">
                  <div className="text-[11px] font-mono uppercase text-[#686E7E] mb-1">
                    Active
                  </div>
                  <div className="text-lg font-mono font-medium text-[#15803D]">
                    {cacheStatsData?.active || 0}
                  </div>
                </div>
                <div className="p-3.5 bg-[#F0F1FA] rounded-2xl text-center">
                  <div className="text-[11px] font-mono uppercase text-[#686E7E] mb-1">
                    Expired
                  </div>
                  <div className="text-lg font-mono font-medium text-[#686E7E]">
                    {cacheStatsData?.expired || 0}
                  </div>
                </div>
                <div className="p-3.5 bg-[#F0F1FA] rounded-2xl text-center">
                  <div className="text-[11px] font-mono uppercase text-[#686E7E] mb-1">
                    Memory Usage
                  </div>
                  <div className="text-lg font-mono font-medium text-black">
                    {cacheStatsData?.memoryUsage || "0 MB"}
                  </div>
                </div>
              </div>

              <Button
                onClick={() => {
                  if (
                    window.confirm(
                      "Are you sure you want to clear all cache? This may temporarily increase database load."
                    )
                  ) {
                    clearCacheMutation.mutate();
                  }
                }}
                variant="outline"
                className="w-full"
                disabled={clearCacheMutation.isPending}
              >
                {clearCacheMutation.isPending ? (
                  <>
                    <Spinner className="w-4 h-4 mr-2" />
                    Clearing...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Clear All Cache
                  </>
                )}
              </Button>
            </>
          )}
        </Card>
      </Reveal>

      {/* Database Maintenance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Reveal>
          <Card className="p-6">
            <div className="flex items-center gap-2.5 mb-2">
              <Trash2 className="w-4 h-4 text-[#C62828]" />
              <h2 className="text-lg font-medium text-black">
                Database Cleanup
              </h2>
            </div>
            <p className="text-sm text-[#686E7E] mb-5">
              Remove old orders and transactions to reclaim database space.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                  Clean Orders Older Than (days)
                </label>
                <input
                  type="number"
                  min="0"
                  value={cleanupConfig.archiveOrdersDays}
                  onChange={(e) =>
                    setCleanupConfig({
                      ...cleanupConfig,
                      archiveOrdersDays: parseInt(e.target.value) || 0,
                    })
                  }
                  className={fieldCls}
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                  Clean Transactions Older Than (days)
                </label>
                <input
                  type="number"
                  min="0"
                  value={cleanupConfig.cleanupTransactionsDays}
                  onChange={(e) =>
                    setCleanupConfig({
                      ...cleanupConfig,
                      cleanupTransactionsDays: parseInt(e.target.value) || 0,
                    })
                  }
                  className={fieldCls}
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-2">
                  Order Statuses to Cleanup
                </label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 p-3.5 bg-[#F0F1FA] rounded-xl">
                  {[
                    { id: "pending", label: "Pending" },
                    { id: "payment_confirmed", label: "Paid" },
                    { id: "processing", label: "Processing" },
                    { id: "completed", label: "Completed" },
                    { id: "failed", label: "Failed" },
                    { id: "cancelled", label: "Cancelled" },
                  ].map((status) => (
                    <label
                      key={status.id}
                      className="flex items-center gap-2 text-xs text-black cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={cleanupConfig.statusesToCleanup.includes(
                          status.id
                        )}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setCleanupConfig({
                              ...cleanupConfig,
                              statusesToCleanup: [
                                ...cleanupConfig.statusesToCleanup,
                                status.id,
                              ],
                            });
                          } else {
                            setCleanupConfig({
                              ...cleanupConfig,
                              statusesToCleanup:
                                cleanupConfig.statusesToCleanup.filter(
                                  (s) => s !== status.id
                                ),
                            });
                          }
                        }}
                        className="w-4 h-4 accent-black rounded"
                      />
                      {status.label}
                    </label>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-black cursor-pointer">
                <input
                  type="checkbox"
                  id="optimize"
                  checked={cleanupConfig.optimize}
                  onChange={(e) =>
                    setCleanupConfig({
                      ...cleanupConfig,
                      optimize: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-black rounded"
                />
                Run database optimization after cleanup
              </label>

              <Button
                onClick={handleCleanup}
                disabled={cleanupMutation.isPending}
                className="w-full"
                variant="danger"
              >
                {cleanupMutation.isPending ? (
                  <>
                    <Spinner className="w-4 h-4 mr-2" />
                    Running Cleanup...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Run Cleanup
                  </>
                )}
              </Button>
            </div>
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="p-6 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <Activity className="w-4 h-4 text-black" />
                <h2 className="text-lg font-medium text-black">
                  Database Optimization
                </h2>
              </div>
              <p className="text-sm text-[#686E7E] mb-5">
                Run PostgreSQL VACUUM to reclaim unused space and refresh query statistics. This may take a few minutes.
              </p>

              <Button
                onClick={handleOptimize}
                disabled={optimizeMutation.isPending}
                className="w-full"
                variant="primary"
              >
                {optimizeMutation.isPending ? (
                  <>
                    <Spinner className="w-4 h-4 mr-2" />
                    Optimizing...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Optimize Database
                  </>
                )}
              </Button>
            </div>

            <div className="mt-5 p-4 bg-[#F0F1FA] rounded-xl flex items-start gap-2.5">
              <CheckCircle className="w-4 h-4 text-black mt-0.5 shrink-0" />
              <div className="text-xs text-[#686E7E] leading-relaxed">
                Periodic optimization keeps query speeds steady and frees disk space after large cleanups.
              </div>
            </div>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
