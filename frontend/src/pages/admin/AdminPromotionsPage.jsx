import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Plus,
  Tag,
  Gift,
  Trophy,
  Target,
  Play,
  Pause,
  Edit,
  Trash2,
  ArrowLeft,
  Save,
  RefreshCw,
  Send,
  CheckCircle,
  Bell,
  XCircle,
  Sparkles,
  AlertTriangle,
  Users,
  Clock,
  MessageSquare,
} from "lucide-react";
import {
  Card,
  Badge,
  Button,
  Modal,
  ConfirmModal,
  EmptyState,
  SkeletonTable,
  Reveal,
  CarrierLogo,
} from "../../components/ui";
import { promotionsApi, bundlesApi } from "../../api";
import { formatCurrency, formatDate } from "../../utils/formatters";
import { getErrorMessage } from "../../utils/helpers";

const PROMOTION_TYPES = [
  {
    value: "PRICE_OVERRIDE",
    label: "Price Override",
    shortLabel: "Price Override",
    icon: Tag,
    description:
      "Temporarily override all Agent and Sub-Agent prices with your promo bundle prices.",
  },
  {
    value: "RAFFLE_DRAW",
    label: "Purchase & Win Raffle",
    shortLabel: "Raffle",
    icon: Gift,
    description:
      "Qualifying buyers enter a fair random draw so 1, 2, or more winners get free data.",
  },
  {
    value: "MILESTONE_REWARD",
    label: "Milestone Bonus",
    shortLabel: "Milestone",
    icon: Target,
    description:
      "Customers or agents who hit a data volume or spend target unlock a bonus reward.",
  },
  {
    value: "LEADERBOARD_REWARD",
    label: "Top Leaderboard",
    shortLabel: "Leaderboard",
    icon: Trophy,
    description:
      "Reward the top ranked buyers with free data or top agents with wallet bonuses.",
  },
];

const NETWORK_OPTIONS = [
  { value: "ALL", label: "All Networks" },
  { value: "MTN", label: "MTN" },
  { value: "TELECEL", label: "Telecel" },
  { value: "AT", label: "AT iShare" },
  { value: "AIRTELTIGO", label: "AT Big Time" },
];

const getNetworkLabel = (network) => {
  if (network === "AIRTELTIGO") return "AT Big Time";
  if (network === "AT") return "AT iShare";
  if (network === "TELECEL") return "Telecel";
  return "MTN";
};

const parseVolumeGB = (volume) => {
  if (!volume) return 0;
  const match = String(volume).match(/([\d.]+)\s*(GB|MB|TB)/i);
  if (!match) return 0;
  const val = parseFloat(match[1]);
  const unit = match[2].toUpperCase();
  if (unit === "MB") return val / 1000;
  if (unit === "TB") return val * 1000;
  return val;
};

const formatVolumeFromMb = (mb) => {
  const num = Number(mb || 0);
  if (num >= 1000) {
    const gb = num / 1000;
    return `${Number.isInteger(gb) ? gb : Number(gb.toFixed(2))}GB`;
  }
  return `${Math.round(num)}MB`;
};

const toDatetimeLocalValue = (dateInput) => {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const getDefaultFormState = () => {
  const now = new Date();
  const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  return {
    type: "PRICE_OVERRIDE",
    name: "",
    badgeText: "",
    description: "",
    startsAt: toDatetimeLocalValue(now),
    endsAt: toDatetimeLocalValue(threeDaysLater),
    isActive: false,
    applyToUssd: true,
    targetAudience: "customer",
    qualifyingNetwork: "ALL",
    minVolumeGb: "",
    minSpendGhs: "",
    minOrdersCount: "",
    allowMultipleEntries: false,
    maxWinners: "2",
    rewardType: "DATA_BUNDLE",
    rewardBundleId: "",
    rewardAmountGhs: "",
    sendLaunchSms: true,
  };
};

const buildLaunchSmsPreview = (form, bundles = []) => {
  const sampleUrl = "https://www.dataguy.shop/buy/a03mu2eorknybkb5wyal58mp";
  const suffix = ` Buy: ${sampleUrl}`;
  const maxBody = Math.max(36, 160 - suffix.length);
  const d = form.endsAt ? new Date(form.endsAt) : new Date();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const endStr = Number.isNaN(d.getTime())
    ? "soon"
    : `${months[d.getMonth()]} ${d.getDate()}`;

  const bundle = bundles.find((b) => b.id === form.rewardBundleId);
  const prize = bundle ? `${bundle.network} ${bundle.volume} free` : "free data";
  const net = form.qualifyingNetwork && form.qualifyingNetwork !== "ALL" ? `${form.qualifyingNetwork} ` : "";

  let req = `Buy ${net}data`;
  if (form.minVolumeGb) req = `Buy ${form.minVolumeGb}GB+ ${net}data`;
  else if (form.minSpendGhs) req = `Spend GHS ${Number(form.minSpendGhs).toFixed(0)}+`;
  else if (form.minOrdersCount) req = `Place ${form.minOrdersCount}+ orders`;

  let body;
  if (form.type === "PRICE_OVERRIDE") {
    const cleanName = (form.name || "").trim();
    const named = `DataGuy Promo (${cleanName}): Lower data prices live till ${endStr}!`;
    body = cleanName && named.length <= maxBody
      ? named
      : `DataGuy Promo LIVE! Enjoy lower data prices till ${endStr}.`;
  } else if (form.type === "RAFFLE_DRAW") {
    body = `DataGuy Promo! ${req} till ${endStr} for a chance to win ${prize}.`;
  } else if (form.type === "MILESTONE_REWARD") {
    body = `DataGuy Promo! ${req} till ${endStr} & get ${prize}.`;
  } else {
    body = `DataGuy Promo! Top ${form.maxWinners || 3} buyers till ${endStr} win ${prize}.`;
  }

  if (body.length > maxBody) {
    body = `${body.slice(0, maxBody - 1).trimEnd()}.`;
  }
  return `${body}${suffix}`;
};

const getLifecycleBadge = (status) => {
  if (status === "live") return { variant: "success", label: "Live" };
  if (status === "scheduled") return { variant: "info", label: "Scheduled" };
  if (status === "ended") return { variant: "default", label: "Ended" };
  return { variant: "warning", label: "Paused" };
};

const getRewardStatusBadge = (status) => {
  if (status === "FULFILLED") return { variant: "success", label: "Fulfilled" };
  if (status === "PROCESSING") return { variant: "info", label: "Processing" };
  if (status === "FAILED") return { variant: "danger", label: "Failed" };
  if (status === "CANCELLED") return { variant: "default", label: "Cancelled" };
  return { variant: "warning", label: "Pending" };
};

const getTypeMeta = (type) =>
  PROMOTION_TYPES.find((t) => t.value === type) || PROMOTION_TYPES[0];

export default function AdminPromotionsPage() {
  const queryClient = useQueryClient();

  const [selectedPromoId, setSelectedPromoId] = useState(null);
  const [typeFilter, setTypeFilter] = useState("ALL");

  // Create / Edit modal state
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingPromo, setEditingPromo] = useState(null);
  const [formState, setFormState] = useState(getDefaultFormState);

  // Delete confirm modal
  const [promoToDelete, setPromoToDelete] = useState(null);

  // Price Override detail state
  const [selectedNetwork, setSelectedNetwork] = useState(null);
  const [editedPrices, setEditedPrices] = useState({});
  const [hasPriceChanges, setHasPriceChanges] = useState(false);
  const [quickMode, setQuickMode] = useState("flat"); // "flat" or "percent"
  const [quickValue, setQuickValue] = useState("0.50");
  const [quickScope, setQuickScope] = useState("network"); // "network" or "all"

  // Reward campaign detail state
  const [drawCountInput, setDrawCountInput] = useState("1");
  const [rewardToFulfill, setRewardToFulfill] = useState(null);
  const [fulfillManualMode, setFulfillManualMode] = useState(false);

  // Queries
  const {
    data: promosRes,
    isLoading: promosLoading,
    refetch: refetchPromos,
    isFetching: promosFetching,
  } = useQuery({
    queryKey: ["admin", "promotions"],
    queryFn: () => promotionsApi.getAll(),
  });

  const { data: bundlesRes } = useQuery({
    queryKey: ["bundles", { isActive: true }],
    queryFn: () => bundlesApi.getAll({ isActive: true }),
  });

  const {
    data: smsEligibleRes,
    isLoading: smsEligibleLoading,
    refetch: refetchSmsEligible,
  } = useQuery({
    queryKey: ["admin", "promotions", "sms-eligible-count"],
    queryFn: () => promotionsApi.getSmsEligibleCount(),
    staleTime: 60 * 1000,
  });

  const eligibleSmsCount =
    typeof smsEligibleRes?.data?.eligibleCount === "number"
      ? smsEligibleRes.data.eligibleCount
      : null;
  const pushDevicesCount =
    typeof smsEligibleRes?.data?.pushDevicesCount === "number"
      ? smsEligibleRes.data.pushDevicesCount
      : null;
  const minOrdersForSms = smsEligibleRes?.data?.minTotalOrders ?? 2;

  const {
    data: detailRes,
    isLoading: detailLoading,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ["admin", "promotion", selectedPromoId],
    queryFn: () => promotionsApi.getById(selectedPromoId),
    enabled: Boolean(selectedPromoId),
  });

  const selectedPromo = detailRes?.data || null;

  const {
    data: qualifiersRes,
    isLoading: qualifiersLoading,
    refetch: refetchQualifiers,
    isFetching: qualifiersFetching,
  } = useQuery({
    queryKey: ["admin", "promotion-qualifiers", selectedPromoId],
    queryFn: () => promotionsApi.getQualifiers(selectedPromoId),
    enabled:
      Boolean(selectedPromoId) &&
      Boolean(selectedPromo) &&
      selectedPromo.type !== "PRICE_OVERRIDE",
  });

  const promotions = useMemo(() => promosRes?.data || [], [promosRes]);
  const allBundles = useMemo(() => {
    const raw = Array.isArray(bundlesRes?.data)
      ? bundlesRes.data
      : bundlesRes?.data?.bundles || [];
    return raw
      .filter((b) => b.isActive !== false)
      .sort(
        (a, b) =>
          a.network.localeCompare(b.network) ||
          parseVolumeGB(a.volume) - parseVolumeGB(b.volume),
      );
  }, [bundlesRes]);

  const bundlesByNetwork = useMemo(() => {
    const grouped = {};
    for (const b of allBundles) {
      if (!grouped[b.network]) grouped[b.network] = [];
      grouped[b.network].push(b);
    }
    return grouped;
  }, [allBundles]);

  const availableNetworks = Object.keys(bundlesByNetwork);
  const activeNetwork = selectedNetwork || availableNetworks[0] || "";
  const activeNetworkBundles = activeNetwork
    ? bundlesByNetwork[activeNetwork] || []
    : [];

  const filteredPromotions = useMemo(() => {
    if (typeFilter === "ALL") return promotions;
    return promotions.filter((p) => p.type === typeFilter);
  }, [promotions, typeFilter]);

  // Summary metrics
  const liveCount = promotions.filter(
    (p) => p.lifecycleStatus === "live",
  ).length;
  const livePriceOverride = promotions.find(
    (p) => p.type === "PRICE_OVERRIDE" && p.lifecycleStatus === "live",
  );
  const totalRewardsCount = promotions.reduce(
    (sum, p) => sum + (p._count?.rewards || 0),
    0,
  );

  // Saved price map for currently selected PRICE_OVERRIDE promotion
  const savedPriceMap = useMemo(() => {
    const map = {};
    if (selectedPromo?.priceOverrides) {
      for (const item of selectedPromo.priceOverrides) {
        map[item.bundleId] = Number(item.promoPrice).toFixed(2);
      }
    }
    return map;
  }, [selectedPromo]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: (payload) => promotionsApi.create(payload),
    onSuccess: (res) => {
      toast.success("Promotion created.");
      queryClient.invalidateQueries({ queryKey: ["admin", "promotions"] });
      queryClient.invalidateQueries({ queryKey: ["promotions", "active-public"] });
      setShowFormModal(false);
      setEditingPromo(null);
      if (res?.data?.id) {
        setSelectedPromoId(res.data.id);
        setEditedPrices({});
        setHasPriceChanges(false);
      }
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Could not create promotion."));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => promotionsApi.update(id, payload),
    onSuccess: () => {
      toast.success("Promotion updated.");
      queryClient.invalidateQueries({ queryKey: ["admin", "promotions"] });
      if (selectedPromoId) {
        queryClient.invalidateQueries({
          queryKey: ["admin", "promotion", selectedPromoId],
        });
      }
      queryClient.invalidateQueries({ queryKey: ["promotions", "active-public"] });
      setShowFormModal(false);
      setEditingPromo(null);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Could not update promotion."));
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }) => promotionsApi.toggle(id, isActive),
    onSuccess: (res) => {
      toast.success(res?.message || "Promotion status updated.");
      queryClient.invalidateQueries({ queryKey: ["admin", "promotions"] });
      if (selectedPromoId) {
        queryClient.invalidateQueries({
          queryKey: ["admin", "promotion", selectedPromoId],
        });
      }
      queryClient.invalidateQueries({ queryKey: ["promotions", "active-public"] });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Unable to change promotion status."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => promotionsApi.remove(id),
    onSuccess: (_, deletedId) => {
      toast.success("Promotion deleted.");
      queryClient.invalidateQueries({ queryKey: ["admin", "promotions"] });
      queryClient.invalidateQueries({ queryKey: ["promotions", "active-public"] });
      if (selectedPromoId === deletedId) {
        setSelectedPromoId(null);
      }
      setPromoToDelete(null);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Unable to delete promotion."));
    },
  });

  const savePricesMutation = useMutation({
    mutationFn: ({ id, prices }) => promotionsApi.bulkSetPrices(id, prices),
    onSuccess: (res) => {
      const savedCount = res?.data?.savedCount || 0;
      const removedCount = res?.data?.removedCount || 0;
      toast.success(
        `Promo prices saved (${savedCount} set, ${removedCount} cleared).`,
      );
      setEditedPrices({});
      setHasPriceChanges(false);
      queryClient.invalidateQueries({
        queryKey: ["admin", "promotion", selectedPromoId],
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "promotions"] });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Failed to save promo prices."));
    },
  });

  const drawWinnersMutation = useMutation({
    mutationFn: ({ id, count }) =>
      promotionsApi.drawWinners(id, count ? { count } : {}),
    onSuccess: (res) => {
      toast.success(res?.message || "Winners selected.");
      queryClient.invalidateQueries({
        queryKey: ["admin", "promotion", selectedPromoId],
      });
      queryClient.invalidateQueries({
        queryKey: ["admin", "promotion-qualifiers", selectedPromoId],
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "promotions"] });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Could not select winners."));
    },
  });

  const fulfillRewardMutation = useMutation({
    mutationFn: ({ promoId, rewardId, manualMark }) =>
      promotionsApi.fulfillReward(promoId, rewardId, { manualMark }),
    onSuccess: (res) => {
      toast.success(res?.message || "Reward fulfilled.");
      setRewardToFulfill(null);
      setFulfillManualMode(false);
      queryClient.invalidateQueries({
        queryKey: ["admin", "promotion", selectedPromoId],
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "promotions"] });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Reward fulfillment failed."));
      setRewardToFulfill(null);
      setFulfillManualMode(false);
      queryClient.invalidateQueries({
        queryKey: ["admin", "promotion", selectedPromoId],
      });
    },
  });

  const notifyWinnerMutation = useMutation({
    mutationFn: ({ promoId, rewardId }) =>
      promotionsApi.notifyWinner(promoId, rewardId),
    onSuccess: () => {
      toast.success("Winner notification sent.");
      queryClient.invalidateQueries({
        queryKey: ["admin", "promotion", selectedPromoId],
      });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Failed to notify winner."));
    },
  });

  const cancelRewardMutation = useMutation({
    mutationFn: ({ promoId, rewardId }) =>
      promotionsApi.cancelReward(promoId, rewardId),
    onSuccess: () => {
      toast.success("Reward cancelled.");
      queryClient.invalidateQueries({
        queryKey: ["admin", "promotion", selectedPromoId],
      });
      queryClient.invalidateQueries({
        queryKey: ["admin", "promotion-qualifiers", selectedPromoId],
      });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Failed to cancel reward."));
    },
  });

  const sendLaunchSmsMutation = useMutation({
    mutationFn: (id) => promotionsApi.sendLaunchSms(id),
    onSuccess: (res) => {
      toast.success(res?.message || "Launch SMS sent.");
      queryClient.invalidateQueries({
        queryKey: ["admin", "promotion", selectedPromoId],
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "promotions"] });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Failed to send launch SMS."));
    },
  });

  // Form modal helpers
  const openCreateModal = (defaultType = "PRICE_OVERRIDE") => {
    setEditingPromo(null);
    const defaults = getDefaultFormState();
    defaults.type = defaultType;
    setFormState(defaults);
    setShowFormModal(true);
  };

  const openEditModal = (promo) => {
    setEditingPromo(promo);
    setFormState({
      type: promo.type,
      name: promo.name || "",
      badgeText: promo.badgeText || "",
      description: promo.description || "",
      startsAt: toDatetimeLocalValue(promo.startsAt),
      endsAt: toDatetimeLocalValue(promo.endsAt),
      isActive: Boolean(promo.isActive),
      applyToUssd: promo.applyToUssd !== false,
      targetAudience: promo.targetAudience || "customer",
      qualifyingNetwork: promo.qualifyingNetwork || "ALL",
      minVolumeGb: promo.minVolumeMb ? String(promo.minVolumeMb / 1000) : "",
      minSpendGhs: promo.minSpendGhs ? String(Number(promo.minSpendGhs)) : "",
      minOrdersCount: promo.minOrdersCount ? String(promo.minOrdersCount) : "",
      allowMultipleEntries: Boolean(promo.allowMultipleEntries),
      maxWinners: promo.maxWinners ? String(promo.maxWinners) : "",
      rewardType:
        promo.rewardType ||
        (promo.targetAudience === "agent" ? "WALLET_CREDIT" : "DATA_BUNDLE"),
      rewardBundleId: promo.rewardBundleId || "",
      rewardAmountGhs: promo.rewardAmountGhs
        ? String(Number(promo.rewardAmountGhs))
        : "",
      sendLaunchSms: promo.sendLaunchSms !== false,
    });
    setShowFormModal(true);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!formState.name.trim()) {
      toast.error("Please enter a campaign name.");
      return;
    }
    if (!formState.startsAt || !formState.endsAt) {
      toast.error("Please set both start and end date/time.");
      return;
    }

    const minVolumeMb =
      formState.minVolumeGb !== "" && !Number.isNaN(Number(formState.minVolumeGb))
        ? Math.round(Number(formState.minVolumeGb) * 1000)
        : null;

    const payload = {
      type: formState.type,
      name: formState.name.trim(),
      badgeText: formState.badgeText.trim() || null,
      description: formState.description.trim() || null,
      startsAt: new Date(formState.startsAt).toISOString(),
      endsAt: new Date(formState.endsAt).toISOString(),
      isActive: Boolean(formState.isActive),
      applyToUssd: Boolean(formState.applyToUssd),
      targetAudience:
        formState.type === "PRICE_OVERRIDE"
          ? "customer"
          : formState.targetAudience,
      qualifyingNetwork:
        formState.type === "PRICE_OVERRIDE" || formState.qualifyingNetwork === "ALL"
          ? null
          : formState.qualifyingNetwork,
      minVolumeMb: formState.type === "PRICE_OVERRIDE" ? null : minVolumeMb,
      minSpendGhs:
        formState.type === "PRICE_OVERRIDE" || formState.minSpendGhs === ""
          ? null
          : Number(formState.minSpendGhs),
      minOrdersCount:
        formState.type === "PRICE_OVERRIDE" || formState.minOrdersCount === ""
          ? null
          : parseInt(formState.minOrdersCount, 10),
      allowMultipleEntries:
        formState.type === "RAFFLE_DRAW"
          ? Boolean(formState.allowMultipleEntries)
          : false,
      maxWinners:
        formState.type === "PRICE_OVERRIDE" || formState.maxWinners === ""
          ? null
          : parseInt(formState.maxWinners, 10),
      rewardType:
        formState.type === "PRICE_OVERRIDE" ? null : formState.rewardType,
      rewardBundleId:
        formState.type !== "PRICE_OVERRIDE" &&
        formState.rewardType === "DATA_BUNDLE"
          ? formState.rewardBundleId || null
          : null,
      rewardAmountGhs:
        formState.type !== "PRICE_OVERRIDE" &&
        formState.rewardType === "WALLET_CREDIT" &&
        formState.rewardAmountGhs !== ""
          ? Number(formState.rewardAmountGhs)
          : null,
      sendLaunchSms:
        formState.type === "PRICE_OVERRIDE" ||
        formState.targetAudience === "customer"
          ? Boolean(formState.sendLaunchSms)
          : false,
    };

    if (editingPromo) {
      updateMutation.mutate({ id: editingPromo.id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  // Price override table helpers
  const getBundlePromoInputValue = (bundleId) => {
    if (editedPrices[bundleId] !== undefined) {
      return editedPrices[bundleId];
    }
    return savedPriceMap[bundleId] ?? "";
  };

  const handlePromoPriceInput = (bundleId, value) => {
    setEditedPrices((prev) => ({ ...prev, [bundleId]: value }));
    setHasPriceChanges(true);
  };

  const handleApplyQuickDiscount = () => {
    const val = parseFloat(quickValue);
    if (Number.isNaN(val) || val <= 0) {
      toast.error("Enter a valid discount value greater than 0.");
      return;
    }
    if (quickMode === "percent" && val >= 100) {
      toast.error("Percentage discount must be less than 100%.");
      return;
    }

    const targetBundles =
      quickScope === "all" ? allBundles : activeNetworkBundles;

    if (targetBundles.length === 0) {
      toast.error("No active bundles available to update.");
      return;
    }

    const next = { ...editedPrices };
    let belowCostCount = 0;

    for (const bundle of targetBundles) {
      // Quick cut always deducts from the Normal Admin Price (not wholesale cost)
      const normalAdminPrice = parseFloat(bundle.adminPrice);
      const wholesaleCost = parseFloat(bundle.hubnetCost);
      if (Number.isNaN(normalAdminPrice) || normalAdminPrice <= 0) continue;

      const discounted =
        quickMode === "percent"
          ? normalAdminPrice * (1 - val / 100)
          : normalAdminPrice - val;

      // Keep positive and round to 2 decimals; do not silently go below 0.10
      const finalPrice = Math.max(0.1, Number(discounted.toFixed(2)));
      next[bundle.id] = finalPrice.toFixed(2);

      const netMarginVsCost = Number((finalPrice - wholesaleCost).toFixed(2));
      if (netMarginVsCost < 0) {
        belowCostCount += 1;
      }
    }

    setEditedPrices(next);
    setHasPriceChanges(true);

    const cutLabel =
      quickMode === "percent" ? `${val}%` : `GHS ${val.toFixed(2)}`;
    const scopeLabel =
      quickScope === "all"
        ? "bundles across all networks"
        : `${getNetworkLabel(activeNetwork)} bundles`;
    const lossNote =
      belowCostCount > 0 ? ` (${belowCostCount} below wholesale cost)` : "";

    toast.success(
      `Cut ${cutLabel} off Normal Admin Price for ${targetBundles.length} ${scopeLabel}${lossNote}. Click Save Promo Prices to apply.`,
    );
  };

  const handleClearNetworkPrices = () => {
    const targetBundles =
      quickScope === "all" ? allBundles : activeNetworkBundles;
    const next = { ...editedPrices };
    for (const bundle of targetBundles) {
      next[bundle.id] = "";
    }
    setEditedPrices(next);
    setHasPriceChanges(true);
  };

  const handleSavePromoPrices = () => {
    if (!selectedPromoId) return;
    const prices = Object.entries(editedPrices).map(([bundleId, val]) => ({
      bundleId,
      promoPrice: val === "" || val === null ? null : parseFloat(val),
    }));

    for (const p of prices) {
      if (p.promoPrice !== null && (Number.isNaN(p.promoPrice) || p.promoPrice <= 0)) {
        toast.error("All promo prices must be valid numbers greater than 0.");
        return;
      }
    }

    savePricesMutation.mutate({ id: selectedPromoId, prices });
  };

  // ==========================================
  // RENDER: CAMPAIGN DETAIL WORKSPACE
  // ==========================================
  if (selectedPromoId) {
    const detailMeta = selectedPromo ? getTypeMeta(selectedPromo.type) : null;
    const lifecycle = selectedPromo
      ? getLifecycleBadge(selectedPromo.lifecycleStatus)
      : { variant: "default", label: "Loading" };
    const qualifiersData = qualifiersRes?.data || null;
    const qualifiers = qualifiersData?.qualifiers || [];
    const rewards = selectedPromo?.rewards || [];

    return (
      <div className="space-y-6 pb-20 sm:pb-8">
        {/* Back & Header */}
        <div className="animate-fade-in-up space-y-4">
          <button
            type="button"
            onClick={() => {
              setSelectedPromoId(null);
              setEditedPrices({});
              setHasPriceChanges(false);
            }}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.06em] text-[#686E7E] hover:text-black transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to all promotions
          </button>

          {detailLoading || !selectedPromo ? (
            <Card className="p-6">
              <SkeletonTable rows={4} columns={4} />
            </Card>
          ) : (
            <>
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant={lifecycle.variant}>{lifecycle.label}</Badge>
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] px-2.5 py-0.5 rounded-full bg-white text-black border border-[#E4E6EF]">
                      {detailMeta?.label}
                    </span>
                    {selectedPromo.badgeText && (
                      <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-black text-white">
                        {selectedPromo.badgeText}
                      </span>
                    )}
                  </div>
                  <h1 className="font-display text-3xl sm:text-[36px] font-normal text-black leading-tight">
                    {selectedPromo.name}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#686E7E] flex items-center gap-2 flex-wrap">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {formatDate(selectedPromo.startsAt)} to{" "}
                      {formatDate(selectedPromo.endsAt)}
                    </span>
                    {selectedPromo.type === "PRICE_OVERRIDE" && (
                      <span>
                        ({selectedPromo.applyToUssd ? "Web + USSD" : "Web only"})
                      </span>
                    )}
                    {(selectedPromo.type === "PRICE_OVERRIDE" ||
                      selectedPromo.targetAudience === "customer") && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] px-2 py-0.5 rounded-full bg-[#F0F1FA] text-black">
                        <MessageSquare className="w-3 h-3" />
                        {selectedPromo.launchSmsSentAt
                          ? `Launch alerts sent (${selectedPromo.launchSmsSentCount ?? 0} SMS + push)`
                          : selectedPromo.sendLaunchSms !== false
                            ? eligibleSmsCount !== null ||
                              pushDevicesCount !== null
                              ? `Auto SMS + Push on start (${eligibleSmsCount ?? 0} SMS, ${pushDevicesCount ?? 0} devices)`
                              : "Auto SMS + Push on start"
                            : "Launch alerts off"}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  {(selectedPromo.type === "PRICE_OVERRIDE" ||
                    selectedPromo.targetAudience === "customer") &&
                    selectedPromo.lifecycleStatus === "live" &&
                    (!selectedPromo.launchSmsSentAt ||
                      Number(selectedPromo.launchSmsSentCount || 0) === 0) && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          sendLaunchSmsMutation.mutate(selectedPromo.id)
                        }
                        isLoading={sendLaunchSmsMutation.isPending}
                      >
                        <MessageSquare className="w-4 h-4" />
                        Send Launch SMS + Push
                        {eligibleSmsCount !== null || pushDevicesCount !== null
                          ? ` (${eligibleSmsCount ?? 0} SMS, ${pushDevicesCount ?? 0} devices)`
                          : ""}
                      </Button>
                    )}
                  <Button
                    variant={selectedPromo.isActive ? "outline" : "primary"}
                    onClick={() =>
                      toggleMutation.mutate({
                        id: selectedPromo.id,
                        isActive: !selectedPromo.isActive,
                      })
                    }
                    isLoading={toggleMutation.isPending}
                  >
                    {selectedPromo.isActive ? (
                      <>
                        <Pause className="w-4 h-4" />
                        Pause Promotion
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        Activate Promotion
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => openEditModal(selectedPromo)}
                  >
                    <Edit className="w-4 h-4" />
                    Edit Rules
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      refetchDetail();
                      refetchSmsEligible();
                      if (selectedPromo.type !== "PRICE_OVERRIDE") {
                        refetchQualifiers();
                      }
                    }}
                  >
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* ========================================== */}
              {/* WORKSPACE A: PRICE OVERRIDE                */}
              {/* ========================================== */}
              {selectedPromo.type === "PRICE_OVERRIDE" ? (
                <div className="space-y-6">
                  {/* Analytics Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Card className="p-5">
                      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                        Promo Orders
                      </p>
                      <p className="font-display text-3xl text-black mt-1 tabular-nums">
                        {selectedPromo.analytics?.promoOrdersCount || 0}
                      </p>
                      <p className="text-xs text-[#686E7E] mt-1">
                        Paid orders using these override prices
                      </p>
                    </Card>
                    <Card className="p-5">
                      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                        Promo Revenue
                      </p>
                      <p className="font-display text-3xl text-black mt-1 tabular-nums">
                        {formatCurrency(
                          selectedPromo.analytics?.promoRevenueGhs || 0,
                        )}
                      </p>
                      <p className="text-xs text-[#686E7E] mt-1">
                        Total customer bundle spend
                      </p>
                    </Card>
                    <Card className="p-5">
                      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                        Est. Customer Savings
                      </p>
                      <p className="font-display text-3xl text-black mt-1 tabular-nums">
                        {formatCurrency(
                          selectedPromo.analytics?.estimatedDiscountGhs || 0,
                        )}
                      </p>
                      <p className="text-xs text-[#686E7E] mt-1">
                        Difference vs normal seller prices
                      </p>
                    </Card>
                  </div>

                  {/* Commission info callout */}
                  <div className="bg-white border border-[#E4E6EF] rounded-[16px] px-4 py-3 text-xs text-[#686E7E] flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-black shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      Any bundle with a Promo Price below overrides all Agent
                      and Sub-Agent prices while this campaign is live. Leave a
                      bundle blank to let sellers keep their normal price. If a
                      promo price is lower than a seller's cost, their
                      commission safely clamps to GHS 0.00.
                    </p>
                  </div>

                  {/* Network Tabs + Quick Helper + Save */}
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      {availableNetworks.map((net) => {
                        const active = activeNetwork === net;
                        const netBundles = bundlesByNetwork[net] || [];
                        const overriddenInNet = netBundles.filter(
                          (b) => getBundlePromoInputValue(b.id) !== "",
                        ).length;
                        const belowCostInNet = netBundles.filter((b) => {
                          const v = getBundlePromoInputValue(b.id);
                          if (v === "") return false;
                          const num = parseFloat(v);
                          if (Number.isNaN(num)) return false;
                          return (
                            Number((num - parseFloat(b.hubnetCost)).toFixed(2)) <
                            0
                          );
                        }).length;
                        return (
                          <button
                            key={net}
                            type="button"
                            onClick={() => setSelectedNetwork(net)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[14px] bg-white lusion-shadow transition-all cursor-pointer ${
                              active
                                ? "ring-[1.5px] ring-black"
                                : "opacity-75 hover:opacity-100"
                            }`}
                          >
                            <CarrierLogo
                              network={net}
                              showLabel={false}
                              size="sm"
                            />
                            <span className="text-sm font-medium text-black">
                              {getNetworkLabel(net)}
                            </span>
                            <span className="font-mono text-[11px] text-[#686E7E]">
                              {overriddenInNet}/{netBundles.length}
                            </span>
                            {belowCostInNet > 0 && (
                              <span
                                title={`${belowCostInNet} bundle(s) below wholesale cost`}
                                className="font-mono text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[#FEF2F2] text-[#DC2626]"
                              >
                                {belowCostInNet} loss
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[14px] bg-white lusion-shadow flex-wrap">
                        <span className="text-xs text-[#686E7E]">
                          Quick cut (off Admin Price):
                        </span>
                        <select
                          value={quickMode}
                          onChange={(e) => setQuickMode(e.target.value)}
                          className="bg-[#F0F1FA] rounded-[8px] px-2 py-1 text-xs font-mono text-black focus:outline-none"
                        >
                          <option value="flat">- GHS</option>
                          <option value="percent">- %</option>
                        </select>
                        <input
                          type="number"
                          step={quickMode === "percent" ? "1" : "0.10"}
                          min="0"
                          max={quickMode === "percent" ? "99" : undefined}
                          value={quickValue}
                          onChange={(e) => setQuickValue(e.target.value)}
                          className="w-16 bg-[#F0F1FA] rounded-[8px] px-2 py-1 font-mono text-xs text-black text-right focus:outline-none"
                        />
                        <select
                          value={quickScope}
                          onChange={(e) => setQuickScope(e.target.value)}
                          className="bg-[#F0F1FA] rounded-[8px] px-2 py-1 text-xs font-mono text-black focus:outline-none"
                        >
                          <option value="network">This network</option>
                          <option value="all">All networks</option>
                        </select>
                        <button
                          type="button"
                          onClick={handleApplyQuickDiscount}
                          className="font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-black hover:text-[#1A2FFB] cursor-pointer px-1"
                        >
                          Apply
                        </button>
                        <button
                          type="button"
                          onClick={handleClearNetworkPrices}
                          className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#686E7E] hover:text-[#DC2626] cursor-pointer pl-1 border-l border-[#E4E6EF]"
                        >
                          Clear
                        </button>
                      </div>

                      <Button
                        variant="primary"
                        onClick={handleSavePromoPrices}
                        disabled={!hasPriceChanges || savePricesMutation.isPending}
                        isLoading={savePricesMutation.isPending}
                      >
                        <Save className="w-4 h-4" />
                        Save Promo Prices
                      </Button>
                    </div>
                  </div>

                  {/* Bundle Prices Table */}
                  <Card className="p-6">
                    {activeNetworkBundles.length === 0 ? (
                      <EmptyState
                        icon="empty"
                        title="No active bundles"
                        description="Create active data bundles first to set promotional prices."
                      />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="lusion-table">
                          <thead>
                            <tr>
                              <th className="text-left">Bundle</th>
                              <th className="text-right">Wholesale Cost</th>
                              <th className="text-right">Normal Admin Price</th>
                              <th className="text-center">Promo Price (GHS)</th>
                              <th className="text-right">Net Margin (vs Cost)</th>
                              <th className="text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeNetworkBundles.map((bundle) => {
                              const inputVal = getBundlePromoInputValue(bundle.id);
                              const hasPromo = inputVal !== "";
                              const promoNum = hasPromo
                                ? parseFloat(inputVal)
                                : null;
                              const wholesale = parseFloat(bundle.hubnetCost);
                              const adminPrice = parseFloat(bundle.adminPrice);
                              const margin =
                                promoNum !== null && !Number.isNaN(promoNum)
                                  ? Number((promoNum - wholesale).toFixed(2))
                                  : null;
                              const isLoss = margin !== null && margin < 0;
                              const isBreakEven =
                                margin !== null && margin === 0;
                              const isAboveNormal =
                                promoNum !== null &&
                                !Number.isNaN(promoNum) &&
                                !Number.isNaN(adminPrice) &&
                                promoNum > adminPrice;

                              return (
                                <tr key={bundle.id}>
                                  <td>
                                    <div className="flex items-center gap-2.5">
                                      <CarrierLogo
                                        network={bundle.network}
                                        showLabel={false}
                                        size="sm"
                                      />
                                      <span className="font-medium text-black">
                                        {bundle.volume}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="text-right font-mono text-xs text-[#686E7E] tabular-nums">
                                    {formatCurrency(wholesale)}
                                  </td>
                                  <td className="text-right font-mono text-xs text-black tabular-nums">
                                    {formatCurrency(adminPrice)}
                                  </td>
                                  <td className="text-center">
                                    <div className="inline-flex items-center gap-1.5">
                                      <input
                                        type="number"
                                        step="0.05"
                                        min="0"
                                        placeholder="Normal"
                                        value={inputVal}
                                        onChange={(e) =>
                                          handlePromoPriceInput(
                                            bundle.id,
                                            e.target.value,
                                          )
                                        }
                                        className={`w-28 px-3 py-1.5 rounded-[10px] font-mono text-sm text-right border transition-colors focus:outline-none ${
                                          isLoss
                                            ? "bg-[#FEF2F2] border-[#DC2626] text-[#DC2626]"
                                            : isBreakEven
                                              ? "bg-[#FFFBEB] border-[#D97706] text-[#B45309]"
                                              : hasPromo
                                                ? "bg-[#F0F1FA] border-black text-black"
                                                : "bg-white border-[#E4E6EF] text-black"
                                        }`}
                                      />
                                    </div>
                                  </td>
                                  <td className="text-right font-mono text-xs tabular-nums">
                                    {margin === null ? (
                                      <span className="text-[#9BA0AE]">Not overridden</span>
                                    ) : (
                                      <span
                                        className={
                                          isLoss
                                            ? "text-[#DC2626] font-semibold"
                                            : isBreakEven
                                              ? "text-[#D97706] font-medium"
                                              : "text-[#059669] font-medium"
                                        }
                                      >
                                        {margin < 0
                                          ? "-"
                                          : margin > 0
                                            ? "+"
                                            : ""}
                                        {formatCurrency(Math.abs(margin))}
                                      </span>
                                    )}
                                  </td>
                                  <td className="text-center">
                                    {isLoss ? (
                                      <Badge variant="danger">Below cost</Badge>
                                    ) : isBreakEven ? (
                                      <Badge variant="warning">Break-even</Badge>
                                    ) : isAboveNormal ? (
                                      <Badge variant="warning">Above normal</Badge>
                                    ) : hasPromo ? (
                                      <Badge variant="success">Promo active</Badge>
                                    ) : (
                                      <Badge variant="default">Default</Badge>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>
                </div>
              ) : (
                /* ========================================== */
                /* WORKSPACE B: RAFFLE / MILESTONE / LEADERBOARD */
                /* ========================================== */
                <div className="space-y-6">
                  {/* Stats Strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card className="p-5">
                      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                        Completed Orders
                      </p>
                      <p className="font-display text-3xl text-black mt-1 tabular-nums">
                        {qualifiersData?.totalCompletedOrdersScanned ?? 0}
                      </p>
                      <p className="text-xs text-[#686E7E] mt-1">
                        In campaign window
                      </p>
                    </Card>
                    <Card className="p-5">
                      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                        Qualifying{" "}
                        {selectedPromo.targetAudience === "agent"
                          ? "Agents"
                          : "Buyers"}
                      </p>
                      <p className="font-display text-3xl text-black mt-1 tabular-nums">
                        {qualifiersData?.totalQualifiers ?? 0}
                      </p>
                      <p className="text-xs text-[#686E7E] mt-1">
                        {selectedPromo.type === "RAFFLE_DRAW" &&
                        selectedPromo.allowMultipleEntries
                          ? `${qualifiersData?.totalTickets ?? 0} total raffle entries`
                          : "Meet campaign rules"}
                      </p>
                    </Card>
                    <Card className="p-5">
                      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                        Winners Selected
                      </p>
                      <p className="font-display text-3xl text-black mt-1 tabular-nums">
                        {selectedPromo.analytics?.rewardsTotal ?? 0}
                        {selectedPromo.maxWinners
                          ? ` / ${selectedPromo.maxWinners}`
                          : ""}
                      </p>
                      <p className="text-xs text-[#686E7E] mt-1">
                        Pending or fulfilled
                      </p>
                    </Card>
                    <Card className="p-5">
                      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                        Rewards Fulfilled
                      </p>
                      <p className="font-display text-3xl text-black mt-1 tabular-nums">
                        {selectedPromo.analytics?.rewardsFulfilled ?? 0}
                      </p>
                      <p className="text-xs text-[#686E7E] mt-1">
                        {selectedPromo.rewardType === "WALLET_CREDIT"
                          ? `${formatCurrency(selectedPromo.rewardAmountGhs || 0)} each`
                          : selectedPromo.rewardBundle
                            ? `${selectedPromo.rewardBundle.network} ${selectedPromo.rewardBundle.volume} each`
                            : "No prize set yet"}
                      </p>
                    </Card>
                  </div>

                  {/* Rules Summary + Winner Selection Action Bar */}
                  <Card className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                        Campaign Rules and Prize
                      </p>
                      <p className="text-sm text-black">
                        Audience:{" "}
                        <span className="font-medium capitalize">
                          {selectedPromo.targetAudience}s
                        </span>
                        {" | "}Network:{" "}
                        <span className="font-medium">
                          {selectedPromo.qualifyingNetwork
                            ? getNetworkLabel(selectedPromo.qualifyingNetwork)
                            : "All"}
                        </span>
                        {selectedPromo.minVolumeMb ? (
                          <>
                            {" | "}Min Volume:{" "}
                            <span className="font-medium">
                              {formatVolumeFromMb(selectedPromo.minVolumeMb)}
                            </span>
                          </>
                        ) : null}
                        {selectedPromo.minSpendGhs ? (
                          <>
                            {" | "}Min Spend:{" "}
                            <span className="font-medium">
                              {formatCurrency(selectedPromo.minSpendGhs)}
                            </span>
                          </>
                        ) : null}
                        {selectedPromo.minOrdersCount ? (
                          <>
                            {" | "}Min Orders:{" "}
                            <span className="font-medium">
                              {selectedPromo.minOrdersCount}
                            </span>
                          </>
                        ) : null}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                      {selectedPromo.type === "RAFFLE_DRAW" && (
                        <div className="inline-flex items-center gap-2 bg-[#F0F1FA] rounded-[12px] px-3 py-1.5">
                          <span className="text-xs text-[#686E7E]">Draw:</span>
                          <input
                            type="number"
                            min="1"
                            max="50"
                            value={drawCountInput}
                            onChange={(e) => setDrawCountInput(e.target.value)}
                            className="w-14 bg-white rounded-[8px] px-2 py-1 font-mono text-xs text-black text-center border border-[#E4E6EF] focus:outline-none"
                          />
                        </div>
                      )}
                      <Button
                        variant="primary"
                        onClick={() =>
                          drawWinnersMutation.mutate({
                            id: selectedPromo.id,
                            count:
                              selectedPromo.type === "RAFFLE_DRAW"
                                ? parseInt(drawCountInput, 10) || 1
                                : undefined,
                          })
                        }
                        isLoading={drawWinnersMutation.isPending}
                        disabled={qualifiers.length === 0}
                      >
                        <Sparkles className="w-4 h-4" />
                        {selectedPromo.type === "RAFFLE_DRAW"
                          ? "Draw Random Winners"
                          : selectedPromo.type === "MILESTONE_REWARD"
                            ? "Generate Milestone Winners"
                            : "Lock Top Winners"}
                      </Button>
                    </div>
                  </Card>

                  {/* Winners & 1-Click Fulfillment Table */}
                  <Card className="p-6 space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h2 className="font-display text-xl text-black">
                          Selected Winners and Fulfillment
                        </h2>
                        <p className="text-xs text-[#686E7E] mt-0.5">
                          Review winners below and dispatch rewards via Hubnet
                          or wallet credit with one click.
                        </p>
                      </div>
                    </div>

                    {rewards.length === 0 ? (
                      <EmptyState
                        icon="empty"
                        title="No winners selected yet"
                        description="Once participants qualify during the campaign window, use the button above to draw or generate winners."
                      />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="lusion-table">
                          <thead>
                            <tr>
                              <th className="text-left">Winner</th>
                              <th className="text-left">Qualifying Activity</th>
                              <th className="text-left">Prize</th>
                              <th className="text-center">Status</th>
                              <th className="text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rewards.map((reward) => {
                              const statusBadge = getRewardStatusBadge(
                                reward.status,
                              );
                              const canFulfill =
                                reward.status === "PENDING" ||
                                reward.status === "FAILED";
                              const prizeLabel =
                                reward.rewardType === "WALLET_CREDIT"
                                  ? `${formatCurrency(reward.rewardAmountGhs || 0)} Wallet Bonus`
                                  : reward.rewardBundle
                                    ? `${getNetworkLabel(reward.rewardBundle.network)} ${reward.rewardBundle.volume}`
                                    : "Data Bundle";

                              return (
                                <tr key={reward.id}>
                                  <td>
                                    <div className="font-medium text-black">
                                      {reward.recipientName ||
                                        reward.user?.shopName ||
                                        reward.user?.name ||
                                        "Winner"}
                                    </div>
                                    <div className="font-mono text-xs text-[#686E7E]">
                                      {reward.recipientPhone ||
                                        reward.user?.phone ||
                                        "No phone"}
                                    </div>
                                  </td>
                                  <td className="text-xs text-[#686E7E]">
                                    {reward.qualifyingValue || "Qualified"}
                                  </td>
                                  <td className="font-mono text-xs font-medium text-black">
                                    {prizeLabel}
                                  </td>
                                  <td className="text-center">
                                    <Badge variant={statusBadge.variant}>
                                      {statusBadge.label}
                                    </Badge>
                                    {reward.status === "FAILED" &&
                                      reward.providerResponse && (
                                        <p className="text-[11px] text-[#DC2626] mt-1 max-w-[200px] mx-auto truncate">
                                          {reward.providerResponse}
                                        </p>
                                      )}
                                  </td>
                                  <td className="text-right">
                                    <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                                      {canFulfill && (
                                        <>
                                          <Button
                                            size="sm"
                                            variant="primary"
                                            onClick={() => {
                                              setFulfillManualMode(false);
                                              setRewardToFulfill(reward);
                                            }}
                                          >
                                            <Send className="w-3.5 h-3.5" />
                                            {reward.rewardType === "WALLET_CREDIT"
                                              ? "Credit Wallet"
                                              : "Send via Hubnet"}
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => {
                                              setFulfillManualMode(true);
                                              setRewardToFulfill(reward);
                                            }}
                                          >
                                            <CheckCircle className="w-3.5 h-3.5" />
                                            Manual
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() =>
                                              cancelRewardMutation.mutate({
                                                promoId: selectedPromo.id,
                                                rewardId: reward.id,
                                              })
                                            }
                                          >
                                            <XCircle className="w-3.5 h-3.5 text-[#DC2626]" />
                                          </Button>
                                        </>
                                      )}
                                      {reward.status === "FULFILLED" && (
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() =>
                                            notifyWinnerMutation.mutate({
                                              promoId: selectedPromo.id,
                                              rewardId: reward.id,
                                            })
                                          }
                                          isLoading={
                                            notifyWinnerMutation.isPending
                                          }
                                        >
                                          <Bell className="w-3.5 h-3.5" />
                                          {reward.notifiedAt
                                            ? "Resend Notice"
                                            : "Notify"}
                                        </Button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>

                  {/* Live Qualifiers Table */}
                  <Card className="p-6 space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h2 className="font-display text-xl text-black">
                          Live Qualifying{" "}
                          {selectedPromo.targetAudience === "agent"
                            ? "Agents"
                            : "Customers"}
                        </h2>
                        <p className="text-xs text-[#686E7E] mt-0.5">
                          Computed live from completed orders within the
                          campaign dates.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => refetchQualifiers()}
                        disabled={qualifiersFetching}
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            qualifiersFetching ? "animate-spin" : ""
                          }`}
                        />
                        Refresh
                      </Button>
                    </div>

                    {qualifiersLoading ? (
                      <SkeletonTable rows={5} columns={6} />
                    ) : qualifiers.length === 0 ? (
                      <EmptyState
                        icon="empty"
                        title="No qualifiers yet"
                        description="Completed orders matching this campaign's rules will appear here automatically."
                      />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="lusion-table">
                          <thead>
                            <tr>
                              <th className="text-left">Rank</th>
                              <th className="text-left">Participant</th>
                              <th className="text-right">Total Data</th>
                              <th className="text-right">Total Spend</th>
                              <th className="text-right">Orders</th>
                              {selectedPromo.type === "RAFFLE_DRAW" && (
                                <th className="text-right">Entries</th>
                              )}
                              <th className="text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {qualifiers.map((q) => (
                              <tr key={q.key}>
                                <td className="font-mono text-xs text-[#686E7E]">
                                  #{q.rank}
                                </td>
                                <td>
                                  <div className="font-medium text-black">
                                    {q.name}
                                  </div>
                                  <div className="font-mono text-xs text-[#686E7E]">
                                    {q.phone || "No phone"}
                                  </div>
                                </td>
                                <td className="text-right font-mono text-xs text-black tabular-nums">
                                  {formatVolumeFromMb(q.totalVolumeMb)}
                                </td>
                                <td className="text-right font-mono text-xs text-black tabular-nums">
                                  {formatCurrency(q.totalSpendGhs)}
                                </td>
                                <td className="text-right font-mono text-xs text-black tabular-nums">
                                  {q.ordersCount}
                                </td>
                                {selectedPromo.type === "RAFFLE_DRAW" && (
                                  <td className="text-right font-mono text-xs font-medium text-black tabular-nums">
                                    {q.tickets}
                                  </td>
                                )}
                                <td className="text-center">
                                  {q.alreadySelected ? (
                                    <Badge variant="success">Selected</Badge>
                                  ) : (
                                    <Badge variant="info">Eligible</Badge>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>
                </div>
              )}
            </>
          )}
        </div>

        {/* Confirm Reward Fulfillment Modal */}
        <ConfirmModal
          isOpen={Boolean(rewardToFulfill)}
          onClose={() => {
            setRewardToFulfill(null);
            setFulfillManualMode(false);
          }}
          onConfirm={() => {
            if (!rewardToFulfill) return;
            fulfillRewardMutation.mutate({
              promoId: selectedPromoId,
              rewardId: rewardToFulfill.id,
              manualMark: fulfillManualMode,
            });
          }}
          title={
            fulfillManualMode
              ? "Mark reward fulfilled manually?"
              : rewardToFulfill?.rewardType === "WALLET_CREDIT"
                ? "Credit winner wallet now?"
                : "Send free data via Hubnet now?"
          }
          message={
            fulfillManualMode
              ? `This marks the reward for ${rewardToFulfill?.recipientName || rewardToFulfill?.recipientPhone} as fulfilled without calling Hubnet or crediting their wallet, and notifies the winner.`
              : rewardToFulfill?.rewardType === "WALLET_CREDIT"
                ? `This will immediately credit ${formatCurrency(rewardToFulfill?.rewardAmountGhs || 0)} to ${rewardToFulfill?.recipientName || "this agent"}'s wallet and send them a notification.`
                : `This will immediately send ${rewardToFulfill?.rewardBundle?.network || ""} ${rewardToFulfill?.rewardBundle?.volume || ""} to ${rewardToFulfill?.recipientPhone || ""} using your Hubnet wallet balance and notify the winner.`
          }
          confirmText={
            fulfillManualMode
              ? "Mark Fulfilled"
              : rewardToFulfill?.rewardType === "WALLET_CREDIT"
                ? "Credit Wallet"
                : "Send Data Now"
          }
          isLoading={fulfillRewardMutation.isPending}
        />

        {/* Shared Create/Edit Campaign Modal */}
        {renderFormModal()}
      </div>
    );
  }

  // ==========================================
  // SHARED CREATE / EDIT MODAL RENDERER
  // ==========================================
  function renderFormModal() {
    const isPriceOverride = formState.type === "PRICE_OVERRIDE";
    const isRaffle = formState.type === "RAFFLE_DRAW";

    return (
      <Modal
        isOpen={showFormModal}
        onClose={() => {
          setShowFormModal(false);
          setEditingPromo(null);
        }}
        title={editingPromo ? "Edit Promotion" : "Create Promotion"}
        size="lg"
      >
        <form onSubmit={handleFormSubmit} className="space-y-5">
          {/* Campaign Type Picker */}
          <div>
            <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E] mb-2">
              Campaign Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PROMOTION_TYPES.map((item) => {
                const IconComp = item.icon;
                const active = formState.type === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    disabled={Boolean(editingPromo)}
                    onClick={() =>
                      setFormState((prev) => ({
                        ...prev,
                        type: item.value,
                        rewardType:
                          item.value === "PRICE_OVERRIDE"
                            ? "DATA_BUNDLE"
                            : prev.targetAudience === "agent"
                              ? "WALLET_CREDIT"
                              : "DATA_BUNDLE",
                      }))
                    }
                    className={`p-3 rounded-[14px] text-left border transition-all flex items-start gap-3 ${
                      active
                        ? "bg-black text-white border-black"
                        : "bg-white text-black border-[#E4E6EF] hover:border-black/40"
                    } ${editingPromo ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
                  >
                    <IconComp className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium leading-tight">
                        {item.label}
                      </div>
                      <p
                        className={`text-[11px] mt-1 leading-snug ${
                          active ? "text-[#C4C8D4]" : "text-[#686E7E]"
                        }`}
                      >
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Core Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-black mb-1.5">
                Campaign Name *
              </label>
              <input
                type="text"
                required
                placeholder={
                  isPriceOverride
                    ? "Weekend Flash Sale"
                    : isRaffle
                      ? "Buy 10GB, Win 10GB Free"
                      : "Top Buyer Bonus"
                }
                value={formState.name}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, name: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E4E6EF] bg-white text-sm text-black focus:outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-black mb-1.5">
                Banner Badge Label
              </label>
              <input
                type="text"
                placeholder={
                  isPriceOverride ? "Flash Promo" : "Win 10GB Free"
                }
                value={formState.badgeText}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, badgeText: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E4E6EF] bg-white text-sm text-black focus:outline-none focus:border-black"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-black mb-1.5">
              Banner Message (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Short message shown to customers on the Buy page."
              value={formState.description}
              onChange={(e) =>
                setFormState((p) => ({ ...p, description: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E4E6EF] bg-white text-sm text-black focus:outline-none focus:border-black"
            />
          </div>

          {/* Schedule Window */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-black mb-1.5">
                Starts At *
              </label>
              <input
                type="datetime-local"
                required
                value={formState.startsAt}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, startsAt: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E4E6EF] bg-white text-sm font-mono text-black focus:outline-none focus:border-black"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-black mb-1.5">
                Ends At *
              </label>
              <input
                type="datetime-local"
                required
                value={formState.endsAt}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, endsAt: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E4E6EF] bg-white text-sm font-mono text-black focus:outline-none focus:border-black"
              />
            </div>
          </div>

          {/* Type-Specific Settings */}
          {isPriceOverride ? (
            <div className="p-4 rounded-[14px] bg-[#F0F1FA] space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.applyToUssd}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      applyToUssd: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-black rounded"
                />
                <span className="text-sm text-black">
                  Apply promo prices to USSD orders as well as Web Buy pages
                </span>
              </label>
              <p className="text-xs text-[#686E7E]">
                After creating this campaign, you will set exact promo prices
                per data bundle on the next screen.
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-[14px] bg-[#F0F1FA] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Target Audience
                  </label>
                  <select
                    value={formState.targetAudience}
                    onChange={(e) => {
                      const nextAudience = e.target.value;
                      setFormState((p) => ({
                        ...p,
                        targetAudience: nextAudience,
                        rewardType:
                          nextAudience === "agent"
                            ? "WALLET_CREDIT"
                            : "DATA_BUNDLE",
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E4E6EF] bg-white text-sm text-black focus:outline-none focus:border-black"
                  >
                    <option value="customer">Customers (Buyers)</option>
                    <option value="agent">Agents and Sub-Agents</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Qualifying Network
                  </label>
                  <select
                    value={formState.qualifyingNetwork}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        qualifyingNetwork: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E4E6EF] bg-white text-sm text-black focus:outline-none focus:border-black"
                  >
                    {NETWORK_OPTIONS.map((net) => (
                      <option key={net.value} value={net.value}>
                        {net.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Thresholds */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Min Data (GB)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    placeholder="e.g. 10"
                    value={formState.minVolumeGb}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, minVolumeGb: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-[10px] border border-[#E4E6EF] bg-white text-sm font-mono text-black focus:outline-none focus:border-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Min Spend (GHS)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    placeholder="Optional"
                    value={formState.minSpendGhs}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, minSpendGhs: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-[10px] border border-[#E4E6EF] bg-white text-sm font-mono text-black focus:outline-none focus:border-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Min Orders
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    placeholder="Optional"
                    value={formState.minOrdersCount}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        minOrdersCount: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-[10px] border border-[#E4E6EF] bg-white text-sm font-mono text-black focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              {/* Reward Prize Config */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Max Winners
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder={isRaffle ? "e.g. 2" : "e.g. 10"}
                    value={formState.maxWinners}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, maxWinners: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-[10px] border border-[#E4E6EF] bg-white text-sm font-mono text-black focus:outline-none focus:border-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-black mb-1.5">
                    Prize Type
                  </label>
                  <select
                    value={formState.rewardType}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, rewardType: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-[10px] border border-[#E4E6EF] bg-white text-sm text-black focus:outline-none focus:border-black"
                  >
                    <option value="DATA_BUNDLE">Free Data Bundle</option>
                    {formState.targetAudience === "agent" && (
                      <option value="WALLET_CREDIT">Wallet Credit (GHS)</option>
                    )}
                  </select>
                </div>

                {formState.rewardType === "WALLET_CREDIT" ? (
                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Bonus Amount (GHS)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      placeholder="e.g. 50"
                      value={formState.rewardAmountGhs}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          rewardAmountGhs: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-[10px] border border-[#E4E6EF] bg-white text-sm font-mono text-black focus:outline-none focus:border-black"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-black mb-1.5">
                      Free Data Bundle Prize
                    </label>
                    <select
                      value={formState.rewardBundleId}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          rewardBundleId: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-[10px] border border-[#E4E6EF] bg-white text-sm text-black focus:outline-none focus:border-black"
                    >
                      <option value="">Select bundle prize</option>
                      {allBundles.map((b) => (
                        <option key={b.id} value={b.id}>
                          {getNetworkLabel(b.network)} {b.volume} (Cost{" "}
                          {formatCurrency(b.hubnetCost)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {isRaffle && (
                <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={formState.allowMultipleEntries}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        allowMultipleEntries: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-black rounded"
                  />
                  <span className="text-xs text-black">
                    Allow multiple raffle entries (more data bought = more draw
                    tickets, each person can still only win once)
                  </span>
                </label>
              )}
            </div>
          )}

          {/* Auto Launch SMS + Push Toggle + Preview (Customer-facing promos only) */}
          {(isPriceOverride || formState.targetAudience === "customer") && (
            <div className="p-4 rounded-[14px] bg-[#F8F9FD] border border-[#E4E6EF] space-y-2.5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-[220px]">
                  <input
                    type="checkbox"
                    checked={formState.sendLaunchSms}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        sendLaunchSms: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 mt-0.5 accent-black rounded"
                  />
                  <div className="text-xs">
                    <span className="font-medium text-black block">
                      Auto-send launch SMS and push notifications when this promotion starts
                    </span>
                    <span className="text-[#686E7E]">
                      Once the start time is reached, sends SMS to repeat customers with {minOrdersForSms}+ total orders (with their last agent or sub-agent link) and sends web push notifications to all subscribed devices.
                    </span>
                  </div>
                </label>
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#E4E6EF] font-mono text-[11px] text-black">
                    <Users className="w-3.5 h-3.5 text-[#686E7E]" />
                    {smsEligibleLoading ? (
                      <span className="text-[#686E7E]">Counting...</span>
                    ) : eligibleSmsCount !== null ? (
                      <span>
                        <strong className="font-semibold tabular-nums">
                          {eligibleSmsCount}
                        </strong>{" "}
                        SMS {eligibleSmsCount === 1 ? "customer" : "customers"}
                      </span>
                    ) : (
                      <span className="text-[#686E7E]">SMS count unavailable</span>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#E4E6EF] font-mono text-[11px] text-black">
                    <Bell className="w-3.5 h-3.5 text-[#686E7E]" />
                    {smsEligibleLoading ? (
                      <span className="text-[#686E7E]">Counting...</span>
                    ) : pushDevicesCount !== null ? (
                      <span>
                        <strong className="font-semibold tabular-nums">
                          {pushDevicesCount}
                        </strong>{" "}
                        push {pushDevicesCount === 1 ? "device" : "devices"}
                      </span>
                    ) : (
                      <span className="text-[#686E7E]">Push count unavailable</span>
                    )}
                  </div>
                </div>
              </div>
              {formState.sendLaunchSms && (
                <div className="bg-white border border-[#E4E6EF] rounded-[10px] p-3 space-y-1">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.06em] text-[#686E7E]">
                    <span>SMS Preview</span>
                    <span>
                      {buildLaunchSmsPreview(formState, allBundles).length} / 160 chars (1 page)
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-black break-all leading-relaxed">
                    {buildLaunchSmsPreview(formState, allBundles)}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Activate Toggle */}
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={formState.isActive}
              onChange={(e) =>
                setFormState((p) => ({ ...p, isActive: e.target.checked }))
              }
              className="w-4 h-4 accent-black rounded"
            />
            <span className="text-sm text-black">
              Activate immediately (if within schedule window)
            </span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E4E6EF]">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowFormModal(false);
                setEditingPromo(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createMutation.isPending || updateMutation.isPending}
            >
              {editingPromo ? "Save Changes" : "Create Campaign"}
            </Button>
          </div>
        </form>
      </Modal>
    );
  }

  // ==========================================
  // RENDER: CAMPAIGNS LIST OVERVIEW
  // ==========================================
  return (
    <div className="space-y-6 pb-20 sm:pb-8">
      {/* Header */}
      <div className="animate-fade-in-up flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-[36px] font-normal text-black leading-tight">
            Promotions
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Run global promo price overrides, purchase-and-win raffles,
            milestone bonuses, and buyer or agent leaderboards.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            onClick={() => {
              refetchPromos();
              refetchSmsEligible();
            }}
            disabled={promosFetching}
          >
            <RefreshCw
              className={`w-4 h-4 ${promosFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
          <Button variant="primary" onClick={() => openCreateModal()}>
            <Plus className="w-4 h-4" />
            New Campaign
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Reveal as={Card} className="p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
            Live Campaigns
          </p>
          <p className="font-display text-3xl text-black mt-1 tabular-nums">
            {liveCount}
          </p>
          <p className="text-xs text-[#686E7E] mt-1">Currently running</p>
        </Reveal>

        <Reveal as={Card} className="p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
            Price Override
          </p>
          <p className="font-display text-xl text-black mt-1.5 truncate">
            {livePriceOverride ? livePriceOverride.name : "Normal Pricing"}
          </p>
          <p className="text-xs text-[#686E7E] mt-1">
            {livePriceOverride
              ? `${livePriceOverride._count?.priceOverrides || 0} bundles overridden`
              : "Agents using own prices"}
          </p>
        </Reveal>

        <Reveal as={Card} className="p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
            Total Campaigns
          </p>
          <p className="font-display text-3xl text-black mt-1 tabular-nums">
            {promotions.length}
          </p>
          <p className="text-xs text-[#686E7E] mt-1">All types combined</p>
        </Reveal>

        <Reveal as={Card} className="p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
            Winner Rewards
          </p>
          <p className="font-display text-3xl text-black mt-1 tabular-nums">
            {totalRewardsCount}
          </p>
          <p className="text-xs text-[#686E7E] mt-1">Selected across promos</p>
        </Reveal>
      </div>

      {/* Quick Launch Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {PROMOTION_TYPES.map((item) => {
          const IconComp = item.icon;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => openCreateModal(item.value)}
              className="bg-white rounded-[16px] p-4 text-left lusion-shadow border border-transparent hover:border-black/20 hover:-translate-y-0.5 transition-all cursor-pointer flex items-start gap-3"
            >
              <div className="w-9 h-9 rounded-full bg-[#F0F1FA] text-black flex items-center justify-center shrink-0">
                <IconComp className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-black flex items-center gap-1.5">
                  <span>New {item.shortLabel}</span>
                </div>
                <p className="text-[11px] text-[#686E7E] mt-0.5 line-clamp-2 leading-snug">
                  {item.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { value: "ALL", label: "All Campaigns" },
          ...PROMOTION_TYPES.map((t) => ({
            value: t.value,
            label: t.shortLabel,
          })),
        ].map((tab) => {
          const active = typeFilter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => setTypeFilter(tab.value)}
              className={`px-3.5 py-1.5 rounded-full font-mono text-xs transition-colors cursor-pointer ${
                active
                  ? "bg-black text-white"
                  : "bg-white text-[#686E7E] hover:text-black lusion-shadow"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Campaigns Table */}
      <Card className="p-6">
        {promosLoading ? (
          <SkeletonTable rows={5} columns={6} />
        ) : filteredPromotions.length === 0 ? (
          <EmptyState
            icon="empty"
            title="No promotions yet"
            description="Create a Price Override to run a flash sale, or launch a Purchase and Win Raffle to reward lucky customers."
            action={
              <Button variant="primary" onClick={() => openCreateModal()}>
                <Plus className="w-4 h-4" />
                Create First Campaign
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="lusion-table">
              <thead>
                <tr>
                  <th className="text-left">Campaign</th>
                  <th className="text-left">Type</th>
                  <th className="text-left">Schedule</th>
                  <th className="text-left">Details</th>
                  <th className="text-center">Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPromotions.map((promo) => {
                  const typeMeta = getTypeMeta(promo.type);
                  const TypeIcon = typeMeta.icon;
                  const lifecycle = getLifecycleBadge(promo.lifecycleStatus);
                  return (
                    <tr key={promo.id}>
                      <td>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPromoId(promo.id);
                            setEditedPrices({});
                            setHasPriceChanges(false);
                          }}
                          className="text-left group cursor-pointer"
                        >
                          <div className="font-medium text-black group-hover:text-[#1A2FFB] transition-colors">
                            {promo.name}
                          </div>
                          {promo.badgeText && (
                            <div className="font-mono text-[11px] text-[#686E7E] mt-0.5">
                              Badge: {promo.badgeText}
                            </div>
                          )}
                        </button>
                      </td>
                      <td>
                        <span className="inline-flex items-center gap-1.5 text-xs text-black">
                          <TypeIcon className="w-3.5 h-3.5 text-[#686E7E]" />
                          {typeMeta.shortLabel}
                        </span>
                      </td>
                      <td className="font-mono text-xs text-[#686E7E] whitespace-nowrap">
                        <div>{formatDate(promo.startsAt)}</div>
                        <div>to {formatDate(promo.endsAt)}</div>
                      </td>
                      <td className="text-xs text-[#686E7E]">
                        {promo.type === "PRICE_OVERRIDE" ? (
                          <span>
                            {promo._count?.priceOverrides || 0} bundle prices,{" "}
                            {promo._count?.orders || 0} promo orders
                          </span>
                        ) : (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              <span className="capitalize">
                                {promo.targetAudience}s
                              </span>
                              {promo.minVolumeMb
                                ? `, ${formatVolumeFromMb(promo.minVolumeMb)}+`
                                : ""}
                              {promo.minSpendGhs
                                ? `, GHS ${Number(promo.minSpendGhs).toFixed(0)}+`
                                : ""}
                            </div>
                            <div>
                              {promo._count?.rewards || 0}
                              {promo.maxWinners ? ` / ${promo.maxWinners}` : ""}{" "}
                              winners
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="text-center">
                        <Badge variant={lifecycle.variant}>
                          {lifecycle.label}
                        </Badge>
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              setSelectedPromoId(promo.id);
                              setEditedPrices({});
                              setHasPriceChanges(false);
                            }}
                          >
                            {promo.type === "PRICE_OVERRIDE"
                              ? "Set Prices"
                              : "Manage"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            title={promo.isActive ? "Pause" : "Activate"}
                            onClick={() =>
                              toggleMutation.mutate({
                                id: promo.id,
                                isActive: !promo.isActive,
                              })
                            }
                          >
                            {promo.isActive ? (
                              <Pause className="w-3.5 h-3.5" />
                            ) : (
                              <Play className="w-3.5 h-3.5" />
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Edit"
                            onClick={() => openEditModal(promo)}
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Delete"
                            onClick={() => setPromoToDelete(promo)}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(promoToDelete)}
        onClose={() => setPromoToDelete(null)}
        onConfirm={() => {
          if (promoToDelete) deleteMutation.mutate(promoToDelete.id);
        }}
        title="Delete promotion?"
        message={`Delete "${promoToDelete?.name || ""}"? Past orders remain untouched in your order history, and sellers immediately continue using their normal saved prices.`}
        confirmText="Delete Promotion"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />

      {/* Shared Create/Edit Campaign Modal */}
      {renderFormModal()}
    </div>
  );
}
