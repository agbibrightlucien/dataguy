import {
  getActivePublicPromotions,
  listPromotions,
  createPromotion,
  getPromotionDetails,
  updatePromotion,
  togglePromotion,
  deletePromotion,
  bulkSetPromotionPrices,
  getPromotionQualifiers,
  drawOrGenerateWinners,
  fulfillPromotionReward,
  cancelPromotionReward,
  notifyPromotionWinner,
  dispatchPromotionLaunchSms,
  getLaunchSmsEligibilitySummary,
} from "../services/promotionService.js";

/**
 * Public: Get currently active promotions for storefront banners and agent notices
 * GET /api/promotions/active
 */
export const getActivePromotionsPublic = async (req, res, next) => {
  try {
    const promotions = await getActivePublicPromotions();
    res.json({
      success: true,
      data: promotions,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: List all promotions
 * GET /api/promotions
 */
export const getAllPromotionsAdmin = async (req, res, next) => {
  try {
    const promotions = await listPromotions();
    res.json({
      success: true,
      data: promotions,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Create a promotion
 * POST /api/promotions
 */
export const createPromotionAdmin = async (req, res, next) => {
  try {
    const promotion = await createPromotion(req.body, req.user?.id);
    res.status(201).json({
      success: true,
      message: "Promotion created successfully",
      data: promotion,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Get promotion details, prices, analytics, and rewards
 * GET /api/promotions/:id
 */
export const getPromotionByIdAdmin = async (req, res, next) => {
  try {
    const promotion = await getPromotionDetails(req.params.id);
    res.json({
      success: true,
      data: promotion,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Update a promotion
 * PUT /api/promotions/:id
 */
export const updatePromotionAdmin = async (req, res, next) => {
  try {
    const promotion = await updatePromotion(req.params.id, req.body);
    res.json({
      success: true,
      message: "Promotion updated successfully",
      data: promotion,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Toggle promotion active status
 * PATCH /api/promotions/:id/toggle
 */
export const togglePromotionAdmin = async (req, res, next) => {
  try {
    const desired =
      req.body && req.body.isActive !== undefined ? req.body.isActive : null;
    const promotion = await togglePromotion(req.params.id, desired);
    res.json({
      success: true,
      message: promotion.isActive
        ? "Promotion activated"
        : "Promotion paused",
      data: promotion,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Delete a promotion
 * DELETE /api/promotions/:id
 */
export const deletePromotionAdmin = async (req, res, next) => {
  try {
    const result = await deletePromotion(req.params.id);
    res.json({
      success: true,
      message: "Promotion deleted",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Bulk save promo bundle prices
 * PUT /api/promotions/:id/prices
 */
export const bulkSetPricesAdmin = async (req, res, next) => {
  try {
    const result = await bulkSetPromotionPrices(
      req.params.id,
      req.body?.prices || [],
    );
    res.json({
      success: true,
      message: "Promo bundle prices saved",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Get live qualifiers for a reward campaign
 * GET /api/promotions/:id/qualifiers
 */
export const getQualifiersAdmin = async (req, res, next) => {
  try {
    const data = await getPromotionQualifiers(req.params.id);
    res.json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Draw raffle winners or generate milestone/leaderboard winners
 * POST /api/promotions/:id/draw
 */
export const drawWinnersAdmin = async (req, res, next) => {
  try {
    const result = await drawOrGenerateWinners(req.params.id, {
      count: req.body?.count,
    });
    res.status(201).json({
      success: true,
      message: `${result.createdCount} winner(s) selected`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Fulfill a winner reward via Hubnet, wallet credit, or manual mark
 * POST /api/promotions/:id/rewards/:rewardId/fulfill
 */
export const fulfillRewardAdmin = async (req, res, next) => {
  try {
    const result = await fulfillPromotionReward(
      req.params.id,
      req.params.rewardId,
      {
        manualMark: Boolean(req.body?.manualMark),
        recipientPhone: req.body?.recipientPhone || null,
      },
    );
    res.json({
      success: true,
      message: "Reward fulfilled successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Notify a winner via SMS and Web Push
 * POST /api/promotions/:id/rewards/:rewardId/notify
 */
export const notifyWinnerAdmin = async (req, res, next) => {
  try {
    const result = await notifyPromotionWinner(req.params.rewardId);
    res.json({
      success: true,
      message: "Winner notification sent",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Get count of customers currently eligible for promotion launch SMS
 * GET /api/promotions/sms-eligible-count
 */
export const getLaunchSmsEligibleCountAdmin = async (req, res, next) => {
  try {
    const summary = await getLaunchSmsEligibilitySummary();
    res.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Manually trigger launch SMS for an active customer promotion
 * POST /api/promotions/:id/send-launch-sms
 */
export const sendLaunchSmsAdmin = async (req, res, next) => {
  try {
    const result = await dispatchPromotionLaunchSms(req.params.id, {
      forceManual: true,
    });
    res.json({
      success: true,
      message: result.message || "Promotion launch SMS processed",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Cancel a pending/failed reward
 * PATCH /api/promotions/:id/rewards/:rewardId/cancel
 */
export const cancelRewardAdmin = async (req, res, next) => {
  try {
    const result = await cancelPromotionReward(
      req.params.id,
      req.params.rewardId,
    );
    res.json({
      success: true,
      message: "Reward cancelled",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
