import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, RefreshCw } from "lucide-react";
import {
  Card,
  Button,
  Badge,
  EmptyState,
  SkeletonTable,
  Reveal,
  CarrierLogo,
  ActivePromoNotice,
  MaskedHeading,
} from "../../components/ui";
import { pricingApi } from "../../api";
import { formatCurrency } from "../../utils/formatters";
import { NETWORKS } from "../../utils/constants";
import { getErrorMessage } from "../../utils/helpers";
import { useAuthStore } from "../../stores";
import toast from "react-hot-toast";

export default function AgentPricingPage() {
  const { user } = useAuthStore();
  const isAgent = user?.role === "agent";
  const queryClient = useQueryClient();
  const [editedPrices, setEditedPrices] = useState({});
  const [hasChanges, setHasChanges] = useState(false);
  const [selectedNetwork, setSelectedNetwork] = useState(null);
  const [quickMarkup, setQuickMarkup] = useState("2.00");

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["myPricingBundles", isAgent],
    queryFn: () =>
      isAgent ? pricingApi.getAgentBundles() : pricingApi.getSubAgentBundles(),
  });

  const bundles = data?.data?.bundles || [];

  const parseVolume = (volume) => {
    if (!volume) return 0;
    const match = volume.toString().match(/([\d.]+)\s*(GB|MB|TB)/i);
    if (!match) return 0;
    const value = parseFloat(match[1]);
    const unit = match[2].toUpperCase();
    if (unit === "MB") return value / 1000;
    if (unit === "TB") return value * 1000;
    return value;
  };

  const bundlesByNetwork = bundles.reduce((acc, bundle) => {
    if (!bundle.isActive) return acc;
    if (!acc[bundle.network]) acc[bundle.network] = [];
    acc[bundle.network].push(bundle);
    return acc;
  }, {});

  Object.keys(bundlesByNetwork).forEach((network) => {
    bundlesByNetwork[network].sort(
      (a, b) => parseVolume(a.volume) - parseVolume(b.volume)
    );
  });

  const availableNetworks = Object.keys(bundlesByNetwork);
  const activeNetwork = selectedNetwork || availableNetworks[0] || "";

  const saveMutation = useMutation({
    mutationFn: async () => {
      const prices = Object.entries(editedPrices).map(([bundleId, prices]) => ({
        bundleId,
        ...(prices.customerPrice !== undefined
          ? { customerPrice: parseFloat(prices.customerPrice) }
          : {}),
        ...(isAgent && prices.subAgentPrice !== undefined
          ? { subAgentPrice: parseFloat(prices.subAgentPrice) }
          : {}),
      }));

      if (isAgent) return pricingApi.bulkSetAgentPrices(prices);
      return pricingApi.bulkSetSubAgentPrices(prices);
    },
    onSuccess: () => {
      toast.success("Prices saved.");
      setEditedPrices({});
      setHasChanges(false);
      queryClient.invalidateQueries(["myPricingBundles"]);
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(
          error,
          "Unable to save prices. Check that all prices are valid."
        )
      );
    },
  });

  const handlePriceChange = (bundleId, field, value) => {
    setEditedPrices((prev) => ({
      ...prev,
      [bundleId]: {
        ...prev[bundleId],
        [field]: value,
      },
    }));
    setHasChanges(true);
  };

  const getCurrentPrice = (bundle, field) => {
    if (editedPrices[bundle.id]?.[field] !== undefined) {
      return editedPrices[bundle.id][field];
    }
    if (field === "customerPrice") {
      const defaultPrice = isAgent
        ? bundle.adminPrice
        : bundle.agentPrice || bundle.adminPrice;
      return bundle.customerPrice || defaultPrice || "";
    }
    if (field === "subAgentPrice") {
      return bundle.subAgentPrice || bundle.adminPrice || "";
    }
    return "";
  };

  const getCostPrice = (bundle) => {
    if (isAgent) return parseFloat(bundle.adminPrice);
    return parseFloat(bundle.agentPrice || bundle.adminPrice);
  };

  const validatePrice = (bundle, field, value) => {
    const numValue = parseFloat(value);
    const costPrice = getCostPrice(bundle);

    if (isNaN(numValue) || numValue <= 0) {
      return { valid: false, message: "Must be above 0" };
    }
    if (numValue < costPrice) {
      return {
        valid: false,
        message: `Below cost (${formatCurrency(costPrice)})`,
      };
    }
    if (field === "subAgentPrice" && isAgent) {
      const customerPrice = parseFloat(
        getCurrentPrice(bundle, "customerPrice")
      );
      if (numValue > customerPrice) {
        return { valid: false, message: "Above customer price" };
      }
    }
    return { valid: true };
  };

  const applyQuickMarkup = () => {
    const add = parseFloat(quickMarkup);
    if (isNaN(add) || add < 0 || !activeNetwork) {
      toast.error("Enter a valid markup amount.");
      return;
    }
    const list = bundlesByNetwork[activeNetwork] || [];
    const next = { ...editedPrices };
    for (const bundle of list) {
      const cost = getCostPrice(bundle);
      next[bundle.id] = {
        ...next[bundle.id],
        customerPrice: (cost + add).toFixed(2),
      };
    }
    setEditedPrices(next);
    setHasChanges(true);
    toast.success(`Added GHS ${add.toFixed(2)} markup to ${activeNetwork} bundles.`);
  };

  const getNetworkLabel = (net) =>
    NETWORKS.find((n) => n.value === net)?.label || net;

  const activeBundles = activeNetwork
    ? bundlesByNetwork[activeNetwork] || []
    : [];

  return (
    <div className="space-y-6 pb-20 sm:pb-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#686E7E] mb-1.5">
            (STOREFRONT PRICING)
          </p>
          <MaskedHeading
            as="h1"
            lines={["My selling prices"]}
            className="font-display text-3xl sm:text-[38px] font-normal text-black leading-tight tracking-[-0.03em]"
          />
          <p className="text-sm text-[#686E7E] mt-1">
            Set your markup on top of base bundle cost. Customers see your selling price on your store link.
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
            variant="primary"
            onClick={() => saveMutation.mutate()}
            disabled={!hasChanges || saveMutation.isPending}
            isLoading={saveMutation.isPending}
          >
            <Save className="w-4 h-4" />
            Save all changes
          </Button>
        </div>
      </div>

      {/* Live Admin Promotion Notice */}
      <ActivePromoNotice />

      {/* Network Selector Tabs + Quick Markup Bar */}
      {!isLoading && availableNetworks.length > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 flex-wrap">
            {availableNetworks.map((net) => {
              const active = activeNetwork === net;
              return (
                <button
                  key={net}
                  type="button"
                  onClick={() => setSelectedNetwork(net)}
                  className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-[14px] bg-white lusion-shadow transition-all cursor-pointer press-scale ${
                    active ? "ring-[1.5px] ring-black" : "opacity-75 hover:opacity-100"
                  }`}
                >
                  <CarrierLogo network={net} showLabel={false} size="sm" />
                  <span className="text-sm font-medium text-black">
                    {getNetworkLabel(net)}
                  </span>
                  <span className="font-mono text-[11px] text-[#686E7E]">
                    ({bundlesByNetwork[net]?.length || 0})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-[14px] bg-white lusion-shadow self-start lg:self-auto">
            <span className="text-xs text-[#686E7E]">Quick markup:</span>
            <div className="inline-flex items-center bg-[#F0F1FA] rounded-[8px] px-2.5 py-1 gap-1.5">
              <span className="font-mono text-[11px] text-[#686E7E]">+ GHS</span>
              <input
                type="number"
                step="0.50"
                min="0"
                value={quickMarkup}
                onChange={(e) => setQuickMarkup(e.target.value)}
                className="w-14 bg-transparent font-mono text-xs font-medium text-black focus:outline-none text-right"
              />
            </div>
            <button
              type="button"
              onClick={applyQuickMarkup}
              className="font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-black hover:text-[#1A2FFB] cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      )}

      {/* Pricing Table */}
      <Reveal as={Card} className="p-6">
        {isLoading ? (
          <SkeletonTable rows={6} columns={isAgent ? 6 : 5} />
        ) : activeBundles.length === 0 ? (
          <EmptyState
            icon="empty"
            title="No active bundles"
            description="There are no active data bundles available to price right now."
          />
        ) : (
          <div key={activeNetwork} className="overflow-x-auto page-enter">
            <table className="lusion-table">
              <thead>
                <tr>
                  <th className="text-left">Bundle</th>
                  <th className="text-left">Network</th>
                  <th className="text-right">Base Cost</th>
                  <th className="text-center">Your Selling Price</th>
                  {isAgent && (
                    <th className="text-center">Sub-Agent Price</th>
                  )}
                  <th className="text-right">Your Profit</th>
                  <th className="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {activeBundles.map((bundle) => {
                  const costPrice = getCostPrice(bundle);
                  const customerPrice = parseFloat(
                    getCurrentPrice(bundle, "customerPrice")
                  );
                  const profit = customerPrice - costPrice;
                  const customerVal = validatePrice(
                    bundle,
                    "customerPrice",
                    getCurrentPrice(bundle, "customerPrice")
                  );
                  const subAgentVal = isAgent
                    ? validatePrice(
                        bundle,
                        "subAgentPrice",
                        getCurrentPrice(bundle, "subAgentPrice")
                      )
                    : { valid: true };
                  const hasError = !customerVal.valid || !subAgentVal.valid;
                  const isEdited = !!editedPrices[bundle.id];

                  return (
                    <tr key={bundle.id}>
                      <td className="font-medium text-black whitespace-nowrap">
                        {bundle.volume}{" "}
                        <span className="text-xs font-normal text-[#686E7E]">
                          {bundle.validity || "Non-expiry"}
                        </span>
                      </td>
                      <td>
                        <CarrierLogo network={bundle.network} size="sm" />
                      </td>
                      <td className="text-right font-mono text-xs text-[#686E7E] tabular-nums">
                        {formatCurrency(costPrice)}
                      </td>
                      <td className="text-center">
                        <div className="inline-flex flex-col items-center">
                          <div
                            className={`inline-flex items-center justify-between w-32 px-3 py-1.5 rounded-[10px] bg-[#F0F1FA] border ${
                              !customerVal.valid
                                ? "border-[#DC2626]"
                                : "border-transparent focus-within:border-black focus-within:bg-white"
                            }`}
                          >
                            <span className="font-mono text-[10px] text-[#686E7E]">
                              GHS
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min={costPrice}
                              value={getCurrentPrice(bundle, "customerPrice")}
                              onChange={(e) =>
                                handlePriceChange(
                                  bundle.id,
                                  "customerPrice",
                                  e.target.value
                                )
                              }
                              className="w-18 bg-transparent font-mono text-sm font-medium text-black text-right focus:outline-none tabular-nums"
                            />
                          </div>
                          {!customerVal.valid && (
                            <span className="text-[10px] text-[#DC2626] mt-1">
                              {customerVal.message}
                            </span>
                          )}
                        </div>
                      </td>
                      {isAgent && (
                        <td className="text-center">
                          <div className="inline-flex flex-col items-center">
                            <div
                              className={`inline-flex items-center justify-between w-32 px-3 py-1.5 rounded-[10px] bg-[#F0F1FA] border ${
                                !subAgentVal.valid
                                  ? "border-[#DC2626]"
                                  : "border-transparent focus-within:border-black focus-within:bg-white"
                              }`}
                            >
                              <span className="font-mono text-[10px] text-[#686E7E]">
                                GHS
                              </span>
                              <input
                                type="number"
                                step="0.01"
                                min={costPrice}
                                max={customerPrice}
                                value={getCurrentPrice(bundle, "subAgentPrice")}
                                onChange={(e) =>
                                  handlePriceChange(
                                    bundle.id,
                                    "subAgentPrice",
                                    e.target.value
                                  )
                                }
                                className="w-18 bg-transparent font-mono text-sm font-medium text-black text-right focus:outline-none tabular-nums"
                              />
                            </div>
                            {!subAgentVal.valid && (
                              <span className="text-[10px] text-[#DC2626] mt-1">
                                {subAgentVal.message}
                              </span>
                            )}
                          </div>
                        </td>
                      )}
                      <td
                        className={`text-right font-mono text-xs font-medium tabular-nums ${
                          profit > 0
                            ? "text-[#15803D]"
                            : profit < 0
                            ? "text-[#DC2626]"
                            : "text-[#686E7E]"
                        }`}
                      >
                        {profit > 0 ? "+" : ""}
                        {formatCurrency(isNaN(profit) ? 0 : profit)}
                      </td>
                      <td className="text-center">
                        {hasError ? (
                          <Badge variant="danger" size="sm">
                            Error
                          </Badge>
                        ) : isEdited ? (
                          <Badge variant="warning" size="sm">
                            Unsaved
                          </Badge>
                        ) : (
                          <Badge variant="success" size="sm">
                            Active
                          </Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Reveal>

      {/* Mobile Floating Save Bar */}
      {hasChanges && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-[#E4E6EF] sm:hidden z-30">
          <Button
            className="w-full"
            size="lg"
            onClick={() => saveMutation.mutate()}
            isLoading={saveMutation.isPending}
          >
            <Save className="w-4 h-4" />
            Save all changes
          </Button>
        </div>
      )}
    </div>
  );
}
