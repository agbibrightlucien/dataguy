import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { getPrisma } from "../config/database.js";
import { AppError } from "../middlewares/errorHandler.js";
import { logger } from "../utils/logger.js";
import {
  extractVolumeInMB,
  initiateDataTransaction,
} from "./hubnetService.js";
import { getOrCreateWallet } from "./walletService.js";
import { sendSMS, sendPersonalizedSMSBatch } from "./smsService.js";
import {
  notifyPhonePush,
  notifyUserPush,
  broadcastPersonalizedPushToAllDevices,
  ensureVapidConfigured,
} from "./pushNotificationService.js";

const VALID_PROMOTION_TYPES = new Set([
  "PRICE_OVERRIDE",
  "RAFFLE_DRAW",
  "MILESTONE_REWARD",
  "LEADERBOARD_REWARD",
]);

const VALID_REWARD_TYPES = new Set(["DATA_BUNDLE", "WALLET_CREDIT"]);
const VALID_NETWORKS = new Set(["MTN", "AIRTELTIGO", "TELECEL", "AT"]);
const VALID_AUDIENCES = new Set(["customer", "agent"]);

/**
 * Normalize Ghana phone numbers to 0XXXXXXXXX for reliable deduplication.
 */
export const normalizePromoPhone = (phone) => {
  if (!phone) return null;
  const cleaned = String(phone).trim().replace(/[\s-]/g, "");
  if (!cleaned) return null;
  if (cleaned.startsWith("+233") && cleaned.length >= 13) {
    return `0${cleaned.slice(4)}`;
  }
  if (cleaned.startsWith("233") && cleaned.length === 12) {
    return `0${cleaned.slice(3)}`;
  }
  if (/^\d{9}$/.test(cleaned)) {
    return `0${cleaned}`;
  }
  return cleaned;
};

/**
 * Safe volume parser returning MB in decimal (1GB = 1000MB) without throwing.
 */
export const safeVolumeToMB = (volumeString) => {
  try {
    return extractVolumeInMB(volumeString);
  } catch {
    if (!volumeString) return 0;
    const match = String(volumeString)
      .trim()
      .match(/([\d.]+)\s*(TB|GB|MB)/i);
    if (!match) return 0;
    const num = parseFloat(match[1]);
    const unit = match[2].toUpperCase();
    if (unit === "TB") return Math.round(num * 1000 * 1000);
    if (unit === "GB") return Math.round(num * 1000);
    return Math.round(num);
  }
};

/**
 * Format MB volume cleanly for display (e.g. 10000 -> "10GB", 1500 -> "1.5GB", 500 -> "500MB").
 */
export const formatVolumeFromMB = (mb) => {
  const num = Number(mb || 0);
  if (num >= 1000) {
    const gb = num / 1000;
    return `${Number.isInteger(gb) ? gb : Number(gb.toFixed(2))}GB`;
  }
  return `${Math.round(num)}MB`;
};

/**
 * Compute lifecycle status of a promotion relative to now.
 * Returns "live" | "scheduled" | "ended" | "paused".
 */
export const getPromotionLifecycleStatus = (promotion, now = new Date()) => {
  if (!promotion) return "paused";
  const current = now instanceof Date ? now : new Date(now);
  const startsAt = new Date(promotion.startsAt);
  const endsAt = new Date(promotion.endsAt);

  if (current > endsAt) return "ended";
  if (!promotion.isActive) return "paused";
  if (current < startsAt) return "scheduled";
  return "live";
};

/**
 * Pure helper to resolve a bundle's effective price given a seller's normal price
 * and an optional active promo price map.
 */
export const resolveBundlePromoPrice = (regularPrice, promoPriceMap, bundleId) => {
  const normal =
    regularPrice instanceof Prisma.Decimal
      ? regularPrice
      : new Prisma.Decimal(regularPrice ?? 0);

  if (!promoPriceMap || !promoPriceMap.has(bundleId)) {
    return {
      price: normal,
      originalPrice: null,
      isPromo: false,
    };
  }

  const rawPromo = promoPriceMap.get(bundleId);
  const promoPrice =
    rawPromo instanceof Prisma.Decimal
      ? rawPromo
      : new Prisma.Decimal(rawPromo);

  return {
    price: promoPrice,
    originalPrice: normal,
    isPromo: true,
  };
};

/**
 * Pure helper to aggregate completed orders into qualifying participants
 * for RAFFLE_DRAW, MILESTONE_REWARD, and LEADERBOARD_REWARD promotions.
 */
export const aggregatePromotionQualifiers = (orders, promotion) => {
  const audience = promotion.targetAudience || "customer";
  const minVolumeMb = promotion.minVolumeMb ? Number(promotion.minVolumeMb) : 0;
  const minSpendGhs = promotion.minSpendGhs ? Number(promotion.minSpendGhs) : 0;
  const minOrdersCount = promotion.minOrdersCount
    ? Number(promotion.minOrdersCount)
    : 0;

  // Sort chronologically so achievedAt accurately records when a milestone was reached
  const sortedOrders = [...orders].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  const buckets = new Map();

  for (const order of sortedOrders) {
    if (
      promotion.qualifyingNetwork &&
      order.bundle?.network !== promotion.qualifyingNetwork
    ) {
      continue;
    }

    let key;
    let participantPhone = null;
    let participantName = null;
    let userId = null;

    if (audience === "agent") {
      if (!order.sellerId) continue;
      key = `user:${order.sellerId}`;
      userId = order.sellerId;
      participantPhone = normalizePromoPhone(order.seller?.phone);
      participantName =
        order.seller?.shopName || order.seller?.name || "Agent";
    } else {
      const normalized = normalizePromoPhone(order.customerPhone);
      if (!normalized) continue;
      key = `phone:${normalized}`;
      participantPhone = normalized;
      participantName = order.customerName || null;
    }

    let entry = buckets.get(key);
    if (!entry) {
      entry = {
        key,
        userId,
        phone: participantPhone,
        name: participantName,
        totalVolumeMb: 0,
        totalSpendGhs: 0,
        ordersCount: 0,
        achievedAt: null,
        lastOrderAt: order.createdAt,
      };
      buckets.set(key, entry);
    }

    if (participantName && !entry.name) {
      entry.name = participantName;
    }

    const orderMb = safeVolumeToMB(order.bundle?.volume);
    const orderSpend = Number(order.pricePaid || 0);

    entry.totalVolumeMb += orderMb;
    entry.totalSpendGhs = Number((entry.totalSpendGhs + orderSpend).toFixed(2));
    entry.ordersCount += 1;
    entry.lastOrderAt = order.createdAt;

    const meetsVolume = !minVolumeMb || entry.totalVolumeMb >= minVolumeMb;
    const meetsSpend = !minSpendGhs || entry.totalSpendGhs >= minSpendGhs;
    const meetsOrders = !minOrdersCount || entry.ordersCount >= minOrdersCount;

    if (meetsVolume && meetsSpend && meetsOrders && !entry.achievedAt) {
      entry.achievedAt = order.createdAt;
    }
  }

  const qualifiers = [];
  for (const entry of buckets.values()) {
    const meetsVolume = !minVolumeMb || entry.totalVolumeMb >= minVolumeMb;
    const meetsSpend = !minSpendGhs || entry.totalSpendGhs >= minSpendGhs;
    const meetsOrders = !minOrdersCount || entry.ordersCount >= minOrdersCount;

    if (!meetsVolume || !meetsSpend || !meetsOrders) {
      continue;
    }

    let tickets = 1;
    if (promotion.allowMultipleEntries) {
      if (minVolumeMb > 0) {
        tickets = Math.max(1, Math.floor(entry.totalVolumeMb / minVolumeMb));
      } else if (minSpendGhs > 0) {
        tickets = Math.max(1, Math.floor(entry.totalSpendGhs / minSpendGhs));
      } else {
        tickets = Math.max(1, entry.ordersCount);
      }
    }

    qualifiers.push({
      ...entry,
      name: entry.name || (audience === "agent" ? "Agent" : "Customer"),
      tickets,
      qualifyingValue: `${formatVolumeFromMB(entry.totalVolumeMb)} / GHS ${entry.totalSpendGhs.toFixed(2)} (${entry.ordersCount} ${entry.ordersCount === 1 ? "order" : "orders"})`,
    });
  }

  // Sort strategy based on campaign type and thresholds
  if (promotion.type === "MILESTONE_REWARD") {
    qualifiers.sort((a, b) => {
      const timeDiff =
        new Date(a.achievedAt || a.lastOrderAt).getTime() -
        new Date(b.achievedAt || b.lastOrderAt).getTime();
      if (timeDiff !== 0) return timeDiff;
      return b.totalVolumeMb - a.totalVolumeMb;
    });
  } else if (minSpendGhs > 0 && !minVolumeMb) {
    qualifiers.sort(
      (a, b) =>
        b.totalSpendGhs - a.totalSpendGhs ||
        b.totalVolumeMb - a.totalVolumeMb ||
        b.ordersCount - a.ordersCount,
    );
  } else if (minOrdersCount > 0 && !minVolumeMb && !minSpendGhs) {
    qualifiers.sort(
      (a, b) =>
        b.ordersCount - a.ordersCount ||
        b.totalVolumeMb - a.totalVolumeMb ||
        b.totalSpendGhs - a.totalSpendGhs,
    );
  } else {
    qualifiers.sort(
      (a, b) =>
        b.totalVolumeMb - a.totalVolumeMb ||
        b.totalSpendGhs - a.totalSpendGhs ||
        b.ordersCount - a.ordersCount,
    );
  }

  return qualifiers;
};

/**
 * Fairly select unique raffle winners without replacement using crypto.randomInt.
 */
export const selectRaffleWinners = (
  qualifiers,
  count,
  allowMultipleEntries = false,
  existingWinnerKeys = new Set(),
  randomIntFn = crypto.randomInt,
) => {
  const requestedCount = Math.max(0, Math.floor(Number(count || 0)));
  if (requestedCount === 0) return [];

  const pool = qualifiers.filter((q) => !existingWinnerKeys.has(q.key));
  const winners = [];

  while (winners.length < requestedCount && pool.length > 0) {
    const totalWeight = pool.reduce(
      (sum, item) => sum + (allowMultipleEntries ? Math.max(1, item.tickets || 1) : 1),
      0,
    );

    if (totalWeight <= 0) break;

    let draw = randomIntFn(0, totalWeight);
    let chosenIndex = 0;

    for (let i = 0; i < pool.length; i++) {
      const weight = allowMultipleEntries
        ? Math.max(1, pool[i].tickets || 1)
        : 1;
      if (draw < weight) {
        chosenIndex = i;
        break;
      }
      draw -= weight;
    }

    winners.push(pool[chosenIndex]);
    pool.splice(chosenIndex, 1);
  }

  return winners;
};

/**
 * Select milestone finishers or top leaderboard winners (idempotent against existing winners).
 */
export const selectMilestoneOrLeaderboardWinners = (
  qualifiers,
  promotion,
  existingWinnerKeys = new Set(),
) => {
  const existingCount = existingWinnerKeys.size;
  const maxWinners = promotion.maxWinners ? Number(promotion.maxWinners) : null;

  if (promotion.type === "LEADERBOARD_REWARD") {
    const targetTopN = maxWinners || 3;
    const topSlice = qualifiers.slice(0, targetTopN);
    return topSlice.filter((q) => !existingWinnerKeys.has(q.key));
  }

  // MILESTONE_REWARD: qualifiers are already sorted earliest achieved first
  const remainingSlots =
    maxWinners !== null ? Math.max(0, maxWinners - existingCount) : qualifiers.length;

  if (remainingSlots === 0) return [];

  return qualifiers
    .filter((q) => !existingWinnerKeys.has(q.key))
    .slice(0, remainingSlots);
};

/**
 * Get the currently live PRICE_OVERRIDE promotion (if any) along with its bundle price map.
 */
export const getActivePriceOverridePromotion = async (
  now = new Date(),
  { forUssd = false } = {},
) => {
  const prisma = getPrisma();

  const where = {
    type: "PRICE_OVERRIDE",
    isActive: true,
    startsAt: { lte: now },
    endsAt: { gte: now },
  };

  if (forUssd) {
    where.applyToUssd = true;
  }

  const promotion = await prisma.promotion.findFirst({
    where,
    include: {
      priceOverrides: true,
    },
    orderBy: { startsAt: "desc" },
  });

  if (!promotion) return null;

  const priceMap = new Map();
  for (const item of promotion.priceOverrides) {
    priceMap.set(item.bundleId, item.promoPrice);
  }

  return {
    promotion,
    priceMap,
  };
};

/**
 * Return public-safe summaries of all currently live promotions for BuyPage and Agent Dashboard notices.
 */
export const getActivePublicPromotions = async (now = new Date()) => {
  const prisma = getPrisma();

  const promotions = await prisma.promotion.findMany({
    where: {
      isActive: true,
      startsAt: { lte: now },
      endsAt: { gte: now },
    },
    include: {
      rewardBundle: {
        select: { id: true, network: true, volume: true },
      },
      _count: {
        select: { priceOverrides: true },
      },
    },
    orderBy: [{ type: "asc" }, { endsAt: "asc" }],
  });

  return promotions.map((promo) => ({
    id: promo.id,
    name: promo.name,
    description: promo.description,
    badgeText: promo.badgeText,
    type: promo.type,
    startsAt: promo.startsAt,
    endsAt: promo.endsAt,
    applyToUssd: promo.applyToUssd,
    targetAudience: promo.targetAudience,
    qualifyingNetwork: promo.qualifyingNetwork,
    minVolumeMb: promo.minVolumeMb,
    minSpendGhs: promo.minSpendGhs ? Number(promo.minSpendGhs) : null,
    minOrdersCount: promo.minOrdersCount,
    allowMultipleEntries: promo.allowMultipleEntries,
    maxWinners: promo.maxWinners,
    rewardType: promo.rewardType,
    rewardBundle: promo.rewardBundle,
    rewardAmountGhs: promo.rewardAmountGhs
      ? Number(promo.rewardAmountGhs)
      : null,
    overrideBundlesCount: promo._count.priceOverrides,
  }));
};

/**
 * Ensure no two active PRICE_OVERRIDE promotions overlap in time.
 */
const assertNoOverlappingActivePriceOverride = async ({
  excludeId = null,
  startsAt,
  endsAt,
}) => {
  const prisma = getPrisma();
  const conflict = await prisma.promotion.findFirst({
    where: {
      type: "PRICE_OVERRIDE",
      isActive: true,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      startsAt: { lte: endsAt },
      endsAt: { gte: startsAt },
    },
    select: { id: true, name: true, startsAt: true, endsAt: true },
  });

  if (conflict) {
    throw new AppError(
      `Another active Price Override promotion ("${conflict.name}") overlaps this schedule. Pause or reschedule it first.`,
      409,
    );
  }
};

/**
 * Validate and normalize promotion create/update payload.
 */
const parsePromotionPayload = (body, existing = null) => {
  const type = body.type ?? existing?.type;
  if (!VALID_PROMOTION_TYPES.has(type)) {
    throw new AppError("Invalid promotion type", 400);
  }

  const name = (body.name ?? existing?.name ?? "").trim();
  if (!name) {
    throw new AppError("Promotion name is required", 400);
  }

  const startsAt = new Date(body.startsAt ?? existing?.startsAt);
  const endsAt = new Date(body.endsAt ?? existing?.endsAt);

  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    throw new AppError("Valid start and end dates are required", 400);
  }
  if (endsAt <= startsAt) {
    throw new AppError("End date must be after start date", 400);
  }

  const targetAudience = body.targetAudience ?? existing?.targetAudience ?? "customer";
  if (!VALID_AUDIENCES.has(targetAudience)) {
    throw new AppError("Target audience must be customer or agent", 400);
  }

  const qualifyingNetworkRaw =
    body.qualifyingNetwork !== undefined
      ? body.qualifyingNetwork
      : existing?.qualifyingNetwork;
  const qualifyingNetwork =
    qualifyingNetworkRaw && qualifyingNetworkRaw !== "ALL"
      ? qualifyingNetworkRaw
      : null;
  if (qualifyingNetwork && !VALID_NETWORKS.has(qualifyingNetwork)) {
    throw new AppError("Invalid qualifying network", 400);
  }

  const rewardTypeRaw =
    body.rewardType !== undefined ? body.rewardType : existing?.rewardType;
  const rewardType =
    type === "PRICE_OVERRIDE"
      ? null
      : rewardTypeRaw || (targetAudience === "agent" ? "WALLET_CREDIT" : "DATA_BUNDLE");

  if (rewardType && !VALID_REWARD_TYPES.has(rewardType)) {
    throw new AppError("Invalid reward type", 400);
  }

  const parseNullableInt = (val, fallback) => {
    if (val === undefined) return fallback ?? null;
    if (val === null || val === "") return null;
    const parsed = parseInt(val, 10);
    if (Number.isNaN(parsed) || parsed < 0) {
      throw new AppError("Numeric fields must be valid non-negative numbers", 400);
    }
    return parsed === 0 ? null : parsed;
  };

  const parseNullableDecimal = (val, fallback) => {
    if (val === undefined) return fallback ?? null;
    if (val === null || val === "") return null;
    const parsed = Number(val);
    if (Number.isNaN(parsed) || parsed < 0) {
      throw new AppError("Amount fields must be valid non-negative numbers", 400);
    }
    return parsed === 0 ? null : new Prisma.Decimal(parsed.toFixed(2));
  };

  const minVolumeMb = parseNullableInt(body.minVolumeMb, existing?.minVolumeMb);
  const minSpendGhs = parseNullableDecimal(body.minSpendGhs, existing?.minSpendGhs);
  const minOrdersCount = parseNullableInt(
    body.minOrdersCount,
    existing?.minOrdersCount,
  );
  const maxWinners = parseNullableInt(body.maxWinners, existing?.maxWinners);
  const rewardBundleId =
    rewardType === "DATA_BUNDLE"
      ? (body.rewardBundleId !== undefined
          ? body.rewardBundleId || null
          : existing?.rewardBundleId || null)
      : null;
  const rewardAmountGhs =
    rewardType === "WALLET_CREDIT"
      ? parseNullableDecimal(body.rewardAmountGhs, existing?.rewardAmountGhs)
      : null;

  const isActive =
    body.isActive !== undefined
      ? Boolean(body.isActive)
      : existing
        ? existing.isActive
        : false;

  const applyToUssd =
    body.applyToUssd !== undefined
      ? Boolean(body.applyToUssd)
      : existing
        ? existing.applyToUssd
        : true;

  const allowMultipleEntries =
    body.allowMultipleEntries !== undefined
      ? Boolean(body.allowMultipleEntries)
      : existing
        ? existing.allowMultipleEntries
        : false;

  const effectiveAudience =
    type === "PRICE_OVERRIDE" ? "customer" : targetAudience;

  const sendLaunchSms =
    body.sendLaunchSms !== undefined
      ? Boolean(body.sendLaunchSms)
      : existing
        ? existing.sendLaunchSms
        : effectiveAudience === "customer";

  return {
    name,
    description:
      body.description !== undefined
        ? body.description?.trim() || null
        : existing?.description ?? null,
    badgeText:
      body.badgeText !== undefined
        ? body.badgeText?.trim() || null
        : existing?.badgeText ?? null,
    type,
    isActive,
    startsAt,
    endsAt,
    applyToUssd,
    targetAudience: effectiveAudience,
    qualifyingNetwork: type === "PRICE_OVERRIDE" ? null : qualifyingNetwork,
    minVolumeMb: type === "PRICE_OVERRIDE" ? null : minVolumeMb,
    minSpendGhs: type === "PRICE_OVERRIDE" ? null : minSpendGhs,
    minOrdersCount: type === "PRICE_OVERRIDE" ? null : minOrdersCount,
    allowMultipleEntries:
      type === "RAFFLE_DRAW" ? allowMultipleEntries : false,
    maxWinners: type === "PRICE_OVERRIDE" ? null : maxWinners,
    rewardType,
    rewardBundleId,
    rewardAmountGhs,
    sendLaunchSms: effectiveAudience === "customer" ? sendLaunchSms : false,
  };
};

/**
 * List all promotions for Admin with live stats and status.
 */
export const listPromotions = async () => {
  const prisma = getPrisma();
  const now = new Date();

  const promotions = await prisma.promotion.findMany({
    include: {
      rewardBundle: {
        select: { id: true, network: true, volume: true, adminPrice: true },
      },
      _count: {
        select: {
          priceOverrides: true,
          rewards: true,
          orders: true,
        },
      },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

  return promotions.map((promo) => ({
    ...promo,
    lifecycleStatus: getPromotionLifecycleStatus(promo, now),
  }));
};

/**
 * Create a new promotion.
 */
export const createPromotion = async (body, adminId) => {
  const prisma = getPrisma();
  const data = parsePromotionPayload(body);

  if (data.type === "PRICE_OVERRIDE" && data.isActive) {
    await assertNoOverlappingActivePriceOverride({
      startsAt: data.startsAt,
      endsAt: data.endsAt,
    });
  }

  const promotion = await prisma.promotion.create({
    data: {
      ...data,
      createdBy: adminId || null,
    },
    include: {
      rewardBundle: {
        select: { id: true, network: true, volume: true, adminPrice: true },
      },
      priceOverrides: true,
      _count: {
        select: { priceOverrides: true, rewards: true, orders: true },
      },
    },
  });

  if (isCustomerLaunchSmsEligible(promotion)) {
    dispatchPromotionLaunchSms(promotion.id).catch((err) =>
      logger.error("Background promo launch SMS failed after create", {
        promotionId: promotion.id,
        error: err.message,
      }),
    );
  }

  return {
    ...promotion,
    lifecycleStatus: getPromotionLifecycleStatus(promotion),
  };
};

/**
 * Get full promotion details, bundle prices, analytics, and rewards.
 */
export const getPromotionDetails = async (promotionId) => {
  const prisma = getPrisma();

  const promotion = await prisma.promotion.findUnique({
    where: { id: promotionId },
    include: {
      rewardBundle: {
        select: { id: true, network: true, volume: true, adminPrice: true, hubnetCost: true },
      },
      priceOverrides: {
        include: {
          bundle: {
            select: {
              id: true,
              network: true,
              volume: true,
              hubnetCost: true,
              adminPrice: true,
              isActive: true,
            },
          },
        },
      },
      rewards: {
        include: {
          rewardBundle: {
            select: { id: true, network: true, volume: true, hubnetCost: true },
          },
          user: {
            select: { id: true, name: true, phone: true, role: true, shopName: true },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!promotion) {
    throw new AppError("Promotion not found", 404);
  }

  // Compute order analytics for PRICE_OVERRIDE promos
  let analytics = {
    promoOrdersCount: 0,
    promoRevenueGhs: 0,
    estimatedDiscountGhs: 0,
    rewardsTotal: promotion.rewards.filter((r) => r.status !== "CANCELLED").length,
    rewardsFulfilled: promotion.rewards.filter((r) => r.status === "FULFILLED").length,
  };

  if (promotion.type === "PRICE_OVERRIDE") {
    const promoOrders = await prisma.order.findMany({
      where: {
        promotionId: promotion.id,
        status: { in: ["payment_confirmed", "processing", "completed"] },
      },
      select: { pricePaid: true, originalPrice: true },
    });

    let revenue = 0;
    let discount = 0;
    for (const o of promoOrders) {
      const paid = Number(o.pricePaid || 0);
      const orig = o.originalPrice ? Number(o.originalPrice) : paid;
      revenue += paid;
      if (orig > paid) {
        discount += orig - paid;
      }
    }

    analytics.promoOrdersCount = promoOrders.length;
    analytics.promoRevenueGhs = Number(revenue.toFixed(2));
    analytics.estimatedDiscountGhs = Number(discount.toFixed(2));
  }

  return {
    ...promotion,
    lifecycleStatus: getPromotionLifecycleStatus(promotion),
    analytics,
  };
};

/**
 * Update an existing promotion.
 */
export const updatePromotion = async (promotionId, body) => {
  const prisma = getPrisma();
  const existing = await prisma.promotion.findUnique({
    where: { id: promotionId },
  });

  if (!existing) {
    throw new AppError("Promotion not found", 404);
  }

  const data = parsePromotionPayload(body, existing);

  if (data.type === "PRICE_OVERRIDE" && data.isActive) {
    await assertNoOverlappingActivePriceOverride({
      excludeId: promotionId,
      startsAt: data.startsAt,
      endsAt: data.endsAt,
    });
  }

  const updated = await prisma.promotion.update({
    where: { id: promotionId },
    data,
    include: {
      rewardBundle: {
        select: { id: true, network: true, volume: true, adminPrice: true },
      },
      _count: {
        select: { priceOverrides: true, rewards: true, orders: true },
      },
    },
  });

  if (isCustomerLaunchSmsEligible(updated)) {
    dispatchPromotionLaunchSms(updated.id).catch((err) =>
      logger.error("Background promo launch SMS failed after update", {
        promotionId: updated.id,
        error: err.message,
      }),
    );
  }

  return {
    ...updated,
    lifecycleStatus: getPromotionLifecycleStatus(updated),
  };
};

/**
 * Toggle promotion active state (with single active PRICE_OVERRIDE guard).
 */
export const togglePromotion = async (promotionId, desiredState = null) => {
  const prisma = getPrisma();
  const existing = await prisma.promotion.findUnique({
    where: { id: promotionId },
  });

  if (!existing) {
    throw new AppError("Promotion not found", 404);
  }

  const nextActive =
    desiredState !== null && desiredState !== undefined
      ? Boolean(desiredState)
      : !existing.isActive;

  if (existing.type === "PRICE_OVERRIDE" && nextActive) {
    await assertNoOverlappingActivePriceOverride({
      excludeId: promotionId,
      startsAt: existing.startsAt,
      endsAt: existing.endsAt,
    });
  }

  const updated = await prisma.promotion.update({
    where: { id: promotionId },
    data: { isActive: nextActive },
    include: {
      rewardBundle: {
        select: { id: true, network: true, volume: true, adminPrice: true },
      },
      _count: {
        select: { priceOverrides: true, rewards: true, orders: true },
      },
    },
  });

  if (isCustomerLaunchSmsEligible(updated)) {
    dispatchPromotionLaunchSms(updated.id).catch((err) =>
      logger.error("Background promo launch SMS failed after toggle", {
        promotionId: updated.id,
        error: err.message,
      }),
    );
  }

  return {
    ...updated,
    lifecycleStatus: getPromotionLifecycleStatus(updated),
  };
};

/**
 * Delete a promotion.
 */
export const deletePromotion = async (promotionId) => {
  const prisma = getPrisma();
  const existing = await prisma.promotion.findUnique({
    where: { id: promotionId },
    include: {
      _count: { select: { rewards: true } },
    },
  });

  if (!existing) {
    throw new AppError("Promotion not found", 404);
  }

  await prisma.promotion.delete({
    where: { id: promotionId },
  });

  return { deleted: true, id: promotionId };
};

/**
 * Bulk save/update/remove promo bundle prices for a PRICE_OVERRIDE promotion.
 * prices: Array<{ bundleId: string, promoPrice: number | string | null }>
 * Passing promoPrice === null or "" removes the override for that bundle.
 */
export const bulkSetPromotionPrices = async (promotionId, prices = []) => {
  const prisma = getPrisma();
  const promotion = await prisma.promotion.findUnique({
    where: { id: promotionId },
  });

  if (!promotion) {
    throw new AppError("Promotion not found", 404);
  }

  if (promotion.type !== "PRICE_OVERRIDE") {
    throw new AppError(
      "Bundle promo prices can only be set on Price Override promotions",
      400,
    );
  }

  if (!Array.isArray(prices)) {
    throw new AppError("prices must be an array", 400);
  }

  const toUpsert = [];
  const toDeleteIds = [];

  for (const entry of prices) {
    if (!entry?.bundleId) continue;

    if (
      entry.promoPrice === null ||
      entry.promoPrice === undefined ||
      entry.promoPrice === ""
    ) {
      toDeleteIds.push(entry.bundleId);
      continue;
    }

    const numeric = Number(entry.promoPrice);
    if (Number.isNaN(numeric) || numeric <= 0) {
      throw new AppError(
        `Invalid promo price for bundle ${entry.bundleId}. Price must be greater than 0.`,
        400,
      );
    }

    toUpsert.push({
      bundleId: entry.bundleId,
      promoPrice: new Prisma.Decimal(numeric.toFixed(2)),
    });
  }

  await prisma.$transaction(async (tx) => {
    if (toDeleteIds.length > 0) {
      await tx.promotionBundlePrice.deleteMany({
        where: {
          promotionId,
          bundleId: { in: toDeleteIds },
        },
      });
    }

    for (const item of toUpsert) {
      await tx.promotionBundlePrice.upsert({
        where: {
          promotionId_bundleId: {
            promotionId,
            bundleId: item.bundleId,
          },
        },
        create: {
          promotionId,
          bundleId: item.bundleId,
          promoPrice: item.promoPrice,
        },
        update: {
          promoPrice: item.promoPrice,
        },
      });
    }
  });

  const saved = await prisma.promotionBundlePrice.findMany({
    where: { promotionId },
    include: {
      bundle: {
        select: {
          id: true,
          network: true,
          volume: true,
          hubnetCost: true,
          adminPrice: true,
          isActive: true,
        },
      },
    },
  });

  return {
    savedCount: toUpsert.length,
    removedCount: toDeleteIds.length,
    priceOverrides: saved,
  };
};

/**
 * Helper to fetch existing non-cancelled winner keys for a promotion.
 */
const buildExistingWinnerKeySet = (rewards, audience) => {
  const keys = new Set();
  for (const r of rewards) {
    if (r.status === "CANCELLED") continue;
    if (audience === "agent" && r.userId) {
      keys.add(`user:${r.userId}`);
    } else if (r.recipientPhone) {
      const normalized = normalizePromoPhone(r.recipientPhone);
      if (normalized) keys.add(`phone:${normalized}`);
    }
  }
  return keys;
};

/**
 * Get live qualifying participants for a reward promotion (RAFFLE, MILESTONE, LEADERBOARD).
 */
export const getPromotionQualifiers = async (promotionId) => {
  const prisma = getPrisma();

  const promotion = await prisma.promotion.findUnique({
    where: { id: promotionId },
    include: {
      rewards: {
        select: {
          id: true,
          recipientPhone: true,
          userId: true,
          status: true,
        },
      },
    },
  });

  if (!promotion) {
    throw new AppError("Promotion not found", 404);
  }

  const orderWhere = {
    status: "completed",
    createdAt: {
      gte: promotion.startsAt,
      lte: promotion.endsAt,
    },
  };

  if (promotion.qualifyingNetwork) {
    orderWhere.bundle = { network: promotion.qualifyingNetwork };
  }

  const completedOrders = await prisma.order.findMany({
    where: orderWhere,
    select: {
      id: true,
      customerPhone: true,
      customerName: true,
      sellerId: true,
      pricePaid: true,
      createdAt: true,
      bundle: {
        select: { network: true, volume: true },
      },
      seller: {
        select: { id: true, name: true, shopName: true, phone: true, role: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const qualifiers = aggregatePromotionQualifiers(completedOrders, promotion);
  const existingKeys = buildExistingWinnerKeySet(
    promotion.rewards,
    promotion.targetAudience,
  );

  const enriched = qualifiers.map((q, index) => ({
    ...q,
    rank: index + 1,
    alreadySelected: existingKeys.has(q.key),
  }));

  const totalTickets = enriched.reduce((sum, q) => sum + (q.tickets || 1), 0);

  return {
    promotionId: promotion.id,
    type: promotion.type,
    targetAudience: promotion.targetAudience,
    totalCompletedOrdersScanned: completedOrders.length,
    totalQualifiers: enriched.length,
    totalTickets,
    existingWinnersCount: existingKeys.size,
    qualifiers: enriched,
  };
};

/**
 * Draw raffle winners OR generate milestone / leaderboard winner reward records.
 */
export const drawOrGenerateWinners = async (promotionId, options = {}) => {
  const prisma = getPrisma();

  const promotion = await prisma.promotion.findUnique({
    where: { id: promotionId },
    include: {
      rewardBundle: true,
      rewards: true,
    },
  });

  if (!promotion) {
    throw new AppError("Promotion not found", 404);
  }

  if (promotion.type === "PRICE_OVERRIDE") {
    throw new AppError(
      "Price Override promotions do not have winner draws",
      400,
    );
  }

  const rewardType =
    promotion.rewardType ||
    (promotion.targetAudience === "agent" ? "WALLET_CREDIT" : "DATA_BUNDLE");

  if (rewardType === "DATA_BUNDLE" && !promotion.rewardBundleId) {
    throw new AppError(
      "Please select a Reward Data Bundle on this promotion before drawing winners.",
      400,
    );
  }

  if (
    rewardType === "WALLET_CREDIT" &&
    (!promotion.rewardAmountGhs || Number(promotion.rewardAmountGhs) <= 0)
  ) {
    throw new AppError(
      "Please set a Reward Wallet Amount (GHS) on this promotion before generating winners.",
      400,
    );
  }

  const qualifierData = await getPromotionQualifiers(promotionId);
  const existingKeys = buildExistingWinnerKeySet(
    promotion.rewards,
    promotion.targetAudience,
  );

  let selectedWinners = [];

  if (promotion.type === "RAFFLE_DRAW") {
    const remainingCap = promotion.maxWinners
      ? Math.max(0, promotion.maxWinners - existingKeys.size)
      : null;

    let requestedCount = options.count
      ? parseInt(options.count, 10)
      : remainingCap !== null
        ? remainingCap
        : 1;

    if (Number.isNaN(requestedCount) || requestedCount < 1) {
      throw new AppError("Draw count must be at least 1", 400);
    }

    if (remainingCap !== null && requestedCount > remainingCap) {
      requestedCount = remainingCap;
    }

    if (requestedCount === 0) {
      throw new AppError(
        `Maximum winners (${promotion.maxWinners}) already selected for this raffle.`,
        400,
      );
    }

    selectedWinners = selectRaffleWinners(
      qualifierData.qualifiers,
      requestedCount,
      promotion.allowMultipleEntries,
      existingKeys,
    );
  } else {
    selectedWinners = selectMilestoneOrLeaderboardWinners(
      qualifierData.qualifiers,
      promotion,
      existingKeys,
    );
  }

  if (selectedWinners.length === 0) {
    throw new AppError(
      "No new eligible participants found to select as winners.",
      400,
    );
  }

  const createdRewards = await prisma.$transaction(
    selectedWinners.map((winner) =>
      prisma.promotionReward.create({
        data: {
          promotionId: promotion.id,
          recipientPhone: winner.phone || null,
          recipientName: winner.name || null,
          userId: winner.userId || null,
          qualifyingValue: winner.qualifyingValue,
          rewardType,
          rewardBundleId:
            rewardType === "DATA_BUNDLE" ? promotion.rewardBundleId : null,
          rewardAmountGhs:
            rewardType === "WALLET_CREDIT" ? promotion.rewardAmountGhs : null,
          status: "PENDING",
        },
        include: {
          rewardBundle: {
            select: { id: true, network: true, volume: true },
          },
          user: {
            select: { id: true, name: true, phone: true, role: true, shopName: true },
          },
        },
      }),
    ),
  );

  return {
    createdCount: createdRewards.length,
    rewards: createdRewards,
  };
};

/**
 * Send congratulatory SMS and Web Push notification to a promotion winner.
 */
export const notifyPromotionWinner = async (rewardId) => {
  const prisma = getPrisma();
  const reward = await prisma.promotionReward.findUnique({
    where: { id: rewardId },
    include: {
      promotion: true,
      rewardBundle: true,
      user: { select: { id: true, name: true, phone: true } },
    },
  });

  if (!reward) {
    throw new AppError("Promotion reward not found", 404);
  }

  const prizeText =
    reward.rewardType === "WALLET_CREDIT"
      ? `GHS ${Number(reward.rewardAmountGhs || 0).toFixed(2)} wallet bonus`
      : reward.rewardBundle
        ? `${reward.rewardBundle.network} ${reward.rewardBundle.volume} free data`
        : "a promotional prize";

  const recipientPhone = normalizePromoPhone(
    reward.recipientPhone || reward.user?.phone,
  );

  const smsText = `Congratulations! You won ${prizeText} in the DataGuy "${reward.promotion.name}" promotion. Thank you for choosing DataGuy!`;

  let smsResult = { success: false };
  if (recipientPhone) {
    smsResult = await sendSMS(recipientPhone, smsText);
  }

  let pushResult = { total: 0, successCount: 0 };
  const pushPayload = {
    title: "You Won a DataGuy Promo Reward",
    body: `Congrats! You won ${prizeText} in "${reward.promotion.name}".`,
    url: reward.userId ? "/wallet" : "/",
    tag: `promo-reward-${reward.id}`,
  };

  if (reward.userId) {
    pushResult = await notifyUserPush(reward.userId, pushPayload);
  } else if (recipientPhone) {
    pushResult = await notifyPhonePush(recipientPhone, pushPayload);
  }

  const updated = await prisma.promotionReward.update({
    where: { id: reward.id },
    data: { notifiedAt: new Date() },
  });

  return {
    reward: updated,
    smsSent: Boolean(smsResult.success),
    pushSentCount: pushResult.successCount || 0,
  };
};

/**
 * Fulfill a PENDING or FAILED promotion reward (1-click Hubnet delivery, wallet credit, or manual mark).
 */
export const fulfillPromotionReward = async (
  promotionId,
  rewardId,
  options = {},
) => {
  const prisma = getPrisma();
  const { manualMark = false, recipientPhone: phoneOverride = null } = options;

  const reward = await prisma.promotionReward.findFirst({
    where: { id: rewardId, promotionId },
    include: {
      promotion: true,
      rewardBundle: true,
      user: { select: { id: true, name: true, phone: true } },
    },
  });

  if (!reward) {
    throw new AppError("Promotion reward not found", 404);
  }

  if (reward.status === "FULFILLED") {
    throw new AppError("This reward has already been fulfilled", 400);
  }

  if (reward.status === "PROCESSING") {
    throw new AppError("This reward is already being processed", 409);
  }

  if (reward.status === "CANCELLED") {
    throw new AppError("Cancelled rewards cannot be fulfilled", 400);
  }

  // Option 1: Manual fulfillment mark by Admin
  if (manualMark) {
    const fulfilled = await prisma.promotionReward.update({
      where: { id: reward.id },
      data: {
        status: "FULFILLED",
        fulfilledAt: new Date(),
        providerResponse: "Marked fulfilled manually by admin",
      },
      include: {
        rewardBundle: { select: { id: true, network: true, volume: true } },
        user: { select: { id: true, name: true, phone: true, role: true, shopName: true } },
      },
    });

    notifyPromotionWinner(reward.id).catch((err) =>
      logger.warn("Failed to notify promotion winner after manual mark", {
        rewardId: reward.id,
        error: err.message,
      }),
    );

    return { reward: fulfilled, mode: "manual" };
  }

  // Option 2: Agent wallet credit
  if (reward.rewardType === "WALLET_CREDIT") {
    if (!reward.userId) {
      throw new AppError(
        "Wallet credit rewards require a linked agent user account",
        400,
      );
    }

    const amountDecimal = new Prisma.Decimal(reward.rewardAmountGhs || 0);
    if (amountDecimal.lte(0)) {
      throw new AppError("Reward wallet amount must be greater than 0", 400);
    }

    const wallet = await getOrCreateWallet(reward.userId);
    const reference = `PROMO-${reward.id.replace(/-/g, "").slice(0, 14)}`;

    const fulfilled = await prisma.$transaction(async (tx) => {
      const current = await tx.promotionReward.findUnique({
        where: { id: reward.id },
      });

      if (!current || !["PENDING", "FAILED"].includes(current.status)) {
        throw new AppError("Reward is no longer eligible for fulfillment", 409);
      }

      const freshWallet = await tx.wallet.findUnique({
        where: { id: wallet.id },
      });

      const balanceBefore = freshWallet.balance;
      const balanceAfter = balanceBefore.add(amountDecimal);

      await tx.walletTransaction.create({
        data: {
          walletId: freshWallet.id,
          type: "adjustment",
          amount: amountDecimal,
          balanceBefore,
          balanceAfter,
          status: "completed",
          reference,
          description: `Promotion reward: ${reward.promotion.name}`,
        },
      });

      await tx.wallet.update({
        where: { id: freshWallet.id },
        data: {
          balance: balanceAfter,
          totalEarned: freshWallet.totalEarned.add(amountDecimal),
        },
      });

      return tx.promotionReward.update({
        where: { id: reward.id },
        data: {
          status: "FULFILLED",
          providerRef: reference,
          providerResponse: `Credited GHS ${amountDecimal.toFixed(2)} to wallet`,
          fulfilledAt: new Date(),
        },
        include: {
          rewardBundle: { select: { id: true, network: true, volume: true } },
          user: { select: { id: true, name: true, phone: true, role: true, shopName: true } },
        },
      });
    });

    notifyPromotionWinner(reward.id).catch((err) =>
      logger.warn("Failed to notify wallet reward winner", {
        rewardId: reward.id,
        error: err.message,
      }),
    );

    return { reward: fulfilled, mode: "wallet_credit" };
  }

  // Option 3: Free Data Bundle dispatch via Hubnet
  if (!reward.rewardBundle) {
    throw new AppError("Reward data bundle is missing", 400);
  }

  const targetPhone = normalizePromoPhone(
    phoneOverride || reward.recipientPhone || reward.user?.phone,
  );

  if (!targetPhone || !/^0\d{9}$/.test(targetPhone)) {
    throw new AppError(
      "A valid 10-digit Ghana recipient phone number (0XXXXXXXXX) is required for Hubnet delivery",
      400,
    );
  }

  const providerRef = `PR-${reward.id.replace(/-/g, "").slice(0, 18)}`;

  // Atomic lock: PENDING/FAILED -> PROCESSING
  const lockResult = await prisma.promotionReward.updateMany({
    where: {
      id: reward.id,
      status: { in: ["PENDING", "FAILED"] },
    },
    data: {
      status: "PROCESSING",
      recipientPhone: targetPhone,
      providerRef,
    },
  });

  if (lockResult.count === 0) {
    throw new AppError(
      "Reward is already being processed or fulfilled",
      409,
    );
  }

  try {
    const backendUrl =
      process.env.BACKEND_URL || process.env.RENDER_EXTERNAL_URL || "";
    const webhookUrl = backendUrl
      ? `${backendUrl.replace(/\/+$/, "")}/api/hubnet/webhook`
      : undefined;

    const hubnetResult = await initiateDataTransaction({
      phone: targetPhone,
      network: reward.rewardBundle.network,
      volume: reward.rewardBundle.volume,
      reference: providerRef,
      webhookUrl,
    });

    const fulfilled = await prisma.promotionReward.update({
      where: { id: reward.id },
      data: {
        status: "FULFILLED",
        fulfilledAt: new Date(),
        providerResponse: JSON.stringify(hubnetResult?.data || hubnetResult).slice(
          0,
          1500,
        ),
      },
      include: {
        rewardBundle: { select: { id: true, network: true, volume: true } },
        user: { select: { id: true, name: true, phone: true, role: true, shopName: true } },
      },
    });

    notifyPromotionWinner(reward.id).catch((err) =>
      logger.warn("Failed to notify data reward winner", {
        rewardId: reward.id,
        error: err.message,
      }),
    );

    return { reward: fulfilled, mode: "hubnet", hubnetResult };
  } catch (error) {
    await prisma.promotionReward.update({
      where: { id: reward.id },
      data: {
        status: "FAILED",
        providerResponse: error.message || "Hubnet delivery failed",
      },
    });

    throw error;
  }
};

/**
 * Cancel a PENDING or FAILED reward so Admin can re-draw if needed.
 */
export const cancelPromotionReward = async (promotionId, rewardId) => {
  const prisma = getPrisma();

  const reward = await prisma.promotionReward.findFirst({
    where: { id: rewardId, promotionId },
  });

  if (!reward) {
    throw new AppError("Promotion reward not found", 404);
  }

  if (reward.status === "FULFILLED" || reward.status === "PROCESSING") {
    throw new AppError(
      "Fulfilled or processing rewards cannot be cancelled",
      400,
    );
  }

  return prisma.promotionReward.update({
    where: { id: reward.id },
    data: { status: "CANCELLED" },
  });
};

// ==========================================
// AUTOMATED LAUNCH SMS NOTIFICATIONS
// ==========================================

const MAX_SINGLE_SMS_LENGTH = 160;
const MIN_TOTAL_ORDERS_FOR_PROMO_SMS = 2;

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Strip non-ASCII characters so SMS stays strictly GSM-7 (160 chars = 1 SMS credit).
 */
export const sanitizeSmsAscii = (text) => {
  if (!text) return "";
  return String(text)
    .replace(/GH₵|₵/g, "GHS ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
};

/**
 * Format end date compactly for SMS (e.g. "Dec 9").
 */
const formatShortSmsDate = (dateInput) => {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "soon";
  return `${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
};

/**
 * Determine base storefront URL for SMS links.
 */
export const getPromoStorefrontBaseUrl = () => {
  const raw =
    process.env.PROMO_SMS_BASE_URL ||
    process.env.FRONTEND_URL ||
    "https://www.dataguy.shop";
  return String(raw).trim().replace(/\/+$/, "");
};

/**
 * Build a concise, single-page (<= 160 ASCII chars) SMS notifying a customer
 * that a promotion has started, including the nature of the promo and their
 * last agent/sub-agent storefront link at the end.
 */
export const buildPromoLaunchSms = (promotion, buyUrl) => {
  const cleanUrl = sanitizeSmsAscii(buyUrl);
  const suffix = ` Buy: ${cleanUrl}`;
  const maxBodyLen = Math.max(36, MAX_SINGLE_SMS_LENGTH - suffix.length);
  const endStr = formatShortSmsDate(promotion.endsAt);

  const networkLabel = promotion.qualifyingNetwork
    ? `${promotion.qualifyingNetwork} `
    : "";

  const prizeText = promotion.rewardBundle
    ? `${promotion.rewardBundle.network} ${promotion.rewardBundle.volume} free`
    : "free data";

  let reqText = `Buy ${networkLabel}data`;
  if (promotion.minVolumeMb) {
    reqText = `Buy ${formatVolumeFromMB(promotion.minVolumeMb)}+ ${networkLabel}data`;
  } else if (promotion.minSpendGhs) {
    reqText = `Spend GHS ${Number(promotion.minSpendGhs).toFixed(0)}+`;
  } else if (promotion.minOrdersCount) {
    reqText = `Place ${promotion.minOrdersCount}+ orders`;
  }

  let body;
  if (promotion.type === "PRICE_OVERRIDE") {
    const cleanName = sanitizeSmsAscii(promotion.name);
    const namedCandidate = `DataGuy Promo (${cleanName}): Lower data prices live till ${endStr}!`;
    body =
      cleanName && namedCandidate.length <= maxBodyLen
        ? namedCandidate
        : `DataGuy Promo LIVE! Enjoy lower data prices till ${endStr}.`;
  } else if (promotion.type === "RAFFLE_DRAW") {
    body = `DataGuy Promo! ${reqText} till ${endStr} for a chance to win ${prizeText}.`;
  } else if (promotion.type === "MILESTONE_REWARD") {
    body = `DataGuy Promo! ${reqText} till ${endStr} & get ${prizeText}.`;
  } else {
    const topN = promotion.maxWinners || 3;
    body = `DataGuy Promo! Top ${topN} buyers till ${endStr} win ${prizeText}.`;
  }

  body = sanitizeSmsAscii(body);
  if (body.length > maxBodyLen) {
    body = `${body.slice(0, maxBodyLen - 1).trimEnd()}.`;
  }

  return `${body}${suffix}`;
};

/**
 * Pure helper: Given orders, return all repeat customers with at least
 * `minTotalOrders` total orders (regardless of order status) along with
 * the storefront buy link of the agent or sub-agent they bought from last.
 */
export const resolvePromoSmsRecipients = (
  orders = [],
  {
    minTotalOrders = MIN_TOTAL_ORDERS_FOR_PROMO_SMS,
    baseUrl = getPromoStorefrontBaseUrl(),
  } = {},
) => {
  const cleanBase = String(baseUrl || "https://www.dataguy.shop").replace(
    /\/+$/,
    "",
  );
  const byPhone = new Map();

  for (const order of orders) {
    const phone = normalizePromoPhone(order.customerPhone);
    if (!phone || !/^0\d{9}$/.test(phone)) continue;

    const orderTime = order.createdAt ? new Date(order.createdAt).getTime() : 0;
    const sellerCode = order.seller?.paymentLinkCode || null;

    let entry = byPhone.get(phone);
    if (!entry) {
      entry = {
        phone,
        totalOrders: 0,
        lastSellerCode: null,
        lastSellerOrderAt: -1,
      };
      byPhone.set(phone, entry);
    }

    entry.totalOrders += 1;

    if (sellerCode && orderTime >= entry.lastSellerOrderAt) {
      entry.lastSellerCode = sellerCode;
      entry.lastSellerOrderAt = orderTime;
    }
  }

  const eligible = [];
  for (const entry of byPhone.values()) {
    if (entry.totalOrders < minTotalOrders) continue;
    if (!entry.lastSellerCode) continue;

    eligible.push({
      phone: entry.phone,
      totalOrders: entry.totalOrders,
      lastSellerCode: entry.lastSellerCode,
      buyUrl: `${cleanBase}/buy/${entry.lastSellerCode}`,
    });
  }

  return eligible;
};

/**
 * Check if a promotion is eligible to trigger its automated customer launch SMS right now.
 */
export const isCustomerLaunchSmsEligible = (promotion, now = new Date()) => {
  if (!promotion) return false;
  if (!promotion.isActive) return false;
  if (promotion.sendLaunchSms === false) return false;
  if (promotion.launchSmsSentAt) return false;
  if (
    promotion.type !== "PRICE_OVERRIDE" &&
    promotion.targetAudience === "agent"
  ) {
    return false;
  }

  const current = now instanceof Date ? now : new Date(now);
  const startsAt = new Date(promotion.startsAt);
  const endsAt = new Date(promotion.endsAt);

  return current >= startsAt && current <= endsAt;
};

/**
 * Pure helper: Build a lookup map from normalized customer phone to the most
 * recent agent/sub-agent paymentLinkCode they purchased from (across all orders).
 */
export const buildLastSellerMapByPhone = (orders = []) => {
  const latestByPhone = new Map();

  for (const order of orders) {
    const phone = normalizePromoPhone(order.customerPhone);
    const sellerCode = order.seller?.paymentLinkCode || null;
    if (!phone || !sellerCode) continue;

    const orderTime = order.createdAt ? new Date(order.createdAt).getTime() : 0;
    const existing = latestByPhone.get(phone);
    if (!existing || orderTime >= existing.orderTime) {
      latestByPhone.set(phone, { sellerCode, orderTime });
    }
  }

  const result = new Map();
  for (const [phone, entry] of latestByPhone.entries()) {
    result.set(phone, entry.sellerCode);
  }
  return result;
};

/**
 * Pure helper: Build a personalized web push payload for a promotion launch.
 * Routes customers directly to their last seller's buy link when available,
 * agents/sub-agents to /dashboard, and admins to /admin/promotions.
 */
export const buildPromoLaunchPushPayload = (
  promotion,
  { role = "customer", lastSellerCode = null } = {},
) => {
  const cleanName = String(promotion.name || "").trim();
  const endStr = formatShortSmsDate(promotion.endsAt);

  const networkLabel = promotion.qualifyingNetwork
    ? `${promotion.qualifyingNetwork} `
    : "";

  const prizeText = promotion.rewardBundle
    ? `${promotion.rewardBundle.network} ${promotion.rewardBundle.volume} free`
    : "free data";

  let reqText = `Buy ${networkLabel}data`;
  if (promotion.minVolumeMb) {
    reqText = `Buy ${formatVolumeFromMB(promotion.minVolumeMb)}+ ${networkLabel}data`;
  } else if (promotion.minSpendGhs) {
    reqText = `Spend GHS ${Number(promotion.minSpendGhs).toFixed(0)}+`;
  } else if (promotion.minOrdersCount) {
    reqText = `Place ${promotion.minOrdersCount}+ orders`;
  }

  let title;
  let coreBody;
  if (promotion.type === "PRICE_OVERRIDE") {
    title = cleanName
      ? `Promo Live: ${cleanName}`
      : "DataGuy Promo Prices Live";
    coreBody = `Lower data prices are live until ${endStr}.`;
  } else if (promotion.type === "RAFFLE_DRAW") {
    title = cleanName
      ? `Raffle Promo: ${cleanName}`
      : "DataGuy Purchase & Win Raffle";
    coreBody = `${reqText} until ${endStr} for a chance to win ${prizeText}.`;
  } else if (promotion.type === "MILESTONE_REWARD") {
    title = cleanName
      ? `Bonus Promo: ${cleanName}`
      : "DataGuy Milestone Bonus";
    coreBody = `${reqText} until ${endStr} and earn ${prizeText}.`;
  } else {
    const topN = promotion.maxWinners || 3;
    title = cleanName
      ? `Leaderboard Promo: ${cleanName}`
      : "DataGuy Top Buyers Promo";
    coreBody = `Top ${topN} buyers until ${endStr} win ${prizeText}.`;
  }

  let cta = "Tap to buy now.";
  let url = lastSellerCode ? `/buy/${lastSellerCode}` : "/";

  if (role === "admin") {
    cta = "Open Promotions to monitor results.";
    url = "/admin/promotions";
  } else if (role === "agent" || role === "sub_agent") {
    cta = "Share your buy link with customers now.";
    url = "/dashboard";
  }

  return {
    title,
    body: `${coreBody} ${cta}`,
    url,
    tag: `promo-launch-${promotion.id || "campaign"}`,
  };
};

/**
 * Query all orders (all statuses) with seller paymentLinkCode so both
 * 2+ order SMS recipients and per-device push links share one query.
 */
const fetchOrdersForPromoLaunch = async (prisma) => {
  return prisma.order.findMany({
    select: {
      customerPhone: true,
      createdAt: true,
      seller: {
        select: {
          paymentLinkCode: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
};

/**
 * Return a summary of how many customers currently qualify for promotion
 * launch SMS (2+ total orders with a seller link) and how many subscribed
 * devices will receive web push notifications.
 */
export const getLaunchSmsEligibilitySummary = async () => {
  const prisma = getPrisma();
  const [allOrders, pushDevicesCount] = await Promise.all([
    fetchOrdersForPromoLaunch(prisma),
    prisma.pushSubscription.count(),
  ]);

  const recipients = resolvePromoSmsRecipients(allOrders, {
    minTotalOrders: MIN_TOTAL_ORDERS_FOR_PROMO_SMS,
    baseUrl: getPromoStorefrontBaseUrl(),
  });

  return {
    eligibleCount: recipients.length,
    minTotalOrders: MIN_TOTAL_ORDERS_FOR_PROMO_SMS,
    pushDevicesCount,
    vapidConfigured: ensureVapidConfigured(),
  };
};

/**
 * Atomically claim and dispatch promotion launch alerts:
 * 1) Personalized SMS to repeat customers (total orders >= 2) with their last seller link
 * 2) Web push notifications to ALL subscribed devices
 */
export const dispatchPromotionLaunchSms = async (
  promotionId,
  { forceManual = false } = {},
) => {
  const prisma = getPrisma();
  const now = new Date();

  const promotion = await prisma.promotion.findUnique({
    where: { id: promotionId },
    include: {
      rewardBundle: {
        select: { id: true, network: true, volume: true },
      },
    },
  });

  if (!promotion) {
    throw new AppError("Promotion not found", 404);
  }

  if (
    promotion.type !== "PRICE_OVERRIDE" &&
    promotion.targetAudience === "agent"
  ) {
    if (forceManual) {
      throw new AppError(
        "Customer launch alerts are only available for customer-facing promotions.",
        400,
      );
    }
    return { skipped: true, reason: "agent_only_promotion" };
  }

  if (forceManual) {
    if (!promotion.isActive || now > new Date(promotion.endsAt)) {
      throw new AppError(
        "Promotion must be active and not ended before sending launch alerts.",
        400,
      );
    }
    if (
      promotion.launchSmsSentAt &&
      Number(promotion.launchSmsSentCount || 0) > 0
    ) {
      throw new AppError(
        `Launch SMS was already sent to ${promotion.launchSmsSentCount} customer(s).`,
        400,
      );
    }
  }

  // Atomic lock so concurrent scheduler ticks or triggers can never double-blast
  const claimWhere = forceManual
    ? {
        id: promotion.id,
        OR: [{ launchSmsSentAt: null }, { launchSmsSentCount: 0 }],
      }
    : {
        id: promotion.id,
        isActive: true,
        sendLaunchSms: true,
        launchSmsSentAt: null,
        startsAt: { lte: now },
        endsAt: { gte: now },
      };

  const claim = await prisma.promotion.updateMany({
    where: claimWhere,
    data: {
      launchSmsSentAt: now,
      launchSmsSentCount: 0,
    },
  });

  if (claim.count === 0) {
    return { skipped: true, reason: "already_claimed_or_ineligible" };
  }

  // Fetch all orders once to compute 2+ order SMS recipients and per-phone seller links
  const allOrders = await fetchOrdersForPromoLaunch(prisma);
  const recipients = resolvePromoSmsRecipients(allOrders, {
    minTotalOrders: MIN_TOTAL_ORDERS_FOR_PROMO_SMS,
    baseUrl: getPromoStorefrontBaseUrl(),
  });
  const lastSellerByPhone = buildLastSellerMapByPhone(allOrders);

  // 1) Send personalized SMS to repeat customers (2+ total orders)
  let smsBatchResult = {
    success: true,
    sentCount: 0,
    failedCount: 0,
    message: "No customers with 2 or more total orders found.",
  };
  let sampleMessage = null;

  if (recipients.length > 0) {
    const smsEntries = recipients.map((r) => ({
      recipient: r.phone,
      message: buildPromoLaunchSms(promotion, r.buyUrl),
    }));
    sampleMessage = smsEntries[0].message;

    logger.info("Dispatching promotion launch SMS broadcast", {
      promotionId: promotion.id,
      promotionName: promotion.name,
      type: promotion.type,
      eligibleCustomers: smsEntries.length,
      sampleMessage,
      sampleLength: sampleMessage.length,
    });

    smsBatchResult = await sendPersonalizedSMSBatch(smsEntries, {
      batchSize: 50,
    });

    await prisma.promotion.update({
      where: { id: promotion.id },
      data: {
        launchSmsSentCount: smsBatchResult.sentCount,
      },
    });
  } else {
    logger.info(
      "Promotion launch SMS: no eligible customers with 2+ total orders",
      {
        promotionId: promotion.id,
        promotionName: promotion.name,
      },
    );
  }

  // 2) Send web push notifications to ALL subscribed devices
  let pushResult = {
    vapidConfigured: false,
    total: 0,
    successCount: 0,
    failedCount: 0,
  };

  try {
    pushResult = await broadcastPersonalizedPushToAllDevices(
      (sub) => {
        const normalizedPhone = normalizePromoPhone(sub.phone);
        const lastSellerCode = normalizedPhone
          ? lastSellerByPhone.get(normalizedPhone) || null
          : null;
        return buildPromoLaunchPushPayload(promotion, {
          role: sub.role,
          lastSellerCode,
        });
      },
      { batchSize: 50 },
    );
  } catch (error) {
    logger.error("Promotion launch web push broadcast failed", {
      promotionId: promotion.id,
      error: error.message,
    });
  }

  const smsPart =
    recipients.length === 0
      ? "0 SMS (no customers with 2+ orders)"
      : `${smsBatchResult.sentCount} SMS sent`;
  const pushPart =
    pushResult.total === 0
      ? "0 push devices"
      : `${pushResult.successCount}/${pushResult.total} push notifications sent`;
  const combinedMessage = `Launch alert completed: ${smsPart}, ${pushPart}.`;

  if (smsBatchResult.sentCount > 0 || pushResult.successCount > 0) {
    logger.success("Promotion launch alert broadcast completed", {
      promotionId: promotion.id,
      promotionName: promotion.name,
      smsSentCount: smsBatchResult.sentCount,
      smsFailedCount: smsBatchResult.failedCount,
      pushTotal: pushResult.total,
      pushSentCount: pushResult.successCount,
      pushFailedCount: pushResult.failedCount,
    });
  } else {
    logger.warn("Promotion launch alert broadcast delivered 0 messages", {
      promotionId: promotion.id,
      smsReason: smsBatchResult.message,
      pushTotal: pushResult.total,
    });
  }

  return {
    success: smsBatchResult.success || pushResult.successCount > 0,
    promotionId: promotion.id,
    eligibleCount: recipients.length,
    sentCount: smsBatchResult.sentCount,
    failedCount: smsBatchResult.failedCount,
    pushTotal: pushResult.total,
    pushSentCount: pushResult.successCount,
    pushFailedCount: pushResult.failedCount,
    sampleMessage,
    message: combinedMessage,
  };
};

/**
 * Scheduled job: find active customer promotions that have reached their
 * startsAt time and have not yet dispatched their launch SMS + push broadcast.
 */
export const checkAndDispatchStartedPromotionSms = async () => {
  const prisma = getPrisma();
  const now = new Date();

  const duePromotions = await prisma.promotion.findMany({
    where: {
      isActive: true,
      sendLaunchSms: true,
      launchSmsSentAt: null,
      startsAt: { lte: now },
      endsAt: { gte: now },
      OR: [{ type: "PRICE_OVERRIDE" }, { targetAudience: "customer" }],
    },
    select: { id: true, name: true },
    orderBy: { startsAt: "asc" },
  });

  if (duePromotions.length === 0) {
    return { checked: 0, dispatched: 0, totalSmsSent: 0, totalPushSent: 0 };
  }

  let dispatched = 0;
  let totalSmsSent = 0;
  let totalPushSent = 0;

  for (const promo of duePromotions) {
    try {
      const result = await dispatchPromotionLaunchSms(promo.id);
      if (!result.skipped) {
        dispatched += 1;
        totalSmsSent += result.sentCount || 0;
        totalPushSent += result.pushSentCount || 0;
      }
    } catch (error) {
      logger.error("Failed to dispatch scheduled promotion launch alerts", {
        promotionId: promo.id,
        error: error.message,
      });
    }
  }

  return {
    checked: duePromotions.length,
    dispatched,
    totalSmsSent,
    totalPushSent,
  };
};
