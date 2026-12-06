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
 * Dynamically update <link rel="manifest"> and Apple title metadata so
 * Add to Home Screen / Install opens straight to the intended route
 * (e.g. /buy/:code for customers, /dashboard for agents, /admin for admins).
 */
export const updateDynamicManifest = ({
  startPath = "/",
  name = "DataGuy",
  shortName = "DataGuy",
  description = "Buy and sell MTN, Telecel, and AT mobile data bundles across Ghana.",
}) => {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const origin = window.location.origin;
  const cleanPath = startPath.startsWith("/") ? startPath : `/${startPath}`;
  const absoluteStartUrl = `${origin}${cleanPath}`;
  const absoluteIcon192 = `${origin}/icon-192.png`;
  const absoluteIcon512 = `${origin}/icon-512.png`;
  const trimmedShortName = String(shortName || name || "DataGuy")
    .trim()
    .slice(0, 16);

  const manifest = {
    id: absoluteStartUrl,
    name: String(name || "DataGuy").trim(),
    short_name: trimmedShortName,
    description,
    start_url: absoluteStartUrl,
    scope: `${origin}/`,
    display: "standalone",
    background_color: "#0B0C10",
    theme_color: "#F0F1FA",
    icons: [
      {
        src: absoluteIcon192,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: absoluteIcon192,
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: absoluteIcon512,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: absoluteIcon512,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };

  const dataUri = `data:application/manifest+json;charset=utf-8,${encodeURIComponent(
    JSON.stringify(manifest),
  )}`;

  let manifestLink = document.querySelector('link[rel="manifest"]');
  if (!manifestLink) {
    manifestLink = document.createElement("link");
    manifestLink.rel = "manifest";
    document.head.appendChild(manifestLink);
  }
  manifestLink.href = dataUri;

  let appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (!appleTitle) {
    appleTitle = document.createElement("meta");
    appleTitle.name = "apple-mobile-web-app-title";
    document.head.appendChild(appleTitle);
  }
  appleTitle.content = trimmedShortName;
};
