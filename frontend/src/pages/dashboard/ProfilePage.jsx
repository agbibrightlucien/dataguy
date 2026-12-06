import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Lock, User, Mail, Phone, Key, Store } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Reveal,
  Spinner,
} from "../../components/ui";
import Input from "../../components/ui/Input";
import { changePasswordSchema } from "../../utils/validators";
import { useChangePassword, useAuth, useUpdateShopName } from "../../hooks";
import { formatDate } from "../../utils/formatters";
import { useQuery } from "@tanstack/react-query";
import { authApi } from "../../api";
import { queryKeys } from "../../lib";

export default function ProfilePage() {
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [shopName, setShopName] = useState("");
  const [isEditingShopName, setIsEditingShopName] = useState(false);

  const { user: authUser } = useAuth();
  const changePasswordMutation = useChangePassword();
  const updateShopNameMutation = useUpdateShopName();

  const { data: profileData, isLoading } = useQuery({
    queryKey: queryKeys.auth.profile,
    queryFn: authApi.getProfile,
    select: (response) => response.data?.user,
  });

  const user = profileData || authUser;

  if (user?.shopName && !shopName && !isEditingShopName) {
    setShopName(user.shopName);
  }

  const handleUpdateShopName = () => {
    updateShopNameMutation.mutate(shopName || null, {
      onSuccess: () => {
        setIsEditingShopName(false);
      },
    });
  };

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const onSubmit = (data) => {
    changePasswordMutation.mutate(
      {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      },
      {
        onSuccess: () => {
          reset();
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
          Account
        </p>
        <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-1">
          Profile
        </h1>
        <p className="text-sm text-[#686E7E] mt-1">
          Manage your account details, storefront name, and password.
        </p>
      </div>

      <div className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          <Reveal as={Card}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-medium">
                <User className="w-4 h-4 text-black" />
                Account Details
              </CardTitle>
              <CardDescription>
                Your registered profile information.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                  Full Name
                </label>
                <div className="flex items-center gap-2.5 p-3 bg-[#F0F1FA] rounded-xl">
                  <User className="w-4 h-4 text-[#686E7E]" />
                  <span className="text-sm text-black">{user?.name || "N/A"}</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                  Email Address
                </label>
                <div className="flex items-center gap-2.5 p-3 bg-[#F0F1FA] rounded-xl">
                  <Mail className="w-4 h-4 text-[#686E7E]" />
                  <span className="text-sm text-black">{user?.email || "N/A"}</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                  Phone Number
                </label>
                <div className="flex items-center gap-2.5 p-3 bg-[#F0F1FA] rounded-xl">
                  <Phone className="w-4 h-4 text-[#686E7E]" />
                  <span className="text-sm font-mono text-black">
                    {user?.phone || "N/A"}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                  Role
                </label>
                <div className="p-3 bg-[#F0F1FA] rounded-xl">
                  <Badge variant="primary" className="capitalize">
                    {user?.role?.replace("_", "-") || "N/A"}
                  </Badge>
                </div>
              </div>

              {user?.paymentLinkCode && (
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                    Payment Link Code
                  </label>
                  <div className="p-3 bg-[#F0F1FA] rounded-xl">
                    <code className="text-sm font-mono text-black">
                      {user.paymentLinkCode}
                    </code>
                  </div>
                </div>
              )}

              {user?.createdAt && (
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                    Member Since
                  </label>
                  <div className="p-3 bg-[#F0F1FA] rounded-xl">
                    <span className="text-sm font-mono text-black">
                      {formatDate(user.createdAt)}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Reveal>

          {(user?.role === "agent" || user?.role === "sub_agent") && (
            <Reveal as={Card} delay={80}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg font-medium">
                  <Store className="w-4 h-4 text-black" />
                  Storefront Name
                </CardTitle>
                <CardDescription>
                  Set the shop name shown to customers on your buy page.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                    Shop Display Name
                  </label>
                  <Input
                    value={shopName}
                    onChange={(e) => {
                      setShopName(e.target.value);
                      setIsEditingShopName(true);
                    }}
                    placeholder={user?.name || "Enter shop name"}
                    icon={Store}
                  />
                  <p className="mt-2 text-xs text-[#686E7E]">
                    {user?.shopName
                      ? "Your current shop name is shown on your buy page."
                      : "If left blank, your account name is shown instead."}
                  </p>
                </div>

                <Button
                  onClick={handleUpdateShopName}
                  variant="primary"
                  className="w-full"
                  disabled={
                    updateShopNameMutation.isPending ||
                    (!isEditingShopName && shopName === (user?.shopName || ""))
                  }
                >
                  {updateShopNameMutation.isPending ? (
                    <>
                      <Spinner size="sm" className="mr-2" />
                      Updating...
                    </>
                  ) : (
                    "Update Shop Name"
                  )}
                </Button>
              </CardContent>
            </Reveal>
          )}
        </div>

        <Reveal as={Card} delay={120}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg font-medium">
              <Key className="w-4 h-4 text-black" />
              Change Password
            </CardTitle>
            <CardDescription>
              Update your password to keep your account protected.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E]">
                  Current Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#686E7E]" />
                  <input
                    type={showCurrentPassword ? "text" : "password"}
                    className="flex h-11 w-full rounded-[12px] bg-[#F0F1FA] py-2 pl-10 pr-10 text-sm text-black placeholder:text-[#686E7E] focus:outline-none focus:ring-2 focus:ring-black/15 disabled:cursor-not-allowed disabled:opacity-50"
                    {...register("currentPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#686E7E] hover:text-black"
                  >
                    {showCurrentPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {errors.currentPassword && (
                  <p className="mt-1.5 text-xs text-[#C62828]">
                    {errors.currentPassword.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E]">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#686E7E]" />
                  <input
                    type={showNewPassword ? "text" : "password"}
                    className="flex h-11 w-full rounded-[12px] bg-[#F0F1FA] py-2 pl-10 pr-10 text-sm text-black placeholder:text-[#686E7E] focus:outline-none focus:ring-2 focus:ring-black/15 disabled:cursor-not-allowed disabled:opacity-50"
                    {...register("newPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#686E7E] hover:text-black"
                  >
                    {showNewPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {errors.newPassword ? (
                  <p className="mt-1.5 text-xs text-[#C62828]">
                    {errors.newPassword.message}
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-[#686E7E]">
                    Must be at least 12 characters with uppercase, lowercase, number, and symbol.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E]">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#686E7E]" />
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    className="flex h-11 w-full rounded-[12px] bg-[#F0F1FA] py-2 pl-10 pr-10 text-sm text-black placeholder:text-[#686E7E] focus:outline-none focus:ring-2 focus:ring-black/15 disabled:cursor-not-allowed disabled:opacity-50"
                    {...register("confirmPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#686E7E] hover:text-black"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1.5 text-xs text-[#C62828]">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                disabled={changePasswordMutation.isPending}
              >
                {changePasswordMutation.isPending ? (
                  <>
                    <Spinner size="sm" className="mr-2" />
                    Changing Password...
                  </>
                ) : (
                  "Change Password"
                )}
              </Button>
            </form>
          </CardContent>
        </Reveal>
      </div>
    </div>
  );
}
