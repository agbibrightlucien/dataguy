import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Phone, Key, Lock, CheckCircle } from "lucide-react";
import { Button } from "../../components/ui";
import {
  forgotPasswordSchema,
  passwordResetSchema,
} from "../../utils/validators";
import { useForgotPassword, useResetPassword } from "../../hooks";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState("request");
  const navigate = useNavigate();
  const forgotPasswordMutation = useForgotPassword();
  const resetPasswordMutation = useResetPassword();

  const requestForm = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { phone: "" },
  });

  const resetForm = useForm({
    resolver: zodResolver(passwordResetSchema),
    defaultValues: {
      phone: "",
      code: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const onRequestSubmit = (data) => {
    forgotPasswordMutation.mutate(data, {
      onSuccess: () => {
        setStep("reset");
        resetForm.setValue("phone", data.phone);
      },
    });
  };

  const onResetSubmit = (data) => {
    resetPasswordMutation.mutate(data, {
      onSuccess: () => setStep("success"),
    });
  };

  const inputCls = (hasErr) =>
    `w-full h-12 pl-11 pr-4 rounded-[14px] bg-[#F0F1FA] text-sm text-black placeholder:text-[#9BA0AE] border transition-colors focus:outline-none focus:bg-white focus:border-black ${
      hasErr ? "border-[#DC2626]" : "border-transparent"
    }`;

  if (step === "success") {
    return (
      <div className="text-center space-y-5 py-6">
        <div className="w-14 h-14 bg-[#ECFDF5] rounded-full flex items-center justify-center mx-auto">
          <CheckCircle className="w-7 h-7 text-[#15803D]" />
        </div>
        <h1 className="font-display text-3xl font-normal text-black">
          Password updated.
        </h1>
        <p className="text-sm text-[#686E7E]">
          Your password has been reset. You can sign in with your new password now.
        </p>
        <Button
          onClick={() => navigate("/login")}
          size="lg"
          className="w-full"
        >
          Go to sign in
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#686E7E] hover:text-black mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to sign in
        </Link>
        <h1 className="font-display text-3xl font-normal text-black leading-tight">
          {step === "request" ? "Reset your password." : "Enter reset code."}
        </h1>
        <p className="text-sm text-[#686E7E] mt-1.5">
          {step === "request"
            ? "Enter your account phone number to receive an SMS reset code."
            : "Enter the SMS code sent to your phone and pick a new password."}
        </p>
      </div>

      {step === "request" ? (
        <form
          onSubmit={requestForm.handleSubmit(onRequestSubmit)}
          className="space-y-5"
        >
          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1.5">
              Phone number
            </label>
            <div className="relative">
              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
              <input
                type="tel"
                placeholder="0241234567"
                className={`${inputCls(requestForm.formState.errors.phone)} font-mono`}
                {...requestForm.register("phone")}
              />
            </div>
            {requestForm.formState.errors.phone && (
              <p className="mt-1.5 text-xs text-[#DC2626]">
                {requestForm.formState.errors.phone.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            isLoading={forgotPasswordMutation.isPending}
          >
            Send reset code
          </Button>
        </form>
      ) : (
        <form
          onSubmit={resetForm.handleSubmit(onResetSubmit)}
          className="space-y-4"
        >
          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1">
              Phone number
            </label>
            <div className="relative">
              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
              <input
                type="tel"
                placeholder="0241234567"
                className={`${inputCls(resetForm.formState.errors.phone)} font-mono`}
                {...resetForm.register("phone")}
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1">
              Reset code
            </label>
            <div className="relative">
              <Key className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
              <input
                type="text"
                placeholder="1234"
                maxLength={4}
                className={`${inputCls(resetForm.formState.errors.code)} font-mono`}
                {...resetForm.register("code")}
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1">
              New password
            </label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
              <input
                type="password"
                placeholder="Enter new password"
                className={inputCls(resetForm.formState.errors.newPassword)}
                {...resetForm.register("newPassword")}
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1">
              Confirm new password
            </label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
              <input
                type="password"
                placeholder="Re-enter new password"
                className={inputCls(resetForm.formState.errors.confirmPassword)}
                {...resetForm.register("confirmPassword")}
              />
            </div>
          </div>

          <div className="flex gap-3 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => setStep("request")}
              className="flex-1"
            >
              Back
            </Button>
            <Button
              type="submit"
              size="lg"
              className="flex-1"
              isLoading={resetPasswordMutation.isPending}
            >
              Update password
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
