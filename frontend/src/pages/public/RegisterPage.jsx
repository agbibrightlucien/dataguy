import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, Mail, Lock, User, Phone, UserCheck } from "lucide-react";
import { Button } from "../../components/ui";
import { registerSchema } from "../../utils/validators";
import { useRegister } from "../../hooks";
import { ordersApi } from "../../api";

export default function RegisterPage() {
  const { code } = useParams();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const isSubAgentRegistration = !!code;

  const registerMutation = useRegister();

  const { data: agentData } = useQuery({
    queryKey: ["agentInfo", code],
    queryFn: () => ordersApi.getSellerInfo(code),
    enabled: !!code,
  });

  const agentName = agentData?.data?.seller?.name;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      referralCode: code || "",
    },
  });

  const watchedName = watch("name");
  const watchedPhone = watch("phone");
  const watchedEmail = watch("email");
  const watchedPassword = watch("password");

  const step1Done = Boolean(watchedName?.trim() && watchedPhone?.trim());
  const step2Done = Boolean(watchedEmail?.trim());
  const step3Done = Boolean(watchedPassword && watchedPassword.length >= 12);

  useEffect(() => {
    if (code) setValue("referralCode", code);
  }, [code, setValue]);

  const onSubmit = (data) => {
    const {
      confirmPassword: _confirmPassword,
      referralCode,
      ...registerData
    } = data;
    const role = referralCode ? "sub_agent" : "agent";

    registerMutation.mutate({
      ...registerData,
      role,
      referralCode: referralCode || undefined,
    });
  };

  const inputCls = (hasErr) =>
    `w-full h-11 pl-11 pr-4 rounded-[14px] bg-[#F0F1FA] text-sm text-black placeholder:text-[#9BA0AE] border transition-colors focus:outline-none focus:bg-white focus:border-black ${
      hasErr ? "border-[#DC2626]" : "border-transparent"
    }`;

  return (
    <div className="space-y-5">
      <div className="animate-fade-in-up">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
          ({isSubAgentRegistration ? "SUB-AGENT SIGNUP" : "AGENT REGISTRATION"})
        </p>
        <h1 className="font-display text-3xl sm:text-[34px] font-normal text-black leading-tight">
          Create your account.
        </h1>
        {isSubAgentRegistration && agentName && (
          <div className="mt-3 px-4 py-2.5 bg-[#F0F1FA] rounded-[12px] inline-flex items-center gap-2 text-xs text-black">
            <UserCheck className="w-4 h-4" />
            <span>
              Invited by <span className="font-medium">{agentName}</span>
            </span>
          </div>
        )}
      </div>

      {/* Live 3-Segment Editorial Progress Rail */}
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { label: "01 PROFILE", active: true, done: step1Done },
          { label: "02 CONTACT", active: step1Done, done: step2Done },
          { label: "03 SECURITY", active: step2Done, done: step3Done },
        ].map((st) => (
          <div key={st.label} className="space-y-1.5">
            <div
              className={`h-[2.5px] rounded-full transition-colors duration-300 ${
                st.done
                  ? "bg-[#1A2FFB]"
                  : st.active
                    ? "bg-black"
                    : "bg-[#E4E6EF]"
              }`}
            />
            <span className="block font-mono text-[9px] uppercase tracking-[0.08em] text-[#686E7E]">
              {st.label}
            </span>
          </div>
        ))}
      </div>

      {/* Live Dynamic Storefront Pass Preview */}
      {(watchedName?.trim() || watchedPhone?.trim()) && (
        <div className="rounded-[14px] border border-black/15 bg-[#F8F9FD] px-4 py-3 flex items-center justify-between gap-3 animate-card-pop">
          <div className="min-w-0">
            <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#686E7E]">
              (YOUR STOREFRONT PASS)
            </p>
            <p className="text-sm font-medium text-black truncate mt-0.5">
              {watchedName?.trim() || "Your Data Shop"}
              {watchedPhone?.trim() ? ` · ${watchedPhone.trim()}` : ""}
            </p>
          </div>
          <span className="font-mono text-[10px] px-2.5 py-1 rounded-full bg-black text-white shrink-0">
            {isSubAgentRegistration ? "SUB-AGENT" : "AGENT"}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1">
              Full name
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
              <input
                type="text"
                placeholder="Kwame Mensah"
                className={inputCls(errors.name)}
                {...register("name")}
              />
            </div>
            {errors.name && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1">
              Phone number
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
              <input
                type="tel"
                placeholder="0241234567"
                className={`${inputCls(errors.phone)} font-mono`}
                {...register("phone")}
              />
            </div>
            {errors.phone && (
              <p className="mt-1 text-xs text-[#DC2626]">
                {errors.phone.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-medium text-[#181A20] mb-1">
            Email address
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
            <input
              type="email"
              placeholder="you@example.com"
              className={inputCls(errors.email)}
              {...register("email")}
            />
          </div>
          {errors.email && (
            <p className="mt-1 text-xs text-[#DC2626]">{errors.email.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Min 12 characters"
                className={`${inputCls(errors.password)} pr-10`}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#686E7E] hover:text-black cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-[#DC2626]">
                {errors.password.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1">
              Confirm password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
              <input
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Re-enter password"
                className={`${inputCls(errors.confirmPassword)} pr-10`}
                {...register("confirmPassword")}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#686E7E] hover:text-black cursor-pointer"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-[#DC2626]">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>
        </div>

        {!errors.password && (
          <p className="text-xs text-[#686E7E]">
            Use at least 12 characters with uppercase, lowercase, a number, and a symbol.
          </p>
        )}

        {isSubAgentRegistration && (
          <input type="hidden" {...register("referralCode")} />
        )}

        <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
          <input
            type="checkbox"
            id="terms"
            className="w-4 h-4 mt-0.5 rounded border-[#D1D4E0] accent-black cursor-pointer"
            required
          />
          <span className="text-xs text-[#686E7E] leading-relaxed">
            I agree to the{" "}
            <Link to="/terms" className="font-medium text-black hover:underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              to="/privacy"
              className="font-medium text-black hover:underline"
            >
              Privacy Policy
            </Link>
            .
          </span>
        </label>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          isLoading={registerMutation.isPending}
        >
          Create account
        </Button>
      </form>

      <div className="pt-4 border-t border-[#E4E6EF] text-center">
        <p className="text-sm text-[#686E7E]">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-black hover:text-[#1A2FFB] transition-colors"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
