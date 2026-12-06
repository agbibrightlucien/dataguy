import test from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { computeOrderCommissionAmounts } from "../services/commissionService.js";
import {
  normalizePromoPhone,
  safeVolumeToMB,
  getPromotionLifecycleStatus,
  resolveBundlePromoPrice,
  aggregatePromotionQualifiers,
  selectRaffleWinners,
  selectMilestoneOrLeaderboardWinners,
} from "../services/promotionService.js";

test("Commission math: Agent direct order above and below adminPrice", () => {
  const normal = computeOrderCommissionAmounts({
    sellerType: "agent",
    pricePaid: new Prisma.Decimal("6.00"),
    adminPrice: new Prisma.Decimal("5.00"),
  });
  assert.equal(normal.commission.toFixed(2), "1.00");
  assert.equal(normal.parentAgentCommission, null);

  const promoBelow = computeOrderCommissionAmounts({
    sellerType: "agent",
    pricePaid: new Prisma.Decimal("4.50"),
    adminPrice: new Prisma.Decimal("5.00"),
  });
  assert.equal(promoBelow.commission.toFixed(2), "0.00");
  assert.equal(promoBelow.rawCommission.toFixed(2), "-0.50");
  assert.equal(promoBelow.parentAgentCommission, null);
});

test("Commission math: Sub-Agent zero floor and parent agent cap across all 4 promo scenarios", () => {
  // Scenario 1: Promo price equals adminPrice (5.00), subAgentPrice = 5.50
  const s1 = computeOrderCommissionAmounts({
    sellerType: "sub_agent",
    pricePaid: new Prisma.Decimal("5.00"),
    adminPrice: new Prisma.Decimal("5.00"),
    subAgentPrice: new Prisma.Decimal("5.50"),
  });
  assert.equal(s1.commission.toFixed(2), "0.00");
  assert.equal(s1.parentAgentCommission, null);

  // Scenario 2: Promo price below adminPrice (4.80)
  const s2 = computeOrderCommissionAmounts({
    sellerType: "sub_agent",
    pricePaid: new Prisma.Decimal("4.80"),
    adminPrice: new Prisma.Decimal("5.00"),
    subAgentPrice: new Prisma.Decimal("5.50"),
  });
  assert.equal(s2.commission.toFixed(2), "0.00");
  assert.equal(s2.parentAgentCommission, null);

  // Scenario 3: Promo price between adminPrice (5.00) and subAgentPrice (5.50) -> 5.30
  const s3 = computeOrderCommissionAmounts({
    sellerType: "sub_agent",
    pricePaid: new Prisma.Decimal("5.30"),
    adminPrice: new Prisma.Decimal("5.00"),
    subAgentPrice: new Prisma.Decimal("5.50"),
  });
  assert.equal(s3.commission.toFixed(2), "0.00");
  assert.equal(s3.parentAgentCommission.toFixed(2), "0.30");

  // Scenario 4: Promo price above subAgentPrice (5.80)
  const s4 = computeOrderCommissionAmounts({
    sellerType: "sub_agent",
    pricePaid: new Prisma.Decimal("5.80"),
    adminPrice: new Prisma.Decimal("5.00"),
    subAgentPrice: new Prisma.Decimal("5.50"),
  });
  assert.equal(s4.commission.toFixed(2), "0.30");
  assert.equal(s4.parentAgentCommission.toFixed(2), "0.50");

  // Scenario 5: Missing subAgentPrice safely falls back to adminPrice
  const s5 = computeOrderCommissionAmounts({
    sellerType: "sub_agent",
    pricePaid: new Prisma.Decimal("5.20"),
    adminPrice: new Prisma.Decimal("5.00"),
    subAgentPrice: null,
  });
  assert.equal(s5.commission.toFixed(2), "0.20");
  assert.equal(s5.parentAgentCommission, null);
});

test("Promo price resolver overrides targeted bundles and leaves others intact", () => {
  const promoMap = new Map([["bundle-1", new Prisma.Decimal("5.00")]]);

  const overridden = resolveBundlePromoPrice("6.50", promoMap, "bundle-1");
  assert.equal(overridden.isPromo, true);
  assert.equal(overridden.price.toFixed(2), "5.00");
  assert.equal(overridden.originalPrice.toFixed(2), "6.50");

  const normal = resolveBundlePromoPrice("6.50", promoMap, "bundle-2");
  assert.equal(normal.isPromo, false);
  assert.equal(normal.price.toFixed(2), "6.50");
  assert.equal(normal.originalPrice, null);
});

test("Promotion lifecycle status resolves live, scheduled, paused, and ended", () => {
  const now = new Date("2026-12-06T12:00:00Z");

  assert.equal(
    getPromotionLifecycleStatus(
      {
        isActive: true,
        startsAt: "2026-12-06T00:00:00Z",
        endsAt: "2026-12-07T00:00:00Z",
      },
      now,
    ),
    "live",
  );

  assert.equal(
    getPromotionLifecycleStatus(
      {
        isActive: true,
        startsAt: "2026-12-07T00:00:00Z",
        endsAt: "2026-12-08T00:00:00Z",
      },
      now,
    ),
    "scheduled",
  );

  assert.equal(
    getPromotionLifecycleStatus(
      {
        isActive: false,
        startsAt: "2026-12-06T00:00:00Z",
        endsAt: "2026-12-07T00:00:00Z",
      },
      now,
    ),
    "paused",
  );

  assert.equal(
    getPromotionLifecycleStatus(
      {
        isActive: true,
        startsAt: "2026-12-01T00:00:00Z",
        endsAt: "2026-12-05T00:00:00Z",
      },
      now,
    ),
    "ended",
  );
});

test("Qualifier aggregation normalizes phone formats, sums volumes, and computes raffle tickets", () => {
  assert.equal(normalizePromoPhone("+233241234567"), "0241234567");
  assert.equal(normalizePromoPhone("233241234567"), "0241234567");
  assert.equal(safeVolumeToMB("1.5GB"), 1500);
  assert.equal(safeVolumeToMB("500MB"), 500);

  const orders = [
    {
      customerPhone: "0241111111",
      customerName: "Ama",
      pricePaid: "25.00",
      createdAt: "2026-12-06T10:00:00Z",
      bundle: { network: "MTN", volume: "5GB" },
    },
    {
      customerPhone: "233241111111",
      customerName: "Ama",
      pricePaid: "25.00",
      createdAt: "2026-12-06T11:00:00Z",
      bundle: { network: "MTN", volume: "5GB" },
    },
    {
      customerPhone: "0552222222",
      customerName: "Kofi",
      pricePaid: "100.00",
      createdAt: "2026-12-06T09:00:00Z",
      bundle: { network: "MTN", volume: "20GB" },
    },
    {
      customerPhone: "0203333333",
      customerName: "Yaw",
      pricePaid: "10.00",
      createdAt: "2026-12-06T08:00:00Z",
      bundle: { network: "MTN", volume: "2GB" },
    },
  ];

  const qualifiers = aggregatePromotionQualifiers(orders, {
    type: "RAFFLE_DRAW",
    targetAudience: "customer",
    qualifyingNetwork: "MTN",
    minVolumeMb: 10000,
    allowMultipleEntries: true,
  });

  assert.equal(qualifiers.length, 2);
  assert.equal(qualifiers[0].phone, "0552222222");
  assert.equal(qualifiers[0].tickets, 2);
  assert.equal(qualifiers[1].phone, "0241111111");
  assert.equal(qualifiers[1].totalVolumeMb, 10000);
  assert.equal(qualifiers[1].tickets, 1);

  // Draw 2 unique winners without replacement
  const winners = selectRaffleWinners(qualifiers, 2, true, new Set());
  assert.equal(winners.length, 2);
  assert.notEqual(winners[0].key, winners[1].key);

  // Existing winners are never drawn again
  const secondDraw = selectRaffleWinners(
    qualifiers,
    2,
    true,
    new Set([winners[0].key, winners[1].key]),
  );
  assert.equal(secondDraw.length, 0);
});

test("Milestone and Leaderboard winner selection respects earliest finisher, top N, and idempotency", () => {
  const orders = [
    {
      customerPhone: "0241000001",
      customerName: "First Finisher",
      pricePaid: "50.00",
      createdAt: "2026-12-06T08:00:00Z",
      bundle: { network: "MTN", volume: "10GB" },
    },
    {
      customerPhone: "0241000002",
      customerName: "Bigger Buyer Later",
      pricePaid: "150.00",
      createdAt: "2026-12-06T12:00:00Z",
      bundle: { network: "MTN", volume: "30GB" },
    },
  ];

  const milestonePromo = {
    type: "MILESTONE_REWARD",
    targetAudience: "customer",
    minVolumeMb: 10000,
    maxWinners: 1,
  };
  const milestoneQualifiers = aggregatePromotionQualifiers(
    orders,
    milestonePromo,
  );
  const milestoneWinners = selectMilestoneOrLeaderboardWinners(
    milestoneQualifiers,
    milestonePromo,
    new Set(),
  );
  assert.equal(milestoneWinners.length, 1);
  assert.equal(milestoneWinners[0].phone, "0241000001");

  const leaderboardPromo = {
    type: "LEADERBOARD_REWARD",
    targetAudience: "customer",
    minVolumeMb: 10000,
    maxWinners: 1,
  };
  const leaderboardQualifiers = aggregatePromotionQualifiers(
    orders,
    leaderboardPromo,
  );
  const leaderboardWinners = selectMilestoneOrLeaderboardWinners(
    leaderboardQualifiers,
    leaderboardPromo,
    new Set(),
  );
  assert.equal(leaderboardWinners.length, 1);
  assert.equal(leaderboardWinners[0].phone, "0241000002");

  // Idempotent when already selected
  const repeat = selectMilestoneOrLeaderboardWinners(
    leaderboardQualifiers,
    leaderboardPromo,
    new Set([leaderboardWinners[0].key]),
  );
  assert.equal(repeat.length, 0);
});
