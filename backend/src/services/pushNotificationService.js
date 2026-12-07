import webpush from "web-push";
import { getPrisma } from "../config/database.js";
import { logger } from "../utils/logger.js";

let vapidConfigured = false;
let lastConfiguredKeyPair = null;

const normalizeVapidSubject = (rawEmail) => {
  const value = (rawEmail || "admin@dataguy.shop").trim();
  if (value.startsWith("mailto:") || value.startsWith("https://")) {
    return value;
  }
  return `mailto:${value}`;
};

const normalizePhone = (phone) => {
  if (!phone) return null;
  const cleaned = String(phone).trim().replace(/[\s-]/g, "");
  if (!cleaned) return null;
  if (cleaned.startsWith("+233")) return `0${cleaned.slice(4)}`;
  if (cleaned.startsWith("233") && cleaned.length === 12) {
    return `0${cleaned.slice(3)}`;
  }
  return cleaned;
};

/**
 * Configure VAPID details lazily at runtime so ESM import hoisting
 * never runs this before dotenv.config() has loaded environment variables.
 */
export const ensureVapidConfigured = () => {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();

  if (!publicKey || !privateKey) {
    vapidConfigured = false;
    return false;
  }

  const subject = normalizeVapidSubject(process.env.VAPID_EMAIL);
  const keySignature = `${subject}|${publicKey}|${privateKey}`;

  if (vapidConfigured && lastConfiguredKeyPair === keySignature) {
    return true;
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    vapidConfigured = true;
    lastConfiguredKeyPair = keySignature;
    logger.info("VAPID details configured for Web Push Notifications", {
      subject,
    });
    return true;
  } catch (error) {
    vapidConfigured = false;
    logger.error("Invalid VAPID configuration for Web Push Notifications", {
      error: error.message,
      subject,
    });
    return false;
  }
};

export const getVapidPublicKey = () => {
  const configured = ensureVapidConfigured();
  return {
    configured,
    publicKey: configured ? process.env.VAPID_PUBLIC_KEY.trim() : null,
  };
};

/**
 * Save or update a push subscription in the database.
 * Preserves existing userId/phone when omitted and refreshes encryption keys.
 */
export const saveSubscription = async (
  subscriptionData,
  userId = null,
  phone = null,
  role = "customer",
) => {
  const prisma = getPrisma();
  const { endpoint, keys } = subscriptionData || {};

  if (!endpoint || !keys || !keys.p256dh || !keys.auth) {
    throw new Error(
      "Invalid subscription data: endpoint and keys (p256dh, auth) are required",
    );
  }

  const normalizedPhone = normalizePhone(phone);
  const existing = await prisma.pushSubscription.findUnique({
    where: { endpoint },
  });

  if (existing) {
    const updateData = {
      p256dh: keys.p256dh,
      auth: keys.auth,
    };

    if (userId) {
      updateData.userId = userId;
      updateData.role = role || existing.role;
    } else if (!existing.userId && role) {
      updateData.role = role;
    }

    if (normalizedPhone) {
      updateData.phone = normalizedPhone;
    }

    return prisma.pushSubscription.update({
      where: { endpoint },
      data: updateData,
    });
  }

  return prisma.pushSubscription.create({
    data: {
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userId,
      phone: normalizedPhone,
      role: role || "customer",
    },
  });
};

/**
 * Send a push notification to a single database subscription record
 */
export const sendPushNotification = async (dbSubscription, payload) => {
  const prisma = getPrisma();

  if (!ensureVapidConfigured()) {
    logger.warn(
      "Skipping web push notification because VAPID keys are not configured",
    );
    return {
      success: false,
      endpoint: dbSubscription.endpoint,
      error: "VAPID keys are not configured on the server",
    };
  }

  const pushSubscription = {
    endpoint: dbSubscription.endpoint,
    keys: {
      p256dh: dbSubscription.p256dh,
      auth: dbSubscription.auth,
    },
  };

  const normalizedPayload = {
    title: payload.title || "DataGuy Update",
    body: payload.body || "",
    url: payload.url || "/dashboard",
    icon: payload.icon || "/icon-192.png",
    tag: payload.tag || undefined,
  };

  try {
    await webpush.sendNotification(
      pushSubscription,
      JSON.stringify(normalizedPayload),
      { TTL: 86400 },
    );
    return { success: true, endpoint: dbSubscription.endpoint };
  } catch (error) {
    const statusCode = error.statusCode;

    if (statusCode === 410 || statusCode === 404) {
      logger.info(
        "Push subscription expired or revoked. Cleaning up database row.",
        {
          id: dbSubscription.id,
          endpoint: dbSubscription.endpoint,
          statusCode,
        },
      );
      await prisma.pushSubscription
        .delete({ where: { id: dbSubscription.id } })
        .catch((err) => {
          logger.error("Failed to delete expired subscription", err);
        });
    } else {
      logger.error("Error sending web push notification", {
        endpoint: dbSubscription.endpoint,
        statusCode,
        body: error.body,
        error: error.message,
      });
    }

    return {
      success: false,
      endpoint: dbSubscription.endpoint,
      statusCode,
      error: error.body || error.message,
    };
  }
};

/**
 * Send a push notification to all devices registered to a specific user ID.
 * Honors optional user preference keys (e.g. "notifyNewOrders", "notifyWithdrawals").
 */
export const notifyUserPush = async (userId, payload, preferenceKey = null) => {
  if (!userId || !ensureVapidConfigured()) {
    return { total: 0, successCount: 0, failedCount: 0 };
  }

  const prisma = getPrisma();

  try {
    if (preferenceKey) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { preferences: true },
      });
      if (user?.preferences && user.preferences[preferenceKey] === false) {
        return { total: 0, successCount: 0, failedCount: 0, skipped: true };
      }
    }

    const subscriptions = await prisma.pushSubscription.findMany({
      where: { userId },
    });

    if (subscriptions.length === 0) {
      return { total: 0, successCount: 0, failedCount: 0 };
    }

    const results = await Promise.all(
      subscriptions.map((sub) => sendPushNotification(sub, payload)),
    );
    const successCount = results.filter((r) => r.success).length;

    return {
      total: subscriptions.length,
      successCount,
      failedCount: subscriptions.length - successCount,
    };
  } catch (error) {
    logger.error("Failed to send user push notification", {
      userId,
      error: error.message,
    });
    return { total: 0, successCount: 0, failedCount: 0, error: error.message };
  }
};

/**
 * Send a push notification to all devices subscribed with a specific phone number.
 */
export const notifyPhonePush = async (phone, payload) => {
  const normalizedPhone = normalizePhone(phone);
  if (!normalizedPhone || !ensureVapidConfigured()) {
    return { total: 0, successCount: 0, failedCount: 0 };
  }

  const prisma = getPrisma();

  try {
    const subscriptions = await prisma.pushSubscription.findMany({
      where: { phone: normalizedPhone },
    });

    if (subscriptions.length === 0) {
      return { total: 0, successCount: 0, failedCount: 0 };
    }

    const results = await Promise.all(
      subscriptions.map((sub) => sendPushNotification(sub, payload)),
    );
    const successCount = results.filter((r) => r.success).length;

    return {
      total: subscriptions.length,
      successCount,
      failedCount: subscriptions.length - successCount,
    };
  } catch (error) {
    logger.error("Failed to send phone push notification", {
      phone: normalizedPhone,
      error: error.message,
    });
    return { total: 0, successCount: 0, failedCount: 0, error: error.message };
  }
};

/**
 * Automatic push: notify agent/sub-agent when a customer order payment is confirmed
 */
export const notifyOrderConfirmedPush = async (order) => {
  if (!order?.sellerId) return;
  const bundleLabel = order.bundle
    ? `${order.bundle.network} ${order.bundle.volume}`
    : "data bundle";

  await notifyUserPush(
    order.sellerId,
    {
      title: "New Paid Order",
      body: `${bundleLabel} for ${order.customerPhone} has been paid and sent for delivery.`,
      url: "/orders",
      tag: `order-paid-${order.id}`,
    },
    "notifyNewOrders",
  );
};

/**
 * Automatic push: notify customer and seller when a data bundle is delivered
 */
export const notifyOrderDeliveredPush = async (order) => {
  if (!order) return;
  const bundleLabel = order.bundle
    ? `${order.bundle.network} ${order.bundle.volume}`
    : "data bundle";

  const tasks = [];

  if (order.customerPhone) {
    tasks.push(
      notifyPhonePush(order.customerPhone, {
        title: "Data Bundle Delivered",
        body: `Your ${bundleLabel} bundle for ${order.customerPhone} has been delivered.`,
        url: `/track?phone=${encodeURIComponent(order.customerPhone)}`,
        tag: `order-delivered-customer-${order.id}`,
      }),
    );
  }

  if (order.sellerId) {
    tasks.push(
      notifyUserPush(
        order.sellerId,
        {
          title: "Order Delivered",
          body: `${bundleLabel} for ${order.customerPhone} was delivered successfully.`,
          url: "/orders",
          tag: `order-delivered-seller-${order.id}`,
        },
        "notifyNewOrders",
      ),
    );
  }

  await Promise.allSettled(tasks);
};

/**
 * Automatic push: notify agent/sub-agent on withdrawal status changes
 */
export const notifyWithdrawalStatusPush = async (withdrawal) => {
  if (!withdrawal?.userId) return;

  const amount = Number(withdrawal.amount || 0).toFixed(2);
  const statusMap = {
    processing: {
      title: "Withdrawal Approved",
      body: `Your withdrawal of GHS ${amount} has been approved and is being transferred.`,
    },
    completed: {
      title: "Withdrawal Completed",
      body: `Your payout of GHS ${amount} has been completed.`,
    },
    rejected: {
      title: "Withdrawal Rejected",
      body: `Your withdrawal of GHS ${amount} was rejected.${withdrawal.adminNote ? ` Reason: ${withdrawal.adminNote}` : ""}`,
    },
    failed: {
      title: "Withdrawal Failed",
      body: `Your payout of GHS ${amount} could not be completed. Check your withdrawals page.`,
    },
  };

  const copy = statusMap[withdrawal.status];
  if (!copy) return;

  await notifyUserPush(
    withdrawal.userId,
    {
      ...copy,
      url: "/withdrawals",
      tag: `withdrawal-${withdrawal.status}-${withdrawal.id}`,
    },
    "notifyWithdrawals",
  );
};

/**
 * Get push subscription counts and server VAPID readiness (Admin)
 */
export const getSubscriptionStats = async () => {
  const prisma = getPrisma();
  const [total, agents, customers, admins] = await Promise.all([
    prisma.pushSubscription.count(),
    prisma.pushSubscription.count({
      where: { role: { in: ["agent", "sub_agent"] } },
    }),
    prisma.pushSubscription.count({
      where: { role: "customer" },
    }),
    prisma.pushSubscription.count({
      where: { role: "admin" },
    }),
  ]);

  return {
    vapidConfigured: ensureVapidConfigured(),
    total,
    agents,
    customers,
    admins,
  };
};

/**
 * Broadcast a push notification payload to a targeted set of subscriptions
 */
export const broadcastPush = async (
  target,
  payload,
  orderStatus = null,
  dateRange = {},
) => {
  const prisma = getPrisma();

  if (!ensureVapidConfigured()) {
    throw new Error(
      "Web push is not configured on the server (missing VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY).",
    );
  }

  let subscriptions = [];

  if (target === "all_agents") {
    subscriptions = await prisma.pushSubscription.findMany({
      where: { role: { in: ["agent", "sub_agent"] } },
    });
  } else if (target === "active_agents") {
    subscriptions = await prisma.pushSubscription.findMany({
      where: {
        role: { in: ["agent", "sub_agent"] },
        user: {
          orders: {
            some: {
              status: "completed",
            },
          },
        },
      },
    });
  } else if (target === "all_customers") {
    subscriptions = await prisma.pushSubscription.findMany({
      where: { role: "customer" },
    });
  } else if (target === "both") {
    subscriptions = await prisma.pushSubscription.findMany();
  } else if (target === "order_status" && orderStatus) {
    const orderWhere = { status: orderStatus };
    if (dateRange.startDate || dateRange.endDate) {
      orderWhere.createdAt = {};
      if (dateRange.startDate) {
        orderWhere.createdAt.gte = new Date(dateRange.startDate);
      }
      if (dateRange.endDate) {
        const end = new Date(dateRange.endDate);
        end.setHours(23, 59, 59, 999);
        orderWhere.createdAt.lte = end;
      }
    }

    const orders = await prisma.order.findMany({
      where: orderWhere,
      select: { sellerId: true, customerPhone: true },
    });

    const sellerIds = [
      ...new Set(orders.map((o) => o.sellerId).filter(Boolean)),
    ];
    const customerPhones = [
      ...new Set(
        orders.map((o) => normalizePhone(o.customerPhone)).filter(Boolean),
      ),
    ];

    if (sellerIds.length > 0 || customerPhones.length > 0) {
      const orConditions = [];
      if (sellerIds.length > 0) {
        orConditions.push({ userId: { in: sellerIds } });
      }
      if (customerPhones.length > 0) {
        orConditions.push({ phone: { in: customerPhones } });
      }
      subscriptions = await prisma.pushSubscription.findMany({
        where: { OR: orConditions },
      });
    }
  } else {
    subscriptions = await prisma.pushSubscription.findMany();
  }

  logger.info(
    `Broadcasting web push to ${subscriptions.length} subscription(s)`,
    { target },
  );

  if (subscriptions.length === 0) {
    return {
      success: true,
      total: 0,
      successCount: 0,
      failedCount: 0,
    };
  }

  const results = await Promise.all(
    subscriptions.map((sub) => sendPushNotification(sub, payload)),
  );

  const successCount = results.filter((r) => r.success).length;
  const failedCount = subscriptions.length - successCount;

  return {
    success: true,
    total: subscriptions.length,
    successCount,
    failedCount,
  };
};

/**
 * Broadcast personalized web push notifications to ALL subscribed devices
 * in chunked concurrent batches. Gracefully skips when VAPID is not configured.
 *
 * @param {(subscription: Object) => Object} buildPayloadForSubscription
 * @param {Object} options - { batchSize?: number }
 */
export const broadcastPersonalizedPushToAllDevices = async (
  buildPayloadForSubscription,
  { batchSize = 50 } = {},
) => {
  if (!ensureVapidConfigured()) {
    logger.warn(
      "Skipping all-device push broadcast because VAPID keys are not configured",
    );
    return {
      vapidConfigured: false,
      total: 0,
      successCount: 0,
      failedCount: 0,
    };
  }

  const prisma = getPrisma();
  const subscriptions = await prisma.pushSubscription.findMany();

  if (subscriptions.length === 0) {
    return {
      vapidConfigured: true,
      total: 0,
      successCount: 0,
      failedCount: 0,
    };
  }

  const safeBatchSize = Math.max(1, Number(batchSize) || 50);
  let successCount = 0;
  let failedCount = 0;

  for (let i = 0; i < subscriptions.length; i += safeBatchSize) {
    const chunk = subscriptions.slice(i, i + safeBatchSize);
    const results = await Promise.all(
      chunk.map((sub) => {
        const payload =
          typeof buildPayloadForSubscription === "function"
            ? buildPayloadForSubscription(sub)
            : buildPayloadForSubscription;
        return sendPushNotification(sub, payload);
      }),
    );

    for (const res of results) {
      if (res.success) successCount += 1;
      else failedCount += 1;
    }
  }

  logger.info("All-device web push broadcast finished", {
    total: subscriptions.length,
    successCount,
    failedCount,
  });

  return {
    vapidConfigured: true,
    total: subscriptions.length,
    successCount,
    failedCount,
  };
};
