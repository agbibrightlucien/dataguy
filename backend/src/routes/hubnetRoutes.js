import express from "express";
import {
  hubnetWebhook,
  checkDeliveryStatus,
  verifyMtnNumberPublic,
} from "../controllers/hubnetController.js";
import { authenticate } from "../middlewares/auth.js";
import { requireAdmin } from "../utils/authorization.js";
import {
  webhookRateLimiter,
  apiRateLimiter,
  mtnVerificationRateLimiter,
} from "../middlewares/rateLimiter.js";

const router = express.Router();

/**
 * POST /api/hubnet/webhook
 * Receives delivery status updates from Hubnet
 */
router.post("/webhook", webhookRateLimiter, hubnetWebhook);

/**
 * GET /api/hubnet/verify-mtn?number=0241234567
 * Public endpoint used during MTN checkout to check eTopup verification status
 */
router.get("/verify-mtn", mtnVerificationRateLimiter, verifyMtnNumberPublic);

/**
 * GET /api/hubnet/status/:orderId
 * Admin endpoint to inspect local + live Hubnet delivery status (optional ?sync=true)
 */
router.get(
  "/status/:orderId",
  authenticate,
  requireAdmin,
  apiRateLimiter,
  checkDeliveryStatus,
);

export default router;
