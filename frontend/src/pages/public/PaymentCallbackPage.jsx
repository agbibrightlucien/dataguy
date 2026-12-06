import { useMemo, useEffect, useState } from "react";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
import {
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  Copy,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Card, Button, Badge, CarrierLogo } from "../../components/ui";
import { useTrackOrder } from "../../hooks";
import { paymentsApi } from "../../api";
import { formatCurrency, formatDate } from "../../utils/formatters";
import toast from "react-hot-toast";

const STATUS_CONFIG = {
  pending: {
    icon: Clock,
    badge: "warning",
    label: "Pending payment",
    description: "Waiting for payment confirmation.",
  },
  payment_confirmed: {
    icon: CheckCircle,
    badge: "default",
    label: "Payment confirmed",
    description: "Your payment is confirmed. Delivering your data bundle now.",
  },
  processing: {
    icon: Loader2,
    badge: "warning",
    label: "Processing delivery",
    description: "Your data bundle is being sent to the recipient number.",
    animate: true,
  },
  completed: {
    icon: CheckCircle,
    badge: "success",
    label: "Bundle delivered",
    description: "Your data bundle has been delivered. Check your phone for confirmation.",
  },
  failed: {
    icon: XCircle,
    badge: "danger",
    label: "Delivery failed",
    description: "There was an issue delivering this bundle. Contact support with your order ID.",
  },
  cancelled: {
    icon: XCircle,
    badge: "secondary",
    label: "Order cancelled",
    description: "This order has been cancelled.",
  },
};

export default function PaymentCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [isProcessing, setIsProcessing] = useState(false);
  const [processError, setProcessError] = useState(null);
  const [hasProcessed, setHasProcessed] = useState(false);
  const [isPolling, setIsPolling] = useState(false);

  const orderId = useMemo(() => {
    const reference = searchParams.get("reference");
    const trxref = searchParams.get("trxref");
    return reference || trxref || null;
  }, [searchParams]);

  const { data, isLoading, error, refetch } = useTrackOrder(orderId);
  const order = data?.order;

  useEffect(() => {
    const verifyAndProcess = async () => {
      if (!orderId || hasProcessed) return;
      if (order && order.status !== "pending") {
        setHasProcessed(true);
        return;
      }

      setIsProcessing(true);
      setHasProcessed(true);
      try {
        await paymentsApi.verifyAndProcess(orderId);
        refetch();
      } catch (err) {
        const errorMsg = err.message || err.response?.data?.message || "";
        const isAlreadyProcessed =
          errorMsg.includes("already processed") ||
          errorMsg.includes("Order cannot be confirmed") ||
          errorMsg.includes("Unique constraint") ||
          err.response?.status === 200;

        if (!isAlreadyProcessed) {
          setProcessError(
            err.response?.data?.message ||
              err.message ||
              "Failed to process payment."
          );
        }
        refetch();
      } finally {
        setIsProcessing(false);
      }
    };

    const timeoutId = setTimeout(verifyAndProcess, 500);
    return () => clearTimeout(timeoutId);
  }, [orderId, hasProcessed, refetch, order]);

  useEffect(() => {
    if (!orderId || !order || order.status !== "pending") return;

    setIsPolling(true);
    let pollCount = 0;
    const maxPolls = 60;
    const pollInterval = 5000;

    const pollPaymentStatus = async () => {
      try {
        const response = await paymentsApi.checkStatus(orderId);
        const statusData = response.data;
        if (statusData.justConfirmed || statusData.status !== "pending") {
          refetch();
          setIsPolling(false);
          return true;
        }
      } catch (err) {
        console.warn("Polling error:", err.message);
      }
      return false;
    };

    const intervalId = setInterval(async () => {
      pollCount++;
      const shouldStop = await pollPaymentStatus();
      if (shouldStop || pollCount >= maxPolls) {
        clearInterval(intervalId);
        setIsPolling(false);
      }
    }, pollInterval);

    const initialPollTimeout = setTimeout(pollPaymentStatus, 3000);
    return () => {
      clearInterval(intervalId);
      clearTimeout(initialPollTimeout);
      setIsPolling(false);
    };
  }, [orderId, order?.status, refetch]);

  const copyOrderId = () => {
    if (order?.id) {
      navigator.clipboard.writeText(order.id);
      toast.success("Order ID copied.");
    }
  };

  if (isProcessing || isLoading || !orderId) {
    return (
      <div className="min-h-screen bg-[#F0F1FA] flex items-center justify-center p-4">
        <div className="text-center">
          <Loader2 className="w-7 h-7 text-black animate-spin mx-auto mb-3" />
          <p className="font-mono text-xs uppercase tracking-[0.06em] text-[#686E7E]">
            {isProcessing ? "Confirming payment..." : "Loading order status..."}
          </p>
        </div>
      </div>
    );
  }

  const showError =
    (error || processError) && (!order || order.status === "pending");

  if (showError) {
    return (
      <div className="min-h-screen bg-[#F0F1FA] flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center space-y-5">
          <div className="w-14 h-14 bg-[#FEF2F2] rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7 text-[#DC2626]" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-normal text-black mb-2">
              {processError ? "Payment error" : "Order not found"}
            </h1>
            <p className="text-sm text-[#686E7E] leading-relaxed">
              {processError ||
                "We could not locate this order. Check your order ID or contact support."}
            </p>
          </div>
          <div className="flex gap-3 justify-center pt-1">
            <Link to="/track">
              <Button variant="secondary">Track order</Button>
            </Link>
            <Link to="/">
              <Button variant="primary">Go home</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const status = STATUS_CONFIG[order?.status] || STATUS_CONFIG.pending;
  const StatusIcon = status.icon;

  return (
    <div className="min-h-screen bg-[#F0F1FA] text-black">
      <header className="max-w-2xl mx-auto px-5 py-6 flex items-center justify-between">
        <Link
          to="/"
          className="font-display text-lg font-medium tracking-[0.09em] text-black"
        >
          DATAGUY
        </Link>
        <Link
          to="/track"
          className="text-xs font-medium uppercase tracking-[0.06em] text-[#686E7E] hover:text-black"
        >
          Track another order
        </Link>
      </header>

      <main className="max-w-2xl mx-auto px-5 py-8 space-y-6">
        <Card className="p-8 space-y-6 animate-fade-in-up">
          <div className="text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-[#F0F1FA] flex items-center justify-center mx-auto">
              <StatusIcon
                className={`w-6 h-6 text-black ${
                  status.animate ? "animate-spin" : ""
                }`}
              />
            </div>
            <Badge variant={status.badge}>{status.label}</Badge>
            <h1 className="font-display text-3xl font-normal text-black">
              {status.label}
            </h1>
            <p className="text-sm text-[#686E7E] max-w-md mx-auto">
              {status.description}
            </p>
          </div>

          <div className="border-t border-[#E4E6EF]">
            <div className="flex items-center justify-between py-3 border-b border-[#E4E6EF]">
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                Order ID
              </span>
              <button
                type="button"
                onClick={copyOrderId}
                className="inline-flex items-center gap-2 font-mono text-xs text-black hover:text-[#1A2FFB] cursor-pointer"
              >
                {order?.id?.slice(0, 14)}
                <Copy className="w-3.5 h-3.5 text-[#686E7E]" />
              </button>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-[#E4E6EF]">
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                Bundle
              </span>
              <div className="flex items-center gap-2">
                <CarrierLogo network={order?.bundle?.network} size="sm" />
                <span className="text-sm font-medium text-black">
                  {order?.bundle?.volume}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-[#E4E6EF]">
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                Recipient
              </span>
              <span className="font-mono text-sm text-black">
                {order?.customerPhone}
              </span>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-[#E4E6EF]">
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                Amount paid
              </span>
              <span className="font-mono text-sm font-medium text-black tabular-nums">
                {formatCurrency(order?.pricePaid)}
              </span>
            </div>
            {order?.createdAt && (
              <div className="flex items-center justify-between py-3 border-b border-[#E4E6EF]">
                <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686E7E]">
                  Date
                </span>
                <span className="text-xs text-[#686E7E]">
                  {formatDate(order.createdAt)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => refetch()}
              className="w-full sm:flex-1"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh status
            </Button>
            <Button
              variant="primary"
              onClick={() => navigate(-1)}
              className="w-full sm:flex-1"
            >
              Back to store
            </Button>
          </div>
        </Card>

        {order?.status === "pending" && (
          <div className="p-4 rounded-[16px] bg-[#FEF3C7] text-xs text-[#B45309] flex items-center gap-3">
            {isPolling && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
            <span>
              {isPolling
                ? "Checking payment status automatically. This usually takes a few seconds."
                : "Waiting for payment confirmation from the payment gateway."}
            </span>
          </div>
        )}
      </main>
    </div>
  );
}
