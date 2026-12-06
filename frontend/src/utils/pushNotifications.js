import apiClient from "../api/client";

const FALLBACK_VAPID_PUBLIC_KEY =
  import.meta.env.VITE_VAPID_PUBLIC_KEY ||
  "BGKqzO89_s9F8qn9JVjChDq-OqZK4jSY-O8bnGqILGb3Pb8LaM1eSQhpWH0Ha5TTPG-9kwB65JE-KJazgEDlr4o";

let cachedServerVapidKey = null;

/**
 * Convert base64url VAPID public key to Uint8Array required by pushManager.subscribe()
 */
function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function uint8ArraysEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Detect iOS / iPadOS Safari running outside standalone Home Screen mode
 * (iOS only exposes Web Push inside Home Screen web apps).
 */
export const isIosWithoutStandalone = () => {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator.standalone === true;
  return !isStandalone;
};

/**
 * Check if push notifications are supported by the current browser
 */
export const isPushSupported = () => {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
};

/**
 * Get current browser notification permission state
 */
export const getNotificationPermissionState = () => {
  if (!isPushSupported()) return "unsupported";
  return Notification.permission;
};

/**
 * Fetch active VAPID public key from backend so browser and server never mismatch
 */
const resolveVapidPublicKey = async () => {
  if (cachedServerVapidKey) return cachedServerVapidKey;
  try {
    const res = await apiClient.get("/notifications/vapid-public-key");
    if (res?.data?.configured && res?.data?.publicKey) {
      cachedServerVapidKey = res.data.publicKey.trim();
      return cachedServerVapidKey;
    }
  } catch {
    // Fall back to configured frontend key if endpoint is unreachable
  }
  return FALLBACK_VAPID_PUBLIC_KEY;
};

/**
 * Register the background service worker sw.js
 */
export const registerServiceWorker = async () => {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    return registration;
  } catch (error) {
    console.error("Service Worker registration failed:", error);
    return null;
  }
};

/**
 * Prompt user for permission, create or reuse push subscription, and sync with backend
 */
export const subscribeUserToPush = async (phone = null, role = "customer") => {
  if (isIosWithoutStandalone()) {
    throw new Error(
      "On iPhone, tap Share then Add to Home Screen, open the installed app, and enable notifications there.",
    );
  }

  if (!isPushSupported()) {
    throw new Error("Push notifications are not supported in this browser.");
  }

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }
  if (permission !== "granted") {
    throw new Error("Notification permission denied by user");
  }

  await registerServiceWorker();
  const registration = await navigator.serviceWorker.ready;

  const vapidKey = await resolveVapidPublicKey();
  const applicationServerKey = urlBase64ToUint8Array(vapidKey);

  let subscription = await registration.pushManager.getSubscription();

  if (subscription) {
    const existingKey = subscription.options?.applicationServerKey
      ? new Uint8Array(subscription.options.applicationServerKey)
      : null;

    if (existingKey && !uint8ArraysEqual(existingKey, applicationServerKey)) {
      await subscription.unsubscribe();
      subscription = null;
    }
  }

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  }

  const serialized =
    typeof subscription.toJSON === "function"
      ? subscription.toJSON()
      : subscription;

  const response = await apiClient.post("/notifications/subscribe", {
    subscription: serialized,
    phone,
    role,
  });

  return response;
};

/**
 * Send a test push notification to the signed-in user's registered devices
 */
export const sendTestPushNotification = async () => {
  return apiClient.post("/notifications/test");
};
