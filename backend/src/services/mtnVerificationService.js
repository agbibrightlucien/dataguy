import { getPrisma } from "../config/database.js";
import { AppError } from "../middlewares/errorHandler.js";
import cache from "../utils/cache.js";
import { logger } from "../utils/logger.js";
import {
  normalizeGhanaPhone,
  verifyMtnNumber as hubnetVerifyMtnNumber,
} from "./hubnetService.js";

const CACHE_PREFIX = "mtn:verify:";

// Cache TTLs in milliseconds (protect Hubnet's rate limit)
const TTL_BY_STATUS = {
  verified: 24 * 60 * 60 * 1000, // 24 hours
  unverified: 60 * 60 * 1000, // 1 hour
  invalid: 60 * 60 * 1000, // 1 hour
  queued: 90 * 1000, // 90 seconds (Hubnet resolves queued numbers every 2 mins)
  unknown: 5 * 60 * 1000, // 5 minutes
};

// DB freshness windows before re-querying Hubnet
const DB_FRESHNESS_BY_STATUS = {
  verified: 7 * 24 * 60 * 60 * 1000, // 7 days
  unverified: 60 * 60 * 1000, // 1 hour
  invalid: 60 * 60 * 1000, // 1 hour
  queued: 90 * 1000, // 90 seconds
};

const getCacheKey = (normalizedPhone) => `${CACHE_PREFIX}${normalizedPhone}`;

const cacheVerification = (normalizedPhone, payload) => {
  const ttl = TTL_BY_STATUS[payload.status] || TTL_BY_STATUS.unknown;
  cache.set(getCacheKey(normalizedPhone), payload, ttl);
};

/**
 * Check MTN eTopup verification status via cache -> Customer DB -> Hubnet API,
 * and persist the result on Customer so all orders for that number display the badge.
 *
 * @param {string} phone - Ghana phone number (024..., 24..., or 233...)
 * @param {Object} options - { forceRefresh?: boolean }
 */
export const checkAndPersistMtnVerification = async (
  phone,
  { forceRefresh = false } = {},
) => {
  const normalizedPhone = normalizeGhanaPhone(phone);

  // 1. Check in-memory cache first
  if (!forceRefresh) {
    const cached = cache.get(getCacheKey(normalizedPhone));
    if (cached) {
      return {
        ...cached,
        cached: true,
        source: "cache",
      };
    }
  }

  const prisma = getPrisma();

  // 2. Check Customer table if not force-refreshing
  if (!forceRefresh) {
    try {
      const existing = await prisma.customer.findUnique({
        where: { phone: normalizedPhone },
        select: {
          mtnVerificationStatus: true,
          mtnVerifiedAt: true,
        },
      });

      if (existing?.mtnVerificationStatus && existing?.mtnVerifiedAt) {
        const freshnessMs =
          DB_FRESHNESS_BY_STATUS[existing.mtnVerificationStatus] || 0;
        const ageMs = Date.now() - new Date(existing.mtnVerifiedAt).getTime();

        if (freshnessMs > 0 && ageMs < freshnessMs) {
          const payload = {
            success: true,
            number: normalizedPhone,
            status: existing.mtnVerificationStatus,
            verified: existing.mtnVerificationStatus === "verified",
            checkedAt: existing.mtnVerifiedAt,
          };
          cacheVerification(normalizedPhone, payload);
          return {
            ...payload,
            cached: true,
            source: "database",
          };
        }
      }
    } catch (dbReadError) {
      // Gracefully continue to live Hubnet lookup if migration hasn't been applied yet
      logger.warn(
        "Could not read mtnVerificationStatus from Customer table; falling back to live check",
        { error: dbReadError.message },
      );
    }
  }

  // 3. Query Hubnet live MTN verification API
  const liveResult = await hubnetVerifyMtnNumber(normalizedPhone);
  const checkedAt = new Date();

  const payload = {
    success: true,
    number: normalizedPhone,
    status: liveResult.status,
    verified: liveResult.verified,
    checkedAt,
  };

  // 4. Persist to in-memory cache immediately
  cacheVerification(normalizedPhone, payload);

  // 5. Persist to Customer table so order lists display the badge across restarts
  try {
    await prisma.customer.upsert({
      where: { phone: normalizedPhone },
      update: {
        mtnVerificationStatus: liveResult.status,
        mtnVerifiedAt: checkedAt,
      },
      create: {
        phone: normalizedPhone,
        mtnVerificationStatus: liveResult.status,
        mtnVerifiedAt: checkedAt,
      },
    });
  } catch (dbWriteError) {
    logger.warn(
      "Could not persist mtnVerificationStatus to Customer table (cached in memory)",
      { phone: normalizedPhone, error: dbWriteError.message },
    );
  }

  return {
    ...payload,
    cached: false,
    source: "hubnet",
  };
};

/**
 * Pure helper: Evaluate an MTN verification lookup result to decide whether
 * an MTN data bundle order is allowed or must be rejected.
 */
export const evaluateMtnVerificationForOrder = (verificationResult) => {
  if (!verificationResult || typeof verificationResult !== "object") {
    return { allowed: true, status: null, message: null };
  }

  if (verificationResult.verified === true || verificationResult.status === "verified") {
    return { allowed: true, status: "verified", message: null };
  }

  const numberLabel = verificationResult.number
    ? ` (${verificationResult.number})`
    : "";
  const status = verificationResult.status || "unverified";

  if (status === "queued") {
    return {
      allowed: false,
      status,
      message: `This MTN number${numberLabel} is not verified yet. Please try again in a few minutes or use a verified MTN number.`,
    };
  }

  return {
    allowed: false,
    status,
    message: `This MTN number${numberLabel} is not verified. Orders cannot be placed for unverified MTN numbers.`,
  };
};

/**
 * Enforce that MTN data bundle orders are only placed for verified MTN numbers.
 * Non-MTN bundles pass through immediately. If Hubnet verification is temporarily
 * unavailable (network/5xx/rate-limit), logs a warning without blocking checkout.
 */
export const assertMtnNumberVerifiedForOrder = async (phone, network) => {
  if (network !== "MTN") {
    return { allowed: true, skipped: true };
  }

  if (!process.env.HUBNET_API_KEY) {
    return { allowed: true, skipped: true };
  }

  let verificationResult = null;
  try {
    verificationResult = await checkAndPersistMtnVerification(phone, {
      forceRefresh: false,
    });
  } catch (error) {
    // Re-throw phone validation errors (400), degrade gracefully on Hubnet API outage
    if (error instanceof AppError && error.statusCode === 400) {
      throw error;
    }
    logger.warn(
      "MTN verification lookup unavailable during order placement; allowing order",
      {
        phone,
        error: error.message,
      },
    );
    return { allowed: true, skipped: true };
  }

  const decision = evaluateMtnVerificationForOrder(verificationResult);
  if (!decision.allowed) {
    const err = new AppError(decision.message, 400);
    err.code = "MTN_NUMBER_UNVERIFIED";
    err.mtnVerificationStatus = decision.status;
    throw err;
  }

  return { allowed: true, status: decision.status };
};

/**
 * Batch-enrich an array of orders with mtnVerificationStatus & mtnVerifiedAt
 * using 1 DB query (with in-memory cache fallback).
 *
 * @param {Array<Object>} orders
 * @returns {Promise<Array<Object>>}
 */
export const attachMtnVerificationToOrders = async (orders) => {
  if (!Array.isArray(orders) || orders.length === 0) {
    return orders;
  }

  // Normalize phone strings for MTN orders
  const phoneLookupSet = new Set();
  for (const order of orders) {
    if (order?.bundle?.network === "MTN" && order.customerPhone) {
      const clean = String(order.customerPhone).replace(/\D/g, "");
      if (clean) phoneLookupSet.add(clean);
    }
  }

  if (phoneLookupSet.size === 0) {
    return orders.map((order) => ({
      ...order,
      mtnVerificationStatus: null,
      mtnVerifiedAt: null,
    }));
  }

  const phones = [...phoneLookupSet];
  const statusMap = new Map();

  // Populate from in-memory cache first
  for (const phone of phones) {
    const cached = cache.get(getCacheKey(phone));
    if (cached) {
      statusMap.set(phone, {
        status: cached.status,
        checkedAt: cached.checkedAt || null,
      });
    }
  }

  // Batch fetch persisted statuses from Customer table
  try {
    const prisma = getPrisma();
    const customers = await prisma.customer.findMany({
      where: { phone: { in: phones } },
      select: {
        phone: true,
        mtnVerificationStatus: true,
        mtnVerifiedAt: true,
      },
    });

    for (const customer of customers) {
      if (customer.mtnVerificationStatus) {
        // Prefer cache if it is fresher, otherwise use DB
        const existing = statusMap.get(customer.phone);
        if (!existing) {
          statusMap.set(customer.phone, {
            status: customer.mtnVerificationStatus,
            checkedAt: customer.mtnVerifiedAt || null,
          });
        }
      }
    }
  } catch (error) {
    logger.warn(
      "Could not batch-load mtnVerificationStatus from Customer table; using cache fallback",
      { error: error.message },
    );
  }

  return orders.map((order) => {
    if (order?.bundle?.network !== "MTN" || !order.customerPhone) {
      return {
        ...order,
        mtnVerificationStatus: null,
        mtnVerifiedAt: null,
      };
    }

    const cleanPhone = String(order.customerPhone).replace(/\D/g, "");
    const match = statusMap.get(cleanPhone);

    return {
      ...order,
      mtnVerificationStatus: match?.status || null,
      mtnVerifiedAt: match?.checkedAt || null,
    };
  });
};
