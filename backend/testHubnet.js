import "dotenv/config";
import {
  checkBalance,
  getTransactionStatus,
  initiateDataTransaction,
  getBaseUrl,
  getHubnetMode,
} from "./src/services/hubnetService.js";

const args = process.argv.slice(2);
const statusArg = args.find((a) => a.startsWith("--status="));
const shouldPurchase = args.includes("--purchase");

(async () => {
  console.log("Hubnet mode:", getHubnetMode());
  console.log("Hubnet base URL:", getBaseUrl());

  console.log("\n=== CHECKING BALANCE ===");
  try {
    const balance = await checkBalance();
    console.log("BALANCE RESPONSE:", balance);
  } catch (error) {
    console.error("BALANCE ERROR:", error.message);
  }

  if (statusArg) {
    const ref = statusArg.split("=")[1];
    console.log(`\n=== CHECKING TRANSACTION STATUS (${ref}) ===`);
    try {
      const status = await getTransactionStatus(ref);
      console.log("STATUS RESPONSE:", status);
    } catch (error) {
      console.error("STATUS ERROR:", error.message);
    }
  }

  if (shouldPurchase) {
    console.log("\n=== INITIATING DATA PURCHASE ===");
    try {
      const result = await initiateDataTransaction({
        phone: process.env.HUBNET_TEST_PHONE || "0598767501",
        network: "MTN",
        volume: "1GB",
        reference: `TEST-${Date.now()}`,
      });
      console.log("TRANSACTION RESPONSE:", result);
    } catch (error) {
      console.error("TRANSACTION ERROR:", error.message);
    }
  } else {
    console.log(
      "\nTip: pass --status=<reference> to check a transaction, or --purchase to run a test data order.",
    );
  }
})();
