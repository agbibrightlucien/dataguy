import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeHubnetDeliveryStatus,
  isHubnetFailurePayload,
  isHubnetNotFoundResponse,
  validateHubnetPurchaseAcceptance,
} from "../services/hubnetService.js";
import { evaluateMtnVerificationForOrder } from "../services/mtnVerificationService.js";

test("validateHubnetPurchaseAcceptance rejects silent HTTP 200 rejections and missing IDs", () => {
  // Insufficient balance returned with HTTP 200 + status_code 402
  const lowBalance402 = validateHubnetPurchaseAcceptance(200, {
    status_code: 402,
    message: "Insufficient wallet balance",
  });
  assert.equal(lowBalance402.accepted, false);

  // Nested failed status inside HTTP 200
  const nestedFailed = validateHubnetPurchaseAcceptance(200, {
    status: "success",
    data: {
      status: "failed",
      message: "Insufficient balance",
    },
  });
  assert.equal(nestedFailed.accepted, false);

  // Rejection message with no transaction ID on HTTP 200
  const messageOnlyRejection = validateHubnetPurchaseAcceptance(200, {
    message: "Insufficient balance to complete order",
  });
  assert.equal(messageOnlyRejection.accepted, false);

  // Legacy error code inside HTTP 200
  const legacyCode = validateHubnetPurchaseAcceptance(200, {
    code: "1002",
    message: "Invalid data volume",
  });
  assert.equal(legacyCode.accepted, false);

  // Empty or ambiguous HTTP 200 response with no transaction ID and no success flag
  const emptyOk = validateHubnetPurchaseAcceptance(200, {
    message: "Request received",
  });
  assert.equal(emptyOk.accepted, false);
  assert.equal(emptyOk.isAmbiguous, true);
});

test("validateHubnetPurchaseAcceptance accepts genuine Hubnet purchase responses", () => {
  const withTxId = validateHubnetPurchaseAcceptance(200, {
    status: "success",
    code: "0000",
    transaction_id: "HBN-TX-998877",
    reference: "order-ref-123456",
  });
  assert.equal(withTxId.accepted, true);
  assert.equal(withTxId.transactionId, "HBN-TX-998877");

  const withBatchId = validateHubnetPurchaseAcceptance(201, {
    status: true,
    batch_id: "BATCH-554433",
    payment_id: "PAY-1122",
  });
  assert.equal(withBatchId.accepted, true);
  assert.equal(withBatchId.transactionId, "BATCH-554433");
  assert.equal(withBatchId.paymentId, "PAY-1122");

  const nestedTxId = validateHubnetPurchaseAcceptance(200, {
    event: "charge.success",
    data: {
      status: "success",
      transaction_id: "NESTED-TX-1",
    },
  });
  assert.equal(nestedTxId.accepted, true);
  assert.equal(nestedTxId.transactionId, "NESTED-TX-1");
});

test("isHubnetFailurePayload does not break valid status-check payloads reporting a failed delivery", () => {
  const failedDeliveryLookup = {
    status: "success",
    data: {
      reference: "abc1234567890",
      delivery_status: "failed",
      message: "Recipient network rejected bundle",
    },
  };
  assert.equal(isHubnetFailurePayload(failedDeliveryLookup), false);
  assert.equal(
    normalizeHubnetDeliveryStatus(failedDeliveryLookup.data.delivery_status),
    "failed",
  );

  // Still catches API-level errors
  assert.equal(
    isHubnetFailurePayload({ status: false, message: "Unauthorized" }),
    true,
  );
  assert.equal(
    isHubnetFailurePayload({ status_code: 402, message: "Low balance" }),
    true,
  );
  assert.equal(
    isHubnetFailurePayload({ error: "Service unavailable" }),
    true,
  );
  assert.equal(
    isHubnetFailurePayload({ errors: ["Invalid phone"] }),
    true,
  );
});

test("isHubnetNotFoundResponse detects both HTTP 404 and HTTP 200/400 not-found JSON bodies", () => {
  assert.equal(isHubnetNotFoundResponse(404, { message: "Not found" }), true);
  assert.equal(
    isHubnetNotFoundResponse(200, {
      status: false,
      message: "Transaction not found",
    }),
    true,
  );
  assert.equal(
    isHubnetNotFoundResponse(400, {
      status: "error",
      message: "Reference does not exist",
    }),
    true,
  );
  assert.equal(
    isHubnetNotFoundResponse(200, {
      status_code: 404,
      message: "No record",
    }),
    true,
  );
  assert.equal(
    isHubnetNotFoundResponse(200, {
      status: "success",
      data: { delivery_status: "processing", reference: "abc123456" },
    }),
    false,
  );
});

test("evaluateMtnVerificationForOrder rejects unverified, invalid, and queued MTN numbers", () => {
  const verified = evaluateMtnVerificationForOrder({
    number: "0241234567",
    status: "verified",
    verified: true,
  });
  assert.equal(verified.allowed, true);

  const unverified = evaluateMtnVerificationForOrder({
    number: "0241234567",
    status: "unverified",
    verified: false,
  });
  assert.equal(unverified.allowed, false);
  assert.match(unverified.message, /not verified/i);

  const invalid = evaluateMtnVerificationForOrder({
    number: "0241234567",
    status: "invalid",
    verified: false,
  });
  assert.equal(invalid.allowed, false);
  assert.match(invalid.message, /not verified/i);

  const queued = evaluateMtnVerificationForOrder({
    number: "0241234567",
    status: "queued",
    verified: false,
  });
  assert.equal(queued.allowed, false);
  assert.match(queued.message, /not verified/i);
});
