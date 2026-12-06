import { useEffect, useState } from "react";
import { Smartphone, Share, PlusSquare, Download, X } from "lucide-react";
import Button from "./Button";
import Modal from "./Modal";
import {
  isStandaloneApp,
  getPlatformInfo,
  getDeferredInstallPrompt,
  subscribeInstallPrompt,
  triggerNativeInstall,
  updateDynamicManifest,
} from "../../utils/pwaInstall";
import toast from "react-hot-toast";

const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function isDismissedRecently(storageKey) {
  try {
    const raw = localStorage.getItem(`dataguy_a2hs_${storageKey}`);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

export default function AddToHomeScreenPrompt({
  storageKey = "default",
  startPath = "/",
  appName = "DataGuy",
  shortName = "DataGuy",
  title = "Add DataGuy to your Home Screen",
  description = "Open this page in one tap and receive instant notifications.",
  allowDismiss = true,
  className = "",
}) {
  const [standalone, setStandalone] = useState(() => isStandaloneApp());
  const [dismissed, setDismissed] = useState(() =>
    allowDismiss ? isDismissedRecently(storageKey) : false,
  );
  const [nativePrompt, setNativePrompt] = useState(() =>
    getDeferredInstallPrompt(),
  );
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [installing, setInstalling] = useState(false);

  const platform = getPlatformInfo();

  useEffect(() => {
    updateDynamicManifest({
      startPath,
      name: appName,
      shortName,
    });
  }, [startPath, appName, shortName]);

  useEffect(() => {
    const unsubscribe = subscribeInstallPrompt((prompt) => {
      setNativePrompt(prompt);
      if (!prompt && isStandaloneApp()) {
        setStandalone(true);
      }
    });
    return unsubscribe;
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(`dataguy_a2hs_${storageKey}`, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (nativePrompt) {
      setInstalling(true);
      try {
        const result = await triggerNativeInstall();
        if (result?.outcome === "accepted") {
          toast.success("App added to your Home Screen");
          setStandalone(true);
        }
      } catch {
        setShowGuideModal(true);
      } finally {
        setInstalling(false);
      }
      return;
    }

    setShowGuideModal(true);
  };

  if (standalone || dismissed) return null;

  return (
    <>
      <div
        className={`bg-white rounded-[16px] px-4 sm:px-5 py-3.5 lusion-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#F0F1FA] text-black flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-black leading-snug">
              {title}
            </p>
            <p className="text-xs text-[#686E7E] mt-0.5 leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <Button
            variant="primary"
            size="sm"
            onClick={handleInstallClick}
            disabled={installing}
          >
            <Download className="w-3.5 h-3.5" />
            {installing
              ? "Installing..."
              : nativePrompt
              ? "Install App"
              : "Add to Home Screen"}
          </Button>
          {allowDismiss && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install suggestion"
              className="p-2 rounded-full text-[#686E7E] hover:bg-[#F0F1FA] hover:text-black transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <Modal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
        title="Add to Home Screen"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#686E7E] leading-relaxed">
            Adding this page to your Home Screen lets you open{" "}
            <span className="font-medium text-black">{appName}</span> directly in
            one tap and enables push notifications on your device.
          </p>

          {platform.isIos ? (
            <ol className="space-y-3 text-sm text-black">
              {platform.isIosChrome && (
                <li className="p-3 bg-[#FFF7E6] rounded-xl text-xs text-[#92400E]">
                  For push notifications on iPhone, open this exact link in{" "}
                  <strong>Safari</strong> first before adding to your Home Screen.
                </li>
              )}
              <li className="flex items-start gap-3 p-3 bg-[#F0F1FA] rounded-xl">
                <Share className="w-4 h-4 text-black shrink-0 mt-0.5" />
                <span>
                  Tap the <strong>Share</strong> icon in your browser toolbar.
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 bg-[#F0F1FA] rounded-xl">
                <PlusSquare className="w-4 h-4 text-black shrink-0 mt-0.5" />
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 bg-[#F0F1FA] rounded-xl">
                <Smartphone className="w-4 h-4 text-black shrink-0 mt-0.5" />
                <span>
                  Tap <strong>Add</strong>, then open{" "}
                  <strong>{shortName}</strong> from your Home Screen to turn on
                  notifications.
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-3 text-sm text-black">
              <li className="flex items-start gap-3 p-3 bg-[#F0F1FA] rounded-xl">
                <Smartphone className="w-4 h-4 text-black shrink-0 mt-0.5" />
                <span>
                  Open your browser menu (the three dots or install icon in the
                  address bar).
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 bg-[#F0F1FA] rounded-xl">
                <PlusSquare className="w-4 h-4 text-black shrink-0 mt-0.5" />
                <span>
                  Choose <strong>Install app</strong> or{" "}
                  <strong>Add to Home screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 bg-[#F0F1FA] rounded-xl">
                <Download className="w-4 h-4 text-black shrink-0 mt-0.5" />
                <span>
                  Confirm to save a shortcut directly to{" "}
                  <span className="font-mono text-xs">{startPath}</span>.
                </span>
              </li>
            </ol>
          )}

          <div className="pt-2">
            <Button
              variant="primary"
              className="w-full"
              onClick={() => setShowGuideModal(false)}
            >
              Got it
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
