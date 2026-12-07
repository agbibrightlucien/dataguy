import express from "express";
import {
  getActivePromotionsPublic,
  getAllPromotionsAdmin,
  createPromotionAdmin,
  getPromotionByIdAdmin,
  updatePromotionAdmin,
  togglePromotionAdmin,
  deletePromotionAdmin,
  bulkSetPricesAdmin,
  getQualifiersAdmin,
  drawWinnersAdmin,
  fulfillRewardAdmin,
  notifyWinnerAdmin,
  cancelRewardAdmin,
  sendLaunchSmsAdmin,
  getLaunchSmsEligibleCountAdmin,
} from "../controllers/promotionController.js";
import { authenticate } from "../middlewares/auth.js";
import { requireAdmin } from "../utils/authorization.js";
import {
  publicRateLimiter,
  adminRateLimiter,
} from "../middlewares/rateLimiter.js";

const router = express.Router();

// Public endpoint: active promotions for BuyPage and Agent Dashboard notices
router.get("/active", publicRateLimiter, getActivePromotionsPublic);

// Admin-only promotion management endpoints
router.use(adminRateLimiter);
router.use(authenticate);
router.use(requireAdmin);

router.get("/", getAllPromotionsAdmin);
router.get("/sms-eligible-count", getLaunchSmsEligibleCountAdmin);
router.post("/", createPromotionAdmin);
router.get("/:id", getPromotionByIdAdmin);
router.put("/:id", updatePromotionAdmin);
router.patch("/:id/toggle", togglePromotionAdmin);
router.delete("/:id", deletePromotionAdmin);
router.put("/:id/prices", bulkSetPricesAdmin);
router.get("/:id/qualifiers", getQualifiersAdmin);
router.post("/:id/draw", drawWinnersAdmin);
router.post("/:id/rewards/:rewardId/fulfill", fulfillRewardAdmin);
router.post("/:id/rewards/:rewardId/notify", notifyWinnerAdmin);
router.patch("/:id/rewards/:rewardId/cancel", cancelRewardAdmin);
router.post("/:id/send-launch-sms", sendLaunchSmsAdmin);

export default router;
