import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Phone, Lock } from "lucide-react";
import { Button } from "../../components/ui";
import { loginSchema } from "../../utils/validators";
import { useLogin } from "../../hooks";

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const loginMutation = useLogin();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      phone: "",
      password: "",
    },
  });

  const onSubmit = (data) => {
    loginMutation.mutate(data);
  };

  return (
    <div className="space-y-7">
      <div className="animate-fade-in-up">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#686E7E] mb-2">
          Agent and admin portal
        </p>
        <h1 className="font-display text-3xl sm:text-[34px] font-normal text-black leading-tight">
          Sign in to your account.
        </h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div>
          <label className="block text-[13px] font-medium text-[#181A20] mb-1.5">
            Phone number
          </label>
          <div className="relative">
            <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
            <input
              type="tel"
              placeholder="0241234567"
              className={`w-full h-12 pl-11 pr-4 rounded-[14px] bg-[#F0F1FA] font-mono text-sm text-black placeholder:text-[#9BA0AE] border transition-colors focus:outline-none focus:bg-white focus:border-black ${
                errors.phone ? "border-[#DC2626]" : "border-transparent"
              }`}
              {...register("phone")}
            />
          </div>
          {errors.phone && (
            <p className="mt-1.5 text-xs text-[#DC2626]">{errors.phone.message}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-[13px] font-medium text-[#181A20]">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs text-[#686E7E] hover:text-black transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#686E7E]" />
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              className={`w-full h-12 pl-11 pr-11 rounded-[14px] bg-[#F0F1FA] text-sm text-black placeholder:text-[#9BA0AE] border transition-colors focus:outline-none focus:bg-white focus:border-black ${
                errors.password ? "border-[#DC2626]" : "border-transparent"
              }`}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#686E7E] hover:text-black cursor-pointer"
              aria-label="Toggle password visibility"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1.5 text-xs text-[#DC2626]">
              {errors.password.message}
            </p>
          )}
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            className="w-4 h-4 rounded border-[#D1D4E0] accent-black cursor-pointer"
          />
          <span className="text-sm text-[#686E7E]">Keep me signed in</span>
        </label>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          isLoading={loginMutation.isPending}
        >
          Sign in
        </Button>
      </form>

      <div className="pt-4 border-t border-[#E4E6EF] text-center">
        <p className="text-sm text-[#686E7E]">
          New to DataGuy?{" "}
          <Link
            to="/register"
            className="font-medium text-black hover:text-[#1A2FFB] transition-colors"
          >
            Create an agent account
          </Link>
        </p>
      </div>
    </div>
  );
}
