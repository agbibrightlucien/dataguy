let deferredPrompt = null;
let listenerInitialized = false;
const subscribers = new Set();

const notifySubscribers = () => {
  subscribers.forEach((cb) => {
    try {
      cb(deferredPrompt);
    } catch {
      // Ignore subscriber errors
    }
  });
};

/**
 * Initialize global beforeinstallprompt / appinstalled listeners once on startup
 * so Chrome/Edge install events are never missed before components mount.
 */
export const initPwaInstallListener = () => {
  if (typeof window === "undefined" || listenerInitialized) return;
  listenerInitialized = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    notifySubscribers();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notifySubscribers();
  });
};

export const getDeferredInstallPrompt = () => deferredPrompt;

export const subscribeInstallPrompt = (callback) => {
  subscribers.add(callback);
  return () => subscribers.delete(callback);
};

export const triggerNativeInstall = async () => {
  if (!deferredPrompt) return { outcome: "unavailable" };
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  notifySubscribers();

  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  return choice || { outcome: "dismissed" };
};

export const isStandaloneApp = () => {
  if (typeof window === "undefined") return false;
  return Boolean(
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator.standalone === true,
  );
};

export const getPlatformInfo = () => {
  if (typeof navigator === "undefined") {
    return {
      isIos: false,
      isIosSafari: false,
      isIosChrome: false,
      isAndroid: false,
      isMobile: false,
    };
  }
  const ua = navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isIosChrome = isIos && /CriOS/i.test(ua);
  const isIosFirefox = isIos && /FxiOS/i.test(ua);
  const isIosEdge = isIos && /EdgiOS/i.test(ua);
  const isIosSafari = isIos && !isIosChrome && !isIosFirefox && !isIosEdge;
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIos || isAndroid;

  return {
    isIos,
    isIosSafari,
    isIosChrome,
    isAndroid,
    isMobile,
  };
};

/**
 * Update the Home Screen shortcut title metadata while keeping the static
 * /manifest.webmanifest (which intentionally omits start_url so both iOS Safari
 * and Android Chrome save the exact current page URL, such as /buy/:code,
 * /dashboard, or /admin).
 */
export const updateDynamicManifest = ({
  name = "DataGuy",
  shortName = "DataGuy",
}) => {
  if (typeof document === "undefined") return;

  const trimmedShortName = String(shortName || name || "DataGuy")
    .trim()
    .slice(0, 16);

  let appleTitle = document.querySelector(
    'meta[name="apple-mobile-web-app-title"]',
  );
  if (!appleTitle) {
    appleTitle = document.createElement("meta");
    appleTitle.name = "apple-mobile-web-app-title";
    document.head.appendChild(appleTitle);
  }
  appleTitle.content = trimmedShortName;

  if (name) {
    document.title = String(name).trim();
  }
};
