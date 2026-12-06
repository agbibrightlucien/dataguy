import express from "express";
import {
  saveSubscription,
  broadcastPush,
  getVapidPublicKey,
  getSubscriptionStats,
  notifyUserPush,
} from "../services/pushNotificationService.js";
import { authenticate } from "../middlewares/auth.js";
import { requireAdmin } from "../utils/authorization.js";
import { asyncHandler, AppError } from "../middlewares/errorHandler.js";
import { logger } from "../utils/logger.js";
import { getPrisma } from "../config/database.js";
import { verifyToken } from "../utils/jwt.js";

const router = express.Router();

/**
 * Get the server's active VAPID public key for browser PushManager subscriptions
 * GET /api/notifications/vapid-public-key
 */
router.get(
  "/vapid-public-key",
  asyncHandler(async (_req, res) => {
    const { configured, publicKey } = getVapidPublicKey();
    res.status(200).json({
      success: true,
      data: { configured, publicKey },
    });
  }),
);

/**
 * Register or update push notification subscription
 * POST /api/notifications/subscribe
 */
router.post(
  "/subscribe",
  asyncHandler(async (req, res) => {
    const { subscription, phone, role } = req.body;

    if (!subscription) {
      throw new AppError("Subscription object is required", 400);
    }

    let userId = null;
    let finalRole = role || "customer";
    let finalPhone = phone || null;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      try {
        const token = authHeader.split(" ")[1];
        const decoded = verifyToken(token);

        if (decoded && decoded.id) {
          userId = decoded.id;

          const prisma = getPrisma();
          const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { role: true, phone: true },
          });
          if (user) {
            finalRole = user.role;
            if (!finalPhone && user.phone) {
              finalPhone = user.phone;
            }
          }
        }
      } catch (err) {
        logger.debug(
          "Failed to verify token in subscribe endpoint, treating as anonymous",
          err,
        );
      }
    }

    const saved = await saveSubscription(
      subscription,
      userId,
      finalPhone,
      finalRole,
    );

    res.status(200).json({
      success: true,
      message: "Subscription registered successfully",
      data: saved,
    });
  }),
);

/**
 * Send a test push notification to the currently signed-in user's registered devices
 * POST /api/notifications/test
 */
router.post(
  "/test",
  authenticate,
  asyncHandler(async (req, res) => {
    const result = await notifyUserPush(req.user.id, {
      title: "DataGuy Test Notification",
      body: "Push notifications are active on this device.",
      url: "/settings",
      tag: `test-${Date.now()}`,
    });

    if (result.total === 0) {
      throw new AppError(
        "No registered push devices found for your account. Enable notifications first.",
        400,
      );
    }

    if (result.successCount === 0) {
      throw new AppError(
        "Push delivery failed. Re-enable browser notifications and check server VAPID keys.",
        502,
      );
    }

    res.status(200).json({
      success: true,
      message: `Test notification sent to ${result.successCount} device(s).`,
      data: result,
    });
  }),
);

/**
 * Get push subscription counts and VAPID readiness
 * GET /api/notifications/stats
 * Protected: Admin only
 */
router.get(
  "/stats",
  authenticate,
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const stats = await getSubscriptionStats();
    res.status(200).json({
      success: true,
      data: stats,
    });
  }),
);

/**
 * Broadcast web push notification to a target group
 * POST /api/notifications/push
 * Protected: Admin only
 */
router.post(
  "/push",
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { target, title, body, url, icon, orderStatus, startDate, endDate } =
      req.body;

    if (!title || !body) {
      throw new AppError(
        "Title and body are required for push notification",
        400,
      );
    }

    const payload = {
      title,
      body,
      url: url || "/dashboard",
      icon: icon || "/icon-192.png",
    };

    const result = await broadcastPush(target, payload, orderStatus, {
      startDate,
      endDate,
    });

    res.status(200).json({
      success: true,
      message: `Push notification broadcast completed for target: ${target}`,
      data: result,
    });
  }),
);

export default router;
