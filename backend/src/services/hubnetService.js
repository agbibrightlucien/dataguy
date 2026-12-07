import { AppError } from "../middlewares/errorHandler.js";
import { logger } from "../utils/logger.js";

const DEFAULT_HUBNET_ORIGIN = "https://hubnet.app";
const DEFAULT_REQUEST_TIMEOUT_MS = 15000;
const MAX_HUBNET_REFERENCE_LENGTH = 23;

/**
 * Get Hubnet API key - read at runtime to ensure dotenv has loaded
 */
const getApiKey = () => {
  const apiKey = process.env.HUBNET_API_KEY;
  if (!apiKey) {
    throw new AppError(
      "HUBNET_API_KEY is not set in environment variables",
      500,
    );
  }
  return apiKey;
};

/**
 * Get Hubnet mode ("live" or "test")
 */
export const getHubnetMode = () => {
  const mode = (process.env.HUBNET_MODE || "live").trim().toLowerCase();
  return mode === "test" ? "test" : "live";
};

/**
 * Get Hubnet transaction base URL - read at runtime.
 * Supports:
 * - New default: https://hubnet.app/{live|test}/api/context/business/transaction
 * - Optional HUBNET_ORIGIN + HUBNET_MODE
 * - Backwards-compatible HUBNET_BASE_URL (rewrites /live/ -> /test/ if HUBNET_MODE=test)
 */
export const getBaseUrl = () => {
  const mode = getHubnetMode();
  const configuredBaseUrl = process.env.HUBNET_BASE_URL?.trim();

  if (configuredBaseUrl) {
    const normalized = configuredBaseUrl.replace(/\/+$/, "");
    if (mode === "test" && normalized.includes("/live/")) {
      return normalized.replace("/live/", "/test/");
    }
    return normalized;
  }

  const origin = (
    process.env.HUBNET_ORIGIN?.trim() || DEFAULT_HUBNET_ORIGIN
  ).replace(/\/+$/, "");

  return `${origin}/${mode}/api/context/business/transaction`;
};

/**
 * Normalize a reference to the exact idempotency key sent to Hubnet.
 * Used consistently across purchase, webhook matching, and status checks.
 */
export const formatHubnetReference = (reference) => {
  if (!reference || typeof reference !== "string") {
    throw new AppError("Transaction reference is required", 400);
  }
  const cleaned = reference.trim();
  if (cleaned.length < 6) {
    throw new AppError(
      "Transaction reference must be at least 6 characters",
      400,
    );
  }
  return cleaned.substring(0, MAX_HUBNET_REFERENCE_LENGTH);
};

/**
 * Map internal network names to Hubnet endpoint slugs
 */
export const mapNetworkToHubnet = (network) => {
  const networkMap = {
    MTN: "mtn",
    AIRTELTIGO: "big-time",
    AT: "at",
    TELECEL: "telecel",
  };

  const hubnetNetwork = networkMap[network];
  if (!hubnetNetwork) {
    throw new AppError(`Unsupported network: ${network}`, 400);
  }

  return hubnetNetwork;
};

/**
 * Extract volume number from bundle volume string
 * E.g., "1GB" -> 1000, "500MB" -> 500, "2GB" -> 2000
 * Note: Hubnet uses decimal (1GB = 1000MB), not binary (1024MB)
 */
export const extractVolumeInMB = (volumeString) => {
  if (!volumeString || typeof volumeString !== "string") {
    throw new AppError(`Invalid volume format: ${volumeString}`, 400);
  }

  const match = volumeString.trim().match(/^(\d+(?:\.\d+)?)\s*(GB|MB)$/i);

  if (!match) {
    throw new AppError(`Invalid volume format: ${volumeString}`, 400);
  }

  const value = parseFloat(match[1]);
  const unit = match[2].toUpperCase();

  if (unit === "GB") {
    return Math.round(value * 1000);
  }
  return Math.round(value);
};

/**
 * Safely normalize any Hubnet status string into our internal delivery states.
 * Checks failure terms FIRST and uses exact/safe matching so "unsuccessful"
 * is never misclassified as "completed".
 *
 * @param {string|boolean|null|undefined} rawStatus
 * @returns {"completed"|"failed"|"processing"|"unknown"}
 */
export const normalizeHubnetDeliveryStatus = (rawStatus) => {
  if (rawStatus === null || rawStatus === undefined) {
    return "unknown";
  }

  const normalized = String(rawStatus).trim().toLowerCase();
  if (!normalized) {
    return "unknown";
  }

  const failedExact = new Set([
    "failed",
    "fail",
    "unsuccessful",
    "error",
    "cancelled",
    "canceled",
    "rejected",
    "refunded",
    "reversed",
    "declined",
    "charge.failed",
    "false",
  ]);
  if (
    failedExact.has(normalized) ||
    normalized.includes("unsuccessful") ||
    normalized.includes("fail") ||
    normalized.includes("cancel") ||
    normalized.includes("reject") ||
    normalized.includes("refund") ||
    normalized.includes("revers") ||
    normalized.includes("error")
  ) {
    return "failed";
  }

  const processingExact = new Set([
    "pending",
    "processing",
    "queued",
    "initiated",
    "submitted",
    "in_progress",
    "in progress",
    "ongoing",
  ]);
  if (processingExact.has(normalized)) {
    return "processing";
  }

  const completedExact = new Set([
    "success",
    "successful",
    "completed",
    "complete",
    "delivered",
    "done",
  ]);
  if (completedExact.has(normalized)) {
    return "completed";
  }

  return "unknown";
};

/**
 * Determine whether a Hubnet JSON payload explicitly indicates an API-level failure.
 * Kept distinct from transaction delivery_status="failed" inside status-check payloads.
 */
export const isHubnetFailurePayload = (data) => {
  if (!data || typeof data !== "object") {
    return true;
  }

  if (data.success === false || data.status === false) {
    return true;
  }

  if (data.event === "charge.failed") {
    return true;
  }

  const envelopeStatusCode = Number(data.status_code ?? data.statusCode);
  if (Number.isFinite(envelopeStatusCode) && envelopeStatusCode >= 400) {
    return true;
  }

  if (data.code === "1001" || data.code === "1002") {
    return true;
  }

  if (data.error && typeof data.error !== "boolean") {
    return true;
  }

  if (Array.isArray(data.errors) && data.errors.length > 0) {
    return true;
  }

  if (typeof data.status === "string") {
    if (normalizeHubnetDeliveryStatus(data.status) === "failed") {
      return true;
    }
  }

  if (
    data.data &&
    typeof data.data === "object" &&
    (data.data.status === false || data.data.success === false)
  ) {
    return true;
  }

  return false;
};

/**
 * Determine whether a Hubnet status-check response indicates the transaction
 * does not exist on Hubnet (HTTP 404 or a JSON "not found" error body).
 */
export const isHubnetNotFoundResponse = (httpStatus, data) => {
  if (httpStatus === 404) {
    return true;
  }

  const bodyStatusCode = Number(
    data?.status_code ?? data?.statusCode ?? data?.data?.status_code,
  );
  if (bodyStatusCode === 404) {
    return true;
  }

  const rawMsg = String(
    data?.message || data?.reason || data?.data?.message || "",
  )
    .trim()
    .toLowerCase();

  if (!rawMsg) {
    return false;
  }

  const hasNotFoundPhrase =
    rawMsg.includes("not found") ||
    rawMsg.includes("does not exist") ||
    rawMsg.includes("no transaction") ||
    rawMsg.includes("no record") ||
    rawMsg.includes("unknown reference");

  if (hasNotFoundPhrase && (httpStatus >= 400 || isHubnetFailurePayload(data))) {
    return true;
  }

  return false;
};

const PURCHASE_REJECTION_PHRASES = [
  "insufficient",
  "low balance",
  "not enough balance",
  "wallet balance",
  "invalid phone",
  "invalid number",
  "invalid volume",
  "invalid network",
  "unauthorized",
  "unauthenticated",
  "service unavailable",
  "disabled",
];

/**
 * Strictly validate whether a Hubnet purchase response proves Hubnet accepted
 * the transaction. Prevents silent HTTP 200 rejections or empty payloads from
 * marking local orders as "processing".
 */
export const validateHubnetPurchaseAcceptance = (httpStatus, data) => {
  if (httpStatus < 200 || httpStatus >= 300 || isHubnetFailurePayload(data)) {
    return {
      accepted: false,
      isAmbiguous: httpStatus >= 500,
      reason:
        data?.message ||
        data?.reason ||
        data?.data?.message ||
        "Failed to initiate Hubnet transaction",
    };
  }

  const nested =
    data.data && typeof data.data === "object" ? data.data : null;

  const nestedStatusCode = Number(nested?.status_code ?? nested?.statusCode);
  if (Number.isFinite(nestedStatusCode) && nestedStatusCode >= 400) {
    return {
      accepted: false,
      isAmbiguous: nestedStatusCode >= 500,
      reason:
        nested?.message ||
        data?.message ||
        `Hubnet rejected transaction (status ${nestedStatusCode})`,
    };
  }

  if (
    typeof nested?.status === "string" &&
    normalizeHubnetDeliveryStatus(nested.status) === "failed"
  ) {
    return {
      accepted: false,
      isAmbiguous: false,
      reason:
        nested?.message ||
        data?.message ||
        data?.reason ||
        `Hubnet returned failed status (${nested.status})`,
    };
  }

  if (
    typeof nested?.delivery_status === "string" &&
    normalizeHubnetDeliveryStatus(nested.delivery_status) === "failed"
  ) {
    return {
      accepted: false,
      isAmbiguous: false,
      reason:
        nested?.message ||
        data?.message ||
        `Hubnet delivery failed (${nested.delivery_status})`,
    };
  }

  const transactionId =
    data.transaction_id ||
    data.batch_id ||
    data.tracking_id ||
    nested?.transaction_id ||
    nested?.batch_id ||
    nested?.tracking_id ||
    null;

  const paymentId = data.payment_id || nested?.payment_id || null;

  const combinedMsg = String(
    data.reason || data.message || nested?.message || "",
  )
    .trim()
    .toLowerCase();

  if (
    !transactionId &&
    !paymentId &&
    combinedMsg &&
    PURCHASE_REJECTION_PHRASES.some((phrase) => combinedMsg.includes(phrase))
  ) {
    return {
      accepted: false,
      isAmbiguous: false,
      reason:
        data.message ||
        data.reason ||
        nested?.message ||
        "Hubnet rejected the transaction",
    };
  }

  const rawCode = data.code ?? nested?.code ?? null;
  const normalizedCode =
    rawCode !== null && rawCode !== undefined ? String(rawCode).trim() : null;
  const knownSuccessCodes = new Set(["0", "00", "000", "0000", "200", "201"]);
  if (
    normalizedCode &&
    !knownSuccessCodes.has(normalizedCode) &&
    !transactionId &&
    !paymentId
  ) {
    return {
      accepted: false,
      isAmbiguous: false,
      reason:
        data.message ||
        data.reason ||
        nested?.message ||
        `Hubnet rejected transaction with code ${normalizedCode}`,
    };
  }

  const statusStr = String(data.status ?? "").trim().toLowerCase();
  const nestedStatusStr = String(nested?.status ?? "").trim().toLowerCase();
  const hasExplicitSuccess =
    data.status === true ||
    data.success === true ||
    statusStr === "success" ||
    statusStr === "ok" ||
    nested?.status === true ||
    nested?.success === true ||
    nestedStatusStr === "success" ||
    nestedStatusStr === "ok" ||
    normalizedCode === "0000" ||
    data.event === "charge.success";

  if (!transactionId && !paymentId && !hasExplicitSuccess) {
    return {
      accepted: false,
      isAmbiguous: true,
      reason:
        data.message ||
        data.reason ||
        "Hubnet response did not confirm transaction acceptance (missing transaction ID and success status)",
    };
  }

  return {
    accepted: true,
    transactionId,
    paymentId,
    hasExplicitSuccess,
  };
};

/**
 * Build a rich AppError from a failed Hubnet HTTP/JSON response
 */
const buildHubnetApiError = (httpStatus, data, fallbackMessage) => {
  const rawMessage =
    data?.message ||
    data?.reason ||
    data?.data?.message ||
    fallbackMessage;
  const lowerMsg = String(rawMessage).toLowerCase();

  // Handle legacy Hubnet codes if returned
  if (data?.code === "1001") {
    const err = new AppError("Invalid network", 400);
    err.httpStatus = 400;
    err.hubnetCode = "1001";
    err.hubnetData = data;
    return err;
  }
  if (data?.code === "1002") {
    const err = new AppError("Invalid data volume", 400);
    err.httpStatus = 400;
    err.hubnetCode = "1002";
    err.hubnetData = data;
    return err;
  }

  let message = rawMessage;
  let statusCode = httpStatus >= 400 && httpStatus < 600 ? httpStatus : 502;

  if (
    data?.status_code === 402 ||
    lowerMsg.includes("insufficient") ||
    lowerMsg.includes("low balance")
  ) {
    message = rawMessage || "Insufficient Hubnet wallet balance";
    statusCode = 400;
  } else if (httpStatus === 401) {
    message = "Hubnet authentication failed — check HUBNET_API_KEY";
    statusCode = 502;
  } else if (httpStatus === 403) {
    message = rawMessage || "Hubnet feature disabled or origin not allowed";
    statusCode = 403;
  } else if (httpStatus === 404) {
    message = rawMessage || "Hubnet resource or transaction not found";
    statusCode = 404;
  } else if (httpStatus === 409) {
    message = rawMessage || "Duplicate Hubnet transaction reference";
    statusCode = 409;
  } else if (httpStatus === 429) {
    message = "Hubnet rate limit exceeded. Please retry shortly.";
    statusCode = 429;
  } else if (httpStatus >= 500) {
    message = rawMessage || "Temporary Hubnet server/provider error";
    statusCode = 503;
  }

  const err = new AppError(message, statusCode);
  err.httpStatus = httpStatus;
  err.hubnetCode = data?.code || data?.status_code || null;
  err.hubnetData = data;
  err.isDuplicate = httpStatus === 409;
  err.isRateLimited = httpStatus === 429;
  err.isInsufficientBalance =
    data?.status_code === 402 ||
    lowerMsg.includes("insufficient") ||
    lowerMsg.includes("low balance");
  err.isAmbiguous = httpStatus >= 500;
  return err;
};

/**
 * Low-level HTTP wrapper for Hubnet API with timeout and safe JSON parsing
 */
const hubnetRequest = async (path, options = {}) => {
  const { method = "GET", body = null, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS } = options;
  const baseUrl = getBaseUrl();
  const url = `${baseUrl}${path}`;

  const headers = {
    token: `Bearer ${getApiKey()}`,
    Accept: "application/json",
  };

  const fetchOptions = {
    method,
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  };

  if (body !== null && body !== undefined) {
    headers["Content-Type"] = "application/json";
    fetchOptions.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, fetchOptions);
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      const err = new AppError(
        `Hubnet API request timed out after ${timeoutMs}ms`,
        504,
      );
      err.isTimeout = true;
      err.isAmbiguous = true;
      throw err;
    }

    if (
      error.cause?.code === "ENOTFOUND" ||
      error.message?.includes("getaddrinfo ENOTFOUND")
    ) {
      const err = new AppError(
        `Cannot reach Hubnet API at ${baseUrl}. Please verify HUBNET_BASE_URL / HUBNET_ORIGIN (expected https://hubnet.app/live/api/context/business/transaction).`,
        503,
      );
      err.isNetworkError = true;
      err.isAmbiguous = true;
      throw err;
    }

    const err = new AppError(
      `Network error communicating with Hubnet API: ${error.message}`,
      503,
    );
    err.isNetworkError = true;
    err.isAmbiguous = true;
    throw err;
  }

  const rawText = await response.text();
  let data = null;

  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      logger.error("Hubnet returned non-JSON response", {
        url,
        httpStatus: response.status,
        preview: rawText.substring(0, 300),
      });
      const err = new AppError(
        `Hubnet returned invalid JSON (HTTP ${response.status})`,
        response.status >= 500 ? 503 : 502,
      );
      err.httpStatus = response.status;
      err.isAmbiguous = response.status >= 500;
      throw err;
    }
  }

  return { response, data, url };
};

/**
 * Check Hubnet wallet balance and sales counters
 * GET /live/api/context/business/transaction/check_balance
 */
export const checkBalance = async () => {
  try {
    const baseUrl = getBaseUrl();
    logger.info("Checking Hubnet wallet balance", {
      baseUrl,
      mode: getHubnetMode(),
    });

    const { response, data } = await hubnetRequest("/check_balance", {
      method: "GET",
    });

    const walletData = data?.data || {};
    const walletBalance = walletData.wallet_balance;

    logger.info("Hubnet balance API response", {
      httpStatus: response.status,
      status: data?.status,
      balance: walletBalance,
    });

    if (
      !response.ok ||
      isHubnetFailurePayload(data) ||
      (data?.status !== "success" && data?.status !== true)
    ) {
      logger.error("Hubnet balance check failed", {
        httpStatus: response.status,
        data,
      });
      throw buildHubnetApiError(
        response.status,
        data,
        "Failed to check Hubnet balance",
      );
    }

    logger.success("Hubnet balance retrieved", { balance: walletBalance });

    return {
      success: true,
      balance: walletBalance,
      currency: "GHS",
      lastTopUpDate: walletData.last_top_up_date ?? null,
      todaysSales: walletData["today's_sales"] ?? walletData.todays_sales ?? null,
      totalSales: walletData.total_sales ?? null,
      requestId: data.request_id ?? null,
      data,
    };
  } catch (error) {
    logger.error("Error checking Hubnet balance", {
      message: error.message,
      httpStatus: error.httpStatus,
    });

    throw error instanceof AppError
      ? error
      : new AppError("Failed to check Hubnet balance", 500);
  }
};

/**
 * Initiate Hubnet single data transaction
 * POST /live/api/context/business/transaction/{network}-new-transaction
 */
export const initiateDataTransaction = async (transactionData) => {
  const { phone, network, volume, reference, referrer, webhookUrl } =
    transactionData;

  try {
    const hubnetNetwork = mapNetworkToHubnet(network);
    const volumeInMB = extractVolumeInMB(volume);
    const formattedReference = formatHubnetReference(reference);

    // Format phone number (10 digits in Ghana national format, e.g. 0241234567)
    const formattedPhone = String(phone || "").replace(/[\s-]/g, "");
    if (formattedPhone.length !== 10 || !formattedPhone.startsWith("0")) {
      throw new AppError(
        "Phone number must be 10 digits in national format (e.g., 0241234567)",
        400,
      );
    }

    const payload = {
      phone: formattedPhone,
      volume: volumeInMB.toString(),
      reference: formattedReference,
    };

    if (referrer) {
      const formattedReferrer = String(referrer).replace(/[\s-]/g, "");
      if (
        formattedReferrer.length === 10 &&
        formattedReferrer.startsWith("0")
      ) {
        payload.referrer = formattedReferrer;
      }
    }

    if (webhookUrl) {
      payload.webhook = webhookUrl;
    }

    logger.info("Initiating Hubnet data transaction", {
      network: hubnetNetwork,
      phone: formattedPhone,
      volume: `${volumeInMB}MB`,
      reference: formattedReference,
      mode: getHubnetMode(),
      webhookUrl: payload.webhook || null,
    });

    const { response, data, url } = await hubnetRequest(
      `/${hubnetNetwork}-new-transaction`,
      {
        method: "POST",
        body: payload,
      },
    );

    logger.info("Hubnet API FULL response", {
      endpoint: url,
      httpStatus: response.status,
      rawResponse: JSON.stringify(data),
    });

    const acceptance = validateHubnetPurchaseAcceptance(response.status, data);

    if (!acceptance.accepted) {
      logger.error("Hubnet transaction failed or unconfirmed", {
        httpStatus: response.status,
        code: data?.code || data?.status_code,
        message: data?.message,
        reason: acceptance.reason,
        isAmbiguous: acceptance.isAmbiguous,
      });

      const apiErr = buildHubnetApiError(
        response.status,
        data,
        acceptance.reason,
      );
      if (acceptance.isAmbiguous) {
        apiErr.isAmbiguous = true;
      }
      throw apiErr;
    }

    const transactionId = acceptance.transactionId;
    const paymentId = acceptance.paymentId;

    logger.success("Hubnet transaction initiated", {
      transactionId,
      batchId: data.batch_id || null,
      paymentId,
      reference: data.reference || data.batch_id || formattedReference,
    });

    return {
      success: true,
      transactionId,
      batchId: data.batch_id || data.data?.batch_id || null,
      paymentId,
      reference: data.reference || data.batch_id || formattedReference,
      sentReference: formattedReference,
      status: data.data?.status ?? data.status,
      message: data.data?.message || data.message,
      code: data.data?.code || data.code || null,
      balance: data.balance ?? data.data?.current_balance ?? null,
      ipAddress: data.ip_address || null,
      rawResponse: data,
    };
  } catch (error) {
    logger.error("Error initiating Hubnet transaction", {
      message: error.message,
      httpStatus: error.httpStatus,
      isAmbiguous: error.isAmbiguous,
      isDuplicate: error.isDuplicate,
    });

    throw error instanceof AppError
      ? error
      : new AppError("Failed to initiate data transaction", 500);
  }
};

/**
 * Check live transaction status by reference
 * GET /live/api/context/business/transaction/check-transaction-status?reference=YOUR_REFERENCE
 */
export const getTransactionStatus = async (reference) => {
  const formattedReference = formatHubnetReference(reference);

  try {
    logger.info("Checking Hubnet live transaction status", {
      reference: formattedReference,
      mode: getHubnetMode(),
    });

    const { response, data } = await hubnetRequest(
      `/check-transaction-status?reference=${encodeURIComponent(formattedReference)}`,
      { method: "GET" },
    );

    if (isHubnetNotFoundResponse(response.status, data)) {
      return {
        success: false,
        notFound: true,
        reference: formattedReference,
        normalizedStatus: "unknown",
        rawStatus: null,
        message: data?.message || "Transaction not found on Hubnet",
        rawResponse: data,
      };
    }

    if (!response.ok || isHubnetFailurePayload(data)) {
      throw buildHubnetApiError(
        response.status,
        data,
        "Failed to check Hubnet transaction status",
      );
    }

    const tx = data?.data && typeof data.data === "object" ? data.data : data;
    const rawStatus =
      tx?.delivery_status ??
      tx?.transaction_status ??
      tx?.status ??
      data?.delivery_status ??
      data?.status ??
      null;

    const normalizedStatus = normalizeHubnetDeliveryStatus(rawStatus);
    const trackingId =
      tx?.tracking_id ||
      tx?.transaction_id ||
      tx?.batch_id ||
      data?.tracking_id ||
      data?.transaction_id ||
      null;

    return {
      success: true,
      notFound: false,
      reference: tx?.reference || data?.reference || formattedReference,
      trackingId,
      phone: tx?.phone || tx?.number || tx?.msisdn || null,
      amount: tx?.amount ?? null,
      volume: tx?.volume ?? null,
      dateTime: tx?.date_time || tx?.created_at || tx?.timestamp || null,
      rawStatus,
      normalizedStatus,
      message: tx?.message || data?.message || null,
      rawResponse: data,
    };
  } catch (error) {
    logger.error("Error getting Hubnet transaction status", {
      reference: formattedReference,
      message: error.message,
      httpStatus: error.httpStatus,
    });
    throw error instanceof AppError
      ? error
      : new AppError("Failed to get Hubnet transaction status", 500);
  }
};

/**
 * Normalize a Ghanaian phone number into 10-digit national format (0XXXXXXXXX).
 * Accepts 024..., 9-digit 24..., and 233... / +233... formats (matching Hubnet docs).
 */
export const normalizeGhanaPhone = (phone) => {
  if (!phone) {
    throw new AppError("Phone number is required", 400);
  }

  const digits = String(phone).replace(/\D/g, "");

  if (digits.length === 10 && digits.startsWith("0")) {
    return digits;
  }
  if (digits.length === 9 && !digits.startsWith("0")) {
    return `0${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("233")) {
    return `0${digits.slice(3)}`;
  }

  throw new AppError(
    "Invalid Ghana phone number. Use 10-digit format (e.g., 0241234567), 9-digit (241234567), or 233 format.",
    400,
  );
};

/**
 * Verify whether an MTN number is a verified eTopup beneficiary.
 * GET /live/api/context/business/transaction/mtn-verification?number=0241234567
 *
 * Hubnet returns status: "verified" | "unverified" | "queued" | "invalid".
 */
export const verifyMtnNumber = async (phone) => {
  const normalizedPhone = normalizeGhanaPhone(phone);

  try {
    logger.info("Verifying MTN number via Hubnet", {
      number: normalizedPhone,
      mode: getHubnetMode(),
    });

    const { response, data } = await hubnetRequest(
      `/mtn-verification?number=${encodeURIComponent(normalizedPhone)}`,
      { method: "GET" },
    );

    if (!response.ok || isHubnetFailurePayload(data)) {
      logger.error("Hubnet MTN verification failed", {
        httpStatus: response.status,
        number: normalizedPhone,
        data,
      });
      throw buildHubnetApiError(
        response.status,
        data,
        "Failed to verify MTN number with Hubnet",
      );
    }

    const resultData = data?.data && typeof data.data === "object" ? data.data : data;
    const rawStatus = String(
      resultData?.status || data?.verification_status || "unknown",
    )
      .trim()
      .toLowerCase();

    const allowedStatuses = new Set([
      "verified",
      "unverified",
      "queued",
      "invalid",
    ]);
    const status = allowedStatuses.has(rawStatus) ? rawStatus : "unknown";

    logger.info("Hubnet MTN verification result", {
      number: normalizedPhone,
      status,
    });

    return {
      success: true,
      number: resultData?.number || normalizedPhone,
      status,
      verified: status === "verified",
      requestId: data?.request_id ?? null,
      rawResponse: data,
    };
  } catch (error) {
    logger.error("Error verifying MTN number with Hubnet", {
      number: normalizedPhone,
      message: error.message,
      httpStatus: error.httpStatus,
    });

    throw error instanceof AppError
      ? error
      : new AppError("Failed to verify MTN number", 500);
  }
};

/**
 * List the 200 most recent refunded top-ups from Hubnet.
 * GET /live/api/context/business/transaction/refunds
 */
export const listRefunds = async () => {
  try {
    logger.info("Fetching Hubnet refunds list", { mode: getHubnetMode() });

    const { response, data } = await hubnetRequest("/refunds", {
      method: "GET",
    });

    if (!response.ok || isHubnetFailurePayload(data)) {
      logger.error("Hubnet list refunds failed", {
        httpStatus: response.status,
        data,
      });
      throw buildHubnetApiError(
        response.status,
        data,
        "Failed to fetch Hubnet refunds",
      );
    }

    const rawItems = Array.isArray(data)
      ? data
      : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.refunds)
          ? data.refunds
          : Array.isArray(data?.data?.refunds)
            ? data.data.refunds
            : [];

    const refunds = rawItems.map((item, idx) => {
      const amountNum = Number(item?.amount ?? item?.refund_amount ?? 0);
      const details =
        item?.details ||
        item?.description ||
        item?.reason ||
        item?.message ||
        "";
      const reference =
        item?.reference ||
        item?.batch_id ||
        item?.transaction_id ||
        item?.order_reference ||
        null;
      const rawPhone =
        item?.phone ||
        item?.number ||
        item?.msisdn ||
        item?.recipient ||
        null;

      // Extract a 10-digit Ghana phone number from details if phone field is omitted
      let phone = rawPhone ? String(rawPhone).replace(/[\s-]/g, "") : null;
      if (!phone && typeof details === "string") {
        const phoneMatch = details.match(/\b(0\d{9})\b/);
        if (phoneMatch) phone = phoneMatch[1];
      }

      return {
        id: String(item?.id || reference || `refund-${idx}`),
        reference,
        phone,
        amount: Number.isFinite(amountNum) ? amountNum : 0,
        volume: item?.volume ?? item?.bundle ?? null,
        status: item?.status || "refunded",
        details,
        date:
          item?.date ||
          item?.created_at ||
          item?.refunded_at ||
          item?.timestamp ||
          null,
        raw: item,
      };
    });

    logger.success("Hubnet refunds retrieved", { count: refunds.length });

    return {
      success: true,
      count: refunds.length,
      refunds,
      requestId: data?.request_id ?? null,
      rawResponse: data,
    };
  } catch (error) {
    logger.error("Error fetching Hubnet refunds", {
      message: error.message,
      httpStatus: error.httpStatus,
    });

    throw error instanceof AppError
      ? error
      : new AppError("Failed to fetch Hubnet refunds", 500);
  }
};
