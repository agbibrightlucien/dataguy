import { useState, useMemo, useRef, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Phone,
  User,
  ShoppingCart,
  Loader2,
  AlertCircle,
  CheckCircle,
  ArrowLeft,
  Package,
  Lock,
  Store,
  Tag,
  Gift,
  Trophy,
  Clock,
} from "lucide-react";
import {
  Card,
  Button,
  Badge,
  PushNotificationPrompt,
  AddToHomeScreenPrompt,
  LusionPill,
  CarrierLogo,
} from "../../components/ui";
import { useSellerInfo, usePaymentLinkBundles, useCreateOrder } from "../../hooks";
import { formatCurrency } from "../../utils/formatters";
import { NETWORK_PHONE_PREFIXES } from "../../utils/constants";
import { paymentsApi } from "../../api/payments";
import toast from "react-hot-toast";
import {
  isPushSupported,
  getNotificationPermissionState,
  subscribeUserToPush,
} from "../../utils/pushNotifications";

const purchaseSchema = z.object({
  customerPhone: z
    .string()
    .min(1, "Phone number is required")
    .regex(
      /^0\d{9}$/,
      "Enter a valid 10-digit phone number (e.g., 0241234567)"
    ),
  customerName: z.string().optional(),
  paymentPhone: z
    .string()
    .optional()
    .refine(
      (val) => !val || val === "" || /^0\d{9}$/.test(val),
      "Enter a valid 10-digit payment phone number (e.g., 0201234567)"
    ),
  sameAsRecipientPhone: z.boolean().optional(),
});

const normalizePhone = (phone) => phone.trim().replace(/^\+233/, "0");

const getNetworkFromPhone = (phone) => {
  const normalized = normalizePhone(phone).replace(/\D/g, "");
  if (!normalized.startsWith("0") || normalized.length !== 10) return null;
  const prefix = normalized.slice(0, 3);
  for (const [network, prefixes] of Object.entries(NETWORK_PHONE_PREFIXES)) {
    if (prefixes.includes(prefix)) return network;
  }
  return null;
};

const getNetworkLabel = (network) => {
  if (network === "AIRTELTIGO") return "AT Big Time";
  if (network === "AT") return "AT iShare";
  if (network === "TELECEL") return "Telecel";
  return "MTN Ghana";
};

const getNetworkSubtitle = (network) => {
  if (network === "AIRTELTIGO") return "Big Time packages";
  if (network === "AT") return "iShare bundles";
  if (network === "TELECEL") return "Direct bundle";
  return "Non-expiry data";
};

const formatPromoVolume = (mb) => {
  const num = Number(mb || 0);
  if (num >= 1000) {
    const gb = num / 1000;
    return `${Number.isInteger(gb) ? gb : Number(gb.toFixed(2))}GB`;
  }
  return `${Math.round(num)}MB`;
};

const formatRemainingTime = (endsAt, nowMs) => {
  const diffMs = new Date(endsAt).getTime() - nowMs;
  if (diffMs <= 0) return "Ending soon";
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `Ends in ${days}d ${hours}h`;
  if (hours > 0) return `Ends in ${hours}h ${minutes}m`;
  return `Ends in ${Math.max(1, minutes)}m`;
};

const buildCustomerPromoCopy = (promo) => {
  if (promo.description) return promo.description;
  if (promo.type === "PRICE_OVERRIDE") {
    return "Special promotional prices are active on selected data bundles right now.";
  }

  const reqs = [];
  if (promo.minVolumeMb) {
    reqs.push(`buy ${formatPromoVolume(promo.minVolumeMb)}+`);
  }
  if (promo.minSpendGhs) {
    reqs.push(`spend GHS ${Number(promo.minSpendGhs).toFixed(2)}+`);
  }
  if (promo.minOrdersCount) {
    reqs.push(`place ${promo.minOrdersCount}+ orders`);
  }

  const prize = promo.rewardBundle
    ? `${promo.rewardBundle.network} ${promo.rewardBundle.volume} free data`
    : "a free data reward";

  if (promo.type === "RAFFLE_DRAW") {
    const winnerText = promo.maxWinners
      ? `${promo.maxWinners} lucky ${promo.maxWinners === 1 ? "winner" : "winners"}`
      : "lucky winners";
    return reqs.length > 0
      ? `${reqs.join(" and ")} during this period for a chance for ${winnerText} to win ${prize}.`
      : `Every completed purchase enters you for a chance to win ${prize}.`;
  }

  if (promo.type === "MILESTONE_REWARD") {
    return reqs.length > 0
      ? `Reach ${reqs.join(" and ")} during this period to earn ${prize}.`
      : `Complete qualifying purchases during this period to earn ${prize}.`;
  }

  return `Top buyers during this period win ${prize}.`;
};

export default function BuyPage() {
  const { code } = useParams();
  const [selectedBundle, setSelectedBundle] = useState(null);
  const [networkFilter, setNetworkFilter] = useState("");
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [moolreReference, setMoolreReference] = useState(null);
  const [otpCode, setOtpCode] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [paymentPhone, setPaymentPhone] = useState(null);
  const [paymentNetwork, setPaymentNetwork] = useState(null);
  const [pendingTotal, setPendingTotal] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const formRef = useRef(null);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const {
    data: sellerData,
    isLoading: sellerLoading,
    error: sellerError,
  } = useSellerInfo(code);

  const {
    data: bundlesData,
    isLoading: bundlesLoading,
    error: bundlesError,
  } = usePaymentLinkBundles(code);

  const createOrder = useCreateOrder();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      customerPhone: "",
      customerName: "",
      paymentPhone: "",
      sameAsRecipientPhone: true,
    },
  });

  const customerPhone = watch("customerPhone");
  const paymentPhoneInput = watch("paymentPhone");
  const sameAsRecipientPhone = watch("sameAsRecipientPhone");

  const effectivePaymentPhone = useMemo(() => {
    if (sameAsRecipientPhone || !paymentPhoneInput) {
      return normalizePhone(customerPhone || "");
    }
    return normalizePhone(paymentPhoneInput || "");
  }, [sameAsRecipientPhone, paymentPhoneInput, customerPhone]);

  const detectedPaymentNetwork = useMemo(
    () => getNetworkFromPhone(effectivePaymentPhone),
    [effectivePaymentPhone]
  );

  const [isValidatingName, setIsValidatingName] = useState(false);
  const [nameValidationSuccess, setNameValidationSuccess] = useState(null);

  // Hubnet MTN eTopup verification state
  const [isCheckingMtn, setIsCheckingMtn] = useState(false);
  const [mtnVerification, setMtnVerification] = useState(null);
  const [unverifiedModalOpen, setUnverifiedModalOpen] = useState(false);
  const [pendingSubmitData, setPendingSubmitData] = useState(null);
  const [submittingMtnCheck, setSubmittingMtnCheck] = useState(false);

  // Live MTN verification check with Hubnet
  useEffect(() => {
    const phone = normalizePhone(customerPhone || "");
    const detectedNetwork = getNetworkFromPhone(phone);

    if (
      selectedBundle?.network === "MTN" &&
      phone.match(/^0\d{9}$/) &&
      detectedNetwork === "MTN"
    ) {
      let active = true;
      const timer = setTimeout(async () => {
        setIsCheckingMtn(true);
        try {
          const res = await paymentsApi.verifyMtnNumber(phone);
          if (active && res?.success) {
            setMtnVerification({
              number: phone,
              status: res.status,
              verified: res.verified === true,
            });
          } else if (active) {
            setMtnVerification(null);
          }
        } catch (err) {
          if (active) {
            console.warn("MTN verification check skipped:", err?.message || err);
            setMtnVerification(null);
          }
        } finally {
          if (active) setIsCheckingMtn(false);
        }
      }, 350);

      return () => {
        active = false;
        clearTimeout(timer);
      };
    }

    setMtnVerification(null);
    setIsCheckingMtn(false);
  }, [customerPhone, selectedBundle]);

  // Recipient name lookup via Moolre
  useEffect(() => {
    const phone = normalizePhone(customerPhone || "");
    const detectedNetwork = getNetworkFromPhone(phone);

    if (selectedBundle && phone.match(/^0\d{9}$/)) {
      const isAirtelTigoMatch =
        (detectedNetwork === "AIRTELTIGO" || detectedNetwork === "AT") &&
        (selectedBundle.network === "AIRTELTIGO" ||
          selectedBundle.network === "AT");
      const isNetworkMatch =
        detectedNetwork === selectedBundle.network || isAirtelTigoMatch;

      if (isNetworkMatch) {
        let active = true;
        const performValidation = async () => {
          setIsValidatingName(true);
          setNameValidationSuccess(null);
          try {
            const res = await paymentsApi.validateRecipientName({
              accountNumber: phone,
              network: detectedNetwork,
            });
            if (active && res?.success && res?.data?.accountName) {
              setValue("customerName", res.data.accountName, {
                shouldValidate: true,
              });
              setNameValidationSuccess(res.data.accountName);
              toast.success(`Recipient verified: ${res.data.accountName}`);
            } else if (active) {
              setNameValidationSuccess(false);
            }
          } catch (err) {
            if (active) {
              console.error("Name validation error", err);
              setNameValidationSuccess(false);
            }
          } finally {
            if (active) setIsValidatingName(false);
          }
        };
        performValidation();
        return () => {
          active = false;
        };
      } else {
        setNameValidationSuccess(null);
      }
    } else {
      setNameValidationSuccess(null);
    }
  }, [customerPhone, selectedBundle, setValue]);

  const seller = sellerData?.seller;

  const bundles = useMemo(() => {
    const groupedBundles = bundlesData?.bundles || {};
    if (Array.isArray(groupedBundles)) return groupedBundles;
    return Object.values(bundlesData?.bundles || {}).flat();
  }, [bundlesData]);

  const settings = bundlesData?.settings;

  const customerPromotions = useMemo(() => {
    const list = bundlesData?.activePromotions || [];
    return list.filter(
      (p) => p.type === "PRICE_OVERRIDE" || p.targetAudience !== "agent",
    );
  }, [bundlesData]);

  const networks = useMemo(
    () => [...new Set(bundles.map((b) => b.network))],
    [bundles]
  );

  useEffect(() => {
    if (selectedBundle && formRef.current && window.innerWidth < 1024) {
      setTimeout(() => {
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }, [selectedBundle]);

  const { serviceFee, grandTotal } = useMemo(() => {
    if (!selectedBundle || !settings) return { serviceFee: 0, grandTotal: 0 };
    const provider = settings.activePaymentProvider;
    const price = Number(selectedBundle.price);
    let ourFee = 0;
    let moolreSurcharge = 0;

    if (provider === "moolre") {
      const percentage = Number(settings.moolreFeePercentage);
      ourFee = (percentage / 100) * price;
      const baseTotal = price + ourFee;
      moolreSurcharge = Math.max(baseTotal * 0.01, 0.5);
    } else {
      const flatFee = Number(settings.paystackFlatFee);
      const percentage = Number(settings.paystackFeePercentage);
      ourFee = price < 20 ? flatFee : (percentage / 100) * price;
    }

    const displayFee = ourFee + moolreSurcharge;
    return { serviceFee: displayFee, grandTotal: price + displayFee };
  }, [selectedBundle, settings]);

  const parseVolume = (volume) => {
    if (!volume) return 0;
    const match = volume.toString().match(/([\d.]+)\s*(GB|MB|TB)/i);
    if (!match) return 0;
    const value = parseFloat(match[1]);
    const unit = match[2].toUpperCase();
    if (unit === "MB") return value / 1000;
    if (unit === "TB") return value * 1000;
    return value;
  };

  const activeBundles = useMemo(() => {
    if (!networkFilter) return [];
    const list = bundles.filter((b) => b.network === networkFilter);
    return [...list].sort(
      (a, b) => parseVolume(a.volume) - parseVolume(b.volume)
    );
  }, [bundles, networkFilter]);

  const executeOrderSubmission = (data) => {
    const recipientPhone = normalizePhone(data.customerPhone);
    const recipientInferredNetwork = getNetworkFromPhone(recipientPhone);

    const isMoolre = settings?.activePaymentProvider === "moolre";
    const rawPaymentPhone =
      isMoolre && !data.sameAsRecipientPhone && data.paymentPhone
        ? data.paymentPhone
        : data.customerPhone;

    const payPhone = normalizePhone(rawPaymentPhone);
    const payNetwork = getNetworkFromPhone(payPhone) || recipientInferredNetwork;

    if (isMoolre && !payNetwork) {
      toast.error(
        "Could not detect mobile money network for the payment phone number. Please enter a valid Ghanaian Mobile Money number."
      );
      return;
    }

    setPaymentPhone(payPhone);
    setPaymentNetwork(payNetwork);
    setPendingTotal(grandTotal);

    createOrder.mutate(
      {
        code,
        data: {
          bundleId: selectedBundle.id,
          customerPhone: recipientPhone,
          paymentNumber: payPhone,
          network: isMoolre ? payNetwork : recipientInferredNetwork,
          customerName: data.customerName || undefined,
        },
      },
      {
        onSuccess: (response) => {
          if (
            isPushSupported() &&
            getNotificationPermissionState() === "granted"
          ) {
            subscribeUserToPush(recipientPhone, "customer").catch((err) => {
              console.warn("Silent push subscription update failed:", err);
            });
          }
          const payment = response.data?.payment;
          if (payment?.otpRequired) {
            setMoolreReference(payment.reference);
            setOtpModalOpen(true);
          } else if (payment?.authorizationUrl) {
            window.location.href = payment.authorizationUrl;
          } else if (payment?.success) {
            toast.success(
              "Payment prompt sent to your phone. Please check your phone and enter your Mobile Money PIN.",
              { duration: 8000 }
            );
            setTimeout(() => {
              window.location.href = `/track?phone=${recipientPhone}`;
            }, 5000);
          }
        },
      }
    );
  };

  const onSubmit = async (data) => {
    if (!selectedBundle) {
      toast.error("Please select a data bundle.");
      return;
    }

    const recipientPhone = normalizePhone(data.customerPhone);
    const recipientInferredNetwork = getNetworkFromPhone(recipientPhone);

    if (!recipientInferredNetwork) {
      toast.error(
        "Could not detect network from the recipient phone number. Please enter a valid Ghanaian phone number."
      );
      return;
    }

    const isAirtelTigoMatch =
      (recipientInferredNetwork === "AIRTELTIGO" ||
        recipientInferredNetwork === "AT") &&
      (selectedBundle.network === "AIRTELTIGO" ||
        selectedBundle.network === "AT");

    if (
      recipientInferredNetwork !== selectedBundle.network &&
      !isAirtelTigoMatch
    ) {
      toast.error(
        `The selected bundle is for ${getNetworkLabel(
          selectedBundle.network
        )}, but your recipient number is ${getNetworkLabel(
          recipientInferredNetwork
        )}. Please enter a matching number.`
      );
      return;
    }

    // MTN Hubnet verification check before payment
    if (selectedBundle.network === "MTN") {
      let verificationResult =
        mtnVerification && mtnVerification.number === recipientPhone
          ? mtnVerification
          : null;

      if (!verificationResult) {
        setSubmittingMtnCheck(true);
        try {
          const res = await paymentsApi.verifyMtnNumber(recipientPhone);
          if (res?.success) {
            verificationResult = {
              number: recipientPhone,
              status: res.status,
              verified: res.verified === true,
            };
            setMtnVerification(verificationResult);
          }
        } catch (err) {
          console.warn(
            "MTN verification unavailable at submit, proceeding normally:",
            err?.message || err
          );
        } finally {
          setSubmittingMtnCheck(false);
        }
      }

      if (verificationResult && !verificationResult.verified) {
        setPendingSubmitData(data);
        setUnverifiedModalOpen(true);
        return;
      }
    }

    executeOrderSubmission(data);
  };

  const handleConfirmUnverifiedProceed = () => {
    const dataToSubmit = pendingSubmitData;
    setUnverifiedModalOpen(false);
    setPendingSubmitData(null);
    if (dataToSubmit) executeOrderSubmission(dataToSubmit);
  };

  const handleCancelUnverifiedOrder = () => {
    setUnverifiedModalOpen(false);
    setPendingSubmitData(null);
    toast("Order cancelled.");
  };

  const handleVerifyOtp = async () => {
    if (!otpCode) return toast.error("Please enter the OTP code.");
    setVerifyingOtp(true);
    try {
      await paymentsApi.verifyMoolreOtp({
        reference: moolreReference,
        otpcode: otpCode,
        network: paymentNetwork,
        phone: paymentPhone,
      });
      toast.success(
        "OTP verified. Check your phone for the Mobile Money PIN prompt."
      );
      setOtpModalOpen(false);
      setTimeout(() => {
        window.location.href = `/track?phone=${paymentPhone}`;
      }, 5000);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to verify OTP.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const isLoading = sellerLoading || bundlesLoading;
  const hasError = sellerError || bundlesError;

  if (hasError) {
    return (
      <div className="min-h-screen bg-[#F0F1FA] flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center">
          <div className="w-14 h-14 bg-[#FEF2F2] rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-7 h-7 text-[#DC2626]" />
          </div>
          <h1 className="text-2xl font-display font-normal text-black mb-2">
            Invalid store link
          </h1>
          <p className="text-sm text-[#686E7E] mb-6 leading-relaxed">
            This store link is invalid or has expired. Ask the seller for an active link.
          </p>
          <Link to="/">
            <Button variant="primary" className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              Go home
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F0F1FA] flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-7 h-7 text-black animate-spin mx-auto mb-3" />
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-[#686E7E]">
            Loading storefront
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0F1FA] text-black">
      {/* Calm Lusion Top Header */}
      <header className="sticky top-0 z-30 bg-[#F0F1FA]/90 backdrop-blur-md">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-5 flex items-center justify-between">
          <Link
            to="/"
            className="font-display text-lg sm:text-xl font-medium tracking-[0.09em] text-black"
          >
            DATAGUY
          </Link>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <LusionPill to="/track" variant="white" className="py-2.5 px-4 sm:px-5">
              Track Order
            </LusionPill>
          </div>
        </div>
      </header>

      <main className="max-w-[1320px] mx-auto px-4 sm:px-8 pb-16 pt-2">
        {/* Seller Store Bar */}
        <div className="bg-white rounded-[18px] px-5 sm:px-6 py-4 lusion-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 animate-fade-in-up">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-black text-white flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-medium text-black leading-tight">
                {seller?.shopName || seller?.name}
              </h1>
              <p className="font-mono text-xs text-[#686E7E] mt-0.5">
                Store code: {code}
              </p>
            </div>
          </div>
          <Badge variant="success">Store active</Badge>
        </div>

        {/* Route-Scoped Add to Home Screen Prompt (opens directly to this seller's buy page) */}
        <AddToHomeScreenPrompt
          storageKey={`buy_${code}`}
          startPath={`/buy/${code}`}
          appName={seller?.shopName || seller?.name || "DataGuy Store"}
          shortName={(seller?.shopName || seller?.name || "DataGuy").slice(0, 12)}
          title={`Add ${seller?.shopName || seller?.name || "this store"} to your Home Screen`}
          description="Open this store in one tap and get instant data delivery notifications."
          className="mb-6"
        />

        {/* Active Customer Promotions Strip */}
        {customerPromotions.length > 0 && (
          <div className="space-y-3 mb-7 animate-fade-in-up">
            {customerPromotions.map((promo) => {
              const IconComp =
                promo.type === "PRICE_OVERRIDE"
                  ? Tag
                  : promo.type === "LEADERBOARD_REWARD"
                    ? Trophy
                    : Gift;
              const isPricePromo = promo.type === "PRICE_OVERRIDE";
              return (
                <div
                  key={promo.id}
                  className={`rounded-[18px] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 lusion-shadow ${
                    isPricePromo
                      ? "bg-black text-white"
                      : "bg-white text-black border border-[#E4E6EF]"
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        isPricePromo
                          ? "bg-[#1A2FFB] text-white"
                          : "bg-black text-white"
                      }`}
                    >
                      <IconComp className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`font-mono text-[10px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-full ${
                            isPricePromo
                              ? "bg-white/15 text-white"
                              : "bg-[#F0F1FA] text-black"
                          }`}
                        >
                          {promo.badgeText ||
                            (isPricePromo ? "Promo Prices Live" : "Giveaway")}
                        </span>
                        <span className="font-medium text-sm">
                          {promo.name}
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-1 leading-relaxed ${
                          isPricePromo ? "text-[#C4C8D4]" : "text-[#686E7E]"
                        }`}
                      >
                        {buildCustomerPromoCopy(promo)}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`flex items-center gap-1.5 font-mono text-[11px] shrink-0 whitespace-nowrap ${
                      isPricePromo ? "text-[#C4C8D4]" : "text-[#686E7E]"
                    }`}
                  >
                    <Clock
                      className={`w-3.5 h-3.5 ${
                        isPricePromo ? "text-[#1A2FFB]" : "text-black"
                      }`}
                    />
                    <span>{formatRemainingTime(promo.endsAt, nowMs)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Progressive Buy Flow */}
        {!networkFilter ? (
          <section className="max-w-3xl mx-auto py-4 sm:py-8 space-y-5 animate-fade-in-up">
            <div>
              <h2 className="font-display text-2xl sm:text-[32px] font-normal tracking-[-0.02em] text-black">
                Select a network
              </h2>
              <p className="text-sm text-[#686E7E] mt-1.5">
                Pick your mobile network to see available data bundles.
              </p>
            </div>

            {networks.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {networks.map((network) => (
                  <button
                    key={network}
                    type="button"
                    onClick={() => {
                      setNetworkFilter(network);
                      setSelectedBundle(null);
                    }}
                    className="group bg-white rounded-[16px] px-4 py-4 text-left flex items-center gap-3.5 transition-all duration-200 cursor-pointer lusion-shadow border border-transparent hover:border-black/20 hover:-translate-y-0.5 press-scale"
                  >
                    <CarrierLogo
                      network={network}
                      showLabel={false}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-[15px] text-black truncate">
                        {getNetworkLabel(network)}
                      </div>
                      <div className="text-xs text-[#686E7E] truncate mt-0.5">
                        {getNetworkSubtitle(network)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <Card className="p-10 text-center">
                <div className="w-12 h-12 bg-[#F0F1FA] rounded-full flex items-center justify-center mx-auto mb-3">
                  <Package className="w-5 h-5 text-[#686E7E]" />
                </div>
                <h3 className="font-display text-lg text-black mb-1">
                  No bundles available
                </h3>
                <p className="text-sm text-[#686E7E]">
                  This seller has not listed any data bundles yet.
                </p>
              </Card>
            )}
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Left Column: Network Switcher + Revealed Bundles */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-6">
              {/* Network Selector */}
              <section className="space-y-3">
                <h2 className="font-display text-xl sm:text-2xl font-normal text-black">
                  Select a network
                </h2>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {networks.map((network) => {
                    const isActive = networkFilter === network;
                    return (
                      <button
                        key={network}
                        type="button"
                        onClick={() => {
                          setNetworkFilter(network);
                          if (selectedBundle?.network !== network) {
                            setSelectedBundle(null);
                          }
                        }}
                        className={`bg-white rounded-[14px] px-3.5 py-3 text-left flex items-center gap-3 transition-all duration-200 cursor-pointer lusion-shadow ${
                          isActive
                            ? "ring-[1.6px] ring-black"
                            : "hover:bg-[#FAFAFF] opacity-80 hover:opacity-100"
                        }`}
                      >
                        <CarrierLogo
                          network={network}
                          showLabel={false}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-sm text-black truncate">
                            {getNetworkLabel(network)}
                          </div>
                          <div className="text-[11px] text-[#686E7E] truncate">
                            {getNetworkSubtitle(network)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Revealed Data Bundles */}
              <section
                key={networkFilter}
                className="space-y-3 animate-fade-in-up"
              >
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-xl sm:text-2xl font-normal text-black">
                    Choose a data bundle
                  </h2>
                  <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                    {getNetworkLabel(networkFilter)}, {activeBundles.length}{" "}
                    packages
                  </span>
                </div>

                {activeBundles.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                    {activeBundles.map((bundle, idx) => {
                      const isSelected = selectedBundle?.id === bundle.id;
                      const showStrike =
                        bundle.isPromo &&
                        bundle.originalPrice &&
                        Number(bundle.originalPrice) > Number(bundle.price);
                      return (
                        <button
                          key={bundle.id}
                          type="button"
                          onClick={() => setSelectedBundle(bundle)}
                          style={{
                            animationDelay: `${Math.min(idx * 32, 260)}ms`,
                          }}
                          className={`animate-card-pop press-scale group rounded-[14px] px-3.5 py-3 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between border ${
                            isSelected
                              ? "bg-black text-white border-black shadow-[0_8px_24px_rgba(0,0,0,0.16)]"
                              : "bg-white text-black border-transparent hover:border-black/15 lusion-shadow hover:-translate-y-0.5"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-display text-lg sm:text-[20px] font-medium tracking-[-0.02em] leading-none">
                                {bundle.volume}
                              </span>
                              {bundle.isPromo && (
                                <span
                                  className={`font-mono text-[9px] uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-full shrink-0 ${
                                    isSelected
                                      ? "bg-[#1A2FFB] text-white"
                                      : "bg-black text-white"
                                  }`}
                                >
                                  Promo
                                </span>
                              )}
                            </div>
                            <span
                              className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? "bg-white"
                                  : "border border-[#D5D8E5] group-hover:border-black/40"
                              }`}
                            >
                              {isSelected && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#1A2FFB]" />
                              )}
                            </span>
                          </div>

                          <div
                            className={`mt-2.5 pt-2 border-t flex items-baseline justify-between gap-1.5 ${
                              isSelected ? "border-white/15" : "border-[#E4E6EF]"
                            }`}
                          >
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span
                                className={`font-mono text-[13px] font-medium tabular-nums shrink-0 whitespace-nowrap ${
                                  isSelected ? "text-white" : "text-black"
                                }`}
                              >
                                {formatCurrency(bundle.price)}
                              </span>
                              {showStrike && (
                                <span
                                  className={`font-mono text-[11px] line-through tabular-nums whitespace-nowrap ${
                                    isSelected
                                      ? "text-white/50"
                                      : "text-[#686E7E]"
                                  }`}
                                >
                                  {formatCurrency(bundle.originalPrice)}
                                </span>
                              )}
                            </div>
                            <span
                              className={`font-mono text-[9px] uppercase tracking-[0.04em] truncate ${
                                isSelected ? "text-[#9BA0AE]" : "text-[#686E7E]"
                              }`}
                            >
                              {bundle.validity || "Non-expiry"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <Card className="p-12 text-center">
                    <div className="w-14 h-14 bg-[#F0F1FA] rounded-full flex items-center justify-center mx-auto mb-4">
                      <Package className="w-6 h-6 text-[#686E7E]" />
                    </div>
                    <h3 className="font-display text-lg text-black mb-1">
                      No bundles available
                    </h3>
                    <p className="text-sm text-[#686E7E]">
                      This seller has not listed bundles for this network yet.
                    </p>
                  </Card>
                )}
              </section>
            </div>

            {/* Right Column: Sticky Order Checkout Panel */}
            <div className="lg:col-span-5 xl:col-span-4 animate-fade-in-up">
            <div
              ref={formRef}
              className="bg-white rounded-[20px] p-6 sm:p-8 lusion-shadow lg:sticky lg:top-24 space-y-6"
            >
              <h2 className="font-display text-2xl font-normal text-black">
                Order checkout
              </h2>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {/* Recipient Phone */}
                <div>
                  <label className="block text-[13px] font-medium text-[#181A20] mb-1.5">
                    Recipient phone number
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#686E7E]" />
                    <input
                      type="tel"
                      placeholder="024 819 4420"
                      className={`w-full h-12 pl-11 pr-28 rounded-[14px] bg-[#F0F1FA] font-mono text-sm text-black placeholder:text-[#9BA0AE] border transition-colors focus:outline-none focus:bg-white focus:border-black ${
                        errors.customerPhone
                          ? "border-[#DC2626]"
                          : "border-transparent"
                      }`}
                      {...register("customerPhone")}
                    />
                    {selectedBundle?.network === "MTN" &&
                      !isCheckingMtn &&
                      mtnVerification?.verified && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          <Badge variant="success" size="sm">
                            Verified
                          </Badge>
                        </div>
                      )}
                  </div>

                  {errors.customerPhone && (
                    <p className="mt-1.5 text-xs text-[#DC2626]">
                      {errors.customerPhone.message}
                    </p>
                  )}

                  {isValidatingName && (
                    <p className="mt-1.5 text-xs text-[#686E7E] flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Checking recipient name...
                    </p>
                  )}

                  {!isValidatingName &&
                    typeof nameValidationSuccess === "string" && (
                      <p className="mt-1.5 text-xs text-[#15803D] flex items-center gap-1.5 font-medium">
                        <CheckCircle className="w-3.5 h-3.5" />
                        Recipient: {nameValidationSuccess}
                      </p>
                    )}

                  {selectedBundle?.network === "MTN" && isCheckingMtn && (
                    <p className="mt-1.5 text-xs text-[#686E7E] flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Checking MTN verification status...
                    </p>
                  )}

                  {selectedBundle?.network === "MTN" &&
                    !isCheckingMtn &&
                    mtnVerification &&
                    !mtnVerification.verified && (
                      <div className="mt-2.5 p-3.5 rounded-[14px] bg-[#FEF3C7] text-xs text-[#B45309] flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">
                          This MTN number is not verified. Delivery will take much longer than usual. You will be asked to confirm before paying.
                        </p>
                      </div>
                    )}
                </div>

                {/* Recipient Name */}
                <div>
                  <label className="block text-[13px] font-medium text-[#181A20] mb-1.5">
                    Recipient name (optional)
                  </label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#686E7E]" />
                    <input
                      type="text"
                      placeholder="Auto-filled or enter name"
                      className="w-full h-12 pl-11 pr-4 rounded-[14px] bg-[#F0F1FA] text-sm text-black placeholder:text-[#9BA0AE] border border-transparent focus:outline-none focus:bg-white focus:border-black transition-colors"
                      {...register("customerName")}
                    />
                  </div>
                </div>

                {/* Moolre Payment Phone */}
                {settings?.activePaymentProvider === "moolre" && (
                  <div className="p-4 rounded-[16px] bg-[#F0F1FA] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                        Mobile Money number
                      </span>
                      <label className="flex items-center gap-2 text-xs font-medium text-black cursor-pointer select-none">
                        <input
                          type="checkbox"
                          className="rounded border-[#D1D4E0] accent-black w-4 h-4"
                          {...register("sameAsRecipientPhone")}
                        />
                        Same as recipient
                      </label>
                    </div>

                    {!sameAsRecipientPhone && (
                      <div>
                        <input
                          type="tel"
                          placeholder="020 123 4567"
                          className="w-full h-11 px-4 rounded-[12px] bg-white font-mono text-sm text-black placeholder:text-[#9BA0AE] border border-transparent focus:outline-none focus:border-black"
                          {...register("paymentPhone")}
                        />
                        {errors.paymentPhone && (
                          <p className="mt-1 text-xs text-[#DC2626]">
                            {errors.paymentPhone.message}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E4E6EF]">
                      <span className="text-[#686E7E]">Payment network</span>
                      {detectedPaymentNetwork ? (
                        <CarrierLogo
                          network={detectedPaymentNetwork}
                          size="sm"
                        />
                      ) : (
                        <span className="text-[#9BA0AE]">
                          {effectivePaymentPhone
                            ? "Unrecognized prefix"
                            : "Enter phone number"}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Hairline Receipt Order Summary */}
                <div className="pt-2">
                  {selectedBundle ? (
                    <div
                      key={selectedBundle.id}
                      className="border-t-2 border-black animate-card-pop"
                    >
                      <div className="flex justify-between py-2.5 border-b border-[#E4E6EF] text-sm">
                        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                          Bundle
                        </span>
                        <span className="font-medium text-black">
                          {getNetworkLabel(selectedBundle.network)},{" "}
                          {selectedBundle.volume}
                        </span>
                      </div>
                      <div className="flex justify-between py-2.5 border-b border-[#E4E6EF] text-sm">
                        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                          {selectedBundle.isPromo ? "Promo price" : "Bundle price"}
                        </span>
                        <span className="font-mono text-black tabular-nums flex items-center gap-2">
                          {selectedBundle.isPromo &&
                            selectedBundle.originalPrice &&
                            Number(selectedBundle.originalPrice) >
                              Number(selectedBundle.price) && (
                              <span className="text-xs line-through text-[#686E7E]">
                                {formatCurrency(selectedBundle.originalPrice)}
                              </span>
                            )}
                          <span>{formatCurrency(selectedBundle.price)}</span>
                        </span>
                      </div>
                      <div className="flex justify-between py-2.5 border-b border-[#E4E6EF] text-sm">
                        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                          Service fee
                        </span>
                        <span className="font-mono text-black tabular-nums">
                          {formatCurrency(serviceFee)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-3 border-b border-[#E4E6EF]">
                        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                          Total due
                        </span>
                        <span className="font-mono text-lg font-medium text-black tabular-nums">
                          {formatCurrency(grandTotal)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 px-4 rounded-[14px] bg-[#F0F1FA] text-center">
                      <ShoppingCart className="w-5 h-5 text-[#686E7E] mx-auto mb-2" />
                      <p className="text-xs text-[#686E7E]">
                        Select a data bundle on the left to see your total.
                      </p>
                    </div>
                  )}
                </div>

                {/* Primary Lusion Dot-Flood Pay CTA */}
                <LusionPill
                  type="submit"
                  variant="dark"
                  className="w-full py-4"
                  disabled={
                    !selectedBundle ||
                    createOrder.isPending ||
                    submittingMtnCheck
                  }
                >
                  {submittingMtnCheck
                    ? "Checking MTN Number..."
                    : createOrder.isPending
                    ? "Processing..."
                    : `Pay ${selectedBundle ? formatCurrency(grandTotal) : ""}`}
                </LusionPill>

                <p className="text-xs text-[#686E7E] text-center flex items-center justify-center gap-1.5 pt-1">
                  <Lock className="w-3.5 h-3.5" />
                  Secured by{" "}
                  {settings?.activePaymentProvider === "moolre"
                    ? "Moolre"
                    : "Paystack"}
                  . Instant SMS confirmation.
                </p>
              </form>
            </div>
          </div>
        </div>
        )}

        {/* Become an Agent Strip */}
        <div className="mt-14 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white rounded-[20px] px-6 sm:px-8 py-6 lusion-shadow">
          <div>
            <p className="font-display text-lg text-black">
              Want to sell data bundles too?
            </p>
            <p className="text-sm text-[#686E7E]">
              Register as a sub-agent under this store and earn on every order.
            </p>
          </div>
          <LusionPill to={`/register/${code}`} variant="soft">
            Become an Agent
          </LusionPill>
        </div>
      </main>

      <footer className="bg-white border-t border-[#E4E6EF] py-6">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#686E7E]">
          <span>
            Powered by{" "}
            <Link to="/" className="font-medium text-black hover:underline">
              DataGuy
            </Link>
          </span>
          <span className="font-mono">MTN, Telecel, and AT bundles.</span>
        </div>
      </footer>

      {/* Unverified MTN Number Delay Notice Modal */}
      {unverifiedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]">
          <Card className="max-w-md w-full p-7 sm:p-8 bg-white animate-fade-in-up space-y-5">
            <Badge variant="warning">Unverified MTN number</Badge>
            <h3 className="font-display text-2xl font-normal text-black leading-snug">
              This MTN number is not verified.
            </h3>
            <p className="text-sm text-[#686E7E] leading-relaxed">
              Because{" "}
              <span className="font-mono font-medium text-black">
                {mtnVerification?.number || normalizePhone(customerPhone || "")}
              </span>{" "}
              is not verified on MTN, delivering this bundle will take much longer than usual. If you agree to wait, you can continue to payment. Otherwise, cancel this order now.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button
                variant="secondary"
                className="w-full sm:flex-1"
                onClick={handleCancelUnverifiedOrder}
              >
                Cancel order
              </Button>
              <Button
                variant="primary"
                className="w-full sm:flex-1"
                onClick={handleConfirmUnverifiedProceed}
                disabled={createOrder.isPending}
              >
                Agree and pay
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Moolre OTP Modal */}
      {otpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]">
          <Card className="max-w-md w-full p-7 sm:p-8 bg-white animate-fade-in-up space-y-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#686E7E]">
              Mobile Money verification
            </p>
            <h3 className="font-display text-2xl font-normal text-black">
              Enter your verification code
            </h3>
            <p className="text-sm text-[#686E7E] leading-relaxed">
              Enter the SMS code sent to your phone to approve{" "}
              <span className="font-mono font-medium text-black">
                {formatCurrency(pendingTotal)}
              </span>
              .
            </p>
            <input
              type="text"
              placeholder="Enter 4 to 6 digit code"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
              className="w-full h-14 px-4 rounded-[14px] bg-[#F0F1FA] text-center font-mono text-xl tracking-[0.25em] text-black focus:outline-none focus:bg-white focus:ring-2 focus:ring-black"
            />
            <div className="flex gap-3 pt-1">
              <Button
                variant="secondary"
                className="flex-1 h-11"
                onClick={() => setOtpModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                className="flex-1 h-11"
                onClick={handleVerifyOtp}
                disabled={!otpCode || verifyingOtp}
                isLoading={verifyingOtp}
              >
                Confirm payment
              </Button>
            </div>
          </Card>
        </div>
      )}

      <PushNotificationPrompt
        title="Get delivery alerts"
        description="Enable notifications to receive instant updates when your data bundle is delivered."
        role="customer"
      />
    </div>
  );
}
