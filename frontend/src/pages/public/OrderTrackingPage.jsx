import { useState, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Search,
  Phone,
  Hash,
  Loader2,
  Package,
  XCircle,
  ArrowLeft,
  Copy,
  RefreshCw,
} from "lucide-react";
import {
  Card,
  Button,
  Input,
  Badge,
  Reveal,
  CarrierLogo,
  SectionSpine,
  MaskedHeading,
  BarcodeGraphic,
} from "../../components/ui";
import { useTrackOrder, useTrackOrdersByPhone } from "../../hooks";
import { paymentsApi } from "../../api";
import { formatCurrency, formatDate } from "../../utils/formatters";
import toast from "react-hot-toast";

const orderIdSchema = z.object({
  orderId: z.string().min(1, "Order ID is required"),
});

const phoneSchema = z.object({
  phone: z
    .string()
    .min(1, "Phone number is required")
    .regex(
      /^0[2-9]\d{8}$/,
      "Enter a valid Ghana phone number (e.g., 0241234567)",
    ),
});

const STATUS_BADGE = {
  pending: { variant: "warning", label: "Pending" },
  payment_confirmed: { variant: "default", label: "Paid" },
  processing: { variant: "warning", label: "Processing" },
  completed: { variant: "success", label: "Delivered" },
  failed: { variant: "danger", label: "Failed" },
  cancelled: { variant: "secondary", label: "Cancelled" },
};

export default function OrderTrackingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialPhoneParam = searchParams.get("phone");
  const initialQParam = searchParams.get("q");
  const initialCleanedQ = initialQParam ? initialQParam.replace(/\s+/g, "") : "";
  const initialIsPhoneQ = Boolean(
    initialCleanedQ && /^0[2-9]\d{8}$/.test(initialCleanedQ),
  );

  const [searchType, setSearchType] = useState(() =>
    initialPhoneParam || initialIsPhoneQ || !initialQParam ? "phone" : "orderId",
  );
  const [searchQuery, setSearchQuery] = useState(() =>
    !initialPhoneParam && initialQParam && !initialIsPhoneQ ? initialQParam : "",
  );
  const [searchPhone, setSearchPhone] = useState(() =>
    initialPhoneParam || (initialIsPhoneQ ? initialCleanedQ : ""),
  );

  const orderIdForm = useForm({
    resolver: zodResolver(orderIdSchema),
    defaultValues: {
      orderId:
        !initialPhoneParam && initialQParam && !initialIsPhoneQ
          ? initialQParam
          : "",
    },
  });

  const phoneForm = useForm({
    resolver: zodResolver(phoneSchema),
    defaultValues: {
      phone: initialPhoneParam || (initialIsPhoneQ ? initialCleanedQ : ""),
    },
  });

  const {
    data: orderData,
    isLoading: orderLoading,
    error: orderError,
    refetch: refetchOrder,
  } = useTrackOrder(searchQuery);

  const {
    data: phoneData,
    isLoading: phoneLoading,
    error: phoneError,
    refetch: refetchPhone,
  } = useTrackOrdersByPhone(searchPhone);

  const handleOrderIdSearch = (data) => {
    setSearchPhone("");
    setSearchQuery(data.orderId);
  };

  const handlePhoneSearch = (data) => {
    setSearchQuery("");
    setSearchPhone(data.phone);
  };

  const copyOrderId = (id) => {
    navigator.clipboard.writeText(id);
    toast.success("Order ID copied.");
  };

  const handleRefetch = useCallback(() => {
    if (searchQuery) refetchOrder();
    else if (searchPhone) refetchPhone();
  }, [searchQuery, searchPhone, refetchOrder, refetchPhone]);

  const order = orderData?.order;
  const orders = phoneData?.orders || [];
  const isLoading = orderLoading || phoneLoading;
  const hasSearched = searchQuery || searchPhone;
  const hasResults = order || orders.length > 0;

  return (
    <div className="min-h-screen bg-[#F0F1FA] text-black">
      <header className="max-w-5xl mx-auto px-5 sm:px-8 py-6 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-baseline gap-1 font-display text-lg font-semibold tracking-[-0.02em] text-black"
        >
          <span>DataGuy</span>
          <span className="font-mono text-[9px] uppercase tracking-[0.08em] opacity-60">
            GH
          </span>
        </Link>
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate("/");
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-xs font-medium uppercase tracking-[0.06em] text-black lusion-shadow hover:bg-[#1A2FFB] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
      </header>

      <main className="max-w-5xl mx-auto px-5 sm:px-8 pb-16 pt-4 page-enter">
        <SectionSpine label="TRACK ORDER" className="mb-10">
          <MaskedHeading
            as="h1"
            lines={["Check delivery", "status anytime."]}
            className="font-display text-4xl sm:text-5xl font-normal tracking-[-0.03em] text-black leading-[1.02]"
          />
          <p className="text-sm text-[#686E7E] mt-3 max-w-md">
            Look up any DataGuy order by recipient phone number or order ID for live network dispatch status.
          </p>
        </SectionSpine>

        {/* Toggle Pills */}
        <div className="inline-flex bg-white p-1.5 rounded-full lusion-shadow mb-5 animate-fade-in-up animation-delay-150">
          <button
            type="button"
            onClick={() => setSearchType("phone")}
            className={`px-5 py-2 rounded-full text-xs font-medium uppercase tracking-[0.05em] transition-colors cursor-pointer ${
              searchType === "phone"
                ? "bg-black text-white"
                : "text-[#686E7E] hover:text-black"
            }`}
          >
            By phone
          </button>
          <button
            type="button"
            onClick={() => setSearchType("orderId")}
            className={`px-5 py-2 rounded-full text-xs font-medium uppercase tracking-[0.05em] transition-colors cursor-pointer ${
              searchType === "orderId"
                ? "bg-black text-white"
                : "text-[#686E7E] hover:text-black"
            }`}
          >
            By order ID
          </button>
        </div>

        {/* Search Card */}
        <Card className="p-4 sm:p-5 mb-8 animate-fade-in-up animation-delay-300">
          {searchType === "phone" ? (
            <form
              onSubmit={phoneForm.handleSubmit(handlePhoneSearch)}
              className="flex flex-col sm:flex-row gap-3"
            >
              <div className="flex-1">
                <Input
                  placeholder="Phone number (0241234567)"
                  icon={Phone}
                  className="font-mono"
                  error={phoneForm.formState.errors.phone?.message}
                  {...phoneForm.register("phone")}
                />
              </div>
              <Button
                type="submit"
                size="lg"
                disabled={phoneLoading}
                className="sm:w-auto w-full shrink-0"
              >
                {phoneLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                Check status
              </Button>
            </form>
          ) : (
            <form
              onSubmit={orderIdForm.handleSubmit(handleOrderIdSearch)}
              className="flex flex-col sm:flex-row gap-3"
            >
              <div className="flex-1">
                <Input
                  placeholder="Enter your order ID"
                  icon={Hash}
                  className="font-mono"
                  error={orderIdForm.formState.errors.orderId?.message}
                  {...orderIdForm.register("orderId")}
                />
              </div>
              <Button
                type="submit"
                size="lg"
                disabled={orderLoading}
                className="sm:w-auto w-full shrink-0"
              >
                {orderLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                Check status
              </Button>
            </form>
          )}
        </Card>

        {isLoading && (
          <div className="text-center py-12">
            <Loader2 className="w-7 h-7 text-black animate-spin mx-auto mb-3" />
            <p className="font-mono text-xs uppercase tracking-[0.06em] text-[#686E7E]">
              Searching records...
            </p>
          </div>
        )}

        {hasSearched &&
          !isLoading &&
          !hasResults &&
          (orderError?.status === 404 ||
            phoneError?.status === 404 ||
            (!orderError && !phoneError)) && (
            <Card className="p-10 text-center animate-card-pop">
              <div className="w-12 h-12 rounded-full bg-[#F0F1FA] flex items-center justify-center mx-auto mb-4">
                <Package className="w-6 h-6 text-[#686E7E]" />
              </div>
              <p className="font-display text-lg text-black mb-1">
                No orders found
              </p>
              <p className="text-sm text-[#686E7E]">
                Check the phone number or order ID and try again.
              </p>
            </Card>
          )}

        {(orderError || phoneError) &&
          orderError?.status !== 404 &&
          phoneError?.status !== 404 && (
            <Card className="p-10 text-center">
              <div className="w-12 h-12 rounded-full bg-[#FEF2F2] flex items-center justify-center mx-auto mb-4">
                <XCircle className="w-6 h-6 text-[#DC2626]" />
              </div>
              <p className="text-sm text-[#686E7E]">
                {orderError?.message ||
                  phoneError?.message ||
                  "An error occurred while searching."}
              </p>
            </Card>
          )}

        {order && !isLoading && (
          <Reveal>
            <OrderReceiptCard
              order={order}
              onCopy={copyOrderId}
              onRefetch={handleRefetch}
            />
          </Reveal>
        )}

        {orders.length > 0 && !isLoading && (
          <div className="space-y-5">
            <p className="font-mono text-xs uppercase tracking-[0.06em] text-[#686E7E]">
              Found {orders.length} order{orders.length > 1 ? "s" : ""}
            </p>
            {orders.map((o, i) => (
              <Reveal key={o.id} delay={Math.min(i * 70, 420)}>
                <OrderReceiptCard
                  order={o}
                  onCopy={copyOrderId}
                  onRefetch={handleRefetch}
                />
              </Reveal>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function OrderReceiptCard({ order, onCopy, onRefetch }) {
  const [isVerifying, setIsVerifying] = useState(false);
  const badgeMeta = STATUS_BADGE[order.status] || STATUS_BADGE.pending;

  const steps = [
    { num: "01", label: "Order created", done: true },
    {
      num: "02",
      label: "Payment verified",
      done: ["payment_confirmed", "processing", "completed"].includes(
        order.status,
      ),
    },
    {
      num: "03",
      label: "Sent to network",
      done: ["processing", "completed"].includes(order.status),
    },
    {
      num: "04",
      label: "Data delivered",
      done: order.status === "completed",
    },
  ];

  const handleVerifyPayment = async () => {
    setIsVerifying(true);
    try {
      const response = await paymentsApi.forceVerify(
        order.id || order.orderId,
      );
      const data = response.data;
      if (
        data.message?.includes("confirmed") ||
        data.message?.includes("processed")
      ) {
        toast.success("Payment verified.");
        onRefetch?.();
      } else {
        toast.error("Payment not found yet. Complete your payment first.");
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message;
      if (
        errorMsg.includes("already processed") ||
        errorMsg.includes("Already")
      ) {
        toast.success("Order already processed.");
        onRefetch?.();
      } else {
        toast.error(errorMsg || "Verification failed. Please try again.");
      }
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="receipt-spec rounded-[18px] p-6 sm:p-8 space-y-6 shadow-[0_12px_28px_rgba(0,0,0,0.05)] card-hover-lift">
      {/* Bold Receipt Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 receipt-thick-rule">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#686E7E] mb-1">
            (ORDER RECEIPT)
          </p>
          <button
            type="button"
            onClick={() => onCopy(order.id || order.orderId || "")}
            className="inline-flex items-center gap-2 font-condensed text-2xl sm:text-3xl uppercase tracking-[0.02em] text-black hover:text-[#1A2FFB] transition-colors cursor-pointer"
          >
            <span>
              {order.bundle?.network || "DATA"} · {order.bundle?.volume || "BUNDLE"}
            </span>
            <Copy className="w-4 h-4 text-[#686E7E]" />
          </button>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <CarrierLogo network={order.bundle?.network} showLabel={false} size="sm" />
          <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>
        </div>
      </div>

      {/* Thermal Spec Table */}
      <div className="divide-y divide-black/20 font-mono text-xs">
        <div className="py-2.5 flex justify-between gap-4">
          <span className="text-[#686E7E] uppercase">ORDER ID</span>
          <span className="text-black font-medium text-right">
            {(order.id || order.orderId || "").slice(0, 18)}
          </span>
        </div>
        <div className="py-2.5 flex justify-between gap-4">
          <span className="text-[#686E7E] uppercase">RECIPIENT</span>
          <span className="text-black font-medium text-right">
            {order.customerPhone}
          </span>
        </div>
        <div className="py-2.5 flex justify-between gap-4">
          <span className="text-[#686E7E] uppercase">PLACED</span>
          <span className="text-black text-right">
            {formatDate(order.createdAt)}
          </span>
        </div>
        <div className="py-3 flex justify-between gap-4 receipt-mid-rule">
          <span className="text-[#686E7E] uppercase">AMOUNT PAID</span>
          <span className="text-base font-semibold text-black tabular-nums">
            {formatCurrency(order.pricePaid)}
          </span>
        </div>
      </div>

      {/* 4-Segment Horizontal Progress Rail */}
      {order.status !== "failed" && order.status !== "cancelled" && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {steps.map((st) => (
            <div key={st.num} className="space-y-2">
              <div
                className={`h-[3px] rounded-full transition-colors duration-500 ${
                  st.done ? "bg-black" : "bg-[#E4E6EF]"
                }`}
              />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686E7E]">
                  {st.num}
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    st.done ? "bg-[#1A2FFB]" : "bg-[#D1D4E0]"
                  }`}
                />
              </div>
              <p
                className={`text-xs font-medium ${
                  st.done ? "text-black" : "text-[#9BA0AE]"
                }`}
              >
                {st.label}
              </p>
            </div>
          ))}
        </div>
      )}

      {order.status === "pending" && (
        <div className="p-4 rounded-[14px] bg-[#FEF3C7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#B45309] leading-relaxed">
            Already completed Mobile Money or card payment? Check again to update this order.
          </p>
          <Button
            variant="primary"
            size="sm"
            onClick={handleVerifyPayment}
            disabled={isVerifying}
            className="shrink-0"
          >
            {isVerifying ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            Verify payment
          </Button>
        </div>
      )}

      {order.status === "failed" && (
        <p className="text-xs text-[#DC2626]">
          Delivery failed. Contact support with your order ID for help or a refund.
        </p>
      )}

      <div className="pt-3 border-t border-black/15 flex items-center justify-between gap-4 flex-wrap">
        <BarcodeGraphic
          code={`DG-${(order.id || order.orderId || "ORDER").slice(0, 12).toUpperCase()}`}
        />
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
          {order.bundle?.validity || "NON-EXPIRY"} · DIRECT DISPATCH
        </span>
      </div>
    </div>
  );
}
