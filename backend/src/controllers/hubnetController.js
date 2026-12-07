import { getPrisma } from "../config/database.js";
import { AppError, asyncHandler } from "../middlewares/errorHandler.js";
import { logger } from "../utils/logger.js";
import { incrementCustomerSuccessfulOrders } from "../services/customerService.js";
import {
  mapNetworkToHubnet,
  extractVolumeInMB,
  formatHubnetReference,
  normalizeHubnetDeliveryStatus,
  getTransactionStatus as hubnetGetTransactionStatus,
} from "../services/hubnetService.js";
import { checkAndPersistMtnVerification } from "../services/mtnVerificationService.js";

const ORDER_INCLUDE = {
  bundle: true,
  seller: {
    select: {
      id: true,
      name: true,
      phone: true,
    },
  },
};

/**
 * Safely locate an order from a Hubnet webhook reference / transaction_id
 * without allowing short arbitrary startsWith prefix queries.
 */
const findOrderForHubnetWebhook = async (prisma, reference, transactionId) => {
  const cleanRef = typeof reference === "string" ? reference.trim() : "";
  const cleanTxId =
    typeof transactionId === "string" ? transactionId.trim() : "";

  if (cleanRef) {
    // 1. Exact order ID match
    const exactOrder = await prisma.order.findUnique({
      where: { id: cleanRef },
      include: ORDER_INCLUDE,
    });
    if (exactOrder) return exactOrder;
  }

  if (cleanTxId) {
    // 2. Exact providerOrderId match
    const byTxId = await prisma.order.findFirst({
      where: { providerOrderId: cleanTxId },
      include: ORDER_INCLUDE,
    });
    if (byTxId) return byTxId;
  }

  // 3. Safe truncated-reference prefix match (our Hubnet reference is 23 chars)
  if (cleanRef.length >= 20) {
    const byTruncatedRef = await prisma.order.findFirst({
      where: {
        id: { startsWith: cleanRef },
        deliveryProvider: "hubnet",
      },
      include: ORDER_INCLUDE,
    });
    if (byTruncatedRef) return byTruncatedRef;
  }

  return null;
};

/**
 * Hubnet webhook handler - receives delivery status updates from Hubnet
 * Verifies payload integrity and cross-checks live status with Hubnet API
 * before transitioning order status.
 */
export const hubnetWebhook = async (req, res) => {
  const prisma = getPrisma();

  try {
    logger.info("Hubnet webhook received", { body: req.body });

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const webhookData =
      body.data && typeof body.data === "object" ? body.data : body;

    const reference =
      webhookData.reference || body.reference || body.batch_id || null;
    const transaction_id =
      webhookData.transaction_id ||
      webhookData.tracking_id ||
      body.transaction_id ||
      body.batch_id ||
      null;
    const phone =
      webhookData.msisdn ||
      webhookData.phone ||
      webhookData.number ||
      body.phone ||
      null;
    const volume = webhookData.volume || body.volume || null;
    const network = webhookData.network || body.network || null;
    const timestamp = webhookData.timestamp || body.timestamp || null;

    const status =
      webhookData.delivery_status ||
      webhookData.status ||
      body.delivery_status ||
      body.status ||
      null;
    const message = webhookData.message || body.message || null;
    const event = body.event || null;

    logger.info("Parsed Hubnet webhook data", {
      event,
      reference,
      transaction_id,
      status,
      phone,
      volume,
      network,
    });

    if (!reference && !transaction_id) {
      logger.error("Hubnet webhook missing reference and transaction_id", {
        body,
      });
      return res.status(400).json({
        success: false,
        message: "Missing reference or transaction_id",
      });
    }

    const order = await findOrderForHubnetWebhook(
      prisma,
      reference,
      transaction_id,
    );

    if (!order) {
      logger.error("Order not found for Hubnet webhook", {
        reference,
        transaction_id,
      });
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    logger.info("Order found for Hubnet webhook", {
      orderId: order.id,
      currentStatus: order.status,
      webhookStatus: status,
    });

    // Idempotency & state-machine guard
    if (order.status === "completed") {
      logger.info("Hubnet webhook ignored - order already completed", {
        orderId: order.id,
      });
      return res.status(200).json({
        success: true,
        message: "Order already completed",
        orderId: order.id,
        status: order.status,
      });
    }

    if (order.deliveryProvider && order.deliveryProvider !== "hubnet") {
      logger.warn("Hubnet webhook rejected - order belongs to another provider", {
        orderId: order.id,
        deliveryProvider: order.deliveryProvider,
      });
      return res.status(400).json({
        success: false,
        message: `Order is assigned to '${order.deliveryProvider}', not Hubnet`,
      });
    }

    if (order.status === "pending" || order.status === "cancelled") {
      logger.warn("Hubnet webhook rejected - invalid order state", {
        orderId: order.id,
        currentStatus: order.status,
      });
      return res.status(400).json({
        success: false,
        message: `Cannot apply delivery webhook to order in '${order.status}' state`,
      });
    }

    // Verify payload details against local order
    const verificationErrors = [];

    if (phone && order.customerPhone !== String(phone).replace(/[\s-]/g, "")) {
      verificationErrors.push(
        `Phone mismatch: expected ${order.customerPhone}, got ${phone}`,
      );
    }

    if (volume) {
      try {
        const expectedVolume = extractVolumeInMB(order.bundle.volume);
        const receivedVolume = parseInt(volume, 10);
        const volumeDiff = Math.abs(expectedVolume - receivedVolume);
        const VOLUME_TOLERANCE_MB = 10;

        if (!Number.isNaN(receivedVolume) && volumeDiff > VOLUME_TOLERANCE_MB) {
          verificationErrors.push(
            `Volume mismatch: expected ${expectedVolume}MB, got ${receivedVolume}MB (diff: ${volumeDiff}MB)`,
          );
        }
      } catch {
        // Ignore volume parsing errors on unexpected bundle labels
      }
    }

    if (network) {
      try {
        const hubnetNetwork = mapNetworkToHubnet(order.bundle.network);
        if (hubnetNetwork !== String(network).toLowerCase()) {
          verificationErrors.push(
            `Network mismatch: expected ${hubnetNetwork}, got ${network}`,
          );
        }
      } catch {
        // Ignore unknown network labels
      }
    }

    if (verificationErrors.length > 0) {
      logger.warn("Hubnet webhook data verification warnings", {
        orderId: order.id,
        errors: verificationErrors,
      });
    }

    // Determine initial normalized status from webhook payload (safe against "unsuccessful")
    let resolvedStatus = normalizeHubnetDeliveryStatus(status);
    let verifiedViaHubnetApi = false;
    let liveStatusCheck = null;

    // Cross-verify incoming webhook server-to-server against Hubnet's live status API
    if (process.env.HUBNET_API_KEY) {
      try {
        const hubnetRef = formatHubnetReference(order.id);
        liveStatusCheck = await hubnetGetTransactionStatus(hubnetRef);

        if (liveStatusCheck.notFound) {
          logger.warn(
            "Rejected Hubnet webhook: transaction not found on Hubnet API",
            { orderId: order.id, hubnetRef },
          );
          return res.status(403).json({
            success: false,
            message: "Transaction could not be verified with Hubnet",
          });
        }

        if (
          liveStatusCheck.normalizedStatus === "completed" ||
          liveStatusCheck.normalizedStatus === "failed"
        ) {
          resolvedStatus = liveStatusCheck.normalizedStatus;
          verifiedViaHubnetApi = true;
        } else if (liveStatusCheck.normalizedStatus === "processing") {
          logger.info(
            "Hubnet live API reports transaction still processing; deferring update",
            {
              orderId: order.id,
              webhookStatus: status,
              liveStatus: liveStatusCheck.rawStatus,
            },
          );
          return res.status(200).json({
            success: true,
            message: "Order is still processing according to Hubnet",
            orderId: order.id,
            status: order.status,
          });
        }
      } catch (verifyError) {
        logger.warn(
          "Could not cross-verify Hubnet webhook via live API, falling back to payload validation",
          {
            orderId: order.id,
            error: verifyError.message,
          },
        );

        // Without live API verification, reject payloads that fail field checks
        if (verificationErrors.length > 0) {
          return res.status(400).json({
            success: false,
            message: "Webhook payload failed verification checks",
          });
        }
      }
    }

    let newStatus;
    let deliveryTime = null;

    if (resolvedStatus === "completed") {
      newStatus = "completed";
      deliveryTime = new Date();
      logger.success("Hubnet delivery successful", {
        orderId: order.id,
        status,
        verifiedViaHubnetApi,
      });
    } else if (resolvedStatus === "failed") {
      newStatus = "failed";
      logger.error("Hubnet delivery failed", {
        orderId: order.id,
        status,
        verifiedViaHubnetApi,
      });

      import("../services/smsService.js")
        .then(({ notifyAdminOfFailedOrder }) => {
          notifyAdminOfFailedOrder(
            order.id,
            "Hubnet Webhook",
            message || status || "Failed",
          );
        })
        .catch((err) => logger.error("Failed to load smsService", err));
    } else {
      logger.info("Non-terminal or unrecognized Hubnet status received", {
        orderId: order.id,
        status,
        resolvedStatus,
      });
      return res.status(200).json({
        success: true,
        message: "Webhook received; order remains in current status",
        orderId: order.id,
        status: order.status,
      });
    }

    const updateData = {
      status: newStatus,
      providerResponse: JSON.stringify({
        provider: "hubnet",
        webhookReceived: true,
        verifiedViaHubnetApi,
        webhookTimestamp: new Date().toISOString(),
        status,
        liveStatus: liveStatusCheck?.rawStatus || null,
        message,
        transaction_id: transaction_id || liveStatusCheck?.trackingId || null,
        reference: formatHubnetReference(order.id),
        phone,
        volume,
        network,
        timestamp,
        previousStatus: order.status,
      }),
    };

    if (deliveryTime) {
      updateData.completedAt = deliveryTime;
    }

    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: updateData,
      include: ORDER_INCLUDE,
    });

    if (newStatus === "completed" && order.status !== "completed") {
      await incrementCustomerSuccessfulOrders({
        customerPhone: updatedOrder.customerPhone,
        customerName: updatedOrder.customerName,
      });

      import("../services/pushNotificationService.js")
        .then(({ notifyOrderDeliveredPush }) =>
          notifyOrderDeliveredPush(updatedOrder),
        )
        .catch((err) =>
          logger.error("Failed to send delivery push notification", {
            orderId: updatedOrder.id,
            error: err.message,
          }),
        );
    }

    logger.success("Order status updated from Hubnet webhook", {
      orderId: updatedOrder.id,
      previousStatus: order.status,
      newStatus: updatedOrder.status,
      verifiedViaHubnetApi,
      deliveryTime: deliveryTime?.toISOString(),
    });

    return res.status(200).json({
      success: true,
      message: "Webhook processed successfully",
      orderId: updatedOrder.id,
      status: updatedOrder.status,
    });
  } catch (error) {
    logger.error("Error processing Hubnet webhook", {
      error: error.message,
      stack: error.stack,
    });

    return res.status(200).json({
      success: false,
      message: "Webhook processing failed",
      error: error.message,
    });
  }
};

/**
 * Admin endpoint to inspect local order + live Hubnet delivery status
 * GET /api/hubnet/status/:orderId?live=true&sync=false
 */
export const checkDeliveryStatus = asyncHandler(async (req, res) => {
  const prisma = getPrisma();
  const { orderId } = req.params;
  const checkLive = req.query.live !== "false";
  const shouldSync = req.query.sync === "true";

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: ORDER_INCLUDE,
  });

  if (!order) {
    throw new AppError("Order not found", 404);
  }

  let hubnetData = null;
  if (order.providerResponse) {
    try {
      hubnetData = JSON.parse(order.providerResponse);
    } catch {
      // Ignore non-JSON stored responses
    }
  }

  let liveStatus = null;
  let liveError = null;
  let finalOrder = order;

  if (
    checkLive &&
    order.deliveryProvider === "hubnet" &&
    process.env.HUBNET_API_KEY
  ) {
    try {
      const hubnetRef = formatHubnetReference(order.id);
      liveStatus = await hubnetGetTransactionStatus(hubnetRef);

      const isStaleLock = Boolean(
        order.providerOrderId &&
          order.providerOrderId.startsWith("DELIV-LOCK-"),
      );
      const orderAgeMs =
        Date.now() - new Date(order.updatedAt || order.createdAt).getTime();

      if (
        shouldSync &&
        liveStatus.notFound &&
        (order.status === "processing" || isStaleLock) &&
        (isStaleLock || !order.providerOrderId || orderAgeMs >= 60 * 1000)
      ) {
        finalOrder = await prisma.order.update({
          where: { id: order.id },
          data: {
            status: "failed",
            providerOrderId: null,
            providerResponse: JSON.stringify({
              provider: "hubnet",
              resolvedBy: "admin_live_status_sync_not_found",
              syncedAt: new Date().toISOString(),
              reference: hubnetRef,
              previousStatus: order.status,
              previousProviderOrderId: order.providerOrderId,
              error:
                liveStatus.message ||
                "Transaction not found on Hubnet (order was never received by Hubnet)",
            }),
          },
          include: ORDER_INCLUDE,
        });
      } else if (
        shouldSync &&
        liveStatus.normalizedStatus === "processing" &&
        (order.status !== "processing" || isStaleLock)
      ) {
        finalOrder = await prisma.order.update({
          where: { id: order.id },
          data: {
            status: "processing",
            providerOrderId: liveStatus.trackingId || hubnetRef,
            providerResponse: JSON.stringify({
              provider: "hubnet",
              resolvedBy: "admin_live_status_sync",
              syncedAt: new Date().toISOString(),
              reference: hubnetRef,
              trackingId: liveStatus.trackingId,
              liveStatus: liveStatus.rawStatus,
              message: liveStatus.message,
            }),
          },
          include: ORDER_INCLUDE,
        });
      } else if (
        shouldSync &&
        (order.status === "processing" || isStaleLock) &&
        (liveStatus.normalizedStatus === "completed" ||
          liveStatus.normalizedStatus === "failed")
      ) {
        const updateData = {
          status: liveStatus.normalizedStatus,
          providerResponse: JSON.stringify({
            provider: "hubnet",
            resolvedBy: "admin_live_status_sync",
            syncedAt: new Date().toISOString(),
            reference: hubnetRef,
            trackingId: liveStatus.trackingId,
            liveStatus: liveStatus.rawStatus,
            message: liveStatus.message,
            ...(liveStatus.normalizedStatus === "failed"
              ? {
                  error:
                    liveStatus.message ||
                    liveStatus.rawStatus ||
                    "Delivery failed on Hubnet",
                }
              : {}),
          }),
        };

        if (liveStatus.normalizedStatus === "completed") {
          updateData.completedAt = new Date();
          if (liveStatus.trackingId || isStaleLock) {
            updateData.providerOrderId = liveStatus.trackingId || hubnetRef;
          }
        }

        finalOrder = await prisma.order.update({
          where: { id: order.id },
          data: updateData,
          include: ORDER_INCLUDE,
        });

        if (liveStatus.normalizedStatus === "completed") {
          await incrementCustomerSuccessfulOrders({
            customerPhone: finalOrder.customerPhone,
            customerName: finalOrder.customerName,
          });

          import("../services/pushNotificationService.js")
            .then(({ notifyOrderDeliveredPush }) =>
              notifyOrderDeliveredPush(finalOrder),
            )
            .catch((err) =>
              logger.error("Failed to send live-sync delivery push notification", {
                orderId: finalOrder.id,
                error: err.message,
              }),
            );
        }
      }
    } catch (err) {
      liveError = err.message;
      logger.warn("Live Hubnet status check failed during admin inspection", {
        orderId: order.id,
        error: err.message,
      });
    }
  }

  if (finalOrder !== order && finalOrder.providerResponse) {
    try {
      hubnetData = JSON.parse(finalOrder.providerResponse);
    } catch {
      // Ignore non-JSON stored responses
    }
  }

  res.status(200).json({
    success: true,
    order: {
      id: finalOrder.id,
      status: finalOrder.status,
      deliveryProvider: finalOrder.deliveryProvider,
      customerPhone: finalOrder.customerPhone,
      customerName: finalOrder.customerName,
      bundle: {
        network: finalOrder.bundle.network,
        volume: finalOrder.bundle.volume,
      },
      pricePaid: finalOrder.pricePaid,
      createdAt: finalOrder.createdAt,
      completedAt: finalOrder.completedAt,
      hubnetOrderId: finalOrder.providerOrderId,
      hubnetReference:
        finalOrder.deliveryProvider === "hubnet"
          ? formatHubnetReference(finalOrder.id)
          : null,
      hubnetData,
    },
    liveStatus,
    liveError,
  });
});

/**
 * Public checkout endpoint: verify whether an MTN number is a verified eTopup beneficiary
 * GET /api/hubnet/verify-mtn?number=0241234567
 */
export const verifyMtnNumberPublic = asyncHandler(async (req, res) => {
  const number = req.query.number || req.query.phone;
  if (!number) {
    throw new AppError("Phone number query parameter is required", 400);
  }

  const result = await checkAndPersistMtnVerification(String(number), {
    forceRefresh: false,
  });

  res.status(200).json(result);
});
