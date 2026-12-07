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
  resolvePromoSmsRecipients,
  buildPromoLaunchSms,
  buildLastSellerMapByPhone,
  buildPromoLaunchPushPayload,
  isCustomerLaunchSmsEligible,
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

test("Launch SMS recipient filter requires 2+ total orders (any status) and uses last seller link", () => {
  const orders = [
    // Customer A: 1 failed + 1 pending across phone formats -> 2 total orders, last seller is subAgentB
    {
      customerPhone: "233241111111",
      status: "failed",
      createdAt: "2026-12-01T10:00:00Z",
      seller: { paymentLinkCode: "agentA_code_111" },
    },
    {
      customerPhone: "0241111111",
      status: "pending",
      createdAt: "2026-12-05T15:00:00Z",
      seller: { paymentLinkCode: "subAgentB_code_222" },
    },
    // Customer B: only 1 completed order -> MUST be excluded (<= 1 total order)
    {
      customerPhone: "0552222222",
      status: "completed",
      createdAt: "2026-12-06T09:00:00Z",
      seller: { paymentLinkCode: "agentA_code_111" },
    },
    // Customer C: 3 orders -> included, last seller is agentC
    {
      customerPhone: "0203333333",
      status: "completed",
      createdAt: "2026-12-04T12:00:00Z",
      seller: { paymentLinkCode: "agentC_code_333" },
    },
    {
      customerPhone: "+233203333333",
      status: "completed",
      createdAt: "2026-12-02T12:00:00Z",
      seller: { paymentLinkCode: "agentA_code_111" },
    },
    {
      customerPhone: "0203333333",
      status: "cancelled",
      createdAt: "2026-12-03T12:00:00Z",
      seller: { paymentLinkCode: "agentA_code_111" },
    },
  ];

  const recipients = resolvePromoSmsRecipients(orders, {
    minTotalOrders: 2,
    baseUrl: "https://www.dataguy.shop",
  });

  assert.equal(recipients.length, 2);

  const custA = recipients.find((r) => r.phone === "0241111111");
  assert.ok(custA);
  assert.equal(custA.totalOrders, 2);
  assert.equal(
    custA.buyUrl,
    "https://www.dataguy.shop/buy/subAgentB_code_222",
  );

  const custB = recipients.find((r) => r.phone === "0552222222");
  assert.equal(custB, undefined);

  const custC = recipients.find((r) => r.phone === "0203333333");
  assert.ok(custC);
  assert.equal(custC.totalOrders, 3);
  assert.equal(custC.buyUrl, "https://www.dataguy.shop/buy/agentC_code_333");
});

test("Launch SMS builder stays strictly <= 160 pure ASCII chars and preserves full buy URL across all 4 types", () => {
  const buyUrl = "https://www.dataguy.shop/buy/a03mu2eorknybkb5wyal58mp";
  const cases = [
    {
      type: "PRICE_OVERRIDE",
      name: "Super Long December Mega Flash Sale Weekend Extravaganza GH₵5",
      endsAt: "2026-12-09T23:59:00Z",
    },
    {
      type: "RAFFLE_DRAW",
      name: "Weekend Raffle",
      qualifyingNetwork: "MTN",
      minVolumeMb: 10000,
      endsAt: "2026-12-09T23:59:00Z",
      rewardBundle: { network: "MTN", volume: "10GB" },
    },
    {
      type: "MILESTONE_REWARD",
      name: "Milestone Bonus",
      minVolumeMb: 20000,
      endsAt: "2026-12-09T23:59:00Z",
      rewardBundle: { network: "MTN", volume: "2GB" },
    },
    {
      type: "LEADERBOARD_REWARD",
      name: "Top Buyers Sprint",
      maxWinners: 3,
      endsAt: "2026-12-09T23:59:00Z",
      rewardBundle: { network: "TELECEL", volume: "10GB" },
    },
  ];

  for (const promo of cases) {
    const sms = buildPromoLaunchSms(promo, buyUrl);
    assert.ok(sms.length <= 160, `SMS too long (${sms.length}): ${sms}`);
    assert.ok(sms.endsWith(buyUrl), `SMS must end with full buy URL: ${sms}`);
    assert.match(sms, /^[\x20-\x7E]+$/, `SMS must be pure GSM-7 ASCII: ${sms}`);
  }
});

test("Launch SMS eligibility respects schedule window, sent flag, toggle, and customer audience", () => {
  const now = new Date("2026-12-06T12:00:00Z");
  const base = {
    type: "PRICE_OVERRIDE",
    targetAudience: "customer",
    isActive: true,
    sendLaunchSms: true,
    launchSmsSentAt: null,
    startsAt: "2026-12-06T08:00:00Z",
    endsAt: "2026-12-08T08:00:00Z",
  };

  assert.equal(isCustomerLaunchSmsEligible(base, now), true);
  assert.equal(
    isCustomerLaunchSmsEligible({ ...base, launchSmsSentAt: now }, now),
    false,
  );
  assert.equal(
    isCustomerLaunchSmsEligible({ ...base, sendLaunchSms: false }, now),
    false,
  );
  assert.equal(
    isCustomerLaunchSmsEligible(
      { ...base, startsAt: "2026-12-07T08:00:00Z" },
      now,
    ),
    false,
  );
  assert.equal(
    isCustomerLaunchSmsEligible(
      { ...base, type: "LEADERBOARD_REWARD", targetAudience: "agent" },
      now,
    ),
    false,
  );
});

test("Launch push helpers map last seller for all phones and route customer, agent, and admin devices", () => {
  const orders = [
    {
      customerPhone: "+233241234567",
      createdAt: "2026-12-01T10:00:00Z",
      seller: { paymentLinkCode: "older_code" },
    },
    {
      customerPhone: "0241234567",
      createdAt: "2026-12-06T12:00:00Z",
      seller: { paymentLinkCode: "latest_code" },
    },
    // Even a 1-order customer gets their last seller link for push tap routing
    {
      customerPhone: "0559999999",
      createdAt: "2026-12-05T08:00:00Z",
      seller: { paymentLinkCode: "single_order_seller" },
    },
  ];

  const sellerMap = buildLastSellerMapByPhone(orders);
  assert.equal(sellerMap.get("0241234567"), "latest_code");
  assert.equal(sellerMap.get("0559999999"), "single_order_seller");

  const promo = {
    id: "promo-123",
    type: "PRICE_OVERRIDE",
    name: "Weekend Flash Sale",
    endsAt: "2026-12-10T23:59:00Z",
  };

  const customerWithSeller = buildPromoLaunchPushPayload(promo, {
    role: "customer",
    lastSellerCode: "latest_code",
  });
  assert.equal(customerWithSeller.url, "/buy/latest_code");
  assert.equal(customerWithSeller.tag, "promo-launch-promo-123");
  assert.match(customerWithSeller.title, /Weekend Flash Sale/);
  assert.match(customerWithSeller.body, /Dec 10/);

  const anonymousCustomer = buildPromoLaunchPushPayload(promo, {
    role: "customer",
    lastSellerCode: null,
  });
  assert.equal(anonymousCustomer.url, "/");

  const agentPush = buildPromoLaunchPushPayload(promo, {
    role: "agent",
    lastSellerCode: "latest_code",
  });
  assert.equal(agentPush.url, "/dashboard");

  const adminPush = buildPromoLaunchPushPayload(promo, {
    role: "admin",
  });
  assert.equal(adminPush.url, "/admin/promotions");
});
