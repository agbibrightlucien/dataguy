import { useQuery } from "@tanstack/react-query";
import { Tag, Gift, Trophy, Clock } from "lucide-react";
import { promotionsApi } from "../../api";
import { formatDate } from "../../utils/formatters";

const formatVolumeLabel = (mb) => {
  const num = Number(mb || 0);
  if (num >= 1000) {
    const gb = num / 1000;
    return `${Number.isInteger(gb) ? gb : Number(gb.toFixed(2))}GB`;
  }
  return `${Math.round(num)}MB`;
};

const buildAgentCampaignSummary = (promo) => {
  const rules = [];
  if (promo.minVolumeMb) rules.push(`sell ${formatVolumeLabel(promo.minVolumeMb)}+`);
  if (promo.minSpendGhs) rules.push(`GHS ${Number(promo.minSpendGhs).toFixed(2)}+ in sales`);
  if (promo.minOrdersCount) {
    rules.push(`${promo.minOrdersCount}+ completed orders`);
  }
  const prize =
    promo.rewardType === "WALLET_CREDIT" && promo.rewardAmountGhs
      ? `GHS ${Number(promo.rewardAmountGhs).toFixed(2)} wallet bonus`
      : promo.rewardBundle
        ? `${promo.rewardBundle.network} ${promo.rewardBundle.volume} free data`
        : "a promotional reward";

  if (rules.length > 0) {
    return `${rules.join(", ")} to qualify for ${prize}.`;
  }
  return `Top performers earn ${prize}.`;
};

export default function ActivePromoNotice({ className = "" }) {
  const { data } = useQuery({
    queryKey: ["promotions", "active-public"],
    queryFn: () => promotionsApi.getActivePublic(),
    staleTime: 60000,
    retry: 1,
  });

  const activePromos = data?.data || [];
  const priceOverride = activePromos.find((p) => p.type === "PRICE_OVERRIDE");
  const agentRewards = activePromos.filter(
    (p) => p.type !== "PRICE_OVERRIDE" && p.targetAudience === "agent",
  );

  if (!priceOverride && agentRewards.length === 0) {
    return null;
  }

  return (
    <div className={`space-y-3 ${className}`}>
      {priceOverride && (
        <div className="bg-black text-white rounded-[18px] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 lusion-shadow">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#1A2FFB] text-white flex items-center justify-center shrink-0 mt-0.5">
              <Tag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-full bg-white/15 text-white">
                  {priceOverride.badgeText || "Admin Promotion Live"}
                </span>
                <span className="font-medium text-sm text-white">
                  {priceOverride.name}
                </span>
              </div>
              <p className="text-xs text-[#C4C8D4] mt-1 leading-relaxed">
                Admin promo prices are currently overriding customer prices on
                your storefront
                {priceOverride.applyToUssd ? " and USSD" : ""}. Your saved
                prices are untouched and will return automatically when this
                promotion ends.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#C4C8D4] shrink-0 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 text-[#1A2FFB]" />
            <span>Ends {formatDate(priceOverride.endsAt)}</span>
          </div>
        </div>
      )}

      {agentRewards.map((promo) => (
        <div
          key={promo.id}
          className="bg-white border border-[#E4E6EF] rounded-[18px] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 lusion-shadow"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#F0F1FA] text-black flex items-center justify-center shrink-0 mt-0.5">
              {promo.type === "LEADERBOARD_REWARD" ? (
                <Trophy className="w-4 h-4" />
              ) : (
                <Gift className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-full bg-black text-white">
                  {promo.badgeText || "Agent Challenge"}
                </span>
                <span className="font-medium text-sm text-black">
                  {promo.name}
                </span>
              </div>
              <p className="text-xs text-[#686E7E] mt-1 leading-relaxed">
                {promo.description || buildAgentCampaignSummary(promo)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#686E7E] shrink-0 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5" />
            <span>Ends {formatDate(promo.endsAt)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
